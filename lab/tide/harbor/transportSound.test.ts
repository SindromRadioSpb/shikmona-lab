import {expect,it,vi} from 'vitest'
import * as T from 'three'
import {trainImage} from './transportSound'
vi.mock('../roomSound',()=>({coastalOutput:()=>undefined}))

it('pans the passing train through the listener and fades the far bend',()=>{
 const eye=new T.Vector3(7,1.7,0),frame=new T.Matrix4().makeTranslation(7,0,0)
 const cars=[-14,14].map(x=>{
  const car=new T.Object3D();car.position.set(x,1.25,-21);return car
 })
 const right=new T.Vector3(1,0,0)
 const signal=()=>trainImage(cars,frame,eye,right)
 const middle=signal()
 expect(middle.pan).toBeCloseTo(0,6)
 expect(middle.level).toBeGreaterThan(.49)
 eye.x+=46
 const left=signal()
 expect(left.pan).toBeLessThan(-.5)
 expect(left.level).toBeLessThan(middle.level)
 expect(trainImage(cars,frame,eye,right.clone().negate()).pan).toBeCloseTo(-left.pan)
 eye.x=327
 expect(signal().level).toBe(0)
 for(const car of cars)car.visible=false
 expect(signal().pan).toBe(0)
 expect(signal().level).toBe(0)
})
