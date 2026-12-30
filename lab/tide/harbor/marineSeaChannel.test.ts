import {expect,it} from 'vitest'
import * as T from 'three'
import {rasterChannel,channelBounds} from './marineSeaChannel'
import {sillDepth} from './marineSeaPool'

it('keeps the taller Blender crest in overlap without changing the source bank mask',()=>{
 const g=new T.BufferGeometry()
 const {x,z,width,depth}=channelBounds
 const corners=[x,z,x+width,z,x,z+depth]
 const xyz=[1.21,.09].flatMap(h=>[corners[0],h,corners[1],corners[2],h,corners[3],corners[4],h,corners[5]])
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 g.setIndex([0,1,2,3,5,4])
 const pixels=new Uint8ClampedArray(16*16*4).fill(143)
 rasterChannel(g,pixels,16,16)
 const top=pixels[2]/255*2.8-1.4
 expect(Math.abs(top-1.21)).toBeLessThan(.006)
 expect(pixels[pixels.length-2]).toBe(0)
 expect(pixels.every((v,k)=>k%4===2||v===143)).toBe(true)
 g.dispose()
})

it('keeps both low spillways local to the rear lip of the pool',()=>{
 expect(sillDepth(78.94,-110.8)).toBeGreaterThan(.23)
 expect(sillDepth(77.05,-111.05)).toBeGreaterThan(.24)
 expect(sillDepth(78,-110.83)).toBe(0)
 expect(sillDepth(77.05,-114)).toBe(0)
 expect(sillDepth(78.94,-105)).toBe(0)
})
