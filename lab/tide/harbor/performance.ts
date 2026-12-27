import * as T from 'three'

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
 * Static surroundings change slowly with the wind. Refresh immediately for
 * a new pose, zoom, light, photo camera or sky. */
export function cacheMirror(water:T.Mesh){
 const render=water.onBeforeRender
 let updated=-Infinity,sky:T.Scene['background'],lastCamera:T.Camera|undefined
 const view=new T.Matrix4(),projection=new T.Matrix4()
 water.renderOrder=1 // opaque shell and ledges can reject hidden fragments first
 water.onBeforeRender=function(renderer,scene,camera,...rest){
  const now=performance.now()
  if(lastCamera===camera&&sky===scene.background&&now-updated<110&&
   view.equals(camera.matrixWorld)&&projection.equals(camera.projectionMatrix))return
  render.call(this,renderer,scene,camera,...rest)
  view.copy(camera.matrixWorld);projection.copy(camera.projectionMatrix)
  lastCamera=camera;sky=scene.background;updated=now
 }
}

/** Split coast-wide instance batches into contiguous tiles. The renderer
 * tests each sphere against both eye and mirror frusta automatically.
 * Keep the collision index and static shadow casters unchanged. */
export function shoreDetail(shore:T.Object3D,terrain:T.Object3D){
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
   for(const {mesh,bounds,diameter,detail} of rocks){
    const px=diameter*focal/Math.max(.01,bounds.distanceToPoint(camera.position))
    mesh.visible=px>.65
    mesh.geometry=px>4?detail:coarse
   }
  },
  dispose(){coarse.dispose();fine.forEach(g=>g.dispose())}
 }
}
