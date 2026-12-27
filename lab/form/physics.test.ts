import {describe,expect,it} from 'vitest'
import {answerValue,barrel,correct,defaults,end,fresh,paramsOK,reference,required,restore,result,value,type Kind} from './physics'
import {preset} from './lessons'

const kinds:Kind[]=['straightness','roundness','cylindricity']
describe('Minimum zone exercises, µm',()=>{
 it('keeps geometry separate from installation',()=>{
  for(const id of kinds.slice(0,2)){
   const s=fresh(id,false)
   const ideal=preset(id,1)
   for(let bias=-100;bias<=100;bias+=5){
    s.params={...ideal,bias};s.turns=[1]
    expect(result(s)).toBeNull()
    s.aligned=true;expect(result(s)?.width).toBe(0)
    s.aligned=false
   }
  }
 })
 it('measures only complete recordings',()=>{
  for(const [n,id] of kinds.entries()){
   const s=fresh(id,true)
   expect(result(s)).toBeNull()
   s.aligned=true;s.turns=required(id)
   s.partial=true;expect(result(s)).toBeNull()
   s.partial=false;expect(result(s)?.width).toBe([40,70,75][n])
   s.answer=['.04','0,070','0.075'][n];s.decision=n?'out':'in'
   expect(correct(s)).toBe(true)
   s.decision=n?'in':'out'
   expect(correct(s)).toBe(false)
  }
 })
 it('finds exact extrema for every supported bias and amplitude',()=>{
  for(const id of kinds)for(let bias=-100;bias<=100;bias+=5)for(let amp=id==='straightness'?-80:0;amp<=80;amp+=5){
   const s=fresh(id,false)
   s.aligned=true;s.params={amp,bias,limit:100};s.turns=required(id)
   expect(paramsOK(id,s.params)).toBe(true)
   const expected=reference(id,s.params)
   expect(result(s)).toEqual(expected)
   for(let i=0;i<=90;i++){
    const v=id==='cylindricity'?barrel(s.params,i/45-1):value(id,s.params,end(id)*i/90,1)
    if(v<expected.low-1e-8||v>expected.high+1e-8)throw Error('Extremum outside proposed band')
   }
  }
 })
 it('does not sum circularity values to obtain cylindricity',()=>{
  const s=fresh('cylindricity',true)
  for(const n of required(s.id)){
   expect(value(s.id,s.params,0,n)).toBe(value(s.id,s.params,135,n))
   expect(result(s)).toBeNull();s.turns.push(n)
  }
  expect(result(s)?.width).toBe(75)
  expect(barrel(s.params,1)-barrel(s.params,-1)).toBe(s.params.bias)
 })
 it('rejects stale and fabricated scores after reload',()=>{
  const s=fresh('roundness',true)
  s.verified=true;s.passed=true;s.answer='.070';s.decision='out'
  expect(restore(s,s.id,true).passed).toBe(false)
  s.turns=[1];s.aligned=true
  expect(restore(s,s.id,true).passed).toBe(true)
  s.params.amp=0
  expect(restore(s,s.id,true)).toEqual(fresh(s.id,true))
  expect(restore(s,s.id,false)).toEqual(fresh(s.id,false))
  expect(restore({v:1,id:'roundness',params:defaults(s.id)},s.id,true)).toEqual(fresh(s.id,true))
 })
 it('includes equality and requires an explicit numeric answer',()=>{
  expect(answerValue('')).toBeNaN();expect(answerValue('-0.05')).toBeNaN()
  const s=fresh('roundness',false)
  s.aligned=true;s.turns=[1];s.params=preset(s.id,2)
  s.answer='0.05';s.decision='in'
  expect(correct(s)).toBe(true)
 })
})
