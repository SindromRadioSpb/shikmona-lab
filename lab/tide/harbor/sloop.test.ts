import * as T from 'three'
import {expect,describe,it} from 'vitest'
import {sloopHull} from './sloopHull'
import {courseLength,sailingPoint,passage,sloopSpeed,yachtAttitude,offshoreHeight} from './sloopCourse'
import {sloopWake} from './sloopWake'
import {groundHeight} from './landscape'
import {viewpoints} from './viewpoints'

describe('Haifa / cruising yacht',()=>{
 it('retains the 38 foot hull, twin helms and 16.88 m air draft as one fixed mesh',()=>{
  const frame=sloopHull().geometry
  frame.computeBoundingBox()
  const bounds=frame.boundingBox!,size=bounds.getSize(new T.Vector3())
  expect(size.x).toBeGreaterThan(11.78)
  expect(size.x).toBeLessThan(12.15)
  expect(size.z).toBeCloseTo(3.99,1)
  expect(bounds.max.y).toBeCloseTo(16.88,2)
  expect(bounds.min.y).toBeLessThan(-.62)
  expect(frame.getAttribute('normal').array.every(Number.isFinite)).toBe(true)
  expect(frame.index!.count/3).toBeLessThan(18000)
 })
 it('keeps the whole circuit seaward with clearance from both survey runs and turns',()=>{
  const p=new T.Vector3(),q=new T.Vector3(),axis=new T.Vector3(0,1,0)
  const angle=Math.atan2(591,464),s=Math.sin(angle),c=Math.cos(angle)
  let land=-Infinity,safety=Infinity,speed=0,bend=0
  for(let d=0;d<=courseLength+1;d++){
   sailingPoint(d,p);sailingPoint(d+1,q)
   const dx=p.x-54,dz=p.y+63,north=dx*c+dz*s,west=dx*s-dz*c
   // Distance to the survey stadium centreline less its 68 m turn radius.
   safety=Math.min(safety,Math.hypot(Math.max(0,Math.abs(north)-159),west-213)-68)
   const x=q.x-p.x,z=q.y-p.y
   speed=Math.max(speed,Math.abs(Math.hypot(x,z)-1))
   const change=1-Math.cos(p.z)*x-Math.sin(p.z)*z
   bend=Math.max(bend,change)
   for(const side of [-2.2,0,2.2]){
    q.set(p.x-side*Math.sin(p.z),0,p.y+side*Math.cos(p.z)).applyAxisAngle(axis,T.MathUtils.degToRad(-38))
    land=Math.max(land,groundHeight(q.x+9,q.z+6))
   }
  }
  expect(speed).toBeLessThan(.00001)
  expect(bend).toBeLessThan(.00004)
  expect(land).toBeLessThan(-3)
  expect(safety).toBeGreaterThan(20)
 })
 it('keeps heave and trim continuous under both skies and at the course seam',()=>{
  const p=new T.Vector3()
  let tilt=0,tick=0
  for(const day of [true,false]){
   let last
   for(let i=0;i<courseLength/sloopSpeed*4+4;i++){
    const t=i/4
    sailingPoint(passage(t),p)
    const pose=yachtAttitude(p,t,day)
    tilt=Math.max(tilt,Math.abs(pose.roll),Math.abs(pose.pitch))
    if(last)tick=Math.max(tick,Math.abs(pose.lift-last.lift),Math.abs(pose.roll-last.roll))
    last=pose
   }
  }
  expect(tilt).toBeLessThan(.267)
  expect(tick).toBeLessThan(.28)
 })
 it('reuses wake buffers and lays them on the travelling water even in a turn',()=>{
  const wake=sloopWake(false),p=new T.Vector3(),origin=new T.Vector3()
  const positions=wake.mesh.geometry.getAttribute('position')
  expect(wake.mesh.layers.isEnabled(3)).toBe(true)
  expect(wake.mesh.layers.isEnabled(0)).toBe(false)
  for(const t of [0,5,171,420,719,829]){
   const d=passage(t)
   sailingPoint(d,p)
   origin.set(p.x,0,p.y)
   wake.update(d,t,true,origin)
   const points=wake.mesh.geometry.getAttribute('position')
   expect(points).toBe(positions)
   let min=1,max=0
   for(let i=0;i<points.count;i++){
    p.fromBufferAttribute(points,i).add(origin)
    const h=p.y-offshoreHeight(p.x,p.z,t,true)
    min=Math.min(h,min);max=Math.max(h,max)
   }
   expect(min).toBeGreaterThan(.019)
   expect(max).toBeLessThan(.128)
  }
 })
 it('places masthead and waterline inside the observation frame',()=>{
  const {eye,fov}=viewpoints.yacht
  const camera=new T.PerspectiveCamera(fov,2,.9,1700),p=new T.Vector3()
  camera.position.set(...eye)
  for(let t=0;t<42;t++){
   sailingPoint(passage(t),p)
   const z=p.y
   camera.lookAt(p.x,7.78,z);camera.updateMatrixWorld()
   for(const y of [0,16.88])expect(Math.abs(new T.Vector3(p.x,y,z).project(camera).y)).toBeLessThan(.94)
  }
 })
})
