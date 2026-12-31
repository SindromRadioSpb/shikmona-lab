import {describe,it,expect} from 'vitest'
import * as T from 'three'
import {coastalTraffic,trafficSchedule,parkedTraffic} from './avenueTraffic'
import {vehicles} from './roadBody'
import {RidgeContact} from './ridgeContact'
import {busStops} from './roadside'
import {boulevard,roadGrade} from './distantTerrain'
import {rails,railCut} from './railProfile'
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

describe('HaHagana boulevard',()=>{
 const floor=(x:number,z:number)=>roadGrade(x,z,railCut(x,z,7))
 const traffic=trafficSchedule(floor)
 const services=traffic.filter(v=>v.style==='Bus')

 it('keeps the raised stops level, without lifting the rail bench',()=>{
  let bank=0,grade=0,clearance=Infinity
  for(let t=-660;t<610;t++)for(const side of [-1,1]){
   const offset=6.39*side
   const at=(cross:number,d=t)=>{const [x,z]=boulevard(d,cross);return floor(x,z)}
   bank=Math.max(bank,Math.abs(at(offset-1.11)-at(offset+1.11))/2.22)
   grade=Math.max(grade,Math.abs(at(offset,t+1)-at(offset)))
   if(Math.abs(t)<64){
    const near=side*8.37,far=side*11.52
    bank=Math.max(bank,Math.abs(at(near)-at(far))/3.15)
   }
  }
  for(const line of rails)for(let t=line.start;t<line.end;t+=1.28){
   for(const side of [-1.81,1.81]){
    const p=line.sample(t,new T.Vector3(),side)
    clearance=Math.min(clearance,p.y-floor(p.x,p.z))
   }
  }
  expect(grade).toBeLessThan(.055)
  expect(bank).toBeLessThan(.017)
  expect(clearance).toBeGreaterThan(.40)
 })
 it('holds the three right-hand doors shut while rolling and opens them only at the kerb',()=>{
  expect(services.map(v=>v.lane)).toEqual([0,3])
  const root=new T.Group(),move=coastalTraffic(root,floor)
  const body=root.getObjectByName('Haifa / Egged K9U') as T.InstancedMesh
  const doors=root.getObjectByName('Haifa / electric sliding doors') as T.InstancedMesh
  const pose=new T.Matrix4(),p=new T.Vector3(),q=new T.Vector3()
  services.forEach((bus,i)=>{
   const service=bus.service!
   let open=0,full=0,positionError=0,peakAcceleration=0
   const dt=.05
   const diff=(x:number)=>T.MathUtils.euclideanModulo(x+.5*bus.length,bus.length)-.5*bus.length
   for(let t=0;t<service.period;t+=dt){
    const d=bus.distance(t),forward=diff(bus.distance(t+dt)-d),back=diff(d-bus.distance(t-dt))
    peakAcceleration=Math.max(peakAcceleration,Math.abs(forward-back)/(dt*dt))
    if(!service.doors(t))continue
    open+=dt
    positionError=Math.max(positionError,Math.abs(d-service.stop),Math.abs(forward),Math.abs(back))
    if(service.doors(t)>.999)full=t
   }
   expect(open).toBeGreaterThan(3.78)
   expect(positionError).toBeLessThan(.00001)
   expect(peakAcceleration).toBeLessThan(1.68)
   expect(full).toBeGreaterThan(0)
   move(full)
   body.getMatrixAt(i,pose)
   const [x,z]=boulevard(busStops[i],8.373*Math.sign(bus.speed))
   p.set(0,0,vehicles.Bus.width/2).applyMatrix4(pose)
   const gap=Math.hypot(x-p.x,z-p.z)
   expect(gap).toBeGreaterThan(.12)
   expect(gap).toBeLessThan(.24)
   for(let j=0;j<3;j++){
    const n=6*i+2*j
    doors.getMatrixAt(n,pose);p.setFromMatrixPosition(pose)
    doors.getMatrixAt(n+1,pose);q.setFromMatrixPosition(pose)
    expect(p.distanceTo(q)).toBeGreaterThan(1.1)
   }
  })
 })
 it('maintains bumper gaps through complete service cycles, including all braking stages',()=>{
  let minGap=Infinity,minLane=Infinity
  for(const lane of [0,1,2,3]){
   const row=traffic.filter(v=>v.lane===lane)
   for(let t=0;t<220;t+=.15){
    const distances=row.map(v=>({d:v.distance(t),half:vehicles[v.style].length*v.scale*.5})).sort((a,b)=>a.d-b.d)
    for(let i=0;i<row.length;i++){
     const next=distances[(i+1)%row.length],a=distances[i]
     minGap=Math.min(minGap,next.d-a.d-a.half-next.half+(i===row.length-1?row[0].length:0))
    }
   }
  }
  for(let t=-659;t<610;t+=.72){
   const [x,z]=boulevard(t,2.65)
   for(let d=-2;d<=2;d+=.08){
    const [u,v]=boulevard(t+d,6.39)
    minLane=Math.min(minLane,Math.hypot(x-u,z-v))
   }
  }
  // Largest mirror spans of an electric bus and a wide saloon.
  expect(minLane).toBeGreaterThan(1.69+1.12+.32)
  expect(minGap).toBeGreaterThan(17)
 })
 it('rejects overlapping or steep parking sites and preserves the grade of the accepted one',()=>{
  const root=new T.Group(),sites=[0,2,8].map(x=>({matrix:new T.Matrix4().makeTranslation(x,0,0),color:new T.Color()}))
  parkedTraffic(root,sites,(x,z)=>7+.05*x+(x>4?.28:.032)*z,new RidgeContact())
  expect(root.children.map(m=>(m as T.InstancedMesh).count)).toEqual([1,0,0])
  const pose=new T.Matrix4()
  ;(root.children[0] as T.InstancedMesh).getMatrixAt(0,pose)
  expect(pose.elements[13]).toBeCloseTo(7.002,3)
  expect(pose.elements[1]/pose.elements[0]).toBeCloseTo(.05,3)
  expect(pose.determinant()).toBeCloseTo(1,4)
 })
})
