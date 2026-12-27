import {describe,expect,it} from 'vitest'
import * as T from 'three'
import {cacheMirror,FramePacer,shoreDetail} from './performance'

describe('harbor rendering',()=>{
 it('paces 60/30 renders on different refresh rates without rounding down',()=>{
  for(const rate of [60,90,120,144,165]){
   for(const mobile of [false,true]){
    const p=new FramePacer(mobile,2)
    let frames=0
    for(let i=0;i<rate*10;i++)if(p.due(1000*i/rate,false))frames++
    expect(frames).toBe(mobile?300:600)
   }
  }
 })
 it('limits resolution under sustained load and restores it after recovery',()=>{
  const p=new FramePacer(false,1.5)
  p.sample(800)
  expect(p.quality).toBe(1.5)
  for(let i=0;i<240;i++)p.sample(33.3)
  expect(p.quality).toBe(.85)
  for(let i=0;i<60*60;i++)p.sample(16.67)
  expect(p.quality).toBeCloseTo(1.5)
 })
 it('reuses only static mirrors and invalidates on movement, zoom, sky and photography',()=>{
  const water=new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial()),scene=new T.Scene(),camera=new T.PerspectiveCamera()
  let reflections=0
  water.onBeforeRender=()=>{reflections++}
  cacheMirror(water)
  const draw=(c=camera)=>water.onBeforeRender({} as T.WebGLRenderer,scene,c,water.geometry,water.material,new T.Group())
  draw();draw()
  expect(reflections).toBe(1)
  camera.position.z=2;camera.updateMatrixWorld();draw()
  camera.fov=26;camera.updateProjectionMatrix();draw()
  scene.background=new T.Texture();draw()
  draw(camera.clone());draw()
  expect(reflections).toBe(6)
 })
 it('preserves every fragment and selects detail by projected size, including telescope views',()=>{
  const shore=new T.Group(),terrain=new T.Group(),g=new T.IcosahedronGeometry(1,1)
  terrain.position.set(5,0,0)
  const m=new T.InstancedMesh(g,new T.MeshStandardMaterial(),90)
  for(let i=0;i<m.count;i++){
   m.setMatrixAt(i,new T.Matrix4().makeScale(.1,.08,.1).setPosition(i,0,0))
   m.setColorAt(i,new T.Color().setScalar(i/90))
  }
  terrain.add(m)
  const lod=shoreDetail(shore,terrain)
  const camera=new T.PerspectiveCamera(60)
  expect(terrain.children.length).toBe(3)
  const beds=terrain.children as T.InstancedMesh[]
  expect(beds.reduce((sum,x)=>sum+x.count,0)).toBe(90)
  lod.update(camera,800)
  expect(beds[0].geometry).toBe(g)
  expect(beds[2].geometry).not.toBe(g)
  camera.position.z=300;lod.update(camera,800)
  expect(beds[0].visible).toBe(false)
  camera.fov=6;camera.updateProjectionMatrix();lod.update(camera,800)
  expect(beds[0].visible).toBe(true)
  expect(beds[0].geometry).toBe(g)
  lod.dispose()
 })
})
