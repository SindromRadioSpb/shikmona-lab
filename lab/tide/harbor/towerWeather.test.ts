import * as T from 'three'
import {afterEach,expect,it,vi} from 'vitest'
import {towerWeather} from './towerWeather'

afterEach(()=>vi.unstubAllGlobals())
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
