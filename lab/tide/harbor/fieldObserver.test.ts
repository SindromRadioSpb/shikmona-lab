import {describe,it,expect,vi,afterEach} from 'vitest'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {WalkSurface} from './navigation'
import {telPath} from './telPath'
import {indexObserver,surveySite} from './fieldObserver'
import {observerRig,surveyPeriod} from './fieldObserverRig'
import {fieldWear} from './fieldObserverWear'

afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks()})

async function fixture(){
 // Use the real packed skeleton and vertices. The data-only test runner
 // has no image decoder; final materials are exercised separately in WebGL.
 vi.stubGlobal('self',globalThis)
 vi.stubGlobal('createImageBitmap',async()=>({width:1,height:1}))
 const fs=await vi.importActual<{readFile(file:URL):Promise<Uint8Array>}>('node:fs/promises')
 const bytes=await fs.readFile(new URL('./fieldObserver.glb',import.meta.url))
 const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(Uint8Array.from(bytes).buffer,'')
 return scene
}

describe('Field survey on the dry beach',()=>{
 it('keeps both objects away from the path, blocks direct spawns and never indexes the skinned surface',()=>{
  const ground=(x:number,z:number)=>1.03-.013*(x-53)+.004*(z+150)
  const nav=new WalkSurface(ground,{minX:42,maxX:58,minZ:-166,maxZ:-141})
  const spy=vi.spyOn(nav,'add')
  indexObserver(nav,ground)
  expect(spy).toHaveBeenCalledTimes(40)
  for(const {x,z} of [surveySite.person,surveySite.instrument]){
   const here=telPath.nearest(x,z)!
   expect(here.offset).toBeGreaterThan(1.9)
   expect(nav.position(x,z,ground(x,z))).toBeUndefined()
   const start=nav.position(x,z-1.5,ground(x,z-1.5))!
   const stop=nav.move(start,0,1.5)
   expect(Math.abs(stop.z-z)).toBeGreaterThan(.46)
   expect(nav.ledge(x,z,ground(x,z))).toBeUndefined()
   const path=telPath.sample(here.s)
   expect(nav.position(path.x,path.z,ground(path.x,path.z))).toBeDefined()
  }
 })
 it('closes the loop without slipping boots, stretching arms or losing either handhold',async()=>{
  const person=await fixture(),actor=new T.Group(),slate=new T.Group()
  const glasses=fieldWear(person)
  actor.add(person,slate);actor.position.set(52.68,1.04,-150.28);actor.rotation.y=.27
  actor.updateMatrixWorld(true)
  const rig=observerRig(person,slate)
  const bone=(name:string)=>person.getObjectByName(name)!
  const point=(name:string)=>bone(name).getWorldPosition(new T.Vector3())
  const feet=['LeftFoot','RightFoot'].map(point)
  const length=(side:string)=>point(side+'ForeArm').distanceTo(point(side+'Hand'))
  const lengths=['Left','Right'].map(length)
  const gaze=()=>bone('Head').getWorldDirection(new T.Vector3())
  rig(0)
  const initial=gaze(),lens=glasses.getWorldPosition(new T.Vector3())
  rig(6)
  expect(gaze().angleTo(initial)).toBeGreaterThan(.67)
  expect(glasses.getWorldPosition(new T.Vector3()).distanceTo(lens)).toBeGreaterThan(.1)
  let slip=0,stretch=0,error=0
  for(let k=0;k<=72;k++){
   rig(k*surveyPeriod/72)
   for(const [j,side] of ['Left','Right'].entries()){
    slip=Math.max(slip,point(side+'Foot').distanceTo(feet[j]))
    stretch=Math.max(stretch,Math.abs(length(side)-lengths[j]))
    const wrist=slate.worldToLocal(point(side+'Hand'))
    const grip=j?new T.Vector3(-.138,-.068,-.13):new T.Vector3(.144,-.060,-.13)
    error=Math.max(error,wrist.distanceTo(grip))
   }
  }
  expect(slip).toBeLessThan(1e-5)
  expect(stretch).toBeLessThan(1e-5)
  expect(error).toBeLessThan(.0001)
  expect(gaze().distanceTo(initial)).toBeLessThan(1e-5)
  expect(glasses.getWorldPosition(new T.Vector3()).distanceTo(lens)).toBeLessThan(1e-5)
 })
})
