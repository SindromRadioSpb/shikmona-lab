import {expect,it} from 'vitest'
import * as T from 'three'
import {refineBreakers} from './marineMesh'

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
