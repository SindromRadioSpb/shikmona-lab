import * as T from 'three'
import {coastalTransit} from './yardSurveyTransit'
import {yardSurvey} from './yardSurvey'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

type Plan=[number,number]
const colors={wall:0xb5b6ac,roof:0xa4afb0,shade:0x353c3e,steel:0x66767a,white:0xc7c8bf,blue:0x435f71,concrete:0x999a8c,ochre:0xa3804a,rubber:0x353a3a}
type Finish=keyof typeof colors

/** Low coastal service ranges and the open equipment racks identified in the 2021 oblique photograph.
 * Footprints are approximate. All positions in this group use the same X/Z map registration as the DEM.
 */
export async function siteYard(height:(x:number,z:number)=>number){
 const group=new T.Group(),parts=new Map<Finish,T.BufferGeometry[]>()
 const cube=new T.BoxGeometry(1,1,1).toNonIndexed()
 function record(material:Finish,g:T.BufferGeometry){
  if(!parts.has(material))parts.set(material,[])
  parts.get(material)!.push(g)
 }
 function frame(a:Plan,b:Plan,c:Plan){
  const u=new T.Vector3(b[0]-a[0],0,b[1]-a[1]),v=new T.Vector3(c[0]-a[0],0,c[1]-a[1])
  const w=u.length(),l=v.length();u.normalize();v.addScaledVector(u,-u.dot(v)).normalize()
  const level=Math.max(.6,height(a[0],a[1]),height(b[0],b[1]),height(c[0],c[1]))
  const pos=(x:number,y:number,z:number)=>new T.Vector3(a[0]+u.x*x+v.x*z,level+y,a[1]+u.z*x+v.z*z)
  const yaw=Math.atan2(-u.z,u.x),quat=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),yaw)
  const block=(x:number,y:number,z:number,dx:number,dy:number,dz:number,m:Finish)=>{
   const mat=new T.Matrix4().compose(pos(x,y,z),quat,new T.Vector3(dx,dy,dz))
   record(m,cube.clone().applyMatrix4(mat))
  }
  return {w,l,block,pos}
 }
 function shed(a:Plan,b:Plan,c:Plan,h:number,barrel:boolean,open:boolean){
  const {w,l,block,pos}=frame(a,b,c)
  block(w/2,-.2,l/2,w+.85,.62,l+.9,'concrete')
  block(w/2,h/2,l-.08,w,h,.17,'wall')
  for(const side of [.1,w-.1]){
   if(!open)block(side,h/2,l/2,.16,h,l,'wall')
   for(let z=.18;z<=l;z+=3.25){
    block(side,h/2,z,.13,h,.13,'steel')
    if(!open)block(side,(h+.15)/2,z,.22,h-.25,.08,'white')
   }
  }
  const bays=Math.max(2,Math.round(w/3.4))
  block(w/2,h-.12,0,w,.24,.22,'steel')
  for(let j=0;j<bays;j++){
   const bay=w/bays,x=(j+.5)*bay
   block(j*bay+.1,h/2,.04,.14,h,.16,'steel')
   if(open){
    block(x,.49,1.0,bay*.67,.59,.87,j%2?'blue':'ochre')
    block(x,.91,1.0,bay*.68,.15,.88,'steel')
   }else{
    block(x,h*.44,.03,bay-.24,h*.87,.11,'shade')
    block(x,h*.48,-.035,bay-.38,h*.78,.09,'blue')
    for(let y=.33;y<h*.86;y+=.26)block(x,y,-.09,bay-.4,.015,.023,'steel')
   }
  }
  const roofHeight=(x:number)=>barrel?.84*Math.sin(Math.PI*T.MathUtils.clamp(x/w,0,1)):.12*x/w
  const vertices:number[]=[],tex:number[]=[]
  for(let i=0;i<Math.ceil(w/.16);i++){
   const spans=Math.ceil(w/.16),x0=-.18+i*(w+.36)/spans,x1=x0+(w+.36)/spans,xm=(x0+x1)/2
   for(const [xx,yy] of [[x0,xm],[xm,x1]]){
    for(const [x,z] of [[xx,-.18],[xx,l+.18],[yy,l+.18],[xx,-.18],[yy,l+.18],[yy,-.18]]){
     const point=pos(x,h+roofHeight(x)+(x===xm?.045:0),z)
     vertices.push(point.x,point.y,point.z);tex.push(x/w,z/l)
    }
   }
  }
  const roof=new T.BufferGeometry()
  roof.setAttribute('position',new T.Float32BufferAttribute(vertices,3));roof.setAttribute('uv',new T.Float32BufferAttribute(tex,2))
  roof.computeVertexNormals();record('roof',roof)
  for(const x of [-.15,w+.15]){block(x,h-.02,l/2,.11,.1,l+.36,'steel');block(x,h*.5,l-.2,.085,h,.085,'steel')}
 }
 shed([-43.8,-56.1],[-50.9,-51.0],[-52.4,-69.0],3.35,false,false)
 shed([-52.5,-50.8],[-57.7,-45.3],[-61.5,-64.1],3.55,true,false)
 // Bring the southern apron against the frontage where it is visible behind the fence in 037/150/162.
 // Its earlier offshore placement followed a shed-shaped highlight in the distant photograph.
 const toMap=(x:number,z:number):Plan=>{
  const a=T.MathUtils.degToRad(-38)
  return [9+Math.cos(a)*x+Math.sin(a)*z,6-Math.sin(a)*x+Math.cos(a)*z]
 }
 shed(toMap(-50.0,-26.3),toMap(-61.3,-27.4),toMap(-50.6,-19.95),2.72,false,false)
 // The overhead ochre frame, blue bins and open apron sit next to the outboard shed in the oblique view.
 const yard=frame(toMap(-37,-27.0),toMap(-60.55,-29.2),toMap(-37.91,-17.25))
 const pad=yard.block
 pad(yard.w/2,-.22,yard.l/2,yard.w+.65,.52,yard.l+.54,'concrete')
 for(const [x,z,wide,long,tone] of [[2.1,3.7,1.65,1.28,'blue'],[4.6,3.1,1.12,.89,'ochre'],[7.5,5.2,1.8,1.32,'blue'],[3.8,5.4,1.42,1.15,'ochre'],[8.9,6.3,2.05,1.5,'blue'],[8.7,8.2,1.31,1.21,'white'],[11.2,5.1,1.66,1.12,'blue']] as const){
  pad(x,.12,z,wide+.1,.17,long+.10,'shade')
  pad(x,.53,z,wide,.67,long,tone)
  pad(x,.87,z,wide+.12,.08,long+.12,'steel')
  for(const dx of [-.35,.35])pad(x+wide*dx,.5,z-long*.5,.042,.66,.058,'steel')
 }
 for(const x of [1.0,2.48,3.96,5.44,6.92]){
  pad(x,.52,1.00,.08,1.04,.08,'steel')
  pad(x,.52,2.25,.08,1.04,.08,'steel')
 }
 for(const z of [1.0,2.25])pad(3.96,1.02,z,6.3,.095,.09,'steel')
 const rack=frame([-58.4,-69],[-70.4,-56.2],[-65.3,-78.6])
 for(let i=0;i<4;i++){
  const z=.55+i*2.3
  for(let x=.25;x<rack.w;x+=3.5)rack.block(x,.91,z,.11,1.82,.11,'steel')
  rack.block(rack.w/2,.64,z,rack.w,.12,.95,'shade')
  for(let k=0;k<3;k++)rack.block(rack.w/2,1.02+k*.25,z,rack.w-(i%3)*.6,.2,.51,k===1?'blue':'roof')
 }
 for(const [key,list] of parts){
  const geo=mergeGeometries(list),metal=['roof','steel','blue'].includes(key)
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({color:colors[key],roughness:metal?.54:.85,metalness:metal?.32:.02,side:T.DoubleSide}))
  if(key==='roof'||key==='wall'||key==='concrete'||key==='steel'){
   mesh.material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 stores;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nstores=position;')
    shader.fragmentShader='varying vec3 stores;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 p=stores.xz;
      float weather=.5+.5*sin(dot(p,vec2(1.9,.61))+sin(p.y*2.8))*cos(dot(p,vec2(-.77,1.44)));
      float grit=fract(sin(dot(floor(p*220.+stores.y*53.),vec2(31.63,17.97)))*19743.15);
      float weathered=.91+.12*weather+.05*grit;
      diffuseColor.rgb*=vec3(weathered,weathered*.99,weathered*.965);`)
   }
  }
  mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);list.forEach(g=>g.dispose())
 }
 group.add(await yardSurvey(height),coastalTransit(height));cube.dispose();return group
}
