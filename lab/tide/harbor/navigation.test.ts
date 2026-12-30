import {describe,it,expect} from 'vitest'
import * as T from 'three'
import {WalkSurface,EYE_HEIGHT,lookDirection,orientation,turn,validSavedPose,lookScale,visitorFov} from './navigation'
const v=(x:number,y:number,z:number)=>({x,y,z})
describe('visitor navigation',()=>{
 it('preserves the wide shot and slows the narrow lens on resize',()=>{
  expect(visitorFov(2)).toBe(55);expect(visitorFov(.72)).toBe(66)
  expect(visitorFov(2,6.44)).toBe(6.44)
  expect(visitorFov(.75,6.44)).toBeCloseTo(12.84,1)
  expect(lookScale(6.44)).toBeLessThan(.12)
  expect(lookScale(55)).toBeCloseTo(1,2)
 })
 it('rotates view in place and round-trips heading',()=>{const eye=new T.Vector3(12,1.9,-2),target=eye.clone().add(lookDirection(.8,.4));expect(orientation(eye,target)).toEqual(expect.objectContaining({yaw:expect.closeTo(.8),pitch:expect.closeTo(.4)}));let h=turn(.8,.4,1000,0);expect(h.pitch).toBeCloseTo(.4);expect(eye.toArray()).toEqual([12,1.9,-2]);expect(lookDirection(h.yaw,h.pitch).length()).toBeCloseTo(1)})
 it('walks at human height, refuses sea and steep drop',()=>{let w=new WalkSurface((x)=>x<2?.4:-2);let p=w.spawn(0,0,.4)!;expect(p.y).toBeCloseTo(.4+EYE_HEIGHT);let next=w.move(p,5,0);expect(next.x).toBeLessThan(2);expect(next.x).toBeGreaterThan(1.5)})
 it('does not tunnel through a wall even with long input',()=>{let w=new WalkSurface(()=>.4);w.add(v(1,0,-2),v(1,3,-2),v(1,3,2));w.add(v(1,0,-2),v(1,3,2),v(1,0,2));const p=w.spawn(0,0,.4)!;const q=w.move(p,4,0);expect(q.x).toBeLessThan(.85);expect(q.x).toBeGreaterThan(.5)})
 it('supports raised walkway over water and blocks low ceiling',()=>{let w=new WalkSurface(()=>-2);w.add(v(-2,.32,-2),v(2,.32,-2),v(2,.32,2));w.add(v(-2,.32,-2),v(2,.32,2),v(-2,.32,2));const p=w.spawn(0,0,.32)!;expect(p.y).toBeCloseTo(.32+EYE_HEIGHT);expect(w.move(p,4,0).x).toBeLessThan(2);w.add(v(-2,1.4,-2),v(2,1.4,-2),v(2,1.4,2));w.add(v(-2,1.4,-2),v(2,1.4,2),v(-2,1.4,2));expect(w.position(0,0,.32)).toBeUndefined()})
 it('keeps a continuous wall through decorative chips and excludes enclosed furniture',()=>{
  const solver=new WalkSurface(()=>.32)
  const face=new T.Mesh(new T.BoxGeometry(.035,.02,.02))
  face.userData.walkPlane=[new T.Vector3(0,0,-1),new T.Vector3(0,0,1),new T.Vector3(0,3,1),new T.Vector3(0,3,-1)]
  face.position.x=2
  const inset=new T.Mesh(new T.BoxGeometry(1,3,1))
  inset.userData.interiorOnly=true
  const group=new T.Group();group.add(face,inset);group.updateMatrixWorld();solver.addObject(group)
  const p=solver.spawn(0,0,.32,0)!
  expect(p.x).toBe(0)
  expect(solver.move(p,5,0).x).toBeGreaterThan(1.5)
  expect(solver.move(p,5,0).x).toBeLessThan(1.8)
 })
 it('rejects broken saved coordinates',()=>{expect(validSavedPose({x:1,y:2,z:3,yaw:1,pitch:.5})).toBe(true);expect(validSavedPose({x:1,y:2,z:3,yaw:1,pitch:2})).toBe(false);expect(validSavedPose({x:1,y:NaN,z:3,yaw:1,pitch:0})).toBe(false)})
})
