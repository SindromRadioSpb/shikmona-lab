import {describe,it,expect} from 'vitest'
import {unitsCases,units, instruments,instrumentCases,suitable,micrometer,repeatCases,repeated,conformityCases,decide,matches,numeric} from './model'
describe('foundations: exact teaching model',()=>{
 it('separates size limits from signed offset; boundary is inclusive',()=>{
  expect(units(unitsCases[0])).toEqual({lo:24980,hi:25020,delta:-14,decision:'accept'})
  expect(units(unitsCases[1]).decision).toBe('reject')
  expect(units(unitsCases[2]).decision).toBe('accept')
 })
 it('checks both range and resolution and distinguishes the sleeve from the thimble',()=>{
  expect(instruments.filter(i=>suitable(i,instrumentCases[0])).map(x=>x.id)).toEqual(['mic25'])
  expect(instruments.filter(i=>suitable(i,instrumentCases[1])).map(x=>x.id)).toEqual(['mic50'])
  expect(micrometer(12370,0)).toEqual({base:0,sleeve:12000,divisions:37,reading:12370})
  expect(micrometer(32630,25000)).toEqual({base:25000,sleeve:7500,divisions:13,reading:32630})
  expect(micrometer(25000,25000)).toEqual({base:25000,sleeve:0,divisions:0,reading:25000})
  expect(micrometer(50000,25000)).toEqual({base:25000,sleeve:25000,divisions:0,reading:50000})
  expect(()=>micrometer(32630)).toThrow('Invalid graduation')
  expect(instrumentCases.every(c=>instruments.some(i=>suitable(i,c)&&i.min===c.base))).toBe(true)
 })
 it('corrects a positive and negative reference bias without changing the spread',()=>{
  expect(repeated(repeatCases[0])).toEqual({mean:10022,spread:8,bias:4,corrected:10018})
  expect(repeated(repeatCases[1])).toEqual({mean:24995,spread:5,bias:-3,corrected:24998})
 })
 it('uses interval decision rule: inside, disjoint, overlap/touch',()=>{
  expect(conformityCases.map(c=>decide(c).decision)).toEqual(['review','accept','reject','review','accept'])
  expect(decide(conformityCases[0])).toEqual({low:10070,high:10110,decision:'review'})
  expect(decide({lo:10,hi:20,y:10,U:0}).decision).toBe('accept')
  expect(decide({lo:10,hi:20,y:8,U:2}).decision).toBe('review')
 })
 it('accepts numeric equivalent in both punctuation conventions; rejects invalid',()=>{
  expect(matches('−0,014',-14,1000)).toBe(true)
  expect(matches('25.020',25020,1000)).toBe(true)
  expect(matches('1e-3',1)).toBe(false)
  expect(Number.isNaN(numeric('1 000'))).toBe(true)
 })
})
