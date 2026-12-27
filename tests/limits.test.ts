import {it,expect} from 'vitest'
import {inspect,pattern,initialHoles,virtual,sampleProfile} from '../app/limits'
it('MMR on a separate drawing, diameter and boundary in micrometres',()=>{
 expect(virtual).toBe(9700)
 for(const [i,d] of [9900,9950,10000,10050,10100].entries()){
  const h={d,x:100+i*25,y:0}
  expect(inspect(h).limit).toBe(200+i*50)
  expect(inspect(h).position.state).toBe(1)
  expect(inspect(h).passes).toBe(true)
  expect(inspect({...h,y:1}).passes).toBe(false)
  expect(inspect(h,false).limit).toBe(200)
 }
 expect(inspect({d:10000,x:80,y:80},false).ok).toBe(false)
 expect(inspect({d:10000,x:80,y:80}).ok).toBe(true)
})
it('one obstructed pin stops the group; an oversize bore passes but fails size',()=>{
 const a=initialHoles()
 expect(pattern(a).ok).toBe(true)
 a[3].d=9900
 expect(pattern(a).passes).toBe(false)
 a[3].d=10120
 expect(pattern(a).passes).toBe(true)
 expect(pattern(a).ok).toBe(false)
 expect(inspect({d:9899,x:0,y:0}).valid).toBe(false)
})
it('sampling alias and round reference',()=>{
 const model={amp:40,waves:3,angle:0}
 expect(sampleProfile(model,4).e).toBeCloseTo(.24,4)
 expect(sampleProfile(model,32).e).toBeCloseTo(.16,5)
 expect(sampleProfile(model,32).span).toBeCloseTo(.08,5)
 expect(sampleProfile({...model,angle:60},4).e).toBeCloseTo(.08,4)
 expect(sampleProfile({...model,waves:4},4).span).toBeCloseTo(0,5)
 for(const n of [4,32] as const){
  const r=sampleProfile({...model,amp:0},n)
  expect(r.diameter).toBeCloseTo(10)
  expect(r.e).toBeCloseTo(.16,6)
  expect(r.span).toBeCloseTo(0)
 }
})
