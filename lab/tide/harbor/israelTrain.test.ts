import {describe,it,expect} from 'vitest'
import * as T from 'three'
import {israelTrain} from './israelTrain'

describe('Haifa passenger rolling stock',()=>{
 const train=israelTrain()
 it('uses independent transforms but reuses the intermediate coach geometry',()=>{
  expect(train).toHaveLength(9)
  expect(train.reduce((total,v)=>total+v.length,0)).toBeCloseTo(235.87,2)
  expect(new Set(train.map(v=>v.mesh)).size).toBe(9)
  expect(new Set(train.slice(1,-1).map(v=>(v.mesh as T.Mesh).geometry)).size).toBe(1)
 })
 it('keeps the treads on both rails and equipment inside the coupler length',()=>{
  for(const {mesh,length,bogie} of [train[0],train[1],train[8]]){
   const g=(mesh as T.Mesh).geometry as T.BufferGeometry
   for(const key of ['position','color','normal','uv'])expect(g.attributes[key].array.every(Number.isFinite)).toBe(true)
   const p=g.attributes.position
   expect(g.index!.array.every(i=>i<p.count)).toBe(true)
   g.computeBoundingBox()
   const {min,max}=g.boundingBox!
   expect(min.x).toBeGreaterThanOrEqual(-length/2-.001)
   expect(max.x).toBeLessThanOrEqual(length/2+.001)
   expect(min.y).toBeCloseTo(0,5)
   expect(max.y).toBeLessThan(4.85)
   for(const end of [-1,1])for(const side of [-1,1]){
    const treads=new Set<number>()
    for(let i=0;i<p.count;i++){
     if(p.getY(i)<.001&&Math.abs(p.getX(i)-end*bogie)<1.5&&Math.abs(p.getZ(i)-side*.75)<.09)
      treads.add(p.getX(i))
    }
    expect(treads.size).toBe(2)
   }
  }
 })
})
