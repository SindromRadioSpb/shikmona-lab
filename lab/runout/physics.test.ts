import {describe,it,expect} from 'vitest'
import {fresh,restore} from './model'
import {defaults,evaluate,isExercise,parseAnswer,preload,read,reference,range,stations,trace} from './physics'
describe('Radial run-out · one common zero, units µm',()=>{
 it('distinguishes a single section and the entire length',()=>{
  const data={'-80':trace(defaults,-80),0:trace(defaults,0),80:trace(defaults,80)}
  expect(evaluate(false,-80,data)).toEqual({min:150,max:210,delta:60})
  expect(evaluate(false,0,data)).toEqual({min:175,max:235,delta:60})
  expect(evaluate(false,80,data)).toEqual({min:200,max:260,delta:60})
  expect(evaluate(true,80,data)).toEqual({min:150,max:260,delta:110})
 })
 it('is undefined for an incomplete turn, a missing station or invalid sample',()=>{
  const valid=trace(defaults,0)
  expect(evaluate(false,0,{0:valid.slice(0,-1)})).toBeNull()
  expect(evaluate(false,0,{0:valid.map((n,i)=>i===50?NaN:n)})).toBeNull()
  expect(evaluate(true,0,{0:valid,'-80':trace(defaults,-80)})).toBeNull()
  expect(evaluate(false,80,{0:valid})).toBeNull()
  expect(()=>range([])).toThrow()
 })
 it('agrees with analytic extrema at all allowed slopes and offsets',()=>{
  for(let e=0;e<=80;e+=5)for(let slope=-100;slope<=100;slope+=10){
   const c={eccentricity:e,rise:slope,limit:80}
   const measured=Object.fromEntries(stations.map(x=>[x,trace(c,x)]))
   for(const x of stations){
    expect(evaluate(false,x,measured)).toEqual(reference(c,false,x))
    expect(read(c,x,0)).toEqual(read(c,x,360))
   }
   expect(evaluate(true,0,measured)).toEqual(reference(c,true,0))
  }
 })
 it('keeps the nominal radius and starting offset separate at 90°',()=>{
  expect(read(defaults,0,90)).toBeCloseTo(preload+Math.sqrt(10000**2-30**2)-10000,9)
 })
 it('checks the inclusive tolerance and prevents a fabricated zero',()=>{
  const c={...defaults,rise:0,eccentricity:40}
  const m=range(trace(c,0))
  expect(m.delta).toBe(c.limit)
  expect(parseAnswer('')).toBeNaN()
  expect(parseAnswer('   ')).toBeNaN()
  expect(parseAnswer('0,08')).toBe(80)
  expect(parseAnswer('0.080')).toBe(80)
  expect(parseAnswer('-0.080')).toBeNaN()
  expect(parseAnswer('0x10')).toBeNaN()
  expect(parseAnswer('0')).toBe(0)
  expect(isExercise({...defaults,rise:101})).toBe(false)
  expect(isExercise(defaults)).toBe(true)
 })
})
describe('Saved lesson',()=>{
 it('restores a paused turn, camera and settings only in its own mode',()=>{
  const s=fresh(true,'explore')
  s.deg=s.pending=78
  s.x=80;s.recorded=[0,-80];s.camera='contact';s.params.rise=-60
  expect(restore(s,true,'explore')).toEqual(s)
  expect(restore(s,true,'study')).toEqual(fresh(true,'study'))
  expect(restore(s,false,'explore')).toEqual(fresh(false,'explore'))
  expect(restore({...s,deg:96},true,'explore')).toEqual(fresh(true,'explore'))
  expect(restore({...s,recorded:[80]},true,'explore')).toEqual(fresh(true,'explore'))
 })
 it('checks the calculation again instead of accepting a stale completion',()=>{
  const s=fresh(true,'study')
  s.verified=s.completed=true;s.decision='fail';s.answer='0,110'
  expect(restore(s,true,'study').completed).toBe(false)
  s.recorded=[-80,0,80]
  expect(restore(s,true,'study').completed).toBe(true)
  expect(restore({...s,answer:'0,060'},true,'study').completed).toBe(false)
  expect(restore({...s,decision:'pass'},true,'study').completed).toBe(false)
 })
})
