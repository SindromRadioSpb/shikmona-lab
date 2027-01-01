import * as T from 'three'
import {boatBatch} from './sloopHull'
import {marineFog} from './marineSeaOuter'
import {gardenRandom} from './gardenSprigs'

const {sin,cos,PI}=Math
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const pivot=V(.663,3.345,0)
const mastTop=V(.4,16.299,0)

// The numbers on the sail are a fictional identifier. Draw on a flat
// sailmaker's pattern in metres before applying draft and sheet angle.
function canvas(main:boolean){
 const el=document.createElement('canvas')
 el.width=768;el.height=1536
 const ctx=el.getContext('2d')!,rand=gardenRandom(main?2108:4208)
 ctx.fillStyle=main?'#ece6d8':'#faf7ea';ctx.fillRect(0,0,768,1536)
 const panel=(a:number,b:number,w:number,col:string)=>{
  ctx.beginPath();ctx.moveTo(0,a);ctx.lineTo(768,b)
  ctx.lineWidth=w;ctx.strokeStyle=col;ctx.stroke()
 }
 for(let y=0;y<1536;y++){
  if(rand()<.31)panel(y,y,.8,'rgba(76,53,29,.079)')
 }
 for(let i=0;i<=14;i++){
  const a=1514-105*i,b=a+69-11*i
  panel(a,b,6,'rgba(112,105,76,.22)')
  panel(a+3,b+3,1.6,'rgba(67,67,59,.3)')
  panel(a-3,b-3,1.8,'rgba(255,255,249,.84)')
  if(main&&i>1&&i%3===0){
   ctx.beginPath()
   const x=519-19*i
   ctx.moveTo(x,a+(b-a)*x/768);ctx.lineTo(768,b)
   ctx.strokeStyle='rgba(146,144,135,.69)';ctx.lineWidth=11;ctx.stroke()
  }
 }
 if(main){
  ctx.fillStyle='#283f53';ctx.textBaseline='middle'
  ctx.font='bold 76px Arial';ctx.fillText('ISR',54,438)
  ctx.font='600 68px Arial';ctx.fillText('381',59,524)
  ctx.fillStyle='#21465a'
  ctx.beginPath();ctx.moveTo(68,300);ctx.lineTo(131,171);ctx.lineTo(102,300);ctx.closePath();ctx.fill()
  ctx.fillStyle='#d38143'
  ctx.beginPath();ctx.moveTo(113,300);ctx.lineTo(137,171);ctx.lineTo(172,300);ctx.closePath();ctx.fill()
  panel(1371,1202,52,'#265470');panel(1414,1245,15,'#ab5735')
  for(const y of [1140,1290])for(let i=0;i<5;i++){
   ctx.beginPath();ctx.arc(73+i*108,y-4*i,3.2,0,2*PI);ctx.fillStyle='#7b7467';ctx.fill()
  }
 }else{
  panel(1487,1360,48,'#1c3c54')
  panel(1448,1321,10,'#d19449')
 }
 const t=new T.CanvasTexture(el);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
 return t
}

/** A cross-cut membrane with three constrained corners. At the luff the
 * coordinate follows the mast or forestay. The leech twists off more aloft.
 * In a gust the belly grows first and the trailing edge flickers behind it. */
function cloth(main:boolean,compact:boolean){
 const nx=compact?17:29,ny=compact?29:48
 const geom=new T.BufferGeometry(),uv:number[]=[],tri:number[]=[],values:number[]=[]
 const data=new T.Float32BufferAttribute(new Float32Array(3*(nx+1)*(ny+1)),3)
 data.setUsage(T.DynamicDrawUsage)
 for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
  const k=j*(nx+1)+i,f=j/ny,u=i/nx
  const w=main?1-.948*f+.052*sin(PI*f):1-.998*f
  uv.push(main?.012+.972*u*w:.016+u*w*.967,.028+.93*f+u*w*(main?.039:.063))
  values.push(u,f)
  if(i&&j)tri.push(k-nx-2,k-nx-1,k,k-nx-2,k,k-1)
 }
 geom.setAttribute('position',data)
 geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geom.setAttribute('hem',new T.Float32BufferAttribute(values,2))
 geom.setIndex(tri)
 geom.boundingSphere=new T.Sphere(V(0,9,0),11)
 const material=new T.MeshStandardMaterial({map:canvas(main),side:T.DoubleSide,roughness:.79,envMapIntensity:.52})
 material.name=main?'Dacron / full battens':'Dacron / overlapping genoa'
 material.onBeforeCompile=s=>{
  s.vertexShader='attribute vec2 hem;varying vec2 sailAt;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsailAt=hem;')
  s.fragmentShader='varying vec2 sailAt;\n'+s.fragmentShader
   .replace('#include <map_fragment>',`#include <map_fragment>
    float f=sailAt.y,u=sailAt.x;
    float edge=min(min(u,1.-u)*(1.05-f),min(f,1.-f));
    float hem=1.-smoothstep(.003,.0065,edge);
    float reinforcement=1.-smoothstep(.011,.161,min(length(vec2(u,f)),length(vec2(1.-u,f))));
    float thread=.35*sin(f*735.-u*14.)+.42*sin(u*246.1+f*392.);
    diffuseColor.rgb*=.962+.027*thread-.139*reinforcement;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.24,.26,.258),hem*.61);
    ${main?'':'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.035,.082,.104),(.95-.92*smoothstep(.006,.018,min(1.-u,f)*(1.05-f))));'}
   `)
   .replace('#include <aomap_fragment>',`#include <aomap_fragment>
    // Broad transmission in woven white sailcloth, shaded at the seams.
    #if NUM_DIR_LIGHTS > 0
     float back=max(0.,-dot(normal,directionalLights[0].direction));
     reflectedLight.indirectDiffuse+=diffuseColor.rgb*directionalLights[0].color*(.122*back*(1.-.61*hem));
    #endif
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*.047;`)
   .replace('#include <fog_fragment>',marineFog)
 }
 const mesh=new T.Mesh(geom,material)
 mesh.name=material.name
 const head=main?mastTop:V(.449,15.249,0),tack=main?V(.573,3.463,0):V(5.814,1.691,0)
 const clew=V(),base=V()
 function set(t:number,sheet:number,trim:number,gust:number){
  for(let j=0;j<=ny;j++){
   const f=j/ny,b=1-f
   base.copy(tack).lerp(head,f)
   const span=main?4.714*(1-.948*f+.052*sin(f*PI)):6.473*b
   const twist=sheet*(trim+f*f*.165+.014*sin(t*1.7-1.5*f))
   const sweep=-cos(twist)*span,wide=sin(twist)*span
   const lift=(main?.434:.851)*b
   const flutter=.017*sin(t*5.06+6.54*f)+.025*sin(t*3.4-12.5*f)
   const flex=span*sheet*(main?.086:.132)*(1+.122*gust)
   for(let i=0;i<=nx;i++){
    const k=j*(nx+1)+i,u=i/nx
    const arc=4*u*(1-u)*(1+.38*(.5-u))
    const wave=sin(2*PI*f*5.97+u*4.7-1.06*t)
    const belly=flex*arc*sin(.41+2.24*f)+b*u**4*(flutter+.009*wave)
    data.setXYZ(k,base.x+u*sweep+sin(twist)*belly,base.y+lift*u-.105*arc*b,base.z+u*wide+cos(twist)*belly)
   }
  }
  data.needsUpdate=true;geom.computeVertexNormals()
  return clew.fromBufferAttribute(data,nx)
 }
 return {mesh,set}
}

export function sloopRig(compact:boolean){
 const group=new T.Group()
 const main=cloth(true,compact),genoa=cloth(false,compact)
 const boom=boatBatch()
 boom.box(0xc9c9c5,-2.46,.208,0,4.96,.145,.128,0,-.087)
 boom.box(0x224764,-2.46,.336,0,4.931,.141,.177,0,-.087)
 boom.box(0x323b40,-4.88,.43,0,.21,.206,.19,0,-.087)
 const spar=boom.mesh('Gal / articulated boom')
 spar.position.copy(pivot)
 const n=5,rope=new T.BufferGeometry(),ends=new T.Float32BufferAttribute(6*n*4,3)
 const tri:number[]=[]
 for(let i=0;i<n;i++)for(let j=0;j<4;j++){
  const k=8*i+j,b=8*i+(j+1)%4
  tri.push(k,b,b+4,k,b+4,k+4)
 }
 rope.setAttribute('position',ends);rope.setIndex(tri)
 rope.boundingSphere=new T.Sphere(V(0,3,0),11)
 const line=new T.Mesh(rope,new T.MeshBasicMaterial({color:0x69747a,side:T.DoubleSide}))
 const f=V(),a=V(),b=V(),axis=V(0,1,0)
 function sheet(k:number,x:T.Vector3,y:T.Vector3){
  f.subVectors(y,x).normalize()
  a.crossVectors(f,axis).normalize();b.crossVectors(f,a)
  for(let i=0;i<8;i++){
   const p=i<4?x:y,h=PI*.5*i,w=.013
   ends.setXYZ(k*8+i,p.x+w*(a.x*cos(h)+b.x*sin(h)),p.y+w*(a.y*cos(h)+b.y*sin(h)),p.z+w*(a.z*cos(h)+b.z*sin(h)))
  }
 }
 group.add(main.mesh,genoa.mesh,spar,line)
 const fixed=[V(.7,1.945,0),V(-2.351,3.016,.08),V(-2.351,3.016,-.08),V(-2.86,1.724,-1.217),V(-2.86,1.724,1.217)]
 const mid=V()
 function update(t:number,tack:number,gust:number){
  const trim=.346+.026*gust
  const m=main.set(t,tack,trim,gust),j=genoa.set(t,tack,.39+.024*gust,gust)
  spar.rotation.y=tack*(trim+.014*sin(t*1.7))
  sheet(0,fixed[0],mid.copy(pivot).lerp(m,.33))
  sheet(1,fixed[1],mid.copy(pivot).lerp(m,.693))
  sheet(2,fixed[2],mid.copy(pivot).lerp(m,.716))
  sheet(3,fixed[3],j);sheet(4,fixed[4],j)
  ends.needsUpdate=true
 }
 return {group,update}
}
