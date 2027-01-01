import {describe,expect,it} from 'vitest'
import * as T from 'three'
import {shrub} from './gardenSprigs'
import {cacheMirror,reflectedOnly,FramePacer,shoreDetail,sceneRatio} from './performance'

describe('harbor rendering',()=>{
 it('keeps the same camera pipeline while changing screen size and DPR',()=>{
  for(const [w,h] of [[390,844],[2560,1440],[3840,2160],[7680,4320]]){
   for(const mobile of [false,true]){
    const ratio=sceneRatio(w,h,1.65,mobile)
    expect(Math.ceil(w*ratio)*Math.ceil(h*ratio)).toBeLessThan(mobile?1870000:4200000)
    expect(ratio).toBeLessThanOrEqual(1.65)
   }
  }
 })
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
 it('reprojects a small step on the strand and refreshes under the piers and on rotation',()=>{
  const water=new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial()),scene=new T.Scene(),camera=new T.PerspectiveCamera()
  let renders=0
  water.onBeforeRender=()=>{renders++}
  cacheMirror(water)
  const move=(x:number,z:number)=>{
   camera.position.set(x,2.6,z);camera.updateMatrixWorld()
   water.onBeforeRender({} as T.WebGLRenderer,scene,camera,water.geometry,water.material,new T.Group())
  }
  move(24,-63);move(24,-62.97);move(24,-62.94)
  expect(renders).toBe(1)
  move(24,-62.89);expect(renders).toBe(2)
  camera.rotation.y=.002;move(24,-62.88);expect(renders).toBe(3)
  move(12,-6);move(12,-6.01);expect(renders).toBe(5)
 })
 it('leaves out of the sea mirror only what stands before the first water',()=>{
  const mirror=reflectedOnly(x=>x>50?-2:3)
  mirror.look(new T.Vector3(0,2,0))
  expect(mirror.unseen(new T.Vector3(20,4,0),5)).toBe(true)   // on the land, before the water
  expect(mirror.unseen(new T.Vector3(70,4,0),5)).toBe(false)  // out at sea
  expect(mirror.unseen(new T.Vector3(48,4,0),8)).toBe(false)  // overhangs the shoreline
  expect(mirror.unseen(new T.Vector3(2,4,0),60)).toBe(false)  // surrounds the visitor and the shore
  expect(mirror.unseen(new T.Vector3(-90,4,0),9)).toBe(true)  // inland, no water on that side
 })
 it('keeps every shrub in one visible batch with matching pigment and tip positions',()=>{
  const gardens=new T.Group(),tree=shrub(345)
  const plant=new T.InstancedMesh(tree,new T.MeshBasicMaterial(),2)
  const tint=new T.Color(.13,.32,.19),camera=new T.PerspectiveCamera(60)
  plant.setColorAt(0,tint);plant.setColorAt(1,tint)
  plant.setMatrixAt(0,new T.Matrix4().makeTranslation(0,0,-1))
  plant.setMatrixAt(1,new T.Matrix4().makeTranslation(0,0,-50))
  gardens.add(plant)
  const lod=shoreDetail(new T.Group(),new T.Group(),gardens)
  lod.update(camera,800)
  const levels=gardens.children.filter(m=>m.visible) as T.InstancedMesh[]
  expect(levels.map(m=>m.count)).toEqual([1,1])
  expect(levels[1].geometry.index!.count).toBe(tree.index!.count/4)
  expect(levels[1].geometry.getAttribute('position')).toBe(tree.getAttribute('position'))
  expect(Math.max(...levels[1].geometry.index!.array)).toBeLessThan(tree.getAttribute('position').count)
  camera.position.z=100;lod.update(camera,800)
  expect(levels[0].visible).toBe(false);expect(levels[1].count).toBe(2)
  const c=new T.Color();levels[1].getColorAt(0,c);expect(c.g).toBeCloseTo(tint.g)
  lod.dispose()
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
  const lod=shoreDetail(shore,terrain,new T.Group())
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
