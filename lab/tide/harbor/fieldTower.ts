import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import towerCoating from './field-tower.jpg'

export function removeOldTowerStem(body:T.Object3D){
 body.traverse(o=>{
  if(!(o instanceof T.Mesh)||o.material.name!=='IOLR / facade')return
  const g=o.geometry,idx=g.index,p=g.getAttribute('position')
  if(!idx)return
  const corner=(i:number)=>Math.abs(Math.abs(p.getX(i)-4)-1.125)<.004&&Math.abs(Math.abs(p.getZ(i)+1)-1.125)<.004&&(Math.abs(p.getY(i)-17.03)<.005||Math.abs(p.getY(i)-21.58)<.005)
  const keep:number[]=[]
  for(let i=0;i<idx.count;i+=3){
   const a=idx.getX(i),b=idx.getX(i+1),c=idx.getX(i+2)
   if(!(corner(a)&&corner(b)&&corner(c)))keep.push(a,b,c)
  }
  if(keep.length!==idx.count)g.setIndex(keep)
 })
}

export async function fieldTower(){
 const coating=await new T.TextureLoader().loadAsync(towerCoating)
 coating.colorSpace=T.SRGBColorSpace;coating.anisotropy=8
 const group=new T.Group()
 const corners=Array.from({length:8},(_,i)=>new T.Vector2(Math.cos(Math.PI/8+i*Math.PI/4),-Math.sin(Math.PI/8+i*Math.PI/4)))
 const plates:number[]=[],uv:number[]=[],edges:T.BufferGeometry[]=[],rods:T.BufferGeometry[]=[]
 const levels=[[21.60,1.36],[22.68,2.59],[24.55,2.59],[26.04,.86]]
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
  for(let band=0;band<3;band++){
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
 const stemMat=new T.MeshStandardMaterial({color:0xc7c8ba,roughness:.87,side:T.DoubleSide})
 for(let i=0;i<4;i++){
  const half=1.125,shape=new T.Shape()
  shape.moveTo(-half,0);shape.lineTo(half,0);shape.lineTo(half,4.55);shape.lineTo(-half,4.55);shape.closePath()
  const hole=new T.Path();hole.moveTo(0,2.68);hole.lineTo(-.153,2.47);hole.lineTo(0,2.26);hole.lineTo(.153,2.47);hole.closePath();shape.holes.push(hole)
  const geo=new T.ExtrudeGeometry(shape,{depth:.105,bevelEnabled:false,curveSegments:1})
  geo.translate(0,0,half-.105).rotateY(i*Math.PI/2).translate(4,17.03,-1)
  const wall=new T.Mesh(geo,stemMat);wall.castShadow=wall.receiveShadow=true;group.add(wall)
 }
 const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
 rod(rods,v(3.43,26.04,-1.2),v(3.43,28.24,-1.20),.023);rod(rods,v(3.43,28.24,-1.20),v(4.55,28.14,-1.16),.022)
 rod(rods,v(4.55,28.14,-1.16),v(4.55,27.54,-1.16),.022);rod(rods,v(4.74,26.01,-1.0),v(4.74,27.92,-.98),.021)
 rod(rods,v(3.15,27.33,-1.19),v(4.90,27.33,-1.15),.024);rod(rods,v(4.99,26.05,-.73),v(4.99,27.63,-.73),.017)
 put(rods,0x858683,.49,.64);return group
}
