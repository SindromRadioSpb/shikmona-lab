import * as T from 'three'

/** Spatial cells for everything static and heavy, built once after loading.
 *
 * A hedge bed, a shingle bank or the whole terrain used to be one draw with
 * one bounding sphere, so the camera, both mirrors and the shadow windows
 * transformed all of it whenever a corner was in view. Each such object is
 * split along its longest axis into compact cells with their own bounds.
 * Vertex buffers, materials and shader programs are shared with the source.
 *
 * The source object stays in the scene under its name, with its transform and
 * visibility, but on a layer that no camera draws. Code that hides or moves it
 * keeps working because the cells are its children. Anything that rewrites
 * instances at run time must use DynamicDrawUsage and is left alone. */

const parked=31
type Cell={mesh:T.Mesh,centre:T.Vector3,radius:number,piece:number,mask:number,source:T.Mesh}

/** Recursive median split until a cell is light or small enough. */
export function splitCells(points:Float32Array,cost:number,limit:number,span:number){
 const out:Uint32Array[]=[],count=points.length/3
 const order=Uint32Array.from({length:count},(_,i)=>i)
 const walk=(ids:Uint32Array)=>{
  if(!ids.length)return
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
  for(const i of ids)for(let a=0;a<3;a++){const v=points[i*3+a];if(v<lo[a])lo[a]=v;if(v>hi[a])hi[a]=v}
  const size=hi.map((v,a)=>v-lo[a]),axis=size.indexOf(Math.max(...size))
  if(ids.length<2||ids.length*cost<=limit||size[axis]<span){out.push(ids);return}
  ids.sort((a,b)=>points[a*3+axis]-points[b*3+axis])
  const half=ids.length>>1
  walk(ids.slice(0,half));walk(ids.slice(half))
 }
 walk(order);return out
}

const triangles=(g:T.BufferGeometry)=>(g.index?g.index.count:g.getAttribute('position')?.count??0)/3
// Every extra draw costs the processor about as much as 6000 triangles cost the
// card, so cells stay coarse: measured best at 40-60 thousand triangles.
const heavy=70000,light=45000

function eligible(o:T.Object3D):o is T.Mesh{
 if(!(o instanceof T.Mesh)||o instanceof T.SkinnedMesh||Array.isArray(o.material)||o.onBeforeRender!==T.Object3D.prototype.onBeforeRender)return false
 const g=o.geometry as T.BufferGeometry
 if(!o.frustumCulled||!g.getAttribute('position')||g.drawRange.count!==Infinity||g.drawRange.start||g.morphAttributes.position||o.children.length)return false
 if(g instanceof T.IcosahedronGeometry&&o instanceof T.InstancedMesh)return false // graded by shoreDetail
 if(o instanceof T.InstancedMesh)return o.instanceMatrix.usage===T.StaticDrawUsage&&!o.morphTexture&&o.count>1&&triangles(g)*o.count>heavy
 return triangles(g)>heavy*2&&o.material.side!==undefined&&!o.material.transparent
}

/** three.js picks a program per material, not per draw. A material shared by an
 * instanced and a plain mesh is looked up twice in every frame and pass, which
 * costs more than drawing it. Give each combination its own view of the same
 * material: every property is still read from the original, so weather and
 * animation that change the original reach all of them. */
export function settlePrograms(scene:T.Scene){
 const views=new Map<T.Material,Map<string,T.Material>>(),made:T.Material[]=[]
 scene.traverse(o=>{
  if(!(o instanceof T.Mesh)||Array.isArray(o.material))return
  const m=o.material as T.Material,g=o.geometry as T.BufferGeometry,c=g.getAttribute('color')
  const key=[o instanceof T.InstancedMesh,o instanceof T.InstancedMesh&&!!o.instanceColor,o instanceof T.SkinnedMesh,
   m.vertexColors&&c?.itemSize===4,!!g.getAttribute('tangent'),!!g.morphAttributes.position].join()
  let known=views.get(m);if(!known)views.set(m,known=new Map([[key,m]]))
  let view=known.get(key)
  if(!view){
   view=Object.create(m,{uuid:{value:T.MathUtils.generateUUID()},id:{value:-1-made.length},_listeners:{value:undefined,writable:true}}) as T.Material
   known.set(key,view);made.push(view)
  }
  if(view!==m)o.material=view
 })
 return ()=>{for(const m of made)m.dispose()}
}

export function sceneCells(scene:T.Scene){
 const release=settlePrograms(scene)
 const cells:Cell[]=[],made:T.BufferGeometry[]=[],found:T.Mesh[]=[]
 const matrix=new T.Matrix4(),p=new T.Vector3(),colour=new T.Color(),sphere=new T.Sphere()
 scene.updateMatrixWorld()
 scene.traverse(o=>{if(eligible(o))found.push(o)})
 for(const source of found){
  const g=source.geometry as T.BufferGeometry,parts:T.Mesh[]=[]
  if(!g.boundingSphere)g.computeBoundingSphere()
  let piece=Infinity
  if(source instanceof T.InstancedMesh){
   const points=new Float32Array(source.count*3);piece=0
   for(let i=0;i<source.count;i++){
    source.getMatrixAt(i,matrix);p.copy(g.boundingSphere!.center).applyMatrix4(matrix).toArray(points,i*3)
    piece=Math.max(piece,g.boundingSphere!.radius*matrix.getMaxScaleOnAxis())
   }
   const own=Object.entries(g.attributes).filter(([,a])=>a instanceof T.InstancedBufferAttribute)
   const groups=splitCells(points,triangles(g),light,piece*1.2)
   if(groups.length<2)continue
   for(const ids of groups){
    let geometry=g
    if(own.length){
     geometry=new T.BufferGeometry();geometry.setIndex(g.index);geometry.boundingSphere=g.boundingSphere;geometry.boundingBox=g.boundingBox
     for(const [name,a] of Object.entries(g.attributes)){
      if(!(a instanceof T.InstancedBufferAttribute)){geometry.setAttribute(name,a);continue}
      const array=new (a.array.constructor as Float32ArrayConstructor)(ids.length*a.itemSize)
      ids.forEach((i,k)=>{for(let c=0;c<a.itemSize;c++)array[k*a.itemSize+c]=a.array[i*a.itemSize+c]})
      geometry.setAttribute(name,new T.InstancedBufferAttribute(array,a.itemSize,a.normalized,a.meshPerAttribute))
     }
     made.push(geometry)
    }
    const mesh=new T.InstancedMesh(geometry,source.material,ids.length)
    ids.forEach((i,k)=>{source.getMatrixAt(i,matrix);mesh.setMatrixAt(k,matrix);if(source.instanceColor){source.getColorAt(i,colour);mesh.setColorAt(k,colour)}})
    mesh.computeBoundingSphere();parts.push(mesh)
   }
  }else{
   const index=g.index,position=g.getAttribute('position'),n=triangles(g),points=new Float32Array(n*3)
   const at=(k:number)=>index?index.getX(k):k
   for(let t=0;t<n;t++)for(let c=0;c<3;c++){
    const v=at(t*3+c);points[t*3]+=position.getX(v)/3;points[t*3+1]+=position.getY(v)/3;points[t*3+2]+=position.getZ(v)/3
   }
   for(const ids of splitCells(points,1,light*.8,.5)){
    const geometry=new T.BufferGeometry()
    for(const [name,a] of Object.entries(g.attributes))geometry.setAttribute(name,a)
    const array=position.count>65535?new Uint32Array(ids.length*3):new Uint16Array(ids.length*3)
    // Keep the exporter's triangle order, it is tuned for the vertex cache.
    ids.sort();const box=new T.Box3()
    ids.forEach((t,k)=>{for(let c=0;c<3;c++){const v=at(t*3+c);array[k*3+c]=v;box.expandByPoint(p.fromBufferAttribute(position,v))}})
    geometry.setIndex(new T.BufferAttribute(array,1))
    geometry.boundingBox=box;geometry.boundingSphere=box.getBoundingSphere(new T.Sphere())
    made.push(geometry);parts.push(new T.Mesh(geometry,source.material))
   }
   if(parts.length<2)continue
  }
  for(const mesh of parts){
   mesh.name=source.name;mesh.castShadow=source.castShadow;mesh.receiveShadow=source.receiveShadow;mesh.renderOrder=source.renderOrder
   mesh.customDepthMaterial=source.customDepthMaterial;mesh.userData.cell=true
   mesh.layers.mask=source.layers.mask;mesh.matrixAutoUpdate=false
   source.add(mesh);mesh.updateMatrixWorld(true)
   sphere.copy(mesh instanceof T.InstancedMesh?mesh.boundingSphere!:mesh.geometry.boundingSphere!).applyMatrix4(mesh.matrixWorld)
   cells.push({mesh,centre:sphere.center.clone(),radius:sphere.radius,piece:piece*source.matrixWorld.getMaxScaleOnAxis(),mask:source.layers.mask,source})
  }
  source.layers.set(parked)
 }
 return {
  cells,
  /** Drop cells whose largest member is below a pixel, and keep low clutter
   * out of the mirrors: what cannot rise above the waterline from here does
   * not change a reflection, but used to cost a second full pass. */
  update(camera:T.PerspectiveCamera,height:number){
   const focal=height*camera.projectionMatrix.elements[5]*.5
   for(const c of cells){
    const distance=Math.max(.01,camera.position.distanceTo(c.centre)-c.radius)
    c.mesh.visible=2*c.piece*focal/distance>.7
    if(c.mask&1){
     const small=c.piece*focal/distance<7,low=c.centre.y+c.radius<3.2&&distance>30&&c.piece<4
     c.mesh.layers.mask=small||low?8:c.mask
    }
   }
  },
  dispose(){for(const g of made)g.dispose();release()}
 }
}
