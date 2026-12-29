import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import concrete from './campus-cast.jpg'
import towerCoating from './field-tower.jpg'

export function removeOldTowerStem(body:T.Object3D){
 body.traverse(o=>{
  if(!(o instanceof T.Mesh))return
  const panel=o.material.name==='IOLR / panel'||o.material.name==='IOLR / reveals'
  if(!panel&&o.material.name!=='IOLR / facade')return
  const g=o.geometry,idx=g.index,p=g.getAttribute('position')
  if(!idx)return
  // The old flat eight-sided shell protruded through the newer,
  // radiused plates, particularly on the upper shoulders of the radome.
  const corner=(i:number)=>panel
   ?p.getY(i)>21.54&&p.getY(i)<26.07&&Math.hypot(p.getX(i)-4,p.getZ(i)+1)<2.67
   :Math.abs(Math.abs(p.getX(i)-4)-1.125)<.004&&Math.abs(Math.abs(p.getZ(i)+1)-1.125)<.004&&(Math.abs(p.getY(i)-17.03)<.005||Math.abs(p.getY(i)-21.58)<.005)
  const keep:number[]=[]
  for(let i=0;i<idx.count;i+=3){
   const a=idx.getX(i),b=idx.getX(i+1),c=idx.getX(i+2)
   if(!(corner(a)&&corner(b)&&corner(c)))keep.push(a,b,c)
  }
  if(keep.length!==idx.count)g.setIndex(keep)
 })
}

export async function fieldTower(){
 const [coating,cast]=await Promise.all([towerCoating,concrete].map(url=>new T.TextureLoader().loadAsync(url)))
 cast.colorSpace=T.SRGBColorSpace;cast.wrapS=cast.wrapT=T.RepeatWrapping;cast.anisotropy=4
 coating.colorSpace=T.SRGBColorSpace;coating.anisotropy=8
 const group=new T.Group()
 const corners=Array.from({length:8},(_,i)=>new T.Vector2(Math.cos(Math.PI/8+i*Math.PI/4),-Math.sin(Math.PI/8+i*Math.PI/4)))
 const plates:number[]=[],uv:number[]=[],edges:T.BufferGeometry[]=[],rods:T.BufferGeometry[]=[]
 const levels=[[21.60,1.36],[22.68,2.59],[24.55,2.59],[25.80,1.59],[26.04,.86]]
 function rod(batch:T.BufferGeometry[],a:T.Vector3,b:T.Vector3,r:number){
  const delta=b.clone().sub(a),g=new T.CylinderGeometry(r,r,delta.length(),7)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize()))
  batch.push(g.translate(...a.clone().lerp(b,.5).toArray()))
 }
 function put(batch:T.BufferGeometry[],color:number,roughness:number,metalness:number){
  const mesh=new T.Mesh(mergeGeometries(batch),new T.MeshStandardMaterial({color,roughness,metalness}))
  mesh.castShadow=true;group.add(mesh);batch.forEach(g=>g.dispose())
 }
 for(let face=0;face<8;face++){
  const a=corners[face],b=corners[(face+1)%8],n=a.clone().add(b).normalize()
  for(let band=0;band<4;band++){
   const [y0,r0]=levels[band],[y1,r1]=levels[band+1]
   const corner=(u:number,v:number)=>{
    const point=a.clone().lerp(b,u),radius=T.MathUtils.lerp(r0,r1,v)
    return new T.Vector3(4+point.x*radius+n.x*.039,T.MathUtils.lerp(y0,y1,v),-1+point.y*radius+n.y*.039)
   }
   const shape:[number,number][]=[[.035,.036],[.965,.036],[.965,.964],[.035,.964]]
   for(const i of [0,1,2,0,2,3]){
    const [u,v]=shape[i];plates.push(...corner(u,v).toArray());uv.push((face+.03+.94*u)/8,.02+.96*v)
   }
   for(let i=0;i<4;i++)rod(edges,corner(...shape[i]),corner(...shape[(i+1)%4]),.013)
  }
 }
 const pg=new T.BufferGeometry();pg.setAttribute('position',new T.Float32BufferAttribute(plates,3));pg.setAttribute('uv',new T.Float32BufferAttribute(uv,2));pg.computeVertexNormals()
 const panels=new T.Mesh(pg,new T.MeshStandardMaterial({map:coating,roughness:.63,color:0xf5f1e8,metalness:.035,side:T.DoubleSide}))
 panels.castShadow=panels.receiveShadow=true;group.add(panels);put(edges,0xb7b8b0,.69,.09)

 // The observed diamond openings have depth and belong to adjacent planes.
 const stemMat=new T.MeshStandardMaterial({color:0xece8d9,map:cast,roughness:.87,side:T.DoubleSide})
 stemMat.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
   vec3 loc=cameraPosition-vViewPosition*mat3(viewMatrix)-vec3(4.,17.03,-1.);
   float run=abs(loc.x)>abs(loc.z)?loc.z:loc.x;
   vec3 sampleStone=texture2D(map,vec2(run*.408,loc.y*.399)).rgb;
   float crown=smoothstep(3.1,4.58,loc.y);
   float foot=1.-smoothstep(.07,.58,loc.y+.16*(sampleStone.g-.27));
   float joint=1.-smoothstep(.004,.041,abs(fract(loc.y/1.51+.5)-.50));
   diffuseColor.rgb*=.28+sampleStone*.79;
   diffuseColor.rgb*=1.-.26*crown-.34*foot-.16*joint;`)
 }
 const stems:T.BufferGeometry[]=[]

 for(let i=0;i<4;i++){
  const half=1.125,shape=new T.Shape()
  shape.moveTo(-half,0);shape.lineTo(half,0);shape.lineTo(half,4.55);shape.lineTo(-half,4.55);shape.closePath()
  const hole=new T.Path();hole.moveTo(0,2.68);hole.lineTo(-.153,2.47);hole.lineTo(0,2.26);hole.lineTo(.153,2.47);hole.closePath();shape.holes.push(hole)
  const geo=new T.ExtrudeGeometry(shape,{depth:.105,bevelEnabled:false,curveSegments:1})
  geo.translate(0,0,half-.105).rotateY(i*Math.PI/2).translate(4,17.03,-1)
  stems.push(geo)
 }
 const wall=new T.Mesh(mergeGeometries(stems),stemMat);wall.castShadow=wall.receiveShadow=true;group.add(wall)
 stems.forEach(g=>g.dispose())
 const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
 // Diamond openings and offsets survive as part of the support. Keep
 // the weatherproof access hatch on the landward, sheltered side.
 const tray=(x:number,y:number,z:number,w:number,h:number,d:number)=>rods.push(new T.BoxGeometry(w,h,d).translate(x,y,z))
 tray(4,17.214,-1,2.48,.29,2.48)
 tray(4,17.39,-1,2.53,.063,2.53)
 tray(4,21.49,-1,2.325,.105,2.325)
 tray(2.856,18.33,-1,.068,1.82,.93)
 tray(2.812,19.29,-1,.21,.075,1.07)
 for(const z of [-1.84,-1.71]){
  rod(rods,v(2.811,17.41,z),v(2.811,21.47,z),.032)
  for(const y of [17.7,18.81,20.04,21.23])tray(2.855,y,z,.185,.066,.119)
 }
 for(let j=0;j<4;j++)tray(2.808,18.728+j*.075,-1.011,.045,.026,.68)
 for(const [x,z] of [[3.43,-1.2],[4.74,-1.0],[4.99,-.73]]){
  tray(x,26.07,z,.172,.113,.189)
  for(const y of [26.28,27.26])rod(rods,v(x,y,z),v(x,y+.091,z),.052)
 }
 rod(rods,v(3.43,26.04,-1.2),v(3.43,28.24,-1.20),.023);rod(rods,v(3.43,28.24,-1.20),v(4.55,28.14,-1.16),.022)
 rod(rods,v(4.55,28.14,-1.16),v(4.55,27.54,-1.16),.022);rod(rods,v(4.74,26.01,-1.0),v(4.74,27.92,-.98),.021)
 rod(rods,v(3.15,27.33,-1.19),v(4.90,27.33,-1.15),.024);rod(rods,v(4.99,26.05,-.73),v(4.99,27.63,-.73),.017)
 put(rods,0x858683,.49,.64);return group
}
