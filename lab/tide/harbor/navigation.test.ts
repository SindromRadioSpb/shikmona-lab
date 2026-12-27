import {describe,it,expect} from 'vitest'
import * as T from 'three'
import {WalkSurface,EYE_HEIGHT,lookDirection,orientation,turn,validSavedPose} from './navigation'
const v=(x:number,y:number,z:number)=>({x,y,z})
describe('visitor navigation',()=>{
 it('rotates view in place and round-trips heading',()=>{const eye=new T.Vector3(12,1.9,-2),target=eye.clone().add(lookDirection(.8,.4));expect(orientation(eye,target)).toEqual(expect.objectContaining({yaw:expect.closeTo(.8),pitch:expect.closeTo(.4)}));let h=turn(.8,.4,1000,0);expect(h.pitch).toBeCloseTo(.4);expect(eye.toArray()).toEqual([12,1.9,-2]);expect(lookDirection(h.yaw,h.pitch).length()).toBeCloseTo(1)})
 it('walks at human height, refuses sea and steep drop',()=>{let w=new WalkSurface((x)=>x<2?.4:-2);let p=w.spawn(0,0,.4)!;expect(p.y).toBeCloseTo(.4+EYE_HEIGHT);let next=w.move(p,5,0);expect(next.x).toBeLessThan(2);expect(next.x).toBeGreaterThan(1.5)})
 it('does not tunnel through a wall even with long input',()=>{let w=new WalkSurface(()=>.4);w.add(v(1,0,-2),v(1,3,-2),v(1,3,2));w.add(v(1,0,-2),v(1,3,2),v(1,0,2));const p=w.spawn(0,0,.4)!;const q=w.move(p,4,0);expect(q.x).toBeLessThan(.85);expect(q.x).toBeGreaterThan(.5)})
 it('supports raised walkway over water and blocks low ceiling',()=>{let w=new WalkSurface(()=>-2);w.add(v(-2,.32,-2),v(2,.32,-2),v(2,.32,2));w.add(v(-2,.32,-2),v(2,.32,2),v(-2,.32,2));const p=w.spawn(0,0,.32)!;expect(p.y).toBeCloseTo(.32+EYE_HEIGHT);expect(w.move(p,4,0).x).toBeLessThan(2);w.add(v(-2,1.4,-2),v(2,1.4,-2),v(2,1.4,2));w.add(v(-2,1.4,-2),v(2,1.4,2),v(-2,1.4,2));expect(w.position(0,0,.32)).toBeUndefined()})
 it('rejects broken saved coordinates',()=>{expect(validSavedPose({x:1,y:2,z:3,yaw:1,pitch:.5})).toBe(true);expect(validSavedPose({x:1,y:2,z:3,yaw:1,pitch:2})).toBe(false);expect(validSavedPose({x:1,y:NaN,z:3,yaw:1,pitch:0})).toBe(false)})
})
