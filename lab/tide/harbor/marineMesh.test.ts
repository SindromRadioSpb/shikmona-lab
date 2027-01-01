import {expect,it} from 'vitest'
import * as T from 'three'
import {refineBreakers,southernRow} from './marineMesh'

it('shares all interior wave edges and preserves ocean area and winding at both detail levels',()=>{
 let previous=0
 for(const compact of [true,false]){
  const mesh=new T.PlaneGeometry(42,48,84,48).translate(12,0,0)
  const before=mesh.getAttribute('position').count
  refineBreakers(mesh,compact)
  const p=mesh.getAttribute('position'),faces=mesh.getIndex()!.array
  expect(p.count).toBeGreaterThan(Math.max(previous,before))
  previous=p.count
  const edges=new Map<number,number>()
  let area=0,min=Infinity
  for(let i=0;i<faces.length;i+=3){
   const a=faces[i],b=faces[i+1],c=faces[i+2]
   const cross=(p.getX(b)-p.getX(a))*(p.getY(c)-p.getY(a))-(p.getX(c)-p.getX(a))*(p.getY(b)-p.getY(a))
   area+=cross*.5;min=Math.min(cross,min)
   for(const [u,v] of [[a,b],[b,c],[c,a]]){
    const key=Math.min(u,v)*p.count+Math.max(u,v)
    edges.set(key,(edges.get(key)??0)+1)
   }
  }
  expect(min).toBeGreaterThan(0)
  expect(area).toBeCloseTo(42*48,5)
  expect([...edges.values()].every(n=>n===1||n===2)).toBe(true)
  expect([...edges.values()].filter(n=>n===1)).toHaveLength(2*(84+48))
  mesh.dispose()
 }
})

it('keeps the southern rows monotonic and refines the wet band without cracks',()=>{
 const seam=T.MathUtils.mapLinear(132,111,174.24,130,174.24)
 expect(southernRow(seam)).toBeCloseTo(132)
 expect(southernRow(188)).toBeCloseTo(240)
 expect(southernRow(198)).toBeCloseTo(9998)
 let last=132
 for(let q=seam+.1;q<=198;q+=.1){
  const row=southernRow(q)
  expect(row).toBeGreaterThan(last);last=row
 }
 for(const compact of [false,true]){
  const mesh=new T.PlaneGeometry(52,126,52,42).translate(57,179,0)
  const before=mesh.getAttribute('position').count
  refineBreakers(mesh,compact,z=>53+3*Math.sin(.1*z))
  const p=mesh.getAttribute('position'),ix=mesh.index!.array
  const edges=new Map<number,number>()
  let area=0,longest=0
  for(let i=0;i<ix.length;i+=3){
   const a=ix[i],b=ix[i+1],c=ix[i+2]
   const cross=(p.getX(b)-p.getX(a))*(p.getY(c)-p.getY(a))-(p.getX(c)-p.getX(a))*(p.getY(b)-p.getY(a))
   if(cross<=0)throw new Error('inverted water face '+[a,b,c].map(k=>[p.getX(k),p.getY(k)]).join(' / '))
   area+=cross*.5
   for(const [u,v] of [[a,b],[b,c],[c,a]]){
    const key=Math.min(u,v)*p.count+Math.max(u,v)
    edges.set(key,(edges.get(key)??0)+1)
    const z=-p.getY(u)
    if(z< -133&&z> -202&&Math.abs(p.getX(u)-53-3*Math.sin(.1*z))<.42)
     longest=Math.max(longest,Math.abs(p.getY(u)-p.getY(v)))
   }
  }
  expect(area).toBeCloseTo(52*126,5)
  expect(p.count).toBeGreaterThan(before)
  expect(longest).toBeLessThanOrEqual(compact?1.5:.75)
  // The break also refines the cells at the cut edge of this patch. A crack
  // is a single edge anywhere but on the outer rectangle.
  const rim=[...edges].filter(([,n])=>n===1).map(([key])=>[Math.floor(key/p.count),key%p.count])
  const onRim=rim.filter(([u,v])=>[31,83].some(x=>Math.abs(p.getX(u)-x)+Math.abs(p.getX(v)-x)<1e-6)||[116,242].some(y=>Math.abs(p.getY(u)-y)+Math.abs(p.getY(v)-y)<1e-6))
  expect(rim.length).toBeGreaterThanOrEqual(2*(52+42));expect(onRim).toHaveLength(rim.length)
  expect([...edges.values()].every(n=>n<=2)).toBe(true)
  mesh.dispose()
 }
})
