import {describe,expect,it} from 'vitest'
import {ids,lessons,result,overall,fresh,restore,accepts,allMask,numberInput,type Decision,type Id,type State} from './model'
type Pair=[number,Decision]
type Expected=[Pair,Pair]
const values:Record<Id,Expected[]>={
 checkpoint1:[[[80,'pass'],[105,'fail']],[[1,'fail'],[0,'pass']],[[45,'pass'],[50,'pass']]],
 checkpoint2:[[[40,'pass'],[65,'fail']],[[70,'fail'],[95,'fail']],[[40,'pass'],[70,'fail']]],
 checkpoint3:[[[60,'pass'],[70,'fail']],[[80,'pass'],[80,'pass']],[[100,'fail'],[80,'pass']]],
 checkpoint4:[[[50,'pass'],[60,'fail']],[[70,'fail'],[60,'pass']],[[100,'pass'],[200,'fail']]],
 checkpoint5:[[[70,'pass'],[50,'pass']],[[160,'fail'],[100,'pass']],[[80,'pass'],[100,'fail']]],
 checkpoint6:[[[100,'pass'],[200,'fail']],[[10040,'pass'],[9990,'fail']],[[900,'pass'],[1030,'fail']]],
 capstone:[[[0,'pass'],[0,'pass']],[[10050,'pass'],[10090,'review']],[[100,'pass'],[100,'review']],[[10040,'pass'],[10030,'pass']],[[925,'pass'],[1000,'pass']]]
}
describe('assessment numeric reference cases',()=>{
 it('tests all 46 original stage variants, measurements, equality and both kinds of failure',()=>{
  let n=0
  for(const id of ids){
   expect(lessons[id].steps.length).toBe(values[id].length)
   for(const [i,step] of lessons[id].steps.entries()){
    for(const [j,v] of step.variants.entries()){
     expect(step.labels.length).toBe(v.values.length)
     expect(v.values.every(Number.isFinite)).toBe(true)
     const expected=values[id][i][j]
     expect(result(step,v)).toEqual({value:expected[0],decision:expected[1]})
     const answer=String(step.units==='mm'?expected[0]/1000:expected[0])
     expect(accepts(answer,step,v)).toBe(true)
     expect(accepts(answer.replace('.',','),step,v)).toBe(true)
     expect(accepts(String(Number(answer)+0.01),step,v)).toBe(false)
     n++
    }
   }
  }
  expect(n).toBe(46)
 })
 it('checks uncertainty inclusion, complete exclusion, and boundary crossing',()=>{
  const thickness=lessons.capstone.steps[1],v=thickness.variants[0]
  expect(result(thickness,{...v,values:[10080,10080,10080]}).decision).toBe('pass') // upper exactly 10100
  expect(result(thickness,{...v,values:[10110,10110,10110]}).decision).toBe('review')
  expect(result(thickness,{...v,values:[10121,10121,10121]}).decision).toBe('fail')
  expect(result(thickness,{...v,values:[9890,9890,9890]}).decision).toBe('review')
  expect(result(thickness,{...v,values:[9879,9879,9879]}).decision).toBe('fail')
  const position=lessons.capstone.steps[2],p=position.variants[0]
  expect(result(position,{...p,limit:110}).decision).toBe('pass')
  expect(result(position,{...p,limit:90}).decision).toBe('review')
  expect(result(position,{...p,limit:89}).decision).toBe('fail')
 })
 it('rejects fractional or malformed and nonfinite numbers appropriately',()=>{
  for(const bad of ['','NaN','1e-3','Infinity','1,000.000','12 мм','12.0001','-'])expect(Number.isNaN(numberInput(bad,'mm'))).toBe(true)
  expect(numberInput(' 0,1 ','mm')).toBe(100)
  expect(numberInput('-0.005','mm')).toBe(-5)
 })
 it('does not infer overall accept if a result is indeterminate',()=>{
  expect(overall(['pass','review'])).toBe('review')
  expect(overall(['review','fail'])).toBe('fail')
  expect(overall(['pass','pass'])).toBe('pass')
  expect(overall(lessons.capstone.steps.map(t=>result(t,t.variants[0]).decision))).toBe('pass')
  expect(overall(lessons.capstone.steps.map(t=>result(t,t.variants[1]).decision))).toBe('review')
 })
})
function solved(s:State,i:number){
 const t=lessons[s.id].steps[i],v=t.variants[s.variant],r=result(t,v)
 s.entries[i]={method:true,mask:allMask(t,v),answer:String(t.units==='mm'?r.value/1000:r.value),decision:r.decision,passed:true,attempts:1,hints:0}
}
describe('assessment restoration',()=>{
 it('retains genuine completed stages, numeric answer, attempts and hints after reload',()=>{
  const a=fresh('capstone',1);solved(a,0);a.entries[1].method=true;a.entries[1].mask=1;a.entries[1].answer='10,090';a.entries[1].hints=2;a.entries[1].attempts=1;a.step=1
  expect(restore('capstone',JSON.parse(JSON.stringify(a)))).toEqual(a)
 })
 it('prevents a skipped or forged wrong solution from unlocking later steps',()=>{
  const a=fresh('checkpoint1');solved(a,0);solved(a,1);a.entries[0].answer='999';a.step=2;a.verdict='pass'
  const b=restore(a.id,a);expect(b.step).toBe(0);expect(b.entries[0].passed).toBe(false);expect(b.entries[1]).toEqual(fresh(a.id).entries[1]);expect(b.verdict).toBeUndefined()
 })
 it('rejects missing measurements, method, decision, attempt, illegal state version/id/variant',()=>{
  for(const mutation of ['mask','method','decision','attempts']){
   const a=fresh('checkpoint1');solved(a,0)
   if(mutation==='mask')a.entries[0].mask=1
   if(mutation==='method')a.entries[0].method=false
   if(mutation==='decision')a.entries[0].decision='fail'
   if(mutation==='attempts')a.entries[0].attempts=0
   expect(restore(a.id,a).entries[0].passed).toBe(false)
  }
  const a=fresh('checkpoint1');expect(restore('checkpoint1',{...a,version:2})).toEqual(a)
  expect(restore('checkpoint1',{...a,id:'checkpoint2'})).toEqual(a)
  expect(restore('checkpoint1',{...a,variant:2})).toEqual(a)
 })
 it('retains genuine final result only after correctly solving every stage',()=>{
  const a=fresh('capstone',1);for(let i=0;i<a.entries.length;i++)solved(a,i)
  a.verdict='review';a.step=a.entries.length
  expect(restore(a.id,a)).toEqual(a)
  expect(restore(a.id,{...a,verdict:'pass'}).verdict).toBeUndefined()
 })
})
