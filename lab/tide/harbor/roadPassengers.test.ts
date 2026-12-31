import {expect,it,vi} from 'vitest'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {loadPassengers,waitingPassengers} from './roadPassengers'
import {boulevard} from './distantTerrain'
import {coastalTraffic} from './avenueTraffic'

it('keeps the original passenger rigs grounded, in sync with their props and repeatable at a stop',async()=>{
 const module='node:fs/promises'
 const {readFile}=await import(module)
 const spy=vi.spyOn(GLTFLoader.prototype,'loadAsync').mockImplementation(async function(this:GLTFLoader,url:string){
  const name=url.split('/').pop()!
  expect(name).toMatch(/^stop-(commuter|traveller)\.glb$/)
  const data=await readFile(new URL('./'+name,import.meta.url))
  this.register(()=>({name:'omit material image decoding',loadTexture:async()=>new T.Texture()}))
  return this.parseAsync(Uint8Array.from(data).buffer,'')
 })
 try{
  const assets=await loadPassengers(),terrain=new T.Group()
  const ground=(x:number,z:number)=>7+.01*(x+320)+.008*(z-39)
  const move=coastalTraffic(terrain,ground)
  const waiting=waitingPassengers(assets,terrain,ground)
  terrain.rotation.y=T.MathUtils.degToRad(38)
  terrain.updateMatrixWorld(true)
  const camera=new T.PerspectiveCamera(29,1.55,.1,200)
  for(let i=0;i<assets.length;i++){
   const person=assets[i]!.scene
   const t=i?11.55:-9.55,s=i?-1:1
   const [x,z]=boulevard(t,9.667*s)
   expect(person.position.x).toBeCloseTo(x,5)
   expect(person.position.z).toBeCloseTo(z,5)
   expect(person.position.y).toBeCloseTo(ground(x,z)+.139,5)
   const origin=person.getWorldPosition(new T.Vector3())
   const eye=origin.clone().add(new T.Vector3(0,1.5,4))
   camera.position.copy(eye);camera.lookAt(origin.clone().add(new T.Vector3(0,1,0)))
   camera.updateMatrixWorld()
   const joints=['Head','LeftToeBase','RightToeBase','RightHand','neck','head_end'].map(n=>person.getObjectByName(n)!)
   const snapshot=(time:number)=>{
    move(time);waiting.update(time,true,camera)
    expect(person.visible).toBe(true)
    return joints.map(j=>j.getWorldPosition(new T.Vector3()))
   }
   const initial=snapshot(.42)
   const stopped=snapshot(i?21.3:95)
   expect(initial[1].distanceTo(stopped[1])).toBeLessThan(.00001)
   expect(initial[2].distanceTo(stopped[2])).toBeLessThan(.00001)
   expect(initial[3].distanceTo(stopped[3])).toBeGreaterThan(.006)
   expect(snapshot(.42)).toEqual(initial)
   expect(person.getObjectByName('RightHand')!.children.length).toBeGreaterThan(0)
   const mesh=person.getObjectByProperty('isSkinnedMesh',true) as T.SkinnedMesh
   const p=new T.Vector3(),inverse=terrain.matrixWorld.clone().invert()
   let sole=Infinity,top=-Infinity
   for(let k=0;k<mesh.geometry.attributes.position.count;k++){
    mesh.getVertexPosition(k,p).applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse)
    const h=p.y-ground(p.x,p.z)-.139
    sole=Math.min(sole,h);top=Math.max(top,h)
   }
   expect(Math.abs(sole)).toBeLessThan(.009)
   expect(top).toBeGreaterThan(1.62)
   expect(top).toBeLessThan(1.83)
  }
 }finally{spy.mockRestore()}
})

it('skips malformed passengers without interrupting valid street motion',()=>{
 const warn=vi.spyOn(console,'warn').mockImplementation(()=>{})
 try{
  const missing=new T.Group()
  const assets=[{scene:missing},null] as Awaited<ReturnType<typeof loadPassengers>>
  const root=new T.Group(),cam=new T.PerspectiveCamera()
  const waiting=waitingPassengers(assets,root,()=>7)
  expect(()=>waiting.update(1,true,cam)).not.toThrow()
  expect(missing.visible).toBe(false)
  expect(warn).toHaveBeenCalledOnce()
 }finally{warn.mockRestore()}
})
