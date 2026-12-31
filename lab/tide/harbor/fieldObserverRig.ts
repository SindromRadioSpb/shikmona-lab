import * as T from 'three'

const vector=()=>new T.Vector3()
const turn=()=>new T.Quaternion()
const yAxis=vector().set(0,1,0)
const relative=vector()
const parentInverse=turn(),swing=turn()
function setWorld(bone:T.Object3D,rotation:T.Quaternion){
 bone.parent!.getWorldQuaternion(parentInverse).invert()
 bone.quaternion.copy(parentInverse).multiply(rotation)
 bone.updateMatrixWorld(true)
}
function aim(bone:T.Object3D,direction:T.Vector3,rotation:T.Quaternion){
 bone.getWorldQuaternion(rotation)
 relative.copy(yAxis).applyQuaternion(rotation)
 rotation.premultiply(swing.setFromUnitVectors(relative,direction))
}

/** The source rig has one bone per hand. Fit the wrists to the two
 * lower corners of the tablet, then solve the two elbow triangles.
 * The pole vector points down and slightly outwards from each hip. */
function grip(person:T.Object3D,tablet:T.Object3D,sign:-1|1){
 const side=sign===1?'Left':'Right'
 const upper=person.getObjectByName(side+'Arm')!,forearm=person.getObjectByName(side+'ForeArm')!,hand=person.getObjectByName(side+'Hand')!
 const shoulder=vector(),elbow=vector(),wrist=vector(),pole=vector(),direction=vector(),arm=vector()
 const upperRest=upper.quaternion.clone(),foreRest=forearm.quaternion.clone()
 upper.getWorldPosition(shoulder);forearm.getWorldPosition(elbow);hand.getWorldPosition(wrist)
 const a=shoulder.distanceTo(elbow),b=elbow.distanceTo(wrist)
 const rotation=turn(),palm=turn(),natural=turn()
 const axes=new T.Matrix4().makeBasis(vector().set(0,sign,0),vector().set(0,0,1),vector().set(sign,0,0))
 // The thumb and the outer fingers wrap around opposite edges of the
 // case. The two meshes are slightly asymmetric even in the bind pose.
 const hold=turn().setFromRotationMatrix(axes)
  .premultiply(turn().setFromAxisAngle(yAxis,sign===1?-.20:.175))
  .premultiply(turn().setFromAxisAngle(vector().set(0,0,1),sign===1?-.10:.15))
 return ()=>{
  upper.quaternion.copy(upperRest);forearm.quaternion.copy(foreRest)
  upper.updateMatrixWorld(true)
  upper.getWorldPosition(shoulder)
  wrist.set(sign===1?.144:-.138,sign===1?-.060:-.068,-.130).applyMatrix4(tablet.matrixWorld)
  direction.subVectors(wrist,shoulder)
  const c=T.MathUtils.clamp(direction.length(),Math.abs(a-b)+.0001,a+b-.0001)
  direction.normalize()
  pole.set(sign*.44,-1,-.38).transformDirection(person.matrixWorld)
  pole.addScaledVector(direction,-pole.dot(direction)).normalize()
  const along=(a*a+c*c-b*b)/(2*c)
  elbow.copy(shoulder).addScaledVector(direction,along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)))
  aim(upper,arm.subVectors(elbow,shoulder).normalize(),rotation)
  setWorld(upper,rotation)
  aim(forearm,arm.subVectors(wrist,elbow).normalize(),rotation)
  tablet.getWorldQuaternion(palm).multiply(hold)
  relative.copy(yAxis).applyQuaternion(palm)
  natural.copy(palm).premultiply(swing.setFromUnitVectors(relative,arm))
  rotation.slerp(natural,.77)
  setWorld(forearm,rotation)
  setWorld(hand,palm)
 }
}

export const surveyPeriod=18
export function observerRig(person:T.Object3D,tablet:T.Object3D){
 const spine=person.getObjectByName('Spine02')!,chest=person.getObjectByName('Spine')!
 const neck=person.getObjectByName('neck')!,head=person.getObjectByName('Head')!
 const rest=[spine,chest,neck,head].map(bone=>bone.quaternion.clone())
 const left=grip(person,tablet,1),right=grip(person,tablet,-1)
 const angle=new T.Euler(),q=turn()
 function tilt(node:T.Object3D,i:number,x:number,y:number,z:number){
  node.quaternion.copy(rest[i]).multiply(q.setFromEuler(angle.set(x,y,z,'YXZ')))
 }
 const step=T.MathUtils.smoothstep
 return (time:number)=>{
  const t=T.MathUtils.euclideanModulo(time,surveyPeriod),phase=2*Math.PI*t/surveyPeriod
  const breath=Math.sin(phase*4),scan=step(t,3.2,4.76)-step(t,8.0,9.53)
  const glance=step(t,12.4,13.2)-step(t,14.3,15.5)
  const turn=.62*scan+.35*glance
  tilt(spine,0,.043-.025*scan+.008*breath,turn*.16,.018*Math.sin(phase))
  tilt(chest,1,.042-.031*scan,turn*.22,.011*Math.sin(phase*2))
  tilt(neck,2,.145-.133*scan-.107*glance,turn*.24,0)
  tilt(head,3,.238-.281*scan-.17*glance+.018*Math.cos(phase*5),turn*.63+.042*Math.sin(phase*3),.033*Math.sin(phase*2))
  person.updateMatrixWorld(true)
  tablet.position.set(.004+.072*turn,1.201-.047*scan+.006*breath,.354+.009*Math.sin(phase*2))
  tablet.rotation.set(-.481+.082*scan+.017*Math.sin(phase*3),turn*.23,.023*Math.sin(phase),'YXZ')
  tablet.updateMatrixWorld(true)
  left();right()
 }
}
