import {it,expect} from 'vitest'
import {measure,axis,segments,examples,contacts,solve,sizeOk} from '../app/model'
it('геометрия',()=>{
 examples.slice(0,5).forEach(([x,y],i)=>{
 const m=measure(x,y)
 expect(m.e).toBeCloseTo([0,.1442,.2,.2263,.1844][i],4)
 expect(m.state).toBe([0,0,1,2,0][i])
 })
 expect(measure(100,1).state).toBe(2)
 expect(measure(80,80,.3).state).toBe(0)
 expect([9.899,9.9,10.1,10.101].map(sizeOk)).toEqual([false,true,true,false])
})
it('наклон',()=>{
 ;[0,4,8].forEach((z,i)=>{
 const a=axis(examples[5],z)
 expect(a.cut.e).toBeCloseTo([.0447,.1456,.2474][i],4)
 expect(a.max.state).toBe(2)
 })
})
it('граница на шкале, касание и два пересечения',()=>{
 const parts=segments([-130,114,85,30])
 expect(parts.map(p=>p.outside)).toEqual([true,false])
 expect(parts[0].end*8).toBeCloseTo(2.832976,6)
 expect(segments([-200,0,200,0]).map(p=>p.outside)).toEqual([true,false,true])
 expect(segments([-100,100,100,100]).every(p=>p.outside)).toBe(true)
 expect(axis([-100,100,100,100],4).cut.state).toBe(1)
 expect(segments([80,80])[0].outside).toBe(true)
 expect(segments([60,80])[0].outside).toBe(false)
})
it('измерение',()=>{
 expect(contacts(3,60,40,10)).toEqual([35.06,45.06,35.04,45.04])
 expect(solve([35.08,45.08,5.06,15.06],1).state).toBe(1)
 expect(solve(contacts(3,60,40,10),3).display).toBe('0,1442')
})
it('вход вне зоны при допустимом сечении 3,323 мм',()=>{
 const a=[-130,114,85,30], m=axis(a,3.323)
 expect(m.worst).toBe(0)
 expect(m.entry.display).toBe('0,3458')
 expect(m.exit.display).toBe('0,1803')
 expect(m.cut.display).toBe('0,1779')
 expect(m.dx).toBeCloseTo(-40.694375,8)
 expect(m.dy).toBeCloseTo(79.1085,8)
 expect(axis(a,2.832).cut.state).toBe(2)
 expect(axis(a,2.833).cut.state).toBe(0)
 expect(axis([0,0,120,160],4).cut.state).toBe(1)
})
