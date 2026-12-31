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
    // Continuous backing, recessed roll-up shutter, side channels and a ventilated transom.
    block(x,h*.49,.055,bay+.02,h*.98,.11,'shade')
    block(x,h*.47,-.035,bay-.38,h*.76,.09,'blue')
    for(let y=.33;y<h*.83;y+=.182)block(x,y,-.09,bay-.4,.018,.028,'steel')
    for(const side of [-1,1]){
     block(x+side*(bay*.5-.137),h*.45,-.078,.102,h*.9,.11,'white')
     block(x+side*(bay*.5-.22),h*.47,-.11,.026,h*.76,.055,'steel')
    }
    block(x,.266,-.12,bay-.38,.081,.083,'rubber')
    block(x,h*.85,-.11,bay-.36,.084,.12,'steel')
    for(let k=0;k<3;k++)block(x,h*.87+.065*k,-.025,bay-.31,.037,.107,'steel')
    for(const y of [.82,1.10])block(x,y,-.137,.27,.034,.081,'steel')
    block(x-.104,.96,-.16,.037,.27,.046,'steel')
    block(x,h-.16,-.172,.77,.105,.13,'shade')
    block(x,h-.186,-.233,.713,.054,.059,'white')
   }
  }
  const roofHeight=(x:number)=>barrel?.84*Math.sin(Math.PI*T.MathUtils.clamp(x/w,0,1)):.12*x/w
  // Close the gable up to the corrugation instead of showing sky through the eaves.
  for(let i=0;i<24;i++){
   const x=(i+.5)*w/24,cap=roofHeight(x)
   for(const z of [.04,l-.09])block(x,h+(cap-.09)/2,z,w/24+.003,cap+.125,.09,'roof')
  }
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
  if(key==='roof'||key==='wall'||key==='concrete'||key==='steel'||key==='blue'){
   mesh.material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 stores;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nstores=position;')
    shader.fragmentShader='varying vec3 stores;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 p=stores.xz;
      float weather=.5+.5*sin(dot(p,vec2(1.9,.61))+sin(p.y*2.8))*cos(dot(p,vec2(-.77,1.44)));
      float grit=fract(sin(dot(floor(p*220.+stores.y*53.),vec2(31.63,17.97)))*19743.15);
      float shadowToe=1.-smoothstep(1.56,2.45,stores.y+.18*weather);
      float lineRun=.5+.5*sin(p.x*17.+p.y*43.+sin(p.x*1.94-p.y*2.17)+stores.y*.48);
      float weathered=.83+.14*weather+.033*grit+.069*lineRun-.27*shadowToe;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.112,.061),.14*shadowToe*lineRun);
      diffuseColor.rgb*=vec3(weathered,weathered*.99,weathered*.965);`)
   }
  }
  mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);list.forEach(g=>g.dispose())
 }
 group.add(...await Promise.all([yardSurvey(height),coastalTransit(height)]));cube.dispose();return group
}
/** The imported service range also contains the old barrel roof, a solid
 * support block and part of its ribs. Preserve the podium, adjacent office
 * and the seaward handrail which shares the same metal primitive. */
export function removeOldSlipCover(body:T.Object3D){
 const range=body.children.find(o=>o.name.startsWith('Slipway'))
 if(!range)throw new Error('Missing slipway range in campus.glb')
 for(const mesh of [...range.children]){
  if(!(mesh instanceof T.Mesh))continue
  const key=mesh.material.name
  if(!['IOLR / facade','IOLR / panel','IOLR / metal'].includes(key))continue
  const g=mesh.geometry,idx=g.index,pos=g.getAttribute('position')
  const obsolete=(i:number)=>pos.getX(i)>=-46.1&&pos.getX(i)<-32.4&&pos.getZ(i)>.68&&
   pos.getZ(i)<8.5&&pos.getY(i)>(key==='IOLR / metal'?3.48:1.65)
  const kept:number[]=[]
  for(let i=0;i<idx.count;i+=3){
   const a=idx.getX(i),b=idx.getX(i+1),c=idx.getX(i+2)
   if(!obsolete(a)||!obsolete(b)||!obsolete(c))kept.push(a,b,c)
  }
  if(!kept.length){mesh.removeFromParent();g.dispose()}
  else if(kept.length<idx.count)g.setIndex(kept)
 }
}
/** The 2 m map trace ends in the old yard coordinates and crosses the new
 * slipway plinth. Retain the public path on the landward side of its last bend. */
export function trimSlipPath(terrain:T.Group){
 const angle=T.MathUtils.degToRad(38),c=Math.cos(angle),s=Math.sin(angle)
 for(const item of terrain.children){
  if(!(item instanceof T.Mesh))continue
  const g=item.geometry as T.BufferGeometry
  const widths=g.getAttribute('roadWidth')
  if(!widths||g.index)continue
  const pos=g.getAttribute('position'),keep:number[]=[]
  for(let i=0;i<pos.count;i+=3){
   if(widths.getX(i)===2){
    const x=(pos.getX(i)+pos.getX(i+1)+pos.getX(i+2))/3-9
    const z=(pos.getZ(i)+pos.getZ(i+1)+pos.getZ(i+2))/3-6
    const u=x*c+z*s,v=z*c-x*s
    if(u> -82.1&&u< -23&&v> -2&&v<23.6)continue
   }
   keep.push(i,i+1,i+2)
  }
  g.setIndex(keep)
 }
}
