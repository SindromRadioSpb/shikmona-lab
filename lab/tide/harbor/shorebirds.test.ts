import {expect,it} from 'vitest'
import * as T from 'three'
import {shorebirds} from './shorebirds'
import {joint,plumage} from './shorebirdsModel'
import {feedingLane,flightResponse,runs} from './shorebirdsMotion'

const bank=(x:number,z:number)=>.09-.21*(x-28.86)+.01*Math.sin(z*2)
function camera(){
 const cam=new T.PerspectiveCamera(23,1.65,.14,6500)
 cam.position.set(27.05,.688,-56.38);cam.lookAt(28.77,.18,-56.68)
 cam.updateMatrixWorld()
 return cam
}

it('retains the bill, folded tail and deployed wings at both resolutions',()=>{
 for(const compact of [false,true]){
  const g=plumage(compact),n=g.getAttribute('position').count
  for(const attr of Object.values(g.attributes)){
   expect(attr.count).toBe(n)
   expect(attr.array.every(Number.isFinite)).toBe(true)
  }
  expect(g.index!.array.every(i=>i<n)).toBe(true)
  expect(g.index!.count/3).toBeLessThan(compact?5100:11000)
  const size=(name:string)=>new T.Box3().setFromBufferAttribute(g.getAttribute(name) as T.BufferAttribute).getSize(new T.Vector3())
  expect(size('position').x).toBeCloseTo(200,0)
  expect(size('openPosition').z).toBeGreaterThan(340)
  expect(size('openPosition').z).toBeLessThan(362)
  g.dispose()
 }
})

it('keeps separate feeding lanes and retreats sooner during higher surf',()=>{
 for(const [i,r] of runs.entries()){
  const sample=feedingLane(i,bank)
  const point=new T.Vector3(),prev=new T.Vector3()
  const start=sample(0,true,new T.Vector3())
  let lo=Infinity,hi=-Infinity,dry=0,storm=0,step=0
  for(const clear of [true,false])for(let j=0;j<=360;j++){
   sample(j/20,clear,point)
   if(j>0)step=Math.max(step,Math.hypot(point.x-prev.x,point.z-prev.z))
   lo=Math.min(lo,point.x);hi=Math.max(hi,point.x)
   if(clear)dry+=point.x
   else storm+=point.x
   prev.copy(point)
  }
  expect(sample(0,true,point)).toEqual(start)
  expect(lo).toBeGreaterThanOrEqual(r.dry-.001)
  expect(hi).toBeLessThanOrEqual(r.wet+.001)
  expect(hi-lo).toBeGreaterThan(.14)
  expect(step).toBeLessThan(.052)
  expect(storm).toBeLessThan(dry)
  if(i)expect(r.z-r.width-runs[i-1].z-runs[i-1].width).toBeGreaterThan(.21)
 }
})

it('keeps one foot down, reaches the sand with the bill and freezes on pause',()=>{
 const {group,update}=shorebirds(bank,false)
 const [flock,shadow]=group.children as [T.InstancedMesh<T.BufferGeometry,T.MeshStandardMaterial>,T.Mesh]
 expect(group.children).toHaveLength(2)
 expect(flock.count).toBe(5)
 expect(shadow.layers.isEnabled(3)).toBe(true)
 const pose=flock.material.userData.bones.image.data as Float32Array
 const root=new T.Matrix4(),m=new T.Matrix4(),p=new T.Vector3(),cam=camera()
 let maxFoot=0,minBill=Infinity,steps=0,probes=0
 for(let frame=0;frame<=180;frame++){
  update(frame/30,true,cam,false)
  for(let i=0;i<flock.count;i++){
   flock.getMatrixAt(i,root)
   const height=(k:number,x:number,y:number)=>{
    m.fromArray(pose,16*(joint.count*i+k))
    p.set(x,y,0).applyMatrix4(m).multiplyScalar(.001).applyMatrix4(root)
    return p.y-bank(p.x,p.z)
   }
   const left=height(joint.toes,0,0),right=height(joint.toes+3,0,0)
   maxFoot=Math.max(maxFoot,Math.min(left,right))
   if(Math.abs(left-right)>.004)steps++
   const bill=height(joint.head,101,9.52)
   minBill=Math.min(minBill,bill)
   if(bill<.002)probes++
  }
 }
 expect(maxFoot).toBeLessThan(.002)
 expect(minBill).toBeGreaterThan(-.002)
 expect(probes).toBeGreaterThan(8)
 expect(steps).toBeGreaterThan(12)
 const poseBefore=pose.slice(),transforms=flock.instanceMatrix.array.slice()
 update(6,true,cam,false)
 expect(flock.instanceMatrix.array).toEqual(transforms)
 expect(pose).toEqual(poseBefore)
})

it('releases the feet at push-off and lands with intact leg lengths',()=>{
 const {group,update}=shorebirds(bank,true)
 const flock=group.children[0] as T.InstancedMesh<T.BufferGeometry,T.MeshStandardMaterial>
 const cam=camera(),m=new T.Matrix4(),v=new T.Vector3()
 const palette=flock.material.userData.bones.image.data as Float32Array
 let maxReach=0,maxSpan=0,highest=0
 for(let j=0;j<=472;j++){
  update(j/60,true,cam,j>0&&j<25)
  for(let i=0;i<flock.count;i++){
   flock.getMatrixAt(i,m)
   highest=Math.max(highest,m.elements[13])
   maxSpan=Math.max(maxSpan,flock.geometry.getAttribute('signalBird').getX(i))
   for(const leg of [joint.toes,joint.toes+3]){
    m.fromArray(palette,16*(joint.count*i+leg))
    maxReach=Math.max(maxReach,v.setFromMatrixPosition(m).length())
   }
  }
 }
 expect(maxReach).toBeLessThan(96)
 expect(highest).toBeGreaterThan(1.4)
 expect(maxSpan).toBe(1)
 expect(flock.geometry.getAttribute('signalBird').getX(0)).toBe(0)
})

it('continues over water while a visitor stays and returns after they leave',()=>{
 const alarm=flightResponse(),last=new T.Vector3()
 let step=0
 for(let j=0;j<=24*60;j++){
  const t=j/60,active=alarm.update(t,t<13)
  if(t>1&&t<13)expect(active&&alarm.offset.y>.5).toBe(true)
  if(t===24)expect(active).toBe(false)
  if(active)step=Math.max(step,last.distanceTo(alarm.offset))
  last.copy(alarm.offset)
 }
 expect(step).toBeLessThan(.21)
})
