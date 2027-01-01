import * as T from 'three'
import {describe,expect,it} from 'vitest'
import {crabbing,slab,crabSite} from './crabMotion'
import {crabGeometry,parts} from './crabShell'
import {rockLip,encrustingLife} from './crabLedge'
import {tidalGrain} from './crabPaint'
import {crabPose} from './shoreCrab'
import {viewpoints} from './viewpoints'

describe('Intertidal ledge',()=>{
 it('uses one connected rig on both detail levels, in millimetres',()=>{
  for(const mobile of [false,true]){
   const g=crabGeometry(mobile)
   const region=g.getAttribute('region')
   const ids=new Set<number>()
   const p=g.getAttribute('position')
   const shell=new T.Box3(),v=new T.Vector3()
   for(let i=0;i<region.count;i++){
    ids.add(region.getX(i))
    if(region.getX(i)===parts.body&&region.getY(i)===0)shell.expandByPoint(v.fromBufferAttribute(p,i))
   }
   expect(ids.size).toBe(parts.count)
   const {x,z}=shell.getSize(v)
   expect(z).toBeGreaterThan(32)
   expect(z).toBeLessThan(36)
   expect(x).toBeGreaterThan(z)
   expect(x).toBeLessThan(45)
   expect(g.getIndex()!.count/3).toBeLessThan(mobile?12000:39000)
   expect(g.getAttribute('normal').array.every(Number.isFinite)).toBe(true)
  }
 })
 it('holds feet on the shelf between steps, with correctly joined tarsi',()=>{
  const rig=crabbing(),end=new T.Vector3(),pose=new T.Matrix4()
  let err=0,lowest=8,maxLift=0,drift=0
  const last=rig.feet.map(p=>p.clone())
  for(let frame=0;frame<=570;frame++){
   const {feet}=rig.update(frame/30,false)
   let down=0
   for(let j=0;j<8;j++){
    const p=feet[j]
    const lift=p.y-slab(p.x,p.z)
    maxLift=Math.max(maxLift,lift)
    if(Math.abs(lift)<1e-6)down++
    end.set(0,1,0).applyMatrix4(pose.fromArray(rig.matrices,16*(parts.legs+j*4+3)))
    err=Math.max(err,end.distanceTo(p))
    if(frame>0){
     const v=last[j]
     drift=Math.max(drift,v.distanceTo(p))
     v.copy(p)
    }
   }
   lowest=Math.min(lowest,down)
   if([0,110,260,430].includes(frame))expect(down).toBe(8)
  }
  expect(lowest).toBeGreaterThanOrEqual(4)
  expect(err).toBeLessThan(.00002)
  expect(maxLift).toBeGreaterThan(3)
  expect(drift).toBeLessThan(6)
 })
 it('retreats only for a visitor and can be observed again even on a paused clock',()=>{
  const rig=crabbing()
  expect(rig.update(3,false).hide).toBe(0)
  expect(rig.update(3.02,true).hide).toBe(0)
  expect(rig.update(4,true).hide).toBe(1)
  const hiding=rig.body.clone()
  expect(hiding.x).toBeGreaterThan(120)
  expect(rig.update(4,false).body).toEqual(hiding)
  expect(rig.update(5,false).hide).toBe(1)
  expect(rig.update(8,false).hide).toBe(0)
  rig.update(9,true);rig.update(10,true)
  rig.reset()
  expect(rig.update(10,false).hide).toBe(0)
  rig.update(11,true);rig.update(12,true)
  expect(rig.update(0,false).hide).toBe(0)
 })
 it('keeps the moving crab in frame and its shelter above the carapace',()=>{
  const view=viewpoints.crab,cam=new T.PerspectiveCamera(view.fov,2,view.near,view.far)
  cam.position.set(...view.eye);cam.lookAt(...view.target);cam.updateMatrixWorld()
  const rig=crabbing(),q=new T.Vector3()
  let border=0
  for(let i=0;i<190;i++){
   const p=rig.update(.1*i,false)
   for(const pt of [p.body,...p.feet]){
    q.set(...crabPose(pt.x,pt.y,pt.z)).project(cam)
    border=Math.max(border,Math.abs(q.x),Math.abs(q.y))
   }
  }
  expect(border).toBeLessThan(1)
  expect(crabPose(0,0,0)).toEqual([crabSite.x,crabSite.level,crabSite.z])
  rig.update(20,true);rig.update(21,true)
  const cover=new T.Mesh(rockLip(5,true),new T.MeshBasicMaterial({side:T.DoubleSide}))
  const head=rig.body.clone();head.y+=6.5
  const hits=new T.Raycaster(head,new T.Vector3(0,1,0)).intersectObject(cover)
  expect(hits.length).toBeGreaterThanOrEqual(2)
 })
 it('grows encrusting organisms on the actual portable and desktop meshes',()=>{
  const map=tidalGrain()
  for(const mobile of [false,true]){
   const g=rockLip(mobile?6:9),caps=encrustingLife(mobile,map,g)
   caps.geometry.computeBoundingBox()
   const box=caps.geometry.boundingBox!
   expect(box.max.y-box.min.y).toBeGreaterThan(8)
   expect(box.max.x).toBeGreaterThan(70)
   expect(box.min.x).toBeLessThan(-80)
   expect(caps.geometry.getAttribute('normal').array.every(Number.isFinite)).toBe(true)
  }
 })
})
