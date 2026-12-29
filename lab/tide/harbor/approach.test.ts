import {describe,it,expect,vi} from 'vitest'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {approach} from './approach'
import {WalkSurface,EYE_HEIGHT} from './navigation'

describe('Entrance from the parking court',()=>{
 it('supports the foot across the bevel of the landing in both directions',async()=>{
  // Only replace the transport. The same loader, decoder and complete
  // Blender model supply the static collision geometry as in the browser.
  const fsModule='node:fs/promises'
  const {readFile}=await import(fsModule)
  const glb=vi.spyOn(GLTFLoader.prototype,'loadAsync').mockImplementation(async function(this:GLTFLoader,url:string){
   expect(url).toMatch(/architecture-portal\.glb$/)
   const data=await readFile(new URL('./architecture-portal.glb',import.meta.url))
   return this.parseAsync(Uint8Array.from(data).buffer,'')
  })
  const loader=vi.spyOn(T.TextureLoader.prototype,'loadAsync').mockImplementation(async()=>new T.Texture())
  try{
   const mesh=await approach()
   expect(glb).toHaveBeenCalledOnce()
   mesh.updateMatrixWorld(true)
   const nav=new WalkSurface(()=>1.51)
   nav.addObject(mesh)
   for(const stride of [.0275,.055,.10,.021]){
    let eye=nav.spawn(-43,-8.46,1.73)!
    for(let i=0;i<Math.ceil(6/stride);i++)eye=nav.move(eye,stride,0)
    expect(eye.x).toBeGreaterThan(-37.01)
    expect(eye.y-EYE_HEIGHT).toBeCloseTo(2.66,2)
    for(let i=0;i<Math.ceil(6/stride);i++)eye=nav.move(eye,-stride,0)
    expect(eye.x).toBeCloseTo(-43,3)
    expect(eye.y-EYE_HEIGHT).toBeCloseTo(1.73,2)
   }
   // The rail lies inside the planter boundary. A shaft-width lateral
   // offset near each side must hit the real exported steel before the kerb.
   for(const side of [-1,1]){
    expect(nav.position(-40.23,-8.46+side*.96,2.35)).toBeDefined()
    expect(nav.position(-40.23,-8.46+side*1.14,2.35)).toBeUndefined()
   }
   expect(nav.position(-36,-10.5,2.66)).toBeUndefined()
   const p=nav.spawn(-29,-8.46,2.66)!
   expect(nav.move(p,2,0).x).toBeLessThan(-28.2)
  }finally{loader.mockRestore();glb.mockRestore()}
 },15000)
})
