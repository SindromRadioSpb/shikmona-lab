import {describe,expect,it} from 'vitest'
import * as T from 'three'
import {telPath,telGrade,pavingEnd,pavingStart} from './telPath'
import {insideFence,tell,telPoint,trench} from './telCut'
import {trailPace} from './telPace'
import {excavationFence} from './telFence'
import {WalkSurface} from './navigation'

describe('Tel Shikmona trail',()=>{
 it('keeps the crest accessible, the reef undisturbed and both lanes away from the protected area',()=>{
  let closest=30,climb=0,deckDifference=0
  for(let i=0;i<telPath.length;i+=.08){
   const a=telPath.sample(i),b=telPath.sample(i+.08)
   climb=Math.max(climb,Math.abs(a.y-b.y)/.08)
   for(const side of [-1,1]){
    const p=telPath.sample(i,telPath.width(i)*side)
    const d=telPath.nearest(p.x,p.z)!
    closest=Math.min(closest,d.offset)
    if(insideFence(p.x,p.z,.27))throw new Error('Pavement entering excavation at '+i)
    if(i>=pavingStart&&i<=pavingEnd){
     const gap=p.y-telGrade(p.x,p.z,18,1.4)
     if(gap<-.002)throw new Error('Exposed ground above paving '+i)
     deckDifference=Math.max(deckDifference,gap)
    }
   }
  }
  expect(closest).toBeGreaterThan(1.14)
  expect(deckDifference).toBeLessThan(.074)
  expect(climb).toBeLessThan(.19)
  expect(telPath.sample(telPath.length).distanceTo(telPath.sample(0))).toBeLessThan(1e-6)
  expect(telGrade(28,-56,.4,.13)).toBe(.13)
  expect(telGrade(-25,0,40,1.6)).toBe(1.6)
  expect(telGrade(-141,-159,127,6.3)).toBe(6.3)
  expect(trench(tell.x,tell.z-4,8.1)).toBeLessThan(7.1)
 })
 it('registers the wire fence against the walking body around the entire perimeter',()=>{
  const ground=()=>7
  const nav=new WalkSurface(ground,{minX:-168,maxX:54,minZ:-187,maxZ:40})
  const fence=excavationFence(ground)
  fence.updateMatrixWorld(true)
  nav.addObject(fence)
  for(const sign of [-1,1]){
   for(let d=-tell.w;d<=tell.w;d+=.35){
    for(const {x,z} of [telPoint(d,sign*tell.h),telPoint(sign*tell.w,d)]){
     if(nav.clear(x,z,7.7))throw new Error('Perimeter gap at '+[x,z])
    }
   }
  }
  const gate=telPath.sample(telPath.summit)
  expect(nav.position(gate.x,gate.z,7)).toBeDefined()
  fence.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();o.material.dispose()}})
 })
 it('advances the gait by lane distance, with continuous laps, slower bends and no reverse movement',()=>{
  for(const running of [true,false]){
   const pace=trailPace(running),dt=1/40
   const lane=running?.53:-.53
   const start=telPath.sample(pace.at(0).s,lane)
   let last=start,odometer=0,err=0,peak=0,slow=10,bank=0
   for(let i=1;i*dt<=2*pace.duration;i++){
    const {s,distance,speed,bank:lean}=pace.at(i*dt),p=telPath.sample(s,lane)
    if(distance<=odometer)throw new Error('Gait reversal at '+i)
    err=Math.max(err,Math.abs(p.distanceTo(last)-(distance-odometer)))
    peak=Math.max(peak,speed);slow=Math.min(slow,speed);bank=Math.max(bank,Math.abs(lean))
    last=p;odometer=distance
   }
   expect(start.distanceTo(telPath.sample(pace.at(pace.duration).s,lane))).toBeLessThan(.00001)
   expect(peak).toBeCloseTo(running?3.68:1.32,2)
   expect(bank).toBeLessThan(.20)
   expect(slow).toBeLessThan(peak*.91)
   expect(err).toBeLessThan(.006)
   expect(pace.at(2*pace.duration).distance).toBeCloseTo(2*pace.lap,4)
  }
 })
})
