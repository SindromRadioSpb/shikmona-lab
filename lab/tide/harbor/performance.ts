import * as T from 'three'

// Stay below the floating-point camera pass limit while adapting DPR.
// Crossing it would switch colour response each time pacing changes.
export function sceneRatio(width:number,height:number,quality:number,compact:boolean){
 const budget=compact?1850000:4180000
 return Math.min(quality,Math.sqrt(budget/Math.max(1,width*height)))
}

/** Phase-locked frame deadlines avoid falling from 60 to 48 FPS on 144 Hz
 * displays, or 60 to 30 when a 60 Hz tick arrives slightly early. */
export class FramePacer{
 private next=0
 private frames=0
 private milliseconds=0
 private recovery=0
 private readonly interval:number
 private readonly maximum:number
 quality:number
 constructor(mobile:boolean,dpr:number){
  this.interval=1000/(mobile?30:60)
  this.quality=this.maximum=Math.min(dpr,mobile?1.35:1.65)
 }
 due(now:number,urgent:boolean){
  if(!urgent&&now+.8<this.next)return false
  if(now+.8>=this.next)this.next=(now-this.next>=this.interval?now:this.next)+this.interval
  return true
 }
 reset(){this.frames=this.milliseconds=this.next=this.recovery=0}
 /** Only continuous paints are samples. Avoid resizing for a single stall
  * during shader compilation, and restore resolution slowly after recovery. */
 sample(elapsed:number){
  if(elapsed<=0||elapsed>500){this.reset();return}
  // One-off readbacks and shader stalls should not reduce ongoing resolution.
  this.frames++;this.milliseconds+=Math.min(elapsed,this.interval*4)
  if(this.milliseconds<1250||this.frames<8)return
  const ms=this.milliseconds/this.frames
  this.milliseconds=this.frames=0
  const floor=Math.min(this.maximum,.85)
  this.recovery=ms<=this.interval*1.05?this.recovery+1:0
  if(ms>this.interval*1.24)this.quality=Math.max(floor,this.quality-.15)
  if(this.recovery>=6){this.quality=Math.min(this.maximum,this.quality+.10);this.recovery=0}
  return Math.round(1000/ms)
 }
}

/** Water normally renders the entire scene a second time on every frame.
 * Cache only the planar mirror, never the animated water surface itself.
 * The planar projection reuses the last reflected image for small inland and beach
 * translations. Always refresh when turning, zooming or changing sky. */
export function cacheMirror(water:T.Mesh,ground?:(x:number,z:number)=>number){
 const only=ground&&reflectedOnly(ground)
 const render=water.onBeforeRender
 let updated=-Infinity,sky:T.Scene['background'],lastCamera:T.Camera|undefined
 const view=new T.Matrix4(),projection=new T.Matrix4()
 water.renderOrder=1 // opaque shell and ledges can reject hidden fragments first
 // Inland the sea is usually drawn but entirely behind the coast. Ask the
 // card whether any sample of it survived and, while none does, keep the old
 // mirror. The answer arrives a frame or two late, when a first sliver shows.
 let hidden=false,asked:WebGLQuery|undefined,open=false,seenBy:T.Camera|undefined
 water.onAfterRender=renderer=>{
  if(!open)return
  const g=renderer.getContext() as WebGL2RenderingContext
  g.endQuery(g.ANY_SAMPLES_PASSED);open=false
 }
 const ask=(renderer:T.WebGLRenderer,camera:T.Camera)=>{
  if(!ground)return
  const g=renderer.getContext() as WebGL2RenderingContext
  if(camera!==seenBy){hidden=false;seenBy=camera;if(asked){g.deleteQuery(asked);asked=undefined}}
  if(asked){
   if(!g.getQueryParameter(asked,g.QUERY_RESULT_AVAILABLE))return
   hidden=!g.getQueryParameter(asked,g.QUERY_RESULT)
  }else asked=g.createQuery()??undefined
  if(asked){g.beginQuery(g.ANY_SAMPLES_PASSED,asked);open=true}
 }
 water.onBeforeRender=function(renderer,scene,camera,...rest){
  if(!hidden||camera!==seenBy)reflect.call(this,renderer,scene,camera,...rest)
  ask(renderer,camera)
 }
 const reflect:typeof render=function(this:T.Mesh,renderer,scene,camera,...rest){
  const now=performance.now()
  // Seen from a moving eye, a reflection slides by the step over the distance
  // to the water. Below three mirror pixels one old frame is not visible.
  if(only&&lastCamera===camera&&sky===scene.background&&now-updated<45&&projection.equals(camera.projectionMatrix)){
   const a=view.elements,b=camera.matrixWorld.elements,step=Math.hypot(a[12]-b[12],a[13]-b[13],a[14]-b[14])
   if(step*272*projection.elements[5]<3*only.distance()&&a[8]*b[8]+a[9]*b[9]+a[10]*b[10]>1-6e-6)return
  }
  if(lastCamera===camera&&sky===scene.background&&now-updated<110&&projection.equals(camera.projectionMatrix)){
   if(view.equals(camera.matrixWorld))return
   const a=view.elements,b=camera.matrixWorld.elements
   const inland=b[12]<-10||b[12]<9&&b[14]<-26
   // The reflection matrix still projects from the last *rendered*
   // eye. Over the open strand there is no nearby vertical reflector.
   // Limit the baseline and age independently. Keep the moving surface,
   // footings, near pool and every pan/zoom live at full frequency.
   const strand=b[14]<-34&&b[12]>9&&b[12]<34&&b[13]>1.8&&b[13]<4.3
   const translation=Math.hypot(a[12]-b[12],a[14]-b[14])
   const fixed=Math.abs(a[8]-b[8])+Math.abs(a[9]-b[9])+Math.abs(a[10]-b[10])<1e-7
   if(fixed&&Math.abs(a[13]-b[13])<.02&&
    ((inland&&translation<.16)||(strand&&now-updated<68&&translation<.099)))return
  }
  const restore=only?.(scene,camera as T.PerspectiveCamera,water)
  try{render.call(this,renderer,scene,camera,...rest)}finally{restore?.()}
  view.copy(camera.matrixWorld);projection.copy(camera.projectionMatrix)
  lastCamera=camera;sky=scene.background;updated=now
 }
}

/** What can the sea reflect from here? A mirrored ray touches the water and only
 * then rises, so anything nearer than the first open water on its bearing is
 * never in the picture. The library draws it into the mirror all the same.
 * Keep the distance to the water on 128 bearings and leave those objects out,
 * together with what is smaller than a pixel of the mirror. */
export function reflectedOnly(ground:(x:number,z:number)=>number,level=0,half=420,step=4){
 const n=128,near=new Float32Array(n),wet:number[]=[],from=new T.Vector3(Infinity),p=new T.Vector3(),eye=new T.Vector3()
 let ahead=0
 for(let x=-half;x<=half;x+=step)for(let z=-half;z<=half;z+=step)if(ground(x,z)<level+.35)wet.push(x,z)
 const bearing=(x:number,z:number)=>(Math.atan2(z,x)/(2*Math.PI)+1)*n
 function look(){
  near.fill(half)
  for(let i=0;i<wet.length;i+=2){
   const x=wet[i]-eye.x,z=wet[i+1]-eye.z,d=Math.hypot(x,z),b=bearing(x,z),w=step/Math.max(d,step)*n/(2*Math.PI)
   for(let k=Math.floor(b-w);k<=b+w;k++){const q=(k+n)%n;near[q]=Math.min(near[q],d-step)}
  }
  from.copy(eye)
 }
 /** True when a sphere cannot appear in the water seen from the last eye. */
 function unseen(centre:T.Vector3,radius:number){
  const x=centre.x-eye.x,z=centre.z-eye.z,d=Math.hypot(x,z)
  if(d<=radius*1.05)return d+radius<Math.min(...near)
  const b=bearing(x,z),w=Math.asin(radius/d)*n/(2*Math.PI)+1.5
  for(let k=Math.floor(b-w);k<=b+w;k++)if(d+radius>near[((k%n)+n)%n])return false
  return true
 }
 const sizes=new WeakMap<T.InstancedMesh,number>(),matrix=new T.Matrix4()
 function member(o:T.InstancedMesh){
  let size=sizes.get(o)
  if(size===undefined){
   if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere()
   size=0;for(let i=0;i<o.count;i++){o.getMatrixAt(i,matrix);size=Math.max(size,matrix.getMaxScaleOnAxis())}
   sizes.set(o,size*=o.geometry.boundingSphere!.radius)
  }
  return size
 }
 const heights=new WeakMap<T.Mesh,number>(),box=new T.Box3()
 function height(o:T.Mesh){
  let size=heights.get(o)
  if(size===undefined){
   if(o instanceof T.InstancedMesh){if(!o.boundingBox)o.computeBoundingBox();box.copy(o.boundingBox!)}
   else{if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();box.copy(o.geometry.boundingBox!)}
   box.applyMatrix4(o.matrixWorld);heights.set(o,size=box.max.y-box.min.y)
  }
  return size
 }
 /** Triangles per square metre of silhouette. More than one in a mirror pixel
  * is noise that the ripples average away; the ground below it remains. */
 function dense(o:T.Mesh,radius:number,tall:number){
  const g=o.geometry as T.BufferGeometry
  return (g.index?.count??g.getAttribute('position').count)/3/(2*radius*Math.min(2*radius,tall)+1e-6)
 }
 const skip=(scene:T.Scene,camera:T.PerspectiveCamera,water:T.Object3D)=>{
  eye.setFromMatrixPosition(camera.matrixWorld);if(!wet.length)return
  if(from.distanceToSquared(eye)>1)look()
  const e=camera.matrixWorld.elements,fan=Math.ceil(Math.atan(1/camera.projectionMatrix.elements[0])*n/(2*Math.PI))+1,mid=Math.round(bearing(-e[8],-e[10]))
  ahead=half;for(let k=mid-fan;k<=mid+fan;k++)ahead=Math.min(ahead,near[((k%n)+n)%n])
  const focal=272*camera.projectionMatrix.elements[5],hidden:[T.Object3D,number][]=[]
  scene.traverseVisible(o=>{
   if(!(o instanceof T.Mesh)||!o.frustumCulled&&!(o instanceof T.SkinnedMesh)||o===water||!(o.layers.mask&1)||!o.geometry.getAttribute('position'))return
   if(o instanceof T.SkinnedMesh){
    // A figure is where its bones are, whatever its rest geometry says.
    p.setFromMatrixPosition(o.skeleton.bones[0].matrixWorld)
    if(2.5*focal<16*p.distanceTo(eye)||unseen(p,2.5)){hidden.push([o,o.layers.mask]);o.layers.mask=0}
    return
   }
   if(o instanceof T.InstancedMesh){if(!o.boundingSphere)o.computeBoundingSphere()}else if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere()
   const s=o instanceof T.InstancedMesh?o.boundingSphere!:o.geometry.boundingSphere!
   // Ripples smear anything finer than this, leaf by leaf or stone by stone.
   // Crowns stand against the sky and stay longer than what grows on the ground.
   const scale=o.matrixWorld.getMaxScaleOnAxis(),fine=o instanceof T.InstancedMesh?member(o)*scale:Infinity
   p.copy(s.center).applyMatrix4(o.matrixWorld);const r=s.radius*scale,d=p.distanceTo(eye)
   const gap=Math.max(1,d-r),tall=height(o)*focal
   if(r*focal<d||tall<8*gap||fine*focal<3*gap||(fine*focal<9*gap||dense(o,Math.min(fine,r),tall/focal)*gap*gap>focal*focal)&&p.y-Math.max(level,ground(p.x,p.z))<3||unseen(p,r)){hidden.push([o,o.layers.mask]);o.layers.mask=0}
  })
  return ()=>{for(const [o,mask] of hidden)o.layers.mask=mask}
 }
 return Object.assign(skip,{distance:()=>ahead,unseen,near,wet,look:(at:T.Vector3)=>{eye.copy(at);look()}})
}

/** Partition a few hundred garden plants by their actual projected radius.
 * Colours and positions remain tied to the original instances. Shadow and
 * navigation meshes are computed before this display-only pass. */
function plantingDetail(gardens:T.Group,terrain:T.Object3D){
 const plants:T.InstancedMesh[]=[]
 gardens.traverse(o=>{
  if(o instanceof T.InstancedMesh&&o.geometry.userData.silhouette)plants.push(o)
  if(o instanceof T.InstancedMesh&&o.name==='Coastal grass')o.layers.set(3)
 })
 terrain.traverse(o=>{
  if(o instanceof T.Mesh&&/^(Dry seed heads|Dry grass|Salt shrub shoots|Berm grass and sage|Broken shell and dry wrack)$/.test(o.name))
   o.layers.set(3)
 })
 const matrix=new T.Matrix4(),tint=new T.Color()
 const batches=plants.map(source=>{
  const fine=source.geometry
  const coarse=new T.BufferGeometry()
  for(const name of Object.keys(fine.attributes))coarse.setAttribute(name,fine.attributes[name])
  coarse.setIndex(fine.userData.silhouette)
  delete fine.userData.silhouette
  fine.computeBoundingSphere()
  const bounds:T.Sphere[]=[]
  for(let i=0;i<source.count;i++){
   source.getMatrixAt(i,matrix)
   bounds.push(fine.boundingSphere!.clone().applyMatrix4(matrix).applyMatrix4(source.matrixWorld))
  }
  const levels=[fine,coarse].map((g,i)=>{
   const batch=new T.InstancedMesh(g,source.material,source.count)
   batch.castShadow=source.castShadow;batch.receiveShadow=source.receiveShadow
   batch.name=source.name+(i?' · outer':' · inner')
   batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
   batch.setColorAt(0,tint);batch.instanceColor!.setUsage(T.DynamicDrawUsage)
   source.computeBoundingSphere();batch.boundingSphere=source.boundingSphere!.clone()
   source.parent!.add(batch)
   return batch
  })
  source.visible=false
  return {source,levels,bounds,previous:new Int8Array(source.count).fill(-1)}
 })
 return (camera:T.PerspectiveCamera,focal:number)=>{
  // Reflections use layer 0. Retain shrubs and tall crowns there. Blades,
  // shell fragments and shadowed litter resolve only in the main image.
  camera.layers.enable(3)
  for(const {source,levels,bounds,previous} of batches){
   let dirty=false
   for(let i=0;i<bounds.length;i++){
    const px=bounds[i].radius*focal/Math.max(.01,camera.position.distanceTo(bounds[i].center))
    const next=px>(previous[i]===0?54:62)?0:1
    if(previous[i]!==next){dirty=true;previous[i]=next}
   }
   if(!dirty)continue
   for(const mesh of levels)mesh.count=0
   for(let i=0;i<previous.length;i++){
    const mesh=levels[previous[i]]
    source.getMatrixAt(i,matrix);source.getColorAt(i,tint)
    mesh.setMatrixAt(mesh.count,matrix);mesh.setColorAt(mesh.count++,tint)
   }
   for(const mesh of levels){
    mesh.visible=mesh.count>0
    mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor!.needsUpdate=true
   }
  }
 }
}

/** Split coast-wide instance batches into contiguous tiles. The renderer
 * tests each sphere against both eye and mirror frusta automatically.
 * Keep the collision index and static shadow casters unchanged. */
export function shoreDetail(shore:T.Object3D,terrain:T.Object3D,gardens:T.Group){
 const planting=plantingDetail(gardens,terrain)
 const beds:T.InstancedMesh[]=[]
 for(const root of [shore,terrain])root.traverseVisible(o=>{
  if(o instanceof T.InstancedMesh&&o.geometry instanceof T.IcosahedronGeometry&&
   o.count>80&&!o.castShadow&&o.instanceColor)beds.push(o)
 })
 const fine=new Set<T.BufferGeometry>(),coarse=new T.IcosahedronGeometry(1,0)
 const rocks:{mesh:T.InstancedMesh,bounds:T.Sphere,diameter:number,detail:T.BufferGeometry}[]=[]
 const matrix=new T.Matrix4(),color=new T.Color()
 for(const original of beds){
  const tiles=new Map<number,number[]>()
  const detail=original.geometry
  fine.add(detail)
  detail.computeBoundingSphere()
  for(let i=0;i<original.count;i++){
   original.getMatrixAt(i,matrix)
   const k=Math.floor(matrix.elements[12]/30)*1000+Math.floor(matrix.elements[14]/30)
   if(!tiles.has(k))tiles.set(k,[])
   tiles.get(k)!.push(i)
  }
  for(const ids of tiles.values()){
   const mesh=new T.InstancedMesh(detail,original.material,ids.length)
   let diameter=0
   mesh.receiveShadow=original.receiveShadow
   ids.forEach((i,j)=>{
    original.getMatrixAt(i,matrix);mesh.setMatrixAt(j,matrix)
    original.getColorAt(i,color);mesh.setColorAt(j,color)
    diameter=Math.max(diameter,2*matrix.getMaxScaleOnAxis()*detail.boundingSphere!.radius)
   })
   original.parent!.add(mesh)
   mesh.updateWorldMatrix(true,false)
   mesh.computeBoundingSphere()
   mesh.boundingSphere!.radius+=diameter
   const bounds=mesh.boundingSphere!.clone().applyMatrix4(mesh.matrixWorld)
   rocks.push({mesh,bounds,diameter,detail})
  }
  original.removeFromParent();original.dispose()
 }
 return {
  update(camera:T.PerspectiveCamera,height:number){
   const focal=height*camera.projectionMatrix.elements[5]*.5
   planting(camera,focal)
   for(const {mesh,bounds,diameter,detail} of rocks){
    const px=diameter*focal/Math.max(.01,bounds.distanceToPoint(camera.position))
    mesh.visible=px>.65
    mesh.geometry=px>4?detail:coarse
   }
  },
  dispose(){coarse.dispose();fine.forEach(g=>g.dispose())}
 }
}
