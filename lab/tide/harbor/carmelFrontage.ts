import * as T from 'three'
import {exclusion} from './landscapeCarmel'
import {Panel,type HouseDetails} from './carmelDetails'
import type {Elevation} from './carmelElevations'
import type {RidgePlants} from './ridgePlants'
import {gardenRandom} from './gardenSprigs'

// Obstacles use the actual parking selection (different on touch screens)
// and the same road/rail corridor raster as the planted district. Geometry
// and parking instances are both still in terrain coordinates at this point.
export function occupiedFrontage(growth?:T.Group){
 const reserved=exclusion()
 const cells=new Set<number>()
 const matrix=new T.Matrix4(),box=new T.Box3()
 growth?.traverse(node=>{
  if(!(node instanceof T.InstancedMesh)||!node.name.startsWith('Haifa / parked '))return
  if(!node.geometry.boundingBox)node.geometry.computeBoundingBox()
  for(let i=0;i<node.count;i++){
   node.getMatrixAt(i,matrix)
   box.copy(node.geometry.boundingBox!).applyMatrix4(matrix).expandByScalar(.44)
   for(let x=Math.floor(box.min.x*2);x<=Math.floor(box.max.x*2);x++)
   for(let z=Math.floor(box.min.z*2);z<=Math.floor(box.max.z*2);z++)cells.add(32768*x+z)
  }
 })
 return (x:number,z:number)=>reserved(x,z)>=2||cells.has(32768*Math.floor(x*2)+Math.floor(z*2))
}

export function accessClear(e:Elevation,occupied:ReturnType<typeof occupiedFrontage>,center:number,w:number,d:number){
 const across=Math.ceil(w/.43),out=Math.ceil(d/.43)
 for(let j=0;j<=out;j++)for(let i=0;i<=across;i++){
  const u=center+(i/across-.5)*w,v=j*d/out
  if(occupied(e.x+e.tx*u+e.nx*v,e.z+e.tz*u+e.nz*v))return false
 }
 return true
}

/** Small, broken planted strips behind the kerb. Keep a broad landing
 * in front of the door and let steep exposed slopes remain bare. */
export function gardenEdge(parts:HouseDetails,e:Elevation,ground:(x:number,z:number)=>number,
 occupied:ReturnType<typeof occupiedFrontage>,plants:RidgePlants,door:number){
 const {x,z,tx,tz,nx,nz,length,unit,seed}=e
 const angle=Math.atan2(tz,tx)
 const random=gardenRandom(19*unit+seed)
 const tone=new T.Color()
 for(let u=2.03+random()*1.83;u<length-1.84;u+=3.76+random()*1.4){
  if(Math.abs(u-door)<3.68||random()<.27||!accessClear(e,occupied,u,3.65,2.6))continue
  const v=1.46+.24*random(),X=x+u*tx+nx*v,Z=z+u*tz+nz*v
  const y=ground(X,Z)
  const a=ground(X-1.65*tx,Z-1.65*tz),b=ground(X+1.65*tx,Z+1.65*tz)
  if(Math.abs(a-b)>.93||Math.abs((a+b)*.5-y)>.28)continue
  const curb=random()<.53,h=.84+.91*random()
  if(curb){
   const C=X+.60*nx,D=Z+.60*nz,bottom=Math.min(a,b,ground(C,D))-.26
   const top=Math.max(a,b,ground(C,D))+.31
   parts.box(C,(top+bottom)*.5,D,3.51,top-bottom,.18,angle,0xab9c86,Panel.box)
   parts.box(C,top+.041,D,3.62,.092,.26,angle,0xd2c9b3,Panel.cornice)
  }
  for(let k=-1;k<=1;k++){
   const d=k*.92+.35*(random()-.5),xx=X+tx*d,zz=Z+tz*d
   const tree=k===0&&random()>.75
   tone.setRGB(.86+.34*random(),1.02+.42*random(),.69+.31*random())
   const height=tree?2.61+h:h*(.84+.38*random())
   plants.add(xx,zz,ground(xx,zz),height,tree?1.68:1.74,tree?0:4+Math.floor(random()*4),random()*6.28,tone,.11)
  }
 }
}

/** A short landing, risers and retaining walls beside the stair tower.
 * Skip steep embankments and already occupied entrances. */
export function stoop(parts:HouseDetails,e:Elevation,ground:(x:number,z:number)=>number,
 occupied:ReturnType<typeof occupiedFrontage>,u:number,depth:number){
 const {x,z,tx,tz,nx,nz}=e
 const width=3.48,out=depth+1.26
 if(!accessClear(e,occupied,u,width+.35,out+.23))return
 const grade=(a:number,v:number)=>ground(x+tx*(u+a)+nx*v,z+tz*(u+a)+nz*v)
 let low=Infinity,high=-Infinity
 for(const a of [-width*.5,-.95,0,.95,width*.5])for(const v of [depth,depth+.61,out]){
  const y=grade(a,v)
  low=Math.min(low,y);high=Math.max(high,y)
 }
 if(high-low>.72)return
 const at=Math.max(high+.13,grade(0,out)+.40)
 const angle=Math.atan2(tz,tx),base=low-.18
 const box=(a:number,v:number,w:number,h:number,d:number,color:number,style:number=Panel.masonry)=>{
  if(h<=base)return
  parts.box(x+tx*(u+a)+nx*v,(base+h)*.5,z+tz*(u+a)+nz*v,w,h-base,d,angle,color,style)
 }
 // Retaining cheek walls are kept outside the clear width of the stairs.
 for(const sign of [-1,1]){
  box(sign*1.49,depth+.56,.48,at+.39,1.37,0xb7ab97,Panel.box)
  parts.box(x+tx*(u+sign*1.49)+nx*(depth+.56),at+.425,z+tz*(u+sign*1.49)+nz*(depth+.56),
   .56,.083,1.43,angle,0xd6cdbb,Panel.cornice)
 }
 const count=Math.min(5,Math.ceil((at-grade(0,out))/.16)),run=(out-depth-.47)/count
 box(0,depth+.207,2.53,at,.537,0xbeb5a4)
 for(let i=0;i<count;i++){
  const h=T.MathUtils.lerp(at,grade(0,out),(.77+i)/count)
  box(0,depth+.47+run*(i+.5),2.49,h,run+.006,i%2===0?0xc1bbaa:0xb5ad9b)
 }
 return at
}
