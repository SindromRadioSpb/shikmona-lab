import {describe,it,expect} from 'vitest'
import * as T from 'three'
import {coastalTraffic,trafficSchedule} from './avenueTraffic'
import {laneAt,inLanePlanting,laneLevel,vergeRise} from './serviceLane'
import {kerbCourse} from './kerb'
import {WalkSurface} from './navigation'

describe('Coastal access in view 106',()=>{
 it('keeps the clear strip outside the service plantings and reserves the hose gap',()=>{
  for(let x=-66;x<-38;x+=.17){
   expect(inLanePlanting(x,laneAt(x,0))).toBe(false)
   expect(inLanePlanting(x,laneAt(x,3.08))).toBe(false)
  }
  expect(inLanePlanting(-57,laneAt(-57,-2.51))).toBe(true)
  expect(inLanePlanting(-53.19,laneAt(-53.19,-2.11))).toBe(false)
  expect(inLanePlanting(-53.07,laneAt(-53.07,3.92))).toBe(true)
 })
 it('crosses a worn kerb and continues along the paving without hitting the grout',()=>{
  const m=new T.MeshStandardMaterial()
  const edge=kerbCourse((f,s)=>[-60+f*8,laneLevel(-60+f*8),s+8],1,1,10,m)
  const g=edge.geometry
  for(const key of ['position','color','uv','edgeProfile','normal']){
   expect(g.attributes[key].array.every(Number.isFinite)).toBe(true)
  }
  expect(g.index!.array.every(i=>i<g.attributes.position.count)).toBe(true)
  const nav=new WalkSurface((x,z)=>laneLevel(x)+(z>10.83?vergeRise:0))
  nav.addObject(edge)
  const start=nav.spawn(-59,10.2,laneLevel(-59))!
  const curb=nav.move(start,0,.55)
  expect(curb.y-start.y).toBeCloseTo(.13,2)
  const end=nav.move(curb,6,0)
  expect(end.x).toBeCloseTo(-53,3)
  expect(nav.move(end,0,.5).y).toBeCloseTo(laneLevel(-53)+vergeRise+1.68,3)
  m.dispose();g.dispose()
 })
})
describe('Road motion',()=>{
 it('retains spacing through the cycle boundary, with speeds in metres per second',()=>{
  const plans=trafficSchedule(()=>7)
  for(const time of [0,17,53,250,904]){
   for(const lane of [0,1,2,3]){
    const row=plans.filter(c=>c.lane===lane),length=row[0].length
    const d=row.map(c=>c.distance(time)).sort((a,b)=>a-b)
    d.push(d[0]+length)
    for(let i=1;i<d.length;i++)expect(d[i]-d[i-1]).toBeGreaterThan(9)
    const car=row[0],a=car.sample(120,new T.Vector3()),b=car.sample(120+car.speed,new T.Vector3())
    expect(a.distanceTo(b)).toBeCloseTo(Math.abs(car.speed),1)
   }
  }
 })
 it('updates without allocating new renderables and preserves the paused pose',()=>{
  const root=new T.Group()
  const update=coastalTraffic(root,()=>7)
  const cars=root.children[0] as T.InstancedMesh
  const matrices=()=>Array.from(cars.instanceMatrix.array)
  const start=matrices()
  update(3.5)
  expect(matrices()).not.toEqual(start)
  const paused=matrices();update(3.5)
  expect(matrices()).toEqual(paused)
  expect(root.children.length).toBe(4)
 })
})
