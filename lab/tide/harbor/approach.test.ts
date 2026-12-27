import {describe,it,expect,vi} from 'vitest'
import * as T from 'three'
import {approach} from './approach'
import {WalkSurface,EYE_HEIGHT} from './navigation'

describe('Entrance from the parking court',()=>{
 it('supports the foot across the bevel of the landing in both directions',async()=>{
  const loader=vi.spyOn(T.TextureLoader.prototype,'loadAsync').mockImplementation(async()=>new T.Texture())
  try{
   const mesh=await approach()
   mesh.updateMatrixWorld(true)
   const nav=new WalkSurface(()=>1.51)
   nav.addObject(mesh)
   for(const stride of [.0275,.055,.10,.021]){
    let eye=nav.spawn(-43,-8.46,1.73)!
    for(let i=0;i<Math.ceil(6/stride);i++)eye=nav.move(eye,stride,0)
    expect(eye.x).toBeGreaterThan(-37.01)
    expect(eye.y-EYE_HEIGHT).toBeCloseTo(2.66,2)
    for(let i=0;i<Math.ceil(6/stride);i++)eye=nav.move(eye,-stride,0)
    expect(eye.x).toBeCloseTo(-43,3)
    expect(eye.y-EYE_HEIGHT).toBeCloseTo(1.73,2)
   }
   expect(nav.position(-36,-10.5,2.66)).toBeUndefined()
   const p=nav.spawn(-29,-8.46,2.66)!
   expect(nav.move(p,2,0).x).toBeLessThan(-28.2)
  }finally{loader.mockRestore()}
 },15000)
})
