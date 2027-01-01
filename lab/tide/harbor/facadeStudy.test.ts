import * as T from 'three'
import {afterEach,describe,expect,it,vi} from 'vitest'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {marineLetterX} from './campusArchitecture'
import {surveyedPoint} from './campusSurvey'
import {seawardBays} from './facadeStudy'
import lettering from './entrance-name.json'
import {towerWeather} from './towerWeather'

afterEach(()=>vi.unstubAllGlobals())

describe('Institute marine elevation',()=>{
 it('places all Hebrew outlines clear of the neighbouring wing and bends only at a word space',()=>{
  const point=(u:number)=>surveyedPoint(new T.Vector3(marineLetterX(u),16.31,10.467))
  const intervals=lettering.map(([outline])=>{
   const xs=outline.map(([u])=>u)
   return [Math.min(...xs),Math.max(...xs)]
  })
  expect(intervals.length).toBe(20)
  const scale=point(.1).distanceTo(point(0))/.1
  for(const [a,b] of intervals){
   expect(point(a).x).toBeGreaterThan(0)
   expect(marineLetterX(b)).toBeLessThan(19.3)
   expect((marineLetterX(a)-4.6)*(marineLetterX(b)-4.6)).toBeGreaterThan(0)
   expect(point(a).distanceTo(point(b))/(b-a)).toBeCloseTo(scale,5)
  }
 })
 it('matches the actual mullion grid on both sea faces, including the setback at 10.85 metres',async()=>{
  vi.stubGlobal('self',globalThis)
  vi.stubGlobal('createImageBitmap',async()=>({width:1,height:1}))
  const fs=await vi.importActual<{readFile(file:URL):Promise<Uint8Array>}>('node:fs/promises')
  const source=await fs.readFile(new URL('./campus.glb',import.meta.url))
  const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(source).buffer,'')
  scene.updateMatrixWorld(true)
  const samples=new Map<string,Set<number>>()
  scene.traverse(mesh=>{
   if(!(mesh instanceof T.Mesh)||!mesh.name.startsWith('Main_laboratory')||!/glass/i.test(mesh.material.name))return
   const g=mesh.geometry as T.BufferGeometry,pos=g.getAttribute('position'),index=g.index!
   const vertices=[new T.Vector3(),new T.Vector3(),new T.Vector3()],box=new T.Box3()
   for(let i=0;i<index.count;i+=3){
    vertices.forEach((p,k)=>p.fromBufferAttribute(pos,index.getX(i+k)).applyMatrix4(mesh.matrixWorld))
    const {min,max}=box.setFromPoints(vertices)
    if(max.y-min.y<.21)continue
    const end=min.x>20&&max.x-min.x<.001&&max.z-min.z>.3
    if(!end&&!(min.z>5&&max.z-min.z<.001&&max.x-min.x>.3))continue
    const key=(end?'end':'front')+min.y.toFixed(2)
    if(!samples.has(key))samples.set(key,new Set())
    samples.get(key)!.add(end?-(max.z+min.z)/2:(min.x+max.x)/2)
   }
  })
  for(const row of seawardBays)for(const side of ['front','end'] as const){
   const [center,length,count]=row[side]
   const measured=[...samples.get(side+row.bottom.toFixed(2))!].sort((a,b)=>a-b)
   expect(measured.length).toBe(count)
   measured.forEach((x,i)=>expect(x).toBeCloseTo(center+length*((i+.5)/count-.5),4))
  }
 })
 it('uses the shared weather clock and keeps the extra roof equipment in three opaque batches',()=>{
  const ctx={scale(){},fillRect(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},stroke(){}}
  vi.stubGlobal('document',{createElement:()=>({getContext:()=>ctx})})
  const time={value:0},rain={value:0}
  const setup=towerWeather(time,rain,new T.Texture())
  expect(setup.children.length).toBe(3)
  const gears=setup.getObjectByName('IOLR roof / wind instruments') as T.Mesh
  const flag=setup.getObjectByName('IOLR roof / flag') as T.Mesh
  expect(new Set(gears.geometry.getAttribute('shaft').array)).toEqual(new Set([1,2]))
  for(const part of [flag,gears]){
   const material=part.material as T.MeshStandardMaterial
   const shader={...T.ShaderLib.standard,uniforms:{}} as Parameters<typeof material.onBeforeCompile>[0]
   material.onBeforeCompile(shader,{} as T.WebGLRenderer)
   expect(shader.uniforms.mastTime.value).toBe(0)
   expect(shader.uniforms.mastRain).toBe(rain)
   expect(shader.uniforms.mastTime).toBe(time)
   expect(part.castShadow).toBe(false)
   expect(part.geometry.getAttribute('position').array.every(Number.isFinite)).toBe(true)
  }
 })
})
