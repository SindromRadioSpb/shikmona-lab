import {expect,it} from 'vitest'
import * as T from 'three'
import {coastalLaunch} from './coastalLaunch'
import {groundHeight} from './landscape'
import {viewpoints} from './viewpoints'

it('shows a vessel afloat in the open-sea shot and retains two geometry batches',()=>{
 const {group,update}=coastalLaunch()
 const [vessel,wake]=group.children as T.Mesh[]
 expect(group.children).toHaveLength(2)
 expect(vessel.layers.isEnabled(0)).toBe(true)
 expect(wake.layers.isEnabled(0)).toBe(false)
 expect(wake.layers.isEnabled(3)).toBe(true)
 const hull=new T.Box3().setFromBufferAttribute(vessel.geometry.attributes.position as T.BufferAttribute)
 expect(hull.max.x-hull.min.x).toBeCloseTo(20.62,2)
 expect(hull.min.y).toBeLessThan(-1)
 const {eye,target,fov}=viewpoints.sea
 const cam=new T.PerspectiveCamera(fov,1.65,.1,1600)
 cam.position.set(...eye);cam.lookAt(...target);cam.updateMatrixWorld()
 for(const t of [0,8,15]){
  update(t,true)
  const p=group.position.clone().project(cam)
  expect(Math.abs(p.x)).toBeLessThan(.6)
  expect(Math.abs(p.y)).toBeLessThan(.1)
 }
 const points=wake.geometry.attributes.position
 const snapshot=Array.from(points.array)
 const attitude=vessel.rotation.clone()
 update(15,false)
 expect(vessel.rotation.equals(attitude)).toBe(false)
 update(15,true)
 expect(vessel.rotation.equals(attitude)).toBe(true)
 expect(wake.geometry.attributes.position).toBe(points)
 expect(Array.from(points.array)).toEqual(snapshot)
})

it('keeps hull and wake seaward through both turns and the loop seam',()=>{
 const {group,update}=coastalLaunch()
 const [vessel,wake]=group.children as T.Mesh[]
 const speed=8.5*1852/3600
 const previous=group.position.clone(),axis=new T.Vector3(0,1,0)
 const direction=new T.Vector3(),delta=new T.Vector3()
 for(let second=1;second<=255;second++){
  update(second,false)
  direction.set(1,0,0).applyQuaternion(vessel.quaternion)
  delta.subVectors(group.position,previous)
  expect(delta.length()).toBeCloseTo(speed,2)
  expect(delta.normalize().dot(direction)).toBeGreaterThan(.998)
  previous.copy(group.position)
  const p=group.position.clone().applyAxisAngle(axis,T.MathUtils.degToRad(-38))
  expect(groundHeight(p.x+9,p.z+6)).toBeLessThan(-2)
  const positions=wake.geometry.attributes.position
  expect(positions.array.every(Number.isFinite)).toBe(true)
  let maxRadius=0,minOffshore=Infinity
  for(let i=0;i<positions.count;i++){
   const v=new T.Vector3().fromBufferAttribute(positions,i)
   maxRadius=Math.max(maxRadius,v.length())
   v.add(group.position).applyAxisAngle(axis,T.MathUtils.degToRad(-38))
   minOffshore=Math.min(minOffshore,v.x)
  }
  expect(minOffshore).toBeGreaterThan(180)
  expect(maxRadius).toBeLessThan(wake.geometry.boundingSphere!.radius)
 }
})
