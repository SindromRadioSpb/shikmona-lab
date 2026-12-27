import {describe,it,expect} from 'vitest'
import {ids,presets,model,complete,accepts,isOriented,validConfig,location,dev,fmt} from './model'

describe('Геометрия · проверка расчёта',()=>{
 it('подстановка округлённых координат скоса воспроизводит ответ до 1 мкм',()=>{
  const shown=(n:number)=>Number(fmt(n).replace(',','.').replace('−','-'))
  for(let shift=-150;shift<=150;shift+=5)for(const u of [-1,0,1]){
   const {point:[x,,z]}=location('angularity',{shift,slope:0,bow:0},u,0)
   const solved=(shown(z)-18)*.866025-shown(x)*.5
   expect(Math.abs(solved*1000-shift)).toBeLessThan(.5)
  }
 })
 for(const [i,id] of ids.entries()){
  it(id+' — образцы, полнота и граница',()=>{
   const results=presets(id).map(({config:c})=>model(id,c))
   const m=results[0]
   expect(m.width).toBe([40,90,80,40,70][i])
   expect(m.contacts).toHaveLength([3,9,3,3,6][i])
   expect(complete(m,m.mask^1)).toBe(false)
   expect(complete(m,m.mask)).toBe(true)
   expect(results[1]).toMatchObject({pass:true,width:60})
   expect(results[2].width).toBe(isOriented(id)?0:90)
   expect(results[3]).toMatchObject({pass:true,width:0})
  })
 }
 it('радиус по нормали и расстояние до скоса отличаются от вертикальной составляющей',()=>{
  const c={shift:60,slope:0,bow:0}
  for(const id of ['profileSurface','angularity'] as const){
   const [x,,z]=location(id,c,1,1).point
   const d=id==='profileSurface'?Math.hypot(x,z-8)-20:(z-18)*Math.cos(Math.PI/6)-x*.5
   expect(d).toBeCloseTo(.060,10)
   expect(z-location(id,{...c,shift:0},1,1).point[2]).not.toBeCloseTo(.060,3)
  }
 })
 it('середина паза от изменения полуширины не смещается',()=>{
  const c={shift:20,slope:-10,bow:0}
  const cases=[-60,0,60].map(bow=>model('symmetry',{...c,bow}))
  expect(cases.map(m=>m.width)).toEqual([60,60,60])
  expect(cases.map(m=>m.contacts[1].reading-m.contacts[0].reading)).toEqual([11880,12000,12120])
 })
 it('для всех подстановок и образцов точки внутри заданной математической оболочки',()=>{
  for(const id of ids)for(const shift of [-60,0,35])for(const slope of [-60,10,60])for(const bow of [-40,5,60]){
   const c={shift,slope,bow},m=model(id,c)
   for(let i=-10;i<=10;i++)for(const v of [-1,-.5,0,.5,1]){
    const d=dev(id,c,i/10,id==='profileLine'?0:v)
    if(d<m.low-1e-9||d>m.high+1e-9)throw Error(id+' вне границ')
   }
  }
 })
 it('числа с запятой, восстановление и неверные ответы',()=>{
  for(const s of ['0.04','0,040',',040',' 0,0400 '])expect(accepts(s,40)).toBe(true)
  for(const s of ['','-0.04','4e-2','4,0','0,04 мм','0/04','40'])expect(accepts(s,40)).toBe(false)
  expect(validConfig({shift:30,slope:90,bow:10})).toBe(false)
  expect(validConfig(null)).toBe(false)
  expect(validConfig({shift:0, slope:0,bow:0})).toBe(true)
 })
})
