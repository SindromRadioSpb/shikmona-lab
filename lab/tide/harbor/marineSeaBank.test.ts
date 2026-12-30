import {expect,it} from 'vitest'
import * as T from 'three'
import {bankHeight,imprintBank} from './marineSeaBank'

it('keeps the reconstructed inlet below the walkway and encodes its surveyed axes in water metres',()=>{
 const pixels=new Uint8Array(1024*640*2)
 const map=new T.DataTexture(pixels,1024,640,T.RGFormat)
 pixels[10]=218
 imprintBank(map)
 expect(pixels[10]).toBe(218)
 let wet=0,high=-Infinity,low=Infinity,registrationError=0
 for(let j=0;j<640;j++)for(let i=0;i<1024;i++){
  const k=2*(j*1024+i)
  if(!pixels[k+1])continue
  const x=(i+.5)*.1-72-11.9,z=(j+.5)*.1-32-2.65
  const h=bankHeight(.145*x-.98943*z,-.98943*x-.145*z)
  registrationError=Math.max(registrationError,Math.abs(h-(pixels[k]/170-.55)))
  high=Math.max(high,h);low=Math.min(low,h)
  wet++
 }
 expect(wet).toBeGreaterThan(3500)
 expect(high).toBeLessThan(.16)
 expect(high).toBeGreaterThan(.09)
 expect(low).toBeLessThan(-.32)
 expect(registrationError).toBeLessThan(.003)
 map.dispose()
})
