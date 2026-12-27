import {it,expect} from 'vitest'
import {fit,gauge,match,fromReadings,sampleSection,depths,holes} from '../app/workshop'
import {axis} from '../app/model'
it('assembly and position are distinct',()=>{
 expect(fit(40).reserve).toBe(10)
 expect(fit(60).reserve).toBe(-10)
 expect(fit(50).pass).toBe(true)
 expect(fit(-60).pass).toBe(false)
 expect(fit(60).position.state).toBe(0)
})
it('reconstruct each ideal axis using any two different depths',()=>{
 for(const [i,a] of holes.entries()){
  for(const z of depths){
   const readings=new Map([[z,sampleSection(i,z)]])
   expect(fromReadings(i,readings)).toBeNull()
   for(const other of depths.filter(n=>n!==z)){
    readings.set(other,sampleSection(i,other).slice(0,3))
    expect(fromReadings(i,readings)).toBeNull()
    readings.set(other,sampleSection(i,other))
    expect(fromReadings(i,readings)).toEqual(axis(a,0))
    readings.delete(other)
   }
  }
 }
})
it('two interior measurements inside can still fail at the exit',()=>{
 const m=fromReadings(2,new Map([2,4].map(z=>[z,sampleSection(2,z)])))!
 expect(axis(holes[2],2).cut.state).toBe(0)
 expect(axis(holes[2],4).cut.state).toBe(0)
 expect(m.exit.display).toBe('0,2474')
 expect(m.max.state).toBe(2)
})
it('clearance changes the indicated centre; an oversized pin is blocked',()=>{
 expect(gauge(10020,0)).toBeNull()
 expect(gauge(10000,100)?.play).toBe(0)
 expect(gauge(9980,0)?.readings).toEqual([45.05,45.03])
 expect(gauge(9980,-100)?.centers[0]).toBeCloseTo(40.05,5)
 expect(gauge(9980,100)?.centers[0]).toBeCloseTo(40.07,5)
})
it('answers respect Russian decimal notation and reject missing numbers',()=>{
 expect(match('40,080',40.08)).toBe(true)
 expect(match('',0)).toBe(false)
 expect(match('0xA',10)).toBe(false)
 expect(match('0.2000',.2,4)).toBe(true)
})
