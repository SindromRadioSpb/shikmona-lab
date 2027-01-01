import * as T from 'three'
import type {GLTF} from 'three/addons/loaders/GLTFLoader.js'
import {bicycle,machine} from './cycleBike'
import {cycleRider} from './cycleRider'
import {cycleStart,cycleEnd,cyclePoint} from './cycleProfile'
import {cyclePaving,cycleSymbols,surface,type Floor,type Weather} from './cycleStreet'
import {rollingShade} from './cycleShadow'
import {cycleVerge} from './cycleVerge'
import {humphreyStreet} from './cycleTraffic'

// Sample by travelled arc length rather than a spline parameter. This
// preserves tyre speed, gear ratio and cadence through the north bend.
export const cycleOrigin=239
const step=.25
const points:T.Vector3[]=[],arc:number[]=[]
let origin=0
for(let d=cycleStart;d<=cycleEnd;d+=step){
 const p=cyclePoint(d,.694+.063*Math.sin(d*.107)+.021*Math.sin(d*.27))
 p.y+=surface
 const i=points.length
 arc.push(i?arc[i-1]+p.distanceTo(points[i-1]):0)
 if(d===cycleOrigin)origin=arc[i]
 points.push(p)
}
const length=arc.at(-1)!
export const cycleDistance=(seconds:number)=>5.379*seconds+.494*Math.sin(.569*seconds)+1.074*Math.sin(.28*seconds)
export function ridePoint(metres:number,out=new T.Vector3()){
 const d=origin+metres
 let lo=0,hi=arc.length-1
 while(hi>lo+1){const i=(lo+hi)>>>1;if(arc[i]<d)lo=i;else hi=i}
 return out.lerpVectors(points[lo],points[hi],(d-arc[lo])/(arc[hi]-arc[lo]))
}

const mapRotation=new T.Matrix4().makeRotationY(38*Math.PI/180).multiply(new T.Matrix4().makeTranslation(-9,0,-6))
const sight=new T.Vector3(),across=new T.Vector3(),vertical=new T.Vector3(0,1,0)
/** Track the northbound pass from inland, then leave enough clearance
 * for a full silhouette as the camera decelerates beside the corridor.
 * Both outputs are in the same world coordinates as the visitor rig. */
export function cycleCamera(time:number,eye:T.Vector3,aim:T.Vector3){
 const d=cycleDistance(time),ease=T.MathUtils.smoothstep(time,8,18)
 ridePoint(d,aim);ridePoint(d+7.95,eye)
 sight.subVectors(eye,aim).setY(0).normalize()
 across.crossVectors(sight,vertical)
 eye.addScaledVector(across,3.45+ease*5.024)
 eye.y+=1.125+ease*.237
 aim.addScaledVector(across,-.86*(1-ease))
 aim.y+=1.043-.058*ease
 eye.applyMatrix4(mapRotation);aim.applyMatrix4(mapRotation)
}

export function coastalCycle(asset:GLTF|null,terrain:T.Group,height:Floor,wet:Weather,slab:T.Texture,field?:T.Object3D,yard?:T.Object3D){
 cyclePaving(terrain,slab,wet)
 cycleSymbols(terrain)
 const verge=cycleVerge(terrain,height,field)
 const traffic=humphreyStreet(terrain,yard,wet)
 const frame=new T.Group();frame.name='Haifa / coastal cyclist'
 terrain.add(frame)
 const cycle=bicycle()
 const base=new T.Group()
 base.add(cycle.group);frame.add(base)
 // The optional passenger loader can yield null. A malformed rig must
 // not prevent the rest of the coast from opening either.
 const required=['Hips','Spine02','neck','Head',...['Left','Right'].flatMap(s=>
  ['Arm','ForeArm','Hand','UpLeg','Leg','Foot','ToeBase'].map(k=>s+k))]
 const ready=asset?.scene.getObjectByProperty('isSkinnedMesh',true)&&required.every(k=>asset.scene.getObjectByName(k))
 const rider=asset&&ready?cycleRider(asset,cycle):null
 if(rider)base.add(rider.person)
 const shade=rider?rollingShade(frame,rider.person,cycle):null
 frame.visible=false
 let light:T.DirectionalLight|undefined
 const up=new T.Vector3(0,1,0),left=new T.Vector3(),along=new T.Vector3(),normal=new T.Vector3()
 const rear=new T.Vector3(),front=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),eye=new T.Vector3()
 const basis=new T.Matrix4(),width=machine.front-machine.rear
 function update(time:number,day:boolean,cam:T.PerspectiveCamera){
  verge?.(time,cam)
  traffic(time,cam)
  const distance=cycleDistance(time)
  const station=T.MathUtils.euclideanModulo(origin+distance+24,length+48)-24
  const d=station-origin
  ridePoint(d+machine.rear,rear);ridePoint(d+machine.front,front)
  along.subVectors(front,rear).normalize()
  left.crossVectors(up,along).normalize();left.y=-.014
  normal.crossVectors(along,left).normalize()
  left.crossVectors(normal,along)
  frame.position.copy(rear).addScaledVector(along,-machine.rear)
  frame.quaternion.setFromRotationMatrix(basis.makeBasis(left,normal,along))
  eye.copy(frame.position).applyMatrix4(terrain.matrixWorld)
  const span=eye.distanceTo(cam.position)*Math.tan(cam.fov*Math.PI/360)
  frame.visible=!!rider&&station>2&&station<length-2&&span<104
  if(!frame.visible||!rider||!shade)return
  ridePoint(d-1.43,a).sub(rear).negate().normalize()
  ridePoint(d+1.63,b).sub(front).normalize()
  const curvature=b.sub(a).dot(left)/((3.06+width)*.5)
  const speed=5.379+.494*.569*Math.cos(.569*time)+1.074*.28*Math.cos(.28*time)
  const turn=Math.atan(width*curvature)
  const phase=cycle.update(distance,turn)
  base.rotation.z=-Math.atan(curvature*speed*speed/9.81)+.009*Math.sin(phase)
  rider.update(phase,turn)
  frame.updateMatrixWorld(true)
  shade.shadow.visible=span<42
  if(shade.shadow.visible){
   light??=terrain.parent?.children.find(o=>o instanceof T.DirectionalLight) as T.DirectionalLight|undefined
   shade.update(day,light)
  }
 }
 return {update,frame,cycle,rider}
}
