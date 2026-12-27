import {describe,it,expect} from 'vitest'
import {supports,offsetsFor,travel,turn,valid,accepts,ids,stages,controls,choices,calculate} from './model'

describe('Начальные опыты и требования к материалу',()=>{
 it('диаметр и форма оцениваются независимо',()=>{
  const cases=choices.intro.map(v=>calculate('intro',v))
  expect(cases.map(a=>[a.height,a.size,a.inZone,a.ok])).toEqual([
   [70,true,false,false],[0,false,true,false],[50,true,true,true],[20,true,true,true]])
 })
 it('3–2–1 последовательно исключает независимые движения',()=>{
  expect(stages.map(s=>6-new Set(s.locks).size)).toEqual([6,3,1,0])
  expect(stages[2].locks).not.toContain(0)
 })
 it('пятна трёх опор полностью остаются под плитой во время движения',()=>{
  for(const i of [1,2,3])for(const n of [0,1,5])for(let j=0;j<=50;j++){
   const base=offsetsFor(i),u=stages[i].locks.includes(n)?0:j/50
   const X=base.x+(n===0?u*travel:0),Y=base.y+(n===1?u*travel:0)
   const a=n===5?u*turn:0,c=Math.cos(a),s=Math.sin(a)
   for(const [x,y] of supports[0]){
    const dx=x-X,dy=y-Y
    if(Math.abs(dx*c+dy*s)+3>40||Math.abs(dy*c-dx*s)+3>25)throw Error('Lost contact with A')
   }
   // The centroid projection remains within the triangle of supporting points.
   if(Math.abs(X)>=28*(17-Y)/31)throw Error('Tipping')
   if(Y+25*(1-c)-40*s< -1e-9||X+40*(1-c)-25*s< -1e-9)throw Error('Side stop collision')
  }
 })
 it('требуемый диаметр зоны равен удвоенному радиусу смещения',()=>{
  const cases=choices.concentricity.map(v=>calculate('concentricity',v))
  expect(cases.map(a=>[a.answer,a.ok])).toEqual([[100,false],[0,true],[80,true],[50,true]])
 })
 it('проверка пальца кольцом и отдельный допуск размера',()=>{
  const cases=choices.shaftMMC.map(v=>calculate('shaftMMC',v))
  expect(cases.map(a=>[a.envelope,a.allowance,a.ok])).toEqual([
   [10090,160,true],[10150,100,false],[10100,200,true],[9880,220,false]])
 })
 it('перемещение влево бережёт правую стенку, но не отменяет границу',()=>{
  expect(choices.lmc.map(v=>calculate('lmc',v)).map(a=>[a.wall,a.ok])).toEqual([
   [890,false],[900,true],[1085,false],[920,true]])
 })
 it('на сетке ползунков проверяет кольцо и сохранение стенки',()=>{
  for(const k of ['shaftMMC','lmc'] as const){
   const high=k==='lmc'?10130:10030
   const bound=k==='lmc'?10200:10100
   for(let d=high-160;d<=high;d+=5)for(let x=-120;x<=120;x+=5)for(let y=0;y<=(k==='lmc'?0:120);y+=5){
    const r=calculate(k,{d,x,y})
    if(r.inZone!==(Math.sqrt(x*x+y*y)+d/2<=bound/2))throw Error('Distance outside radial clearance')
    if(k==='lmc'&&r.ok&&r.wall<900)throw Error('Insufficient wall')
   }
  }
 })
 it('не принимает испорченные настройки и неоднозначные ответы',()=>{
  for(const k of ids){
   expect(choices[k].every(v=>valid(k,v))).toBe(true)
   for(const [axis,,min,max] of controls[k]){
    for(const v of [min-1,max+1,Number.NaN,Infinity])expect(valid(k,{...choices[k][0],[axis]:v})).toBe(false)
   }
  }
  expect(accepts('lmc','0,890',890)).toBe(true)
  expect(accepts('intro','0.07',70)).toBe(true)
  for(const text of ['0,07.0','7e-2','','.07 мм','-0,07','0.0701'])expect(accepts('intro',text,70)).toBe(false)
 })
})
