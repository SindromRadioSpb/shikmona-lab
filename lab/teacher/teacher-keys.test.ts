import {describe,expect,it} from 'vitest'
import {calculate,choices,stages} from '../fundamentals/model'
import {defaults as formDefaults,reference as formReference} from '../form/physics'
import {evaluate as planeEvaluate} from '../planes/model'
import {presets,model} from '../geometry/model'
import {defaults as runoutDefaults,reference as runoutReference} from '../runout/physics'
import {axis,g,points,measure} from '../../app/model'
import {fit,gauge,holes} from '../../app/workshop'
import {basic,minD,virtual,inspect} from '../../app/limits'
import {ids as assessmentIds,lessons as assessmentLessons,result,overall} from '../assessment/model'

describe('Teacher guide keys agree with the original guided models',()=>{
 it('checks all 18 guided numeric results and special examples',()=>{
  expect(calculate('intro',choices.intro[0])).toMatchObject({height:70,size:true,inZone:false})
  expect(stages.map(s=>6-s.locks.length)).toEqual([6,3,1,0])
  expect(formReference('straightness',formDefaults('straightness'))).toEqual({low:20000,high:20040,width:40})
  expect(planeEvaluate('flatness',0,511)!.distance).toBeCloseTo(30/Math.hypot(1,100/80000),9)
  expect(planeEvaluate('flatness',3,1023)!.distance).toBeCloseTo(150,3)
  expect(planeEvaluate('parallelism',0,511)).toMatchObject({distance:100,inside:false})
  expect(planeEvaluate('parallelism',3,1023)!.distance).toBeCloseTo(175,3)
  for(const [id,width,pass] of [
   ['perpendicularity',80,false],['angularity',40,true],['profileLine',40,true],
   ['profileSurface',90,false],['symmetry',70,false]
  ] as const){
   expect(model(id,presets(id)[0].config)).toMatchObject({width,pass})
  }
  expect(formReference('roundness',formDefaults('roundness'))).toEqual({low:24965,high:25035,width:70})
  expect(formReference('cylindricity',formDefaults('cylindricity'))).toEqual({low:25000,high:25075,width:75})
  expect(calculate('concentricity',choices.concentricity[0])).toMatchObject({e:100,ok:false})
  expect(runoutReference(runoutDefaults,false,-80)).toEqual({min:150,max:210,delta:60})
  expect(runoutReference(runoutDefaults,true,80)).toEqual({min:150,max:260,delta:110})
  expect(axis(holes[3],0).max.e).toBeCloseTo(.144222,5)
  expect(axis(holes[2],0).entry.e).toBeCloseTo(.0447,4)
  expect(axis(holes[2],0).exit.e).toBeCloseTo(.2474,4)
  expect(calculate('shaftMMC',choices.shaftMMC[0])).toMatchObject({allowance:160,e:150,envelope:10090,ok:true})
  expect(calculate('shaftMMC',choices.shaftMMC[3])).toMatchObject({size:false,ok:false})
  expect(calculate('lmc',choices.lmc[0])).toMatchObject({wall:890,envelope:10220,ok:false})
  expect(calculate('lmc',choices.lmc[2])).toMatchObject({wall:1085,ok:false})
 })
 it('checks teacher walkthrough of the original True Position exercise',()=>{
  expect(fit(40)).toMatchObject({clearance:50,pass:true,reserve:10})
  expect(fit(60)).toMatchObject({clearance:50,pass:false,reserve:-10})
  expect(measure(60,0).e).toBe(.12)
  expect(measure(80,80).e).toBeCloseTo(.2263,4)
  const reading=gauge(9980,0)!
  expect(reading.play).toBe(10)
  expect(reading.centers[0]).toBeCloseTo(40.06,12)
  expect(reading.centers[1]).toBeCloseTo(40.04,12)
  expect(g.T).toBe(.2)
  expect(points[1]).toEqual([40,10])
  expect(measure(80,60)).toMatchObject({e:.2,state:1})
  expect([minD,basic,virtual]).toEqual([9900,200,9700])
  expect(inspect({d:10000,x:0,y:0}).limit).toBe(300)
  expect(inspect({d:10050,x:0,y:0}).limit).toBe(350)
  expect(inspect({d:10120,x:0,y:0})).toMatchObject({valid:false,passes:true,ok:false})
 })
})
// Independent values calculated from the printed variants, cross-check the source solver.
const expected=[
 [[[80,'pass'],[105,'fail']],[[1,'fail'],[0,'pass']],[[45,'pass'],[50,'pass']]],
 [[[40,'pass'],[65,'fail']],[[70,'fail'],[95,'fail']],[[40,'pass'],[70,'fail']]],
 [[[60,'pass'],[70,'fail']],[[80,'pass'],[80,'pass']],[[100,'fail'],[80,'pass']]],
 [[[50,'pass'],[60,'fail']],[[70,'fail'],[60,'pass']],[[100,'pass'],[200,'fail']]],
 [[[70,'pass'],[50,'pass']],[[160,'fail'],[100,'pass']],[[80,'pass'],[100,'fail']]],
 [[[100,'pass'],[200,'fail']],[[10040,'pass'],[9990,'fail']],[[900,'pass'],[1030,'fail']]],
 [[[0,'pass'],[0,'pass']],[[10050,'pass'],[10090,'review']],[[100,'pass'],[100,'review']],
  [[10040,'pass'],[10030,'pass']],[[925,'pass'],[1000,'pass']]]
]
describe('Teacher independent oracle of new cumulative and capstone examples',()=>{
 it('matches the 46 cumulative/capstone numeric cases in the teacher guides',()=>{
  assessmentIds.forEach((id,i)=>{
   expect(assessmentLessons[id].steps).toHaveLength(expected[i].length)
   assessmentLessons[id].steps.forEach((s,j)=>{
    s.variants.forEach((v,k)=>{
     const r=result(s,v)
     expect([r.value,r.decision]).toEqual(expected[i][j][k])
    })
   })
  })
  const cap=assessmentLessons.capstone
  expect(overall(cap.steps.map(s=>result(s,s.variants[0]).decision))).toBe('pass')
  expect(overall(cap.steps.map(s=>result(s,s.variants[1]).decision))).toBe('review')
 })
})
