import {describe,it,expect} from 'vitest'
import {solve,ids,lessons,answerMatches,fresh,restore,orderedOptions,type OriginalLessonId,type Variant,type State} from './model'
const known:Record<OriginalLessonId,[(number[]|boolean)[],(number[]|boolean)[]]>={
 intro:[[[10120,0],false],[[10020,40],true]],
 datums:[[[5,1],false],[[6,0],true]],
 straightness:[[[0,0],true],[[65,65],false]],
 flatness:[[[85,85],false],[[60,60],true]],
 parallelism:[[[80,0],false],[[60,0],true]],
 perpendicularity:[[[20080,0],true],[[19980,70],false]],
 angularity:[[[20,60],true],[[-30,80],false]],
 profileLine:[[[35,70],false],[[30,60],true]],
 profileSurface:[[[40,80],false],[[30,60],true]],
 roundness:[[[12000,0],true],[[12030,60],false]],
 cylindricity:[[[18065,65],false],[[18060,60],true]],
 concentricity:[[[-30,40,100],true],[[60,0,120],false]],
 runout:[[[120,200,80],false],[[140,200,60],true]],
 total:[[[40,95],false],[[30,50],true]],
 symmetry:[[[40,80],false],[[0,0],true]],
 position:[[[100,200,200],true],[[100,300,300],false]],
 shaftMMC:[[[220,80],false],[[150,150],true]],
 lmc:[[[1070,10220],false],[[900,10200],true]]
}
describe('independent transfer: 18 subjects × 2 cases',()=>{
 it('all 18 are independently verified and have paired distinct decisions',()=>{
  expect(ids).toHaveLength(18)
  for(const id of ids){
   expect(lessons[id].scenarios).toHaveLength(2)
   for(const v of [0,1] as const){
    const expected=known[id][v]
    const result=solve(id,v)
    expect(result.values,id+v).toEqual(expected[0])
    expect(result.pass,id+v).toEqual(expected[1])
    const d=lessons[id].scenarios[v]
    expect(d.rows.length).toEqual(d.rowNames.length)
    expect(d.rows.every(r=>r.length===lessons[id].headers.length)).toBe(true)
    expect(result.values.length).toEqual(lessons[id].fields.length)
    expect(orderedOptions(id,v,'method').sort()).toEqual([0,1,2])
   }
   expect(solve(id,0).pass).not.toBe(solve(id,1).pass)
   expect(orderedOptions(id,0,'method').indexOf(0)).not.toBe(orderedOptions(id,1,'method').indexOf(0))
  }
 })
 function completed(id:OriginalLessonId,variant:Variant):State{
  const s=fresh(id,variant),l=lessons[id],r=solve(id,variant)
  return {...s,stage:4,method:0,reason:0,recorded:l.scenarios[variant].rows.map((_,i)=>i),
   answers:r.values.map((n,i)=>l.fields[i].unit==='mm'?(Math.round(n)/1000).toFixed(3):String(n)),decision:r.pass?'pass':'fail'}
 }
 it('resumes all 36 verified solutions and rejects tampered snapshots',()=>{
  for(const id of ids)for(const v of [0,1] as const){
   const s=completed(id,v)
   expect(restore(id,s)).toEqual(s)
   expect(restore(id,{...s,method:2}).stage).toBe(0)
   expect(restore(id,{...s,recorded:[]}).stage).toBe(0)
   expect(restore(id,{...s,answers:s.answers.map(()=> '999')}).stage).toBe(0)
   expect(restore(id,{...s,reason:2}).stage).toBe(0)
   expect(restore(id,{...s,decision:s.decision==='pass'?'fail':'pass'}).stage).toBe(0)
  }
 })
 it('restores skipped stages without treating them as verified answers',()=>{
  const a=fresh('intro');a.stage=4;a.skipped=[0,1,2,3]
  expect(restore(a.id,a)).toEqual(a)
  expect(restore(a.id,{...a,skipped:[]}).stage).toBe(0)
  expect(restore(a.id,{...a,stage:2,skipped:[3]}).stage).toBe(0)
 })
 it('validates number formatting and dimensional units',()=>{
  expect(answerMatches('−0,030',-30,'mm')).toBe(true)
  expect(answerMatches('0.060',60,'mm')).toBe(true)
  expect(answerMatches('0.06',60,'mm')).toBe(true)
  expect(answerMatches('60',60,'mm')).toBe(false)
  expect(answerMatches('6',6,'count')).toBe(true)
  expect(answerMatches('6.1',6,'count')).toBe(false)
  for(const x of ['Infinity','1e-3','0,02.5','20 mm','<b>2</b>',''])expect(answerMatches(x,20,'mm')).toBe(false)
 })
 it('rejects wrong lesson, out-of-range indices and duplicate hints',()=>{
  for(const d of [null,[],{}, {...fresh('intro'),id:'datums'}, {...fresh('intro'),variant:2},
   {...fresh('intro'),recorded:[0,0]}, {...fresh('intro'),usedHints:[1,1],hints:2},
   {...fresh('intro'),stage:2,method:0,recorded:[0,1]}])expect(restore('intro',d)).toEqual(fresh('intro'))
 })
})
