import * as T from 'three'

/** Open the light court between the two independently surveyed roofs, in metres. */
export function cutRegisteredAtrium(object:T.Object3D){
 clipOpening(object,new T.Box3(new T.Vector3(-65,10.40,-10.38),new T.Vector3(-5.25,23.0,-4.0)),'atriumCut')
}
/** The lower entrance gallery is also open between the two landward returns in 026/031.
 * Its cut starts above the independent single-storey service roof, which remains physically intact. */
export function cutLandwardGallery(object:T.Object3D){
 clipOpening(object,new T.Box3(new T.Vector3(-32,5.12,-8.56),new T.Vector3(-21.52,15.42,.20)),'entranceCut')
}
// A cut into the low service block only. The adjacent approach and doorway
// do not intersect this range. The glazing is built in facadeStudyEntrance.
export function cutServiceLights(object:T.Object3D){
 const recess=new T.Box3(new T.Vector3(-33.72,3.73,-5.64),new T.Vector3(-33.14,4.40,-.16))
 object.traverse(m=>{
  if(m instanceof T.Mesh&&m.material.name==='IOLR / spandrel')clipOpening(m,recess,'serviceCut')
 })
}
// The original oblique bay and its backing crossed the new entrance.
// Cut just this one wing, before the occupied rooms are added.
export function openWorkrooms(wing:T.Object3D){
 clipOpening(wing,new T.Box3(new T.Vector3(-28.15,2.328,-14.717),new T.Vector3(-23.96,4.368,-6.859)),'sampleRoomCut')
 clipOpening(wing,new T.Box3(new T.Vector3(-28.15,4.354,-10.02),new T.Vector3(-24.61,5.247,-6.875)),'entranceHeadCut')
}
function clipOpening(object:T.Object3D,bounds:T.Box3,mark:string){
 const planes=[[-1,0,0,bounds.max.x],[1,0,0,-bounds.min.x],[0,-1,0,bounds.max.y],[0,1,0,-bounds.min.y],[0,0,-1,bounds.max.z],[0,0,1,-bounds.min.z]]
 cutSiteVolume(object,bounds,planes,mark)
}

export function cutSiteVolume(object:T.Object3D,bounds:T.Box3,planes:number[][],mark:string){
 object.updateWorldMatrix(true,true)
 object.traverse(mesh=>{
  if(!(mesh instanceof T.Mesh)||mesh instanceof T.InstancedMesh||mesh.userData[mark]||
    /palm|littoral/i.test(mesh.name))return
  const g=mesh.geometry
  if(!g.boundingBox)g.computeBoundingBox()
  if(!g.boundingBox.clone().applyMatrix4(mesh.matrixWorld).intersectsBox(bounds))return
  mesh.userData[mark]=true
  const keys=Object.keys(g.attributes),attrs=keys.map(k=>g.getAttribute(k)),step=attrs.reduce((v,a)=>v+a.itemSize,0)
  // Reuse one source triangle and one distance vector. Only an actual
  // intersection needs new attribute rows. Interpolate in double precision
  // and retain the original plane order, winding and submaterial offsets.
  const world=new T.Vector3()
  const triangle=[new Array<number>(3+step),new Array<number>(3+step),new Array<number>(3+step)]
  const distances:number[]=[]
  const values:number[]=[]
  const result=new T.BufferGeometry()
  const emit=(row:number[])=>{
   for(let j=3;j<row.length;j++)values.push(row[j])
  }
  const push=(polygon:number[][])=>{
   for(let i=1;i<polygon.length-1;i++){
    emit(polygon[0]);emit(polygon[i]);emit(polygon[i+1])
   }
  }
  const idx=g.index,groups=g.groups.length?g.groups:[{start:0,count:idx?.count??g.attributes.position.count,materialIndex:0}]
  for(const group of groups){
   const offset=values.length/step
   for(let i=group.start;i<group.start+group.count;i+=3){
    for(let j=0;j<3;j++){
     const k=idx?.getX(i+j)??i+j,v=triangle[j]
     world.fromBufferAttribute(g.attributes.position,k).applyMatrix4(mesh.matrixWorld)
     v[0]=world.x;v[1]=world.y;v[2]=world.z
     let at=3
     for(let a=0;a<attrs.length;a++){
      const source=attrs[a]
      for(let c=0;c<source.itemSize;c++)v[at++]=source.getComponent(k,c)
     }
    }
    let poly=triangle
    for(const p of planes){
     const d=distances
     let count=0
     for(let j=0;j<poly.length;j++){
      const v=poly[j]
      d[j]=v[0]*p[0]+v[1]*p[1]+v[2]*p[2]+p[3]
      if(d[j]<0)count++
     }
     if(count===poly.length){push(poly);break}
     if(count===0)continue
     const inside:number[][]=[],outside:number[][]=[]
     for(let j=0;j<poly.length;j++){
      const k=(j+1)%poly.length,a=poly[j],b=poly[k],first=d[j]>=0,second=d[k]>=0
      ;(first?inside:outside).push(a)
      if(first===second)continue
      const t=d[j]/(d[j]-d[k]),split=a.map((v,l)=>v+(b[l]-v)*t)
      inside.push(split);outside.push(split)
     }
     push(outside);poly=inside
    }
   }
   if(Array.isArray(mesh.material))result.addGroup(offset,values.length/step-offset,group.materialIndex)
  }
  let cursor=0
  const count=values.length/step
  for(let a=0;a<attrs.length;a++){
   const size=attrs[a].itemSize,out=new Float32Array(count*size)
   for(let i=0;i<count;i++)for(let j=0;j<size;j++)out[i*size+j]=values[i*step+cursor+j]
   result.setAttribute(keys[a],new T.BufferAttribute(out,size));cursor+=size
  }
  if(!count){mesh.visible=false;return}
  result.computeBoundingBox();result.computeBoundingSphere();mesh.geometry=result;g.dispose()
 })
}
