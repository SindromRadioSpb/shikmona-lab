import {expect,it,vi} from 'vitest'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {campusArchitecture} from './campusArchitecture'
import {WalkSurface} from './navigation'

// Only the two prints and the texture maps require a DOM in this test.
// Retain the actual Blender export, angled exterior mesh and window cuts.
vi.mock('./architectureChart',()=>({coastEtching:()=>new T.Texture()}))

it('opens a view to each furnished bay while keeping the walking surface outside',async()=>{
 const module='node:fs/promises'
 const {readFile}=await import(module)
 const loader=vi.spyOn(GLTFLoader.prototype,'loadAsync').mockImplementation(async function(this:GLTFLoader,url:string){
  expect(url).toMatch(/architecture-rooms\.glb$/)
  const bytes=await readFile(new URL('./architecture-rooms.glb',import.meta.url))
  return this.parseAsync(Uint8Array.from(bytes).buffer,'')
 })
 const maps=vi.spyOn(T.TextureLoader.prototype,'loadAsync').mockImplementation(async()=>new T.Texture())
 try{
  const campus=await campusArchitecture()
  campus.updateMatrixWorld(true)
  const nav=new WalkSurface(()=>1.66)
  nav.addObject(campus)
  const inward=new T.Vector3(1,0,0)
  for(const [x,y,z] of [[-27.21,3.20,-13.22],[-27.27,3.19,-11.62],[-34.76,3.956,-4.37]]){
   const ray=new T.Raycaster(new T.Vector3(x,y,z),inward,0,5)
   const hits=ray.intersectObject(campus).filter(h=>h.object.visible&&h.object instanceof T.Mesh)
   const glass=hits[0].object as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
   expect(glass.material.name).toBe('Sample room glazing')
   expect(glass.material.transparent).toBe(true)
   const room=hits.find(h=>h.object.userData.interiorOnly&&h.object instanceof T.Mesh&&h.object.geometry.hasAttribute('color'))
   expect(room?.distance).toBeGreaterThan(hits[0].distance+.08)
   const eye=nav.position(x,z,1.66)
   expect(eye).toBeDefined()
   expect(nav.move(eye!,2,0).x).toBeLessThan(hits[0].point.x-.21)
  }
  const lobby=new T.Raycaster(new T.Vector3(-28.09,4.026,-8.35),inward,0,4)
  const back=lobby.intersectObject(campus).find(h=>h.object.visible)
  expect(back?.object.userData.interiorOnly).toBe(true)
  expect(back?.distance).toBeGreaterThan(2.8)
 }finally{loader.mockRestore();maps.mockRestore()}
},15000)
