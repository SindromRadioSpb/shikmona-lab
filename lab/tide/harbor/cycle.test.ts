import {describe,it,expect} from 'vitest'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {coastalCycle,cycleCamera,cycleDistance,ridePoint} from './cycle'
import {cyclePoint,cycleStart,cycleEnd,cycleGrade,nearCycle} from './cycleProfile'
import {machine} from './cycleBike'
import {humphreyTraffic,streetDistance,streetPose} from './cycleTraffic'
import {rails,railCut} from './railProfile'
import {boulevard} from './distantTerrain'
import {vehicles} from './roadBody'

const floor=(x:number,z:number)=>cycleGrade(x,z,2)
const Y=new T.Vector3(0,1,0)
const camera=new T.PerspectiveCamera(19,2,.08,1600)

function site(){
 const terrain=new T.Group()
 terrain.rotation.y=38*Math.PI/180
 terrain.position.set(-9,0,-6).applyAxisAngle(Y,terrain.rotation.y)
 const land=new T.Mesh(new T.BufferGeometry(),new T.MeshStandardMaterial())
 land.name='Shikmona land'
 terrain.add(land)
 terrain.updateMatrixWorld(true)
 return terrain
}

describe('North cycleway at Hubert Humphrey Street',()=>{
 it('leaves the old visitor area, the two tracks and HaHagana boulevard untouched',()=>{
  const p=new T.Vector3()
  let delta=0,overlaps=0
  function check(x:number,z:number,y=2.47){
   delta=Math.max(delta,Math.abs(cycleGrade(x,z,y)-y))
   if(nearCycle(x,z))overlaps++
  }
  for(let x=-170;x<=55;x+=2)for(let z=-192;z<=43;z+=2){
   p.set(x,0,z).applyAxisAngle(Y,-38*Math.PI/180)
   check(p.x+9,p.z+6)
  }
  for(const line of rails)for(let d=line.start;d<=line.end;d+=2){
   for(const side of [-3.86,-1.82,0,1.82,3.86]){
    line.sample(d,p,side)
    check(p.x,p.z,railCut(p.x,p.z,8))
   }
  }
  for(let d=-690;d<=654;d+=1.1)for(const offset of [-11.53,-6.39,0,6.39,11.53]){
   const [x,z]=boulevard(d,offset)
   check(x,z)
  }
  expect(delta).toBe(0)
  expect(overlaps).toBe(0)
  // Include the last, incomplete grid chord in the elevation query.
  const end=cyclePoint(916)
  expect(cycleGrade(end.x,end.z,12)).toBe(12)
 })

 it('keeps both the painted lane and its graded shelf continuous',()=>{
  let grade=0,cross=0,drift=0
  const a=new T.Vector3(),b=new T.Vector3()
  for(let d=cycleStart;d<cycleEnd;d+=.333){
   cyclePoint(d,0,a);cyclePoint(d+.151,0,b)
   grade=Math.max(grade,Math.abs(a.y-b.y)/.151)
   for(const s of [-1.41,1.41]){
    cyclePoint(d,s,b)
    cross=Math.max(cross,Math.abs(b.y-a.y)/1.41)
    drift=Math.max(drift,Math.abs(floor(b.x,b.z)-b.y))
   }
  }
  expect(grade).toBeLessThan(.05)
  expect(cross).toBeCloseTo(.014,5)
  expect(drift).toBeLessThan(.004)
 })

 it('keeps the four road vehicles outside the cycle lane and the tracking camera',()=>{
  const terrain=site(),inverse=terrain.matrixWorld.clone().invert(),pose=streetPose()
  const eye=new T.Vector3(),aim=new T.Vector3(),p=new T.Vector3(),q=new T.Vector3()
  const local=new T.Matrix4()
  let eyeGap=Infinity,riderGap=Infinity
  for(let j=0;j<=1900;j++){
   const t=j/50,brake=T.MathUtils.clamp(t-16,0,4)
   cycleCamera(Math.min(t,20)-brake*brake/8,eye,aim)
   eye.y+=2.1*T.MathUtils.smoothstep(t,20,25)
   eye.applyMatrix4(inverse)
   ridePoint(cycleDistance(t),p)
   for(const v of humphreyTraffic){
    const d=streetDistance(v,t),model=vehicles[v.style]
    local.copy(pose(v.style,d,v.speed)).invert()
    const clearance=(w:T.Vector3)=>{
     q.copy(w).applyMatrix4(local)
     return Math.hypot(Math.max(0,Math.abs(q.x)-model.length/2),Math.max(0,Math.abs(q.z)-1.10))
    }
    eyeGap=Math.min(eyeGap,clearance(eye));riderGap=Math.min(riderGap,clearance(p))
   }
  }
  expect(eyeGap).toBeGreaterThan(.55)
  expect(riderGap).toBeGreaterThan(1.46)
 })

 it('fits both axles, hands and feet over the whole ride without modifying the donor rig',async()=>{
  const module='node:fs/promises'
  const {readFile}=await import(module)
  const data=await readFile(new URL('./stop-traveller.glb',import.meta.url))
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  loader.register(()=>({name:'skip image decode',loadTexture:async()=>new T.Texture()}))
  const asset=await loader.parseAsync(Uint8Array.from(data).buffer,'')
  const original=asset.scene.getObjectByProperty('isSkinnedMesh',true) as T.SkinnedMesh
  const terrain=site()
  const ride=coastalCycle(asset,terrain,floor,{value:0},new T.Texture())
  const {frame,cycle,rider}=ride
  const {person,footRest,handRest,sole}=rider!
  const body=person.getObjectByProperty('isSkinnedMesh',true) as T.SkinnedMesh
  expect(body.geometry).not.toBe(original.geometry)
  expect(body.material).not.toBe(original.material)
  expect(original.geometry.hasAttribute('tailor')).toBe(false)
  expect(asset.scene.getObjectByName('Cycle / vented helmet and sun glasses')).toBeUndefined()
  terrain.updateMatrixWorld(true)
  const road=terrain.getObjectByName('Hubert Humphrey / separated path') as T.Mesh
  const ray=new T.Raycaster()
  const v=new T.Vector3(),w=new T.Vector3(),up=new T.Vector3(),s=new T.Vector3(),axle=new T.Vector3()
  const inv=new T.Matrix4(),rot=new T.Quaternion(),q=new T.Quaternion()
  const pressure=new T.Vector3(0,.0115,0),grasp=new T.Vector3(0,-.046,.065)
  const positions=body.geometry.attributes.tailor
  const feet=[-1,1].map(side=>Array.from({length:positions.count},(_,i)=>i)
   .filter(i=>positions.getY(i)<.031&&positions.getX(i)*side>0))
  let pedalError=0,handError=0,soleError=0,tyreError=0
  for(let t=-16;t<=119;t++){
   cycleCamera(t,camera.position,v)
   camera.lookAt(v);camera.updateMatrixWorld()
   ride.update(t,true,camera)
   expect(frame.visible).toBe(true)
   inv.copy(cycle.group.matrixWorld).invert()
   rot.copy(cycle.group.getWorldQuaternion(q)).invert()
   frame.getWorldQuaternion(q);up.copy(Y).applyQuaternion(q)
   for(const wheel of [cycle.rearWheel,cycle.frontWheel]){
    wheel.getWorldPosition(v)
    axle.set(1,0,0).applyQuaternion(wheel.getWorldQuaternion(q))
    w.copy(up).projectOnPlane(axle).normalize()
    v.addScaledVector(w,-machine.radius)
    ray.set(s.copy(v).add(Y),w.copy(Y).negate())
    const hit=ray.intersectObject(road,false)[0]
    expect(hit).toBeDefined()
    tyreError=Math.max(tyreError,Math.abs(hit.distance-1))
    expect(wheel.rotation.x).toBeCloseTo(cycleDistance(t)/machine.radius,6)
   }
   expect(cycle.gear.rotation.x).toBeCloseTo(cycle.rearWheel.rotation.x*19/42+.52,6)
   for(const i of [0,1]){
    const side=i?'Left':'Right',hand=person.getObjectByName(side+'Hand')!,foot=person.getObjectByName(side+'Foot')!
    const contact=(bone:T.Object3D,target:T.Vector3,rest:T.Quaternion)=>{
     q.copy(rest).invert().premultiply(bone.getWorldQuaternion(new T.Quaternion())).premultiply(rot)
     return v.copy(target).applyQuaternion(q).add(s.setFromMatrixPosition(bone.matrixWorld).applyMatrix4(inv))
    }
    handError=Math.max(handError,contact(hand,grasp,handRest[i]).distanceTo(cycle.grips[i]))
    const pedal=cycle.pedals[i]
    w.copy(pressure).applyQuaternion(pedal.quaternion).add(pedal.position)
    pedalError=Math.max(pedalError,contact(foot,sole[i],footRest[i]).distanceTo(w))
    q.copy(pedal.quaternion).invert()
    let nearest=Infinity
    for(const k of feet[i]){
     body.getVertexPosition(k,v).applyMatrix4(body.matrixWorld).applyMatrix4(inv).sub(pedal.position).applyQuaternion(q)
     if(Math.abs(v.x)<.0495&&Math.abs(v.z)<.0455)nearest=Math.min(nearest,v.y-.0115)
    }
    soleError=Math.max(soleError,Math.abs(nearest))
   }
  }
  expect(handError).toBeLessThan(.0001)
  expect(pedalError).toBeLessThan(.0001)
  expect(soleError).toBeLessThan(.002)
  expect(tyreError).toBeLessThan(.003)
 },20000)
})
