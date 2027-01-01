import * as T from 'three'
import {marineFog} from './marineSeaOuter'

export type P=[number,number,number]
const cream=0xe6e4dc,navy=0x15344c,seal=0x212a2e,glass=0x19313c,steel=0x919b9c
const teak=0xa87b4e,black=0x252c30,rope=0xada798,deck=0xd4d3c8
const rad=Math.PI*2
const {sin,cos}=Math
const V=(p:P)=>new T.Vector3(...p)
const up=new T.Vector3(0,1,0)
/** One material and one geometry for all fixed fittings. Per-vertex finish
 * distinguishes the satin gelcoat, brushed rails, teak and smoked glass. */
export function boatBatch(){
 const pos:number[]=[],norm:number[]=[],col:number[]=[],finish:number[]=[],index:number[]=[]
 const c=new T.Color()
 function append(paint:number,g:T.BufferGeometry,rough=.55,metal=0){
  if(!g.hasAttribute('normal'))g.computeVertexNormals()
  const p=g.getAttribute('position'),n=g.getAttribute('normal'),base=pos.length/3
  c.setHex(paint)
  for(let i=0;i<p.count;i++){
   pos.push(p.getX(i),p.getY(i),p.getZ(i));norm.push(n.getX(i),n.getY(i),n.getZ(i))
   col.push(c.r,c.g,c.b)
   finish.push(rough,metal,paint===glass?1:0)
  }
  for(let i=0;i<(g.index?.count??p.count);i++)index.push(base+(g.index?g.index.getX(i):i))
  g.dispose()
 }
 function panel(paint:number,x:P,y:P,z:P,w:P,r=.57){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([...x,...y,...z,...w],3))
  g.setIndex([0,1,2,0,2,3]);append(paint,g,r)
 }
 function box(paint:number,x:number,y:number,z:number,l:number,h:number,b:number,roll=0,pitch=0){
  append(paint,new T.BoxGeometry(l,h,b).rotateX(roll).rotateZ(pitch).translate(x,y,z),paint===steel?.27:.54,paint===steel?.66:0)
 }
 function pipe(paint:number,a:P,b:P,r=.012,r2=r,n=6){
  const v=V(b).sub(V(a)),mid=V(a).lerp(V(b),.5)
  const g=new T.CylinderGeometry(r2,r,v.length(),n,1,r===r2&&r<.044)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,v.normalize()))
  append(paint,g.translate(mid.x,mid.y,mid.z),paint===steel?.28:.59,paint===steel?.76:0)
 }
 function arc(paint:number,points:P[],r:number,smooth=false){
  if(smooth)append(paint,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(V)),points.length*3,r,6,false),.32,.65)
  else for(let i=1;i<points.length;i++)pipe(paint,points[i-1],points[i],r)
 }
 function mesh(name:string){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
  g.setAttribute('color',new T.Float32BufferAttribute(col,3))
  g.setAttribute('finish',new T.Float32BufferAttribute(finish,3))
  g.setIndex(index)
  const m=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.46,metalness:.05,envMapIntensity:.97})
  m.name=name
  m.onBeforeCompile=s=>{
   s.vertexShader='attribute vec3 finish;varying vec3 hardware,shell;\n'+s.vertexShader
    .replace('#include <begin_vertex>','#include <begin_vertex>\nhardware=finish;shell=position;')
   s.fragmentShader='varying vec3 hardware,shell;\n'+s.fragmentShader
    .replace('#include <color_fragment>',`#include <color_fragment>
     float freckle=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
     float splash=smoothstep(.032,.13,shell.y+.006*sin(shell.x*16.));
     diffuseColor.rgb*=.947+.032*freckle+.038*splash;
     diffuseColor.rgb*=1.-.19*smoothstep(1.16,1.32,shell.y)*(1.-smoothstep(1.31,1.53,shell.y));
    `)
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=hardware.x-.09*(1.-splash);')
    .replace('#include <metalnessmap_fragment>','float metalnessFactor=hardware.y;')
    .replace('#include <aomap_fragment>',`#include <aomap_fragment>
     reflectedLight.indirectSpecular*=1.+hardware.z*1.27;`)
    .replace('#include <fog_fragment>',marineFog)
  }
  const object=new T.Mesh(g,m);object.name=name
  return object
 }
 return {box,pipe,arc,panel,append,mesh}
}

// Hull frame: +X forward, +Y up, +Z starboard. All lengths in metres.
// The facets meet on each chine. Keeping the vertex fan continuous along
// the waterline avoids the banded reflections of flat station panels.
const frames=[
 [-5.81,1.61,1.265],[-5.5,1.71,1.254],[-4.7,1.83,1.232],[-3.41,1.934,1.214],
 [-2.09,1.99,1.21],[-.68,1.995,1.226],[.58,1.961,1.25],[1.85,1.79,1.301],
 [2.96,1.49,1.357],[4.17,1,1.42],[4.93,.637,1.475],[5.58,.281,1.532],[5.99,.022,1.58]
]
const shape=new T.CatmullRomCurve3(frames.map(V3=>new T.Vector3(...V3)))
export const beam=(t:number)=>shape.getPoint(t)
// Heights above waterline, beam fraction, relative tumblehome and rake.
type Strake=[number,number,number]
function skin(t:number,level:Strake,s:number):P{
 const p=beam(t)
 const h=p.z*level[0]+level[1]
 return [p.x+(h-p.z)*(.104*t-.19*(1-t)**6),h,s*p.y*level[2]]
}
export function sloopHull(){
 const {box,pipe,arc,panel,append,mesh}=boatBatch()
 const profile:Strake[]=[[0,-.69,.03],[0,-.54,.47],[0,-.273,.77],[0,-.094,.874],
  [0,.041,.915],[0,.12,.932],[0,.24,.949],[0,.35,.968],[.56,0,1],[.89,0,1],
  [1,-.094,.998],[1,-.063,.999],[1,-.021,.997],[1,0,.995]]
 const paints=[0x56392f,0x56392f,0x56392f,0x193b4f,cream,navy,cream,cream,cream,cream,navy,cream,steel]
 for(const s of [-1,1]){
  for(let j=1;j<profile.length;j++){
   const points:number[]=[],tri:number[]=[]
   for(let i=0;i<=52;i++){
    const t=i/52,k=2*i
    points.push(...skin(t,profile[j-1],s),...skin(t,profile[j],s))
    if(i)tri.push(k-2,k,k-1,k-1,k,k+1)
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(tri)
   append(paints[j-1],g,j<4?.56:.31)
  }
  // Long inset hull lights, double rim and curved glazing.
  for(const [t0,t1] of [[.225,.301],[.354,.468],[.507,.597],[.666,.749]]){
   for(let j=0;j<2;j++){
    const at=(t:number,f:number):P=>skin(t,[f,0,1.002+j*.001],s)
    for(let i=0;i<5;i++){
     const a=t0+.002*j+(t1-t0-.004*j)*i/5,b=t0+.002*j+(t1-t0-.004*j)*(i+1)/5
     const lo=.601+.019*j,hi=.801-.018*j
     panel(j?glass:seal,at(a,lo),at(b,lo),at(b,hi),at(a,hi),.15)
    }
   }
  }
  for(let i=0;i<52;i++){
   const a=beam(i/52),b=beam((i+1)/52)
   const inner=(p:T.Vector3)=>Math.min(.53,p.y*.86)*s
   panel(deck,[a.x,a.z,s*a.y],[b.x,b.z,s*b.y],[b.x,b.z+.038,inner(b)],[a.x,a.z+.038,inner(a)])
   panel(deck,[a.x,a.z+.038,inner(a)],[b.x,b.z+.038,inner(b)],[b.x,b.z+.038,0],[a.x,a.z+.038,0])
  }
  // Stainless pulpits, lifelines and midship stanchions.
  const top:P[]=[],middle:P[]=[]
  for(const t of [.011,.085,.201,.337,.468,.582,.693,.811,.895,.963,.995]){
   const p=beam(t),z=(p.y-.053)*s,deck=p.z
   pipe(steel,[p.x,deck,z],[p.x,deck+.61,z],.014)
   pipe(steel,[p.x,deck,z],[p.x,deck+.05,z],.037,.034,8)
   middle.push([p.x,deck+.297,z]);top.push([p.x,deck+.61,z])
  }
  arc(steel,top,.009);arc(steel,middle,.006)
  arc(steel,[[-4.39,1.26,1.71*s],top[1],top[0],[-5.76,1.86,.83*s],[-5.76,1.27,.83*s]],.021)
  arc(steel,[[4.5,1.45,s*.79],top[9],top[10],[5.98,2.184,0]],.019)
  box(s>0?0x137f50:0xc13729,5.49,2.087,s*.342,.138,.095,.089)
  for(const t of [.052,.5,.917]){
   const p=beam(t)
   box(steel,p.x,p.z+.044,(p.y-.19)*s,.238,.05,.073)
  }
  // The saloon roof has a swept brow. Windows wrap along its shoulder.
  const cabin=[[-2.57,1.21,1.85],[-1.72,1.364,1.943],[-.46,1.37,1.916],[.82,1.26,1.85],[1.84,1.07,1.79],[2.75,.88,1.68],[3.38,.67,1.449]]
  for(let i=1;i<cabin.length;i++){
   const point=(j:number,f:number):P=>{
    const [x,w,y]=cabin[j]
    return [x,1.239+(y-1.239)*f,s*(w-.247*f)]
   }
   for(const [a,b,color] of [[0,.27,cream],[.27,.32,seal],[.32,.79,i===6?deck:glass],[.79,.83,seal],[.83,1,cream]])
    panel(color,point(i-1,a),point(i-1,b),point(i,b),point(i,a),color===glass?.17:.43)
   const mid=(j:number):P=>[cabin[j][0],cabin[j][2]+.064,0]
   panel(cream,point(i-1,1),point(i,1),mid(i),mid(i-1))
   if(i<6)pipe(seal,point(i,.25),point(i,.81),.026)
  }
  box(cream,-2.49,1.546,.638*s,.22,.64,1.14)
  box(seal,-2.622,1.594,.201*s,.06,.58,.405)
  box(teak,-2.667,1.355,0,.084,.07,1.14)
  // Traveller, coachroof arch, primary and secondary winches.
  arc(cream,[[-2.79,1.26,1.516*s],[-2.57,2.288,1.474*s],[-2.327,2.82,1.18*s],[-2.31,2.945,0]],.101,true)
  for(const x of [-3.89,-2.86]){
   pipe(steel,[x,1.52,1.212*s],[x,1.62,1.212*s],.115,.084,10)
   pipe(black,[x,1.62,1.212*s],[x,1.729,1.212*s],.081,.099,10)
   pipe(steel,[x,1.73,1.212*s],[x,1.752,1.212*s],.109,.103,10)
  }
  box(cream,-3.37,1.394,1.24*s,1.71,.335,.414)
  box(teak,-3.46,1.34,.805*s,1.811,.091,.487)
  // Twin helm stations and open transom.
  const wheel:P=[-4.629,2.03,1.032*s]
  box(cream,-4.461,1.626,1.032*s,.237,.728,.216)
  box(seal,-4.47,1.976,1.032*s,.213,.211,.331)
  append(black,new T.TorusGeometry(.429,.023,7,38).rotateY(Math.PI/2).translate(...wheel),.31)
  for(let i=0;i<5;i++){
   const a=i*rad/5
   pipe(steel,wheel,[wheel[0],wheel[1]+.423*cos(a),wheel[2]+.423*sin(a)],.013)
  }
  pipe(steel,[-4.67,2.03,wheel[2]],[-4.47,2.03,wheel[2]],.053,.057)
  pipe(steel,[-4.71,1.28,s*.68],[-4.31,1.28,s*.68],.039)
  arc(steel,[[-5.65,1.32,1.56*s],[-5.97,1.36,1.62*s],[-5.97,1.74,1.62*s],[-5.61,1.75,1.56*s]],.018)
  for(const [a,b] of [[-.25,1.39],[1.82,3.46]]){
   arc(steel,[[a,1.77,s*.78],[a,2.03,s*.78],[b,1.934,s*.728],[b,1.517,s*.728]],.022)
  }
 }
 // Aft and bow closures and the transom boarding platform.
 for(const t of [0,1])for(let i=1;i<profile.length;i++)
  panel(i<4?navy:cream,skin(t,profile[i-1],-1),skin(t,profile[i-1],1),skin(t,profile[i],1),skin(t,profile[i],-1))
 for(let i=-8;i<=8;i++)box(i%2?0x976e48:teak,-5.15,1.327,i*.092,1.243,.037,.087)
 box(cream,-5.764,.821,0,.145,.754,2.824,.0,-.12)
 box(navy,-5.854,1.085,0,.044,.073,2.731)
 for(const [x,y,pitch] of [[-1.56,1.996,-.009],[-.72,1.979,-.022],[1.533,1.884,-.061],[2.544,1.788,-.104]]){
  box(seal,x,y,0,.553,.077,.665,0,pitch)
  box(glass,x,y+.034,0,.503,.037,.611,0,pitch)
 }
 // Spars, two swept pairs of spreaders, shrouds and forestay.
 pipe(steel,[.724,1.811,0],[.39,16.56,0],.116,.067,12)
 pipe(black,[.39,16.56,0],[.39,16.88,0],.018)
 box(seal,.43,16.565,0,.31,.086,.144)
 pipe(steel,[5.84,1.58,0],[.452,15.28,0],.021)
 for(const s of [-1,1]){
  const lower:P=[.24,6.89,1.342*s],upper:P=[.14,11.544,.961*s]
  const deck:P=[.092,1.26,1.73*s]
  pipe(steel,[.61,6.92,0],lower,.037,.02)
  pipe(steel,[.51,11.6,0],upper,.033,.02)
  arc(steel,[deck,lower,upper,[.42,15.37,0]],.009)
  arc(steel,[[.193,1.248,1.71*s],lower,[.51,11.51,0]],.007)
  pipe(steel,deck,[.61,6.919,0],.008)
  pipe(steel,[-5.66,1.28,1.367*s],[.389,16.49,0],.009)
  for(let i=0;i<3;i++){
   const z=(.112+i*.055)*s
   arc([navy,rope,0x903b2b][i],[[.463,13-i,z*.4],[.674,2.01,z],[-2.49,1.949,z],[-2.84,1.72,1.212*s]],.013)
  }
 }
 // Ring buoy, horseshoe, stern ladder and anchor roller.
 append(0xe87329,new T.TorusGeometry(.258,.067,8,34).rotateY(Math.PI/2).translate(-5.842,1.649,-1.075))
 for(const z of [.65,1.12])pipe(steel,[-5.911,.308,z],[-5.862,1.25,z],.024)
 for(let i=0;i<4;i++)pipe(steel,[-5.904,.44+.224*i,.65],[-5.904,.44+.224*i,1.12],.017)
 pipe(steel,[5.77,1.61,0],[6.143,1.57,0],.063,.06)
 pipe(black,[6.113,1.627,0],[6.124,1.28,0],.045)
 return mesh('Gal / 38 foot cruiser')
}
