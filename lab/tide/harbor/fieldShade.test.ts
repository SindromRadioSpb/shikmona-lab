import {expect,it,vi} from 'vitest'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {fieldShade} from './fieldShade'
import {WalkSurface} from './navigation'
import {telPath} from './telPath'

async function canopy(){
 const fs=await vi.importActual<{readFile(file:URL):Promise<Uint8Array>}>('node:fs/promises')
 const bytes=await fs.readFile(new URL('./field-shade.glb',import.meta.url))
 const asset=await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'')
 return asset.scene.getObjectByName('Canopy') as T.Mesh<T.BufferGeometry,T.Material>
}

it('retains all pole and rope ties under load and leaves room above the sample kit',async()=>{
 const sheet=await canopy()
 const motion=sheet.geometry.morphAttributes.position?.[0]
 if(!motion)throw new Error('Missing wind shape')
 let movement=0
 const p=new T.Vector3()
 for(let i=0;i<motion.count;i++)movement=Math.max(movement,p.fromBufferAttribute(motion,i).length())
 expect(movement).toBeGreaterThan(.04)
 expect(movement).toBeLessThan(.15)
 for(const [i,j] of [[0,0],[0,48],[48,0],[48,48],[40,5],[40,43]])
  expect(p.fromBufferAttribute(motion,49*i+j).length()).toBeLessThan(.00001)
 const ground=()=>1.07
 const {group,index,update}=fieldShade(sheet,ground,{value:0},{value:0})
 const nav=new WalkSurface(ground,{minX:-168,maxX:58,minZ:-187,maxZ:40})
 index(nav)
 const eye=new T.PerspectiveCamera(44,2,.08,6500)
 eye.position.set(51.1,2.75,-149)
 const up=new T.Vector3(0,1,0),ray=new T.Raycaster()
 const rig=group.getObjectByName('Field camp / hardware and sandbags') as T.Mesh
 const vertices=rig.geometry.getAttribute('position')
 let clearance=10
 for(const t of [0,1.5,5.3,11,24]){
  update(t,eye)
  const level=sheet.morphTargetInfluences![0]
  expect(level).toBeGreaterThanOrEqual(0)
  expect(level).toBeLessThanOrEqual(1)
  for(let i=0;i<vertices.count;i+=13){
   p.fromBufferAttribute(vertices,i)
   if(p.x<-.8||p.x>.4||p.y<.68||Math.abs(p.z)>1.18)continue
   p.applyMatrix4(group.matrixWorld)
   ray.set(p,up)
   const hit=ray.intersectObject(sheet,false)[0]
   if(!hit)throw Error('Uncovered kit point '+p.toArray())
   clearance=Math.min(clearance,hit.distance)
  }
 }
 expect(clearance).toBeGreaterThan(.045)
 for(let s=125;s<197;s+=.15)for(const offset of [-.82,0,.82]){
  const p=telPath.sample(s,offset)
  if(!nav.clear(p.x,p.z,ground()))throw Error('Obstruction at '+s)
 }
 expect(nav.clear(53.88,-157.25,1.07)).toBe(false)
 expect(eye.position.distanceTo(group.position)).toBeLessThan(11)
},20000)
