import {describe,it,expect} from 'vitest'
import {accepts,contact,evaluate,points,zone} from './model'

const grid=(index:number)=>points.slice(0,9).map((_,i)=>contact(index,i))
describe('Участок пластины 80 × 40 мм',()=>{
 it('отличает свободную зону от ориентированной, считает ширину по нормали',()=>{
  const f=evaluate('flatness',0,511)!
  expect(f.distance).toBeCloseTo(30/Math.hypot(1,100/80000),10)
  expect(f.inside).toBe(true)
  expect(f.high(0,0)-f.low(0,0)).toBeCloseTo(30,10)
  const p=evaluate('parallelism',0,511)!
  expect(p.distance).toBe(100)
  expect(p.inside).toBe(false)
  expect(p.low(-40,20)).toBe(p.low(40,-20))
 })
 it('наклонённая плоскость без выпуклости имеет нулевое отклонение формы',()=>{
  expect(evaluate('flatness',1,511)?.distance).toBe(0)
  expect(evaluate('parallelism',1,511)?.distance).toBe(100)
  const tilted=grid(1).map(p=>({...p,h:p.h+4*p.y+150}))
  expect(zone('flatness',tilted).distance).toBe(0)
  expect(zone('parallelism',tilted).distance).toBe(260)
 })
 for(const method of ['parallelism','flatness'] as const){
  it(method+' — граница включена',()=>{
   expect(evaluate(method,2,511)).toMatchObject({distance:60,inside:true})
  })
  it(method+' — для скрытого выступа необходимо измерить точку №10',()=>{
   expect(evaluate(method,3,511)).toBeNull()
   expect(evaluate(method,0,510)).toBeNull()
   expect(grid(3)).toEqual(grid(0))
   const result=evaluate(method,3,1023)!
   expect(result.inside).toBe(false)
   expect(result.distance).toBeCloseTo(method==='parallelism'?175:150,3)
   for(const p of points.map((_,i)=>contact(3,i))){
    expect(result.low(p.x,p.y)).toBeLessThanOrEqual(p.h+1e-8)
    expect(result.high(p.x,p.y)).toBeGreaterThanOrEqual(p.h-1e-8)
   }
  })
 }
 it('принимает точку и запятую, проверяет четыре десятичных знака в мм',()=>{
  for(const s of ['0,03','0.0300',' 0.030 '])expect(accepts(s,29.99998)).toBe(true)
  for(const s of ['',',','30','0,03,0','0.3','0.0301','-0.03','3e-2','0,03 мм'])expect(accepts(s,29.99998)).toBe(false)
 })
})
