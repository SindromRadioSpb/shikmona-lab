import {describe,expect,it} from 'vitest'
import * as T from 'three'
import {lilySites,seaDaffodils} from './seaDaffodil'
import {flowerGeometry,throatOffset} from './seaDaffodilModel'
import {isPromenade} from './telPath'
import {insideFence} from './telCut'
import {viewpoints} from './viewpoints'

describe('Pancratium maritimum at the dry berm',()=>{
 const flower=flowerGeometry(true)
 const surface=flower.getAttribute('floral')
 const position=flower.getAttribute('position')

 it('has two whorls of tepals, a corona, six two-lobed anthers and a three-lobed stigma',()=>{
  // Each loft starts at (0,0) in its own fibre coordinates.
  const patches=new Map<number,number>(),tips:number[]=[]
  const p=new T.Vector3()
  for(let i=0;i<surface.count;i++){
   const k=surface.getZ(i)
   if(surface.getX(i)===0&&surface.getY(i)===0)patches.set(k,(patches.get(k)??0)+1)
   if(k===2&&surface.getX(i)===1&&surface.getY(i)===.5)
    tips.push(p.fromBufferAttribute(position,i).distanceTo(throatOffset))
  }
  expect(patches.get(2)).toBe(6)
  expect(patches.get(3)).toBe(1)
  expect(patches.get(4)).toBe(7) // six free filaments and the style
  expect(patches.get(5)).toBe(12)
  expect(patches.get(8)).toBe(3)
  expect(tips).toHaveLength(6)
  expect(Math.min(...tips)).toBeGreaterThan(.033)
  expect(Math.max(...tips)).toBeLessThan(.053)
 })

 it('has twelve raised triangular teeth, two per stamen',()=>{
  const rim:number[]=[]
  const v=new T.Vector3()
  for(let i=0;i<surface.count;i++)if(surface.getZ(i)===3&&surface.getX(i)===1){
   rim.push(v.fromBufferAttribute(position,i).distanceTo(throatOffset))
  }
  const n=(rim.length-1)/12
  expect(Number.isInteger(n)).toBe(true)
  for(let i=0;i<12;i++){
   const tooth=rim.slice(i*n,(i+1)*n+1)
   const height=Math.max(...tooth)
   expect(height-Math.max(tooth[0],tooth[n])).toBeGreaterThan(.0034)
   expect(tooth.indexOf(height)/n).toBeGreaterThan(.28)
   expect(tooth.indexOf(height)/n).toBeLessThan(.72)
  }
 })

 it('keeps both levels finite and the centre of the flower in focus',()=>{
  for(const g of [flower,...[0,1,2,3,4].map(i=>flowerGeometry(false,undefined,i))]){
   for(const attr of Object.values(g.attributes))expect(attr.array.every(Number.isFinite)).toBe(true)
   expect(g.index!.array.every(index=>index<g.attributes.position.count)).toBe(true)
   expect(g.index!.count/3).toBeLessThan(g===flower?56000:3500)
  }
  const {eye,target,fov}=viewpoints.lily
  const cam=new T.PerspectiveCamera(fov,2,.012,1600)
  cam.position.set(...eye);cam.lookAt(new T.Vector3(...target));cam.updateMatrixWorld()
  let lo=Infinity,hi=0
  const p=new T.Vector3(),root=new T.Vector3(lilySites[0][0],.798856,lilySites[0][1])
  for(let i=0;i<surface.count;i++){
   if(![2,3,4,5,8].includes(surface.getZ(i)))continue
   p.fromBufferAttribute(position,i).add(root).applyMatrix4(cam.matrixWorldInverse)
   lo=Math.min(lo,-p.z);hi=Math.max(hi,-p.z)
  }
  expect(lo).toBeGreaterThan(.175)
  expect(hi).toBeLessThan(.253)
 })

 it('samples each root independently, clears the path and keeps one copy of the macro geometry',()=>{
  const floor=(x:number,z:number)=>.77+(x-38)*.12+(z+98)*.035
  const gust={value:0},rain={value:0}
  const patch=seaDaffodils(floor,gust,rain)
  for(const [i,[x,z]] of lilySites.entries()){
   expect(isPromenade(x,z,1.21)).toBe(false)
   expect(insideFence(x,z,.91)).toBe(false)
   expect(patch.group.getObjectByName('Sea daffodil / '+i)?.position.y).toBeCloseTo(floor(x,z),7)
  }
  const hero=patch.group.getObjectByName('Sea daffodil / 0') as T.Mesh
  const macro=patch.group.getObjectByName('Sea daffodil / macro') as T.Mesh
  const camera=new T.PerspectiveCamera(33,2,.012,1600)
  patch.update(camera)
  expect(macro.geometry).toBe(hero.geometry)
  expect(macro.visible).toBe(false)
  camera.position.set(...viewpoints.lily.eye);patch.update(camera)
  const high=macro.geometry
  expect(high).not.toBe(hero.geometry)
  expect(hero.visible).toBe(false)
  expect(macro.visible).toBe(true)
  const children=patch.group.children.length
  for(let i=0;i<8;i++){
   gust.value=i/2;rain.value=i%2
   camera.position.setScalar(100);patch.update(camera)
   expect(patch.group.children.some(o=>o.visible)).toBe(false)
   camera.position.set(...viewpoints.lily.eye);patch.update(camera)
   expect(macro.geometry).toBe(high)
   expect(patch.group.children.length).toBe(children)
  }
 })
})
