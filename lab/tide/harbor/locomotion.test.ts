import {describe,it,expect} from 'vitest'
import * as T from 'three'
import {WalkSurface,EYE_HEIGHT} from './navigation'
import {Body,EyeRig,RUN_SPEED,WALK_SPEED,type Feel} from './locomotion'
const still={forward:0,strafe:0,run:false},ahead={forward:1,strafe:0,run:false},sprint={forward:1,strafe:0,run:true}
const east=Math.PI/2
function world(setup?:(nav:WalkSurface)=>void,ground:(x:number,z:number)=>number=()=>.4){
 const nav=new WalkSurface(ground);setup?.(nav)
 const events:Feel[]=[],body=new Body(nav,e=>events.push(e))
 body.place(nav.spawn(0,0,.4)!)
 const run=(seconds:number,input=still,yaw=east,fps=60)=>{for(let i=0;i<seconds*fps;i++)body.step(1/fps,input,yaw)}
 return {nav,body,events,run}
}
function block(nav:WalkSurface,x0:number,x1:number,top:number,z=4){
 const m=new T.Mesh(new T.BoxGeometry(x1-x0,top,2*z));m.position.set((x0+x1)/2,top/2,0);m.updateMatrixWorld();nav.addObject(m)
}
describe('first-person movement',()=>{
 it('accelerates to a walk and to a run, then stops without sliding away',()=>{
  const {body,run}=world()
  run(1,ahead);expect(body.speed).toBeCloseTo(WALK_SPEED,1)
  run(1.5,sprint);expect(body.speed).toBeCloseTo(RUN_SPEED,1)
  const x=body.position.x;run(1);expect(body.speed).toBe(0);expect(body.position.x-x).toBeLessThan(.6)
 })
 it('reports every change of position, even in a slow frame that ends at rest',()=>{
  for(const fps of [9,14,25,60]){
   const {body,run}=world();run(1,ahead,east,fps)
   let shown=body.position.clone()
   for(let i=0;i<fps*2;i++)if(body.step(1/fps,still,east))shown=body.position.clone()
   expect(body.speed).toBe(0);expect(shown.distanceTo(body.position)).toBe(0)
  }
 })
 it('jumps to the same height at 30 and 144 frames per second',()=>{
  const peaks=[30,144].map(fps=>{const {body}=world();body.jump();let top=0;for(let i=0;i<fps*1.2;i++){body.step(1/fps,still,east);top=Math.max(top,body.foot)}expect(body.mode).toBe('ground');expect(body.foot).toBeCloseTo(.4,4);return top-.4})
  expect(peaks[0]).toBeGreaterThan(.7);expect(peaks[0]).toBeLessThan(.95);expect(Math.abs(peaks[0]-peaks[1])).toBeLessThan(.05)
 })
 it('runs and jumps over a thin barrier that stops a walker',()=>{
  const fence=(nav:WalkSurface)=>block(nav,6,6.06,.4+.55)
  const a=world(fence);a.run(6,ahead);expect(a.body.position.x).toBeLessThan(6)
  const b=world(fence);while(b.body.position.x<4.6)b.body.step(1/60,sprint,east)
  b.body.jump();b.run(1.2,sprint);expect(b.body.position.x).toBeGreaterThan(6.5);expect(b.body.foot).toBeCloseTo(.4,2)
 })
 it('climbs a waist-high block and comes down on the other side',()=>{
  const {body,events,run}=world(nav=>block(nav,2,4,1.4))
  run(2,ahead);expect(body.position.x).toBeLessThan(2);expect(body.foot).toBeCloseTo(.4,2)
  body.jump();run(.8,ahead);expect(body.foot).toBeCloseTo(1.4,2);expect(events.some(e=>e.kind==='climb')).toBe(true)
  run(3,sprint);expect(body.position.x).toBeGreaterThan(4.3);expect(body.foot).toBeCloseTo(.4,2)
 })
 it('cannot climb, jump or run through a tall wall',()=>{
  const {body,run}=world(nav=>block(nav,3,3.2,3))
  for(let i=0;i<8;i++){body.jump();run(.7,sprint)}
  expect(body.position.x).toBeLessThan(2.95)
 })
 it('never jumps into the sea or out of the park',()=>{
  const {body,run}=world(undefined,x=>x<5?.4:-2)
  for(let i=0;i<8;i++){run(.4,sprint);body.jump();run(.8,sprint)}
  expect(body.position.x).toBeLessThan(5.01);expect(body.foot).toBeCloseTo(.4,2)
  const far=world(undefined,()=>.4);far.run(60,sprint,-east);expect(far.body.position.x).toBeGreaterThan(-168.01)
 })
 it('slides along an oblique wall instead of sticking',()=>{
  const {body,run}=world(nav=>{const m=new T.Mesh(new T.BoxGeometry(.2,3,30));m.position.set(3,1.5,0);m.rotation.y=.35;m.updateMatrixWorld();nav.addObject(m)})
  run(5,ahead);expect(Math.abs(body.position.z)).toBeGreaterThan(.8)
 })
 it('reports footfalls with distance and smooths stair steps in the camera only',()=>{
  const {body,events,run}=world(nav=>block(nav,2,8,.4+.17))
  const rig=new EyeRig(true);run(.5,ahead);const n=events.length;run(2,ahead)
  expect(events.length-n).toBeGreaterThanOrEqual(4)
  body.place(new T.Vector3(1.9,.4+EYE_HEIGHT,0));let lowest=0
  for(let i=0;i<30;i++){body.step(1/60,ahead,east);rig.update(1/60,body,east,0);lowest=Math.min(lowest,rig.offset.y)}
  expect(body.foot).toBeCloseTo(.57,3);expect(lowest).toBeLessThan(-.09);expect(Math.abs(rig.offset.y)).toBeLessThan(.05)
 })
})
