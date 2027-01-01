import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const start=4.6,end=25.2
const shellOffset=(x:number,z:number)=>{
 const u=Math.max(0,(x-start)/(end-start)),v=T.MathUtils.clamp((z+11.95)/21.95,-.10,1.10)
 return [u*(-9.2-2.7*v),u*(-5.05-3.95*v)]
}
const ringY=[[-.8,7],[1.4,7],[1.52,6.82],[3.8,6.82],[3.8,7.12],[4.23,7.12]]
export function surveyedPoint(p:T.Vector3){
 const {x,y,z}=p
 if(x<=start||z< -30||z>23)return p
 // Keep the single radome and its slender support at the surveyed point.
 if(y>=16.96&&y<27.8&&x<6.8&&Math.abs(z+1)<2.85)return p
 // The cylindrical base retains a circular section; its new centre lies beneath the shortened deck.
 if(y<4.24&&ringY.some(([height,radius])=>Math.abs(y-height)<.008&&Math.abs(Math.hypot(x-14,z-2)-radius)<.012)){
  const [dx,dz]=shellOffset(14,2)
  return p.set(14+dx+(x-14)*.85,y,2+dz+(z-2)*.85)
 }
 // Preserve the full thickness of each narrow concrete pile and translate it vertically as a unit.
 if(y<5.86&&Math.abs(x-22)<.66){
  for(const zz of [-6,7.7]){
   const stem=Math.abs(Math.abs(x-22)-.55)<.009&&Math.abs(Math.abs(z-zz)-.66)<.009&&(Math.abs(y-.10)<.009||Math.abs(y-5.82)<.009)
   const foot=Math.abs(Math.abs(x-22)-.62)<.009&&Math.abs(Math.abs(z-zz)-.73)<.009&&(Math.abs(y+.27)<.009||Math.abs(y-1.12)<.009)
   if(stem||foot){const [dx,dz]=shellOffset(22,zz);return p.set(x+dx,y,z+dz)}
  }
 }
 const [dx,dz]=shellOffset(x,z)
 return p.set(x+dx,y,z+dz)
}
// Long coping, fascia and floor panels span the hinge. Add the hinge vertices before
// moving the end, so that continuous slabs meet their individually framed window bays.
function splitHinge(g:T.BufferGeometry,m:T.Matrix4){
 if(!g.boundingBox)g.computeBoundingBox()
 const bbox=g.boundingBox!.clone().applyMatrix4(m)
 if(bbox.min.x>=start||bbox.max.x<=start)return g
 const names=Object.keys(g.attributes)
 const attrs=names.map(k=>g.getAttribute(k)),stride=attrs.reduce((n,a)=>n+a.itemSize,0)
 const values:number[]=[],result=new T.BufferGeometry(),indices=g.index
 const groups=g.groups.length?g.groups:[{start:0,count:indices?.count??g.getAttribute('position').count,materialIndex:0}]
 const v=new T.Vector3()
 const triangle=Array.from({length:3},()=>new Array<number>(1+stride))
 const emit=(point:number[])=>{for(let n=1;n<=stride;n++)values.push(point[n])}
 const put=(poly:number[][])=>{
  for(let j=1;j<poly.length-1;j++){emit(poly[0]);emit(poly[j]);emit(poly[j+1])}
 }
 for(const group of groups){
  const offset=values.length/stride
  for(let i=group.start;i<group.start+group.count;i+=3){
   let low=Infinity,high=-Infinity
   for(let j=0;j<3;j++){
    const k=indices?.getX(i+j)??i+j,row=triangle[j]
    const x=v.fromBufferAttribute(g.getAttribute('position'),k).applyMatrix4(m).x
    low=Math.min(low,x);high=Math.max(high,x)
    row[0]=x
    let at=1
    for(let a=0;a<attrs.length;a++){
     const source=attrs[a]
     for(let c=0;c<source.itemSize;c++)row[at++]=source.getComponent(k,c)
    }
   }
   if(high<=start||low>=start){put(triangle);continue}
   const a:number[][]=[],b:number[][]=[]
   for(let j=0;j<3;j++){
    const x=triangle[j],y=triangle[(j+1)%3]
    if(x[0]<=start)a.push(x)
    if(x[0]>=start)b.push(x)
    if((x[0]-start)*(y[0]-start)>=0)continue
    const t=(start-x[0])/(y[0]-x[0]),q=x.map((n,k)=>n+t*(y[k]-n))
    a.push(q);b.push(q)
   }
   put(a);put(b)
  }
  if(g.groups.length)result.addGroup(offset,values.length/stride-offset,group.materialIndex)
 }
 let ptr=0
 for(let i=0;i<attrs.length;i++){
  const size=attrs[i].itemSize,count=values.length/stride,buf=new Float32Array(count*size)
  for(let v=0;v<count;v++)for(let j=0;j<size;j++)buf[v*size+j]=values[v*stride+ptr+j]
  result.setAttribute(names[i],new T.BufferAttribute(buf,size));ptr+=size
 }
 return result
}
function changePositions(original:T.BufferGeometry,m:T.Matrix4){
 const g=splitHinge(original,m),inverse=m.clone().invert(),p=new T.Vector3(),positions=g.getAttribute('position')
 let changed=false
 for(let i=0;i<positions.count;i++){
  p.fromBufferAttribute(positions,i).applyMatrix4(m)
  const x=p.x,z=p.z
  surveyedPoint(p)
  if(p.x===x&&p.z===z)continue
  p.applyMatrix4(inverse);positions.setXYZ(i,p.x,p.y,p.z);changed=true
 }
 if(changed){positions.needsUpdate=true;g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere()}
 if(g!==original)original.dispose()
 return {g,changed}
}
/** Refine the unsupported end of the main wing against the oblique roof. The camera frame, tower,
 * light court, rest of campus and signed facade's landward end retain their site coordinates. */
export function registerSeawardWing(root:T.Object3D){
 if(root.userData.seawardSurvey)return
 root.userData.seawardSurvey=true
 root.updateWorldMatrix(true,true)
 const instanced:T.InstancedMesh[]=[]
 root.traverse(o=>{
  if(!(o instanceof T.Mesh)||!o.visible)return
  // Replaced by solid lettering outside the registered parapet face.
  if(o.material.name==='IOLR / letter'||o.material.name==='IOLR / placard'){o.visible=false;return}
  for(let p:T.Object3D|null=o;p;p=p.parent)if(/littoral|palm|reef|shore/i.test(p.name))return
  if(o instanceof T.InstancedMesh){instanced.push(o);return}
  o.geometry=changePositions(o.geometry,o.matrixWorld).g
 })
 for(const mesh of instanced){
  const parent=mesh.parent;if(!parent)continue
  const parts:T.BufferGeometry[]=[],local=new T.Matrix4()
  let changed=false
  for(let i=0;i<mesh.count;i++){
   mesh.getMatrixAt(i,local)
   const g=mesh.geometry.clone().applyMatrix4(local)
   const mapped=changePositions(g,mesh.matrixWorld)
   changed ||= mapped.changed
   // The pieces cut by the hinge already carry their independent triangle vertices.
   parts.push(mapped.g.index?mapped.g.toNonIndexed():mapped.g)
   if(mapped.g.index)mapped.g.dispose()
  }
  if(changed){
   const merged=new T.Mesh(mergeGeometries(parts)!,mesh.material)
   merged.name=mesh.name;merged.matrix.copy(mesh.matrix);merged.matrix.decompose(merged.position,merged.quaternion,merged.scale)
   merged.castShadow=mesh.castShadow;merged.receiveShadow=mesh.receiveShadow
   parent.add(merged);mesh.removeFromParent();mesh.dispose();mesh.geometry.dispose()
  }
  for(const g of parts)g.dispose()
 }
}
