import {coastalTransit} from './yardSurveyTransit'
import {WalkSurface} from './navigation'
import {expect,it,vi} from 'vitest'
import * as T from 'three'
import {coastalRail} from './coastalRail'
import {rails,railCut,withinRails} from './railProfile'
import {viewpoints} from './viewpoints'
import {israelTrain} from './israelTrain'

it('keeps both running lines on a gentle grade, with space for the bodies and a clear verge',()=>{
 for(const {points,sample,start,end} of rails){
  expect(end-start).toBeGreaterThan(2950)
  let slope=0
  for(let i=1;i<points.length;i++)slope=Math.max(slope,Math.abs(points[i].y-points[i-1].y)/3)
  expect(slope).toBeLessThan(.014)
  for(let d=-450;d<420;d+=11){
   const p=sample(d)
   expect(withinRails(p.x,p.z)).toBe(true)
   expect(railCut(p.x,p.z,40)).toBeCloseTo(p.y-.49,1)
  }
 }
 for(let d=-720;d<520;d+=5){
  const p=rails[0].sample(d),q=rails[1].sample(d)
  const left=new T.Vector3(0,1,0).cross(rails[0].sample(d+1).sub(p).normalize())
  expect(q.sub(p).dot(left)).toBeGreaterThan(4.65)
  const park=rails[1].sample(d,undefined,-5)
  expect(withinRails(park.x,park.z)).toBe(false)
 }
})

it('articulates the cars at their bogies and clears the full train before wrapping',()=>{
 const root=new T.Group(),move=coastalRail(root),cars=israelTrain()
 const initial=root.children[0].children[0].position.clone()
 let gap=0,tilt=0,checked=0
 const empty=[false,false]
 for(let t=0;t<142;t+=.5){
  move(t)
  root.children.forEach((train,line)=>{
   const visible=train.children.filter(o=>o.visible)
   if(!visible.length)empty[line]=true
   for(let i=0;i<cars.length;i++){
    const mesh=train.children[i]
    if(!mesh.visible)continue
    const axis=new T.Vector3(1,0,0).applyQuaternion(mesh.quaternion)
    tilt=Math.max(tilt,Math.abs(axis.y))
    if(i&&train.children[i-1].visible){
     const before=train.children[i-1]
     const joint=new T.Vector3(-cars[i-1].length/2,0,0).applyQuaternion(before.quaternion).add(before.position)
     gap=Math.max(gap,joint.distanceTo(axis.multiplyScalar(cars[i].length/2).add(mesh.position)))
     checked++
    }
   }
  })
 }
 expect(empty).toEqual([true,true])
 expect(checked).toBeGreaterThan(3900)
 expect(tilt).toBeLessThan(.014)
 expect(gap).toBeLessThan(.15)
 move(0)
 expect(root.children[0].children[0].position.equals(initial)).toBe(true)
 const {eye,target,fov}=viewpoints.railway
 const cam=new T.PerspectiveCamera(fov,1.5,1,1500)
 cam.position.set(...eye);cam.lookAt(...target);cam.updateMatrixWorld()
 const projected=initial.applyAxisAngle(new T.Vector3(0,1,0),38*Math.PI/180)
 projected.sub(new T.Vector3(9,0,6).applyAxisAngle(new T.Vector3(0,1,0),38*Math.PI/180))
 projected.y+=2.5;projected.project(cam)
 expect(Math.abs(projected.x)).toBeLessThan(.55)
 expect(Math.abs(projected.y)).toBeLessThan(.4)
})

it('stops the walker on the seaward side of the mesh before either track',async()=>{
 const loader=vi.spyOn(T.TextureLoader.prototype,'loadAsync').mockResolvedValue(new T.Texture())
 try{
  const yard=await coastalTransit(()=>4)
  yard.rotation.y=38*Math.PI/180
  yard.position.set(-9,0,-6).applyAxisAngle(new T.Vector3(0,1,0),yard.rotation.y)
  yard.updateMatrixWorld(true)
  for(const d of [-365,-315,-278]){
   const point=(s:number)=>yard.localToWorld(rails[1].sample(d,undefined,s))
   const edge=point(-3.86),park=point(-8),target=point(0)
   const nav=new WalkSurface(()=>edge.y-.49)
   nav.addObject(yard)
   const visitor=nav.spawn(park.x,park.z,edge.y-.49)!
   expect(visitor).toBeDefined()
   const stop=nav.move(visitor,target.x-park.x,target.z-park.z)
   expect(stop.x).toBeGreaterThan(edge.x+.12)
   expect(nav.clear(edge.x,edge.z,edge.y+.36)).toBe(false)
  }
 }finally{loader.mockRestore()}
})
