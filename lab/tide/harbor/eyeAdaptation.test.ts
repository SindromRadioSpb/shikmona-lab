import {describe,expect,it} from 'vitest'
import {EyeAdaptation} from './eyeAdaptation'

const roof=(x:number,z:number)=>z>-4&&z<20
describe('eye adaptation',()=>{
 it('sees more shade when looking into the building than out of it',()=>{
  const out=EyeAdaptation.shade(roof,0,0,0),inside=EyeAdaptation.shade(roof,0,0,Math.PI)
  expect(inside).toBe(1);expect(out).toBeGreaterThan(.2);expect(out).toBeLessThan(.6)
  expect(EyeAdaptation.shade(roof,0,-30,0)).toBe(0)
 })
 it('opens slowly, closes quickly and returns to the exact day exposure',()=>{
  const eye=new EyeAdaptation()
  const a=eye.follow(1,.5);expect(a).toBeGreaterThan(1.05);expect(a).toBeLessThan(1.25)
  for(let i=0;i<400;i++)eye.follow(1,1/60)
  const open=eye.follow(1,0);expect(open).toBeCloseTo(2**.62,2)
  const b=eye.follow(0,.5);expect(open-b).toBeGreaterThan(a-1)
  expect(eye.settle(0)).toBe(1)
 })
})
