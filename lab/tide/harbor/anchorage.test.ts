import {expect,it} from 'vitest'
import * as T from 'three'
import {anchorage} from './anchorage'
import {finish} from './anchorageModel'
import {viewpoints} from './viewpoints'

it('batches the fleet and keeps waterline contact out of its own reflection',()=>{
 const fleet=anchorage()
 const [ships,contact,feeder]=fleet.children as T.Mesh[]
 expect(fleet.children).toHaveLength(3)
 expect(ships.material).toBe(feeder.material)
 expect(ships.layers.isEnabled(0)).toBe(true)
 expect(feeder.layers.isEnabled(0)).toBe(true)
 expect(contact.layers.isEnabled(0)).toBe(false)
 expect(contact.layers.isEnabled(3)).toBe(true)
 for(const mesh of [ships,contact,feeder]){
  const positions=mesh.geometry.getAttribute('position')
  for(const attr of Object.values(mesh.geometry.attributes)){
   expect(attr.count).toBe(positions.count)
   expect(attr.array.every(Number.isFinite)).toBe(true)
  }
  const bounds=new T.Box3().setFromBufferAttribute(positions as T.BufferAttribute)
  expect(bounds.max.y).toBeGreaterThan(0)
  expect(bounds.max.y).toBeLessThan(mesh===feeder?36:20)
  if(mesh===contact)expect(bounds.min.y).toBeGreaterThan(0)
  else{
   expect(bounds.min.y).toBeLessThan(0)
   expect(mesh.geometry.index!.array.every(i=>i<positions.count)).toBe(true)
   expect(mesh.geometry.index!.count/3).toBeLessThan(mesh===feeder?23000:6000)
  }
  mesh.geometry.dispose()
 }
 ;(contact.material as T.Material).dispose()
 ;(ships.material as T.Material).dispose()
})

it('keeps the whole feeder in the optical field and its old angular slot from shore',()=>{
 const [,,ship]=anchorage().children as T.Mesh[]
 const {eye,target,fov,near,far}=viewpoints.anchorage
 const camera=new T.PerspectiveCamera(fov,1.5,near,far)
 camera.position.set(...eye);camera.lookAt(...target);camera.updateMatrixWorld()
 const point=new T.Vector3(),image=new T.Box3(),p=ship.geometry.getAttribute('position')
 const hull=new T.Box3(),local=ship.geometry.getAttribute('dockPoint'),coat=ship.geometry.getAttribute('coating')
 for(let i=0;i<p.count;i++)if(coat.getX(i)===finish.hull)hull.expandByPoint(point.fromBufferAttribute(local,i))
 expect(hull.max.x-hull.min.x).toBeCloseTo(134.4,1)
 expect(hull.max.z-hull.min.z).toBeCloseTo(22.5,2)
 for(let i=0;i<p.count;i++)image.expandByPoint(point.fromBufferAttribute(p,i).project(camera))
 for(const axis of ['x','y','z'] as const){
  expect(image.min[axis]).toBeGreaterThan(-1)
  expect(image.max[axis]).toBeLessThan(1)
 }
 const centre=new T.Box3().setFromObject(ship).getCenter(point)
 expect(centre.distanceTo(camera.position)).toBeGreaterThan(3000)
 const angle=2*Math.atan(67.2/centre.length())
 expect(angle).toBeCloseTo(48/Math.hypot(1190,1190*.18),3)
})

it('shares the existing wind texture and paused sea clock without changing their state',()=>{
 const wind=new T.Texture(),time={value:42},day={value:0}
 const state=[wind.wrapS,wind.wrapT,wind.anisotropy,wind.version]
 const [,contact]=anchorage(time,day,wind).children as T.Mesh[]
 const mat=contact.material as T.MeshBasicMaterial
 const shader={...T.ShaderLib.basic,uniforms:{}} as Parameters<T.Material['onBeforeCompile']>[0]
 mat.onBeforeCompile(shader,{} as T.WebGLRenderer)
 expect(shader.uniforms.harbourTime).toBe(time)
 expect(shader.uniforms.harbourDay).toBe(day)
 expect(shader.uniforms.harbourWind.value).toBe(wind)
 expect([wind.wrapS,wind.wrapT,wind.anisotropy,wind.version]).toEqual(state)
 expect(mat.depthWrite).toBe(false)
 expect(mat.forceSinglePass).toBe(true)
 wind.dispose()
})
