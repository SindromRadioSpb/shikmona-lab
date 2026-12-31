import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {boulevard} from './distantTerrain'
import {busStops} from './roadside'
import {shadowFor} from './promenadePeople'
import commuter from './stop-commuter.glb?url'
import traveller from './stop-traveller.glb?url'

/** The two CC0 Grab3D meshes keep their original 24-bone rigs. The motion
 * below is generated in the scene, independent of any authored walk cycle. */
export async function loadPassengers(){
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
 return Promise.all([commuter,traveller].map(url=>loader.loadAsync(url).catch(error=>{
  console.warn('Skipped unavailable passenger',error)
  return null
 })))
}

type Surface=(x:number,z:number)=>number
type Joint=T.Object3D
const point=(o:Joint)=>o.getWorldPosition(new T.Vector3())

// Solve in model coordinates before the person is placed on the map.
function align(start:Joint,end:Joint,direction:T.Vector3){
 const q=start.parent!.getWorldQuaternion(new T.Quaternion())
 const from=point(end).sub(point(start)).normalize()
 const diff=new T.Quaternion().setFromUnitVectors(from,direction.normalize())
 start.quaternion.premultiply(q.clone().invert().multiply(diff).multiply(q))
 start.updateMatrixWorld(true)
}

/** A small model-space rotation about an anatomical hinge. Express the
 * axis in the parent's basis once so it follows the torso during motion. */
function hinge(joint:Joint,x:number,y:number,z:number){
 const axis=new T.Vector3(x,y,z).normalize()
 axis.applyQuaternion(joint.parent!.getWorldQuaternion(new T.Quaternion()).invert())
 const neutral=joint.quaternion.clone()
 return (angle:number)=>joint.quaternion.setFromAxisAngle(axis,angle).multiply(neutral)
}

function handbag(){
 const bag=new T.Group()
 const grain=new T.MeshStandardMaterial({color:0x77422a,roughness:.49})
 const trim=new T.MeshStandardMaterial({color:0x381d13,roughness:.63})
 const brass=new T.MeshStandardMaterial({color:0xb98f56,metalness:.69,roughness:.37})
 bag.add(new T.Mesh(new RoundedBoxGeometry(.118,.213,.323,2,.023),grain))
 const flap=new T.Mesh(new RoundedBoxGeometry(.128,.093,.314,2,.014),trim)
 flap.position.y=.067;bag.add(flap)
 const lock=new T.Mesh(new RoundedBoxGeometry(.134,.029,.043,1,.004),brass)
 lock.position.y=.037;bag.add(lock)
 for(const x of [-.027,.027]){
  const handle=new T.CatmullRomCurve3([new T.Vector3(x,.096,-.095),
   new T.Vector3(x,.198,-.071),new T.Vector3(x,.225,.008),new T.Vector3(x,.198,.081),new T.Vector3(x,.096,.102)])
  bag.add(new T.Mesh(new T.TubeGeometry(handle,16,.009,6,false),trim))
 }
 return bag
}

function waitingPose(person:T.Group,phone:boolean){
 const bone=(name:string)=>person.getObjectByName(name)!
 const head=bone('Head'),spine=bone('Spine02'),neck=bone('neck')
 const arms=['Left','Right'].map((side,i)=>{
  const arm=bone(side+'Arm'),elbow=bone(side+'ForeArm'),hand=bone(side+'Hand')
  const sign=i===0?1:-1,looking=phone&&i===1
  const carrying=!phone&&i===1
  align(arm,elbow,new T.Vector3(sign*(carrying?.079:.039),-.264,looking?.087:carrying?.014:-.033))
  align(elbow,hand,looking?new T.Vector3(.132,.128,.193):new T.Vector3(sign*(carrying?.021:.007),-.233,carrying?.037:.091))
  return {elbow:hinge(elbow,1,0,0),arm:hinge(arm,1,0,0),hand}
 })
 const yaw=hinge(neck,0,1,0),tilt=hinge(head,1,0,0),sway=hinge(spine,.3,0,1)
 const shoulder=hinge(bone('Spine'),0,1,0)
 person.updateMatrixWorld(true)
 // Hold the small handset just beyond the right wrist, following the
 // forearm rather than a billboard or a screen-space offset.
 if(phone){
  const hand=arms[1].hand
  const device=new T.Group()
  const frame=new T.Mesh(new RoundedBoxGeometry(.078,.15,.011,2,.005),new T.MeshStandardMaterial({color:0x26282a,roughness:.28}))
  const screen=new T.Mesh(new T.BoxGeometry(.072,.134,.002),new T.MeshStandardMaterial({color:0x384354,roughness:.2,emissive:0x0c1724}))
  screen.position.z=-.006
  device.add(frame,screen)
  device.position.copy(point(hand)).add(new T.Vector3(.065,.099,.066))
  device.rotation.set(-.367,.167,-.067)
  hand.attach(device)
 }else{
  const hand=arms[1].hand,bag=handbag()
  bag.position.copy(point(hand)).add(new T.Vector3(-.005,-.316,.024))
  hand.attach(bag)
 }
 return (seconds:number,arriving:number,bearing:number)=>{
  const t=seconds+(phone?3.51:0)
  const reading=phone?(1-arriving)*T.MathUtils.smoothstep(Math.sin(.46*t),-.58,.38):0
  const glance=.31*Math.sin(t*.787+.26*Math.sin(.36*t))+.09*Math.sin(t*.192)
  const breath=Math.sin(t*1.802)
  shoulder(-.051+.07*Math.sin(.47*t)+.19*arriving*bearing)
  yaw((1-reading)*(1-arriving)*(.062+glance)+.72*arriving*bearing-.145*reading)
  tilt(.016+.048*Math.sin(t*.84)+.502*reading+.051*arriving)
  sway(.023*Math.sin(t*.624)+.005*breath)
  arms[0].arm(.024*Math.sin(.592*t)+.012*breath)
  arms[0].elbow(.046*Math.sin(t*.343))
  arms[1].arm(-.017*Math.sin(.91*t)-.016*breath+(phone?.156*(1-reading):0))
  arms[1].elbow(phone?.49*(1-reading)+.017*breath:.038*Math.sin(.57*t))
 }
}

export function waitingPassengers(assets:Awaited<ReturnType<typeof loadPassengers>>,terrain:T.Group,height:Surface){
 const people=new T.Group()
 people.name='Haifa / waiting at Ein HaYam'
 const buses=terrain.getObjectByName('Haifa / Egged K9U') as T.InstancedMesh|undefined
 // The common shadow projector operates in world coordinates, while
 // people and buses use the rail survey frame rotated by 38 degrees.
 const shadowFrame=new T.Group()
 shadowFrame.matrixAutoUpdate=false
 terrain.add(people,shadowFrame)
 const expected=['Hips','Spine','Spine02','neck','Head','head_end',
  ...['Left','Right'].flatMap(s=>['Arm','ForeArm','Hand','UpLeg','Leg','Foot','ToeBase'].map(k=>s+k))]
 const frustum=new T.Frustum(),view=new T.Matrix4(),bounds=new T.Sphere(new T.Vector3(),1.32)
 const jobs=assets.map((asset,i)=>{
  if(!asset)return ()=>{}
  const {scene}=asset
  if(expected.some(name=>!scene.getObjectByName(name))){
   // Keep ownership for disposal but never display an incomplete bind pose.
   scene.visible=false;people.add(scene)
   console.warn('Skipped incomplete passenger rig',i)
   return ()=>{}
  }
  const side=i===0?1:-1
  const t=busStops[i]+side*4.45,d=9.667*side
  const [x,z]=boulevard(t,d),[u,v]=boulevard(t-side*2.45,6.181*side)
  const anchor=new T.Vector3(x,height(x,z)+.139,z)
  const slope=new T.Vector3(height(x+.5,z)-height(x-.5,z),0,height(x,z+.5)-height(x,z-.5))
  const pose=waitingPose(scene,i===1)
  const shadow=shadowFor(scene,false)
  scene.traverse(obj=>{
   if(!(obj instanceof T.SkinnedMesh))return
   const mat=obj.material as T.MeshStandardMaterial
   mat.side=T.FrontSide;mat.envMapIntensity=.64;mat.roughness=.881;mat.metalness=0
   if(mat.map)mat.map.anisotropy=4
   // gltfpack leaves positions in a quantised mesh frame. Culling the
   // rig by a metre-sized sphere in that frame can hide a nearby torso
   // while its accessories remain. Cull the person as one group below.
   obj.frustumCulled=false
  })
  scene.name=i?'Haifa / passenger checking phone':'Haifa / commuter'
  scene.position.copy(anchor)
  scene.rotation.y=Math.atan2(u-x,v-z)
  const normal=new T.Vector3(-slope.x,1,-slope.z).normalize()
  scene.quaternion.premultiply(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),normal))
  people.add(scene);shadowFrame.add(shadow.mesh)
  const inverse=scene.quaternion.clone().invert()
  const bus=new T.Matrix4(),delta=new T.Vector3(),world=new T.Vector3(),gradient=new T.Vector3()
  return (time:number,day:boolean,cam:T.PerspectiveCamera)=>{
   world.copy(anchor).applyMatrix4(terrain.matrixWorld)
   const range=world.distanceTo(cam.position)
   bounds.center.copy(world);bounds.center.y+=.896
   scene.visible=range*Math.tan(cam.fov*Math.PI/360)<93&&range<330&&frustum.intersectsSphere(bounds)
   shadow.mesh.visible=scene.visible&&range<145
   if(!scene.visible)return
   let attention=0,bearing=0
   if(buses){
    buses.getMatrixAt(i,bus)
    delta.setFromMatrixPosition(bus).sub(anchor).applyQuaternion(inverse)
    attention=(1-T.MathUtils.smoothstep(delta.length(),7,34))*T.MathUtils.smoothstep(delta.z,-4,.1)
    bearing=T.MathUtils.clamp(Math.atan2(delta.x,delta.z),-.89,.89)
   }
   pose(time,attention,bearing)
   scene.updateMatrixWorld(true)
   if(shadow.mesh.visible)shadow.update(world,gradient.copy(slope).applyQuaternion(terrain.quaternion),day)
  }
 })
 function update(time:number,day:boolean,cam:T.PerspectiveCamera){
  frustum.setFromProjectionMatrix(view.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
  shadowFrame.matrix.copy(terrain.matrixWorld).invert()
  shadowFrame.matrixWorldNeedsUpdate=true
  for(const job of jobs)job(time,day,cam)
 }
 return {update}
}
