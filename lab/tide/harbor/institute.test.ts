import {beforeAll,expect,it,vi} from 'vitest'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {entranceBlock,institute,towerAxis,underInstitute} from './institute'
import {WalkSurface} from './navigation'

// Prints and texture maps need a DOM; the two Blender exports are the real files.
vi.mock('./architectureChart',()=>({coastEtching:()=>new T.Texture()}))
let shell:T.Object3D,rooms:T.Object3D
beforeAll(async()=>{
 const {readFile}=await import('node:fs/promises' as string)
 vi.spyOn(GLTFLoader.prototype,'loadAsync').mockImplementation(async function(this:GLTFLoader,url:string){
  const file=/(institute|architecture-rooms)\.glb/.exec(url)![0]
  return this.parseAsync(Uint8Array.from(await readFile(new URL('./'+file,import.meta.url))).buffer,'')
 })
 vi.spyOn(T.TextureLoader.prototype,'loadAsync').mockImplementation(async()=>new T.Texture())
 ;[shell,rooms]=await Promise.all([institute({value:0}),entranceBlock()]);shell.updateMatrixWorld(true);rooms.updateMatrixWorld(true)
},20000)
const down=(x:number,z:number,from=40)=>new T.Raycaster(new T.Vector3(x,from,z),new T.Vector3(0,-1,0)).intersectObject(shell)[0]

it('keeps the surveyed size of the institute',()=>{
 const box=new T.Box3().setFromObject(shell),size=box.getSize(new T.Vector3())
 expect(box.max.y).toBeGreaterThan(25.9);expect(box.max.y).toBeLessThan(26.5)
 expect(size.x).toBeGreaterThan(35);expect(size.x).toBeLessThan(52);expect(size.z).toBeGreaterThan(36);expect(size.z).toBeLessThan(52)
})
it('covers both wings with roofs that face the sky',()=>{
 const roof:T.Mesh[]=[];shell.traverse(o=>{if(o instanceof T.Mesh&&/roof/.test(o.name))roof.push(o)})
 expect(roof.length).toBeGreaterThan(0)
 for(const m of roof){const n=m.geometry.getAttribute('normal');for(let i=0;i<n.count;i++)expect(n.getY(i)).toBeGreaterThan(.5)}
})
it('carries the tower on a stem that stands on the building',()=>{
 const hit=down(towerAxis.x,towerAxis.z);expect(hit.point.y).toBeCloseTo(26.08,1)
 const from=towerAxis.clone().add(new T.Vector3(6*Math.cos(Math.PI/18),20.4,6*Math.sin(Math.PI/18)))
 const stem=new T.Raycaster(from,towerAxis.clone().setY(20.4).sub(from).normalize()).intersectObject(shell)[0]
 expect(6-stem.distance).toBeCloseTo(.78,1)
 const plinth=down(towerAxis.x+1.05,towerAxis.z,20.5);expect(plinth.point.y).toBeGreaterThan(18);expect(plinth.point.y).toBeLessThan(19.6)
 expect(underInstitute(towerAxis.x,towerAxis.z,0)).toBe(true);expect(underInstitute(60,60,0)).toBe(false)
})
it('bakes sky light only where its coordinates exist',()=>{
 shell.traverse(o=>{if(o instanceof T.Mesh)for(const m of ([] as T.Material[]).concat(o.material))if(m.userData.ownSky)expect(o.geometry.hasAttribute('uv')).toBe(true)})
})
it('shows a furnished bay behind the sample glass and keeps the visitor outside',()=>{
 const scene=new T.Group();scene.add(shell,rooms);scene.updateMatrixWorld(true)
 const hits=new T.Raycaster(new T.Vector3(-27.21,3.2,-13.22),new T.Vector3(1,0,0),0,5).intersectObject(scene).filter(h=>h.object.visible)
 const glass=hits.find(h=>((h.object as T.Mesh).material as T.Material).name==='Sample room glazing')
 expect(glass).toBeDefined()
 expect(hits.some(h=>h.object.userData.interiorOnly&&h.distance>glass!.distance+.08)).toBe(true)
 const nav=new WalkSurface(()=>1.66);nav.addObject(scene)
 const eye=nav.position(-28.2,-13.22,1.66);expect(eye).toBeDefined()
 expect(nav.move(eye!,3,0).x).toBeLessThan(glass!.point.x-.1)
})
