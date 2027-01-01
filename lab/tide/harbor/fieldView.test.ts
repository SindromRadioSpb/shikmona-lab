import * as T from 'three'
import {describe,it,expect} from 'vitest'
import {columnVisible,seedWindow} from './fieldView'
import {viewpoints} from './viewpoints'

describe('Ground cover frustum',()=>{
 it('includes every visible height, wind offset and edge of a stem at the field of view',()=>{
  const pt=new T.Vector3(),clip=new T.Matrix4(),view=new T.Frustum()
  let rejected=0,inside=0,missing=0
  for(const {fov,eye,target} of [viewpoints.crab,viewpoints.survey,viewpoints.yacht,viewpoints.promenade,viewpoints.weatherstation]){
   for(const aspect of [.83,2]){
    const camera=new T.PerspectiveCamera(fov,aspect,.006,1200)
    camera.position.set(...eye);camera.lookAt(...target);camera.updateMatrixWorld()
    view.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    for(let i=0;i<1300;i++){
     const x=eye[0]+14*Math.sin(.079*i),z=eye[2]+10*Math.cos(2.86*i)
     const accepted=columnVisible(view.planes,x,z,1.35)
     if(!accepted)rejected++
     for(const y of [.51,.8,3,12,27,118,278]){
      pt.set(x+.9,y,z-.83)
      if(view.containsPoint(pt)){inside++;if(!accepted)missing++}
     }
    }
   }
  }
  expect(inside).toBeGreaterThan(100)
  expect(rejected).toBeGreaterThan(3000)
  expect(missing).toBe(0)
 })
 it('restores the original deterministic seeds after a turn through a wrapped window',()=>{
  const g=new T.InstancedBufferGeometry()
  const n=640,seeds=Float32Array.from({length:n*3},(_,i)=>((i*4711)%3571)/3571)
  g.setAttribute('fieldSeed',new T.InstancedBufferAttribute(seeds,3))
  g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,.11,.21,0,-.2,.04,.1],3))
  const select=seedWindow(g,12,2),camera=new T.PerspectiveCamera(45,2,.04,800)
  const clip=new T.Matrix4(),view=new T.Frustum()
  function step(z:number){
   camera.position.set(11.97,1.72,12.25)
   camera.lookAt(12,1,12+z);camera.updateMatrixWorld()
   view.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   select(view,clip,new T.Vector2(12,12+z*.2),camera.position)
   return g.getAttribute('fieldSeed').array.slice(0,g.instanceCount*3)
  }
  const start=step(4)
  expect(start.length).toBeGreaterThan(0)
  expect(start.length).toBeLessThan(n*3)
  expect(step(-4)).not.toEqual(start)
  expect(step(4)).toEqual(start)
  const version=(g.getAttribute('fieldSeed') as T.InstancedBufferAttribute).version
  step(4)
  expect((g.getAttribute('fieldSeed') as T.InstancedBufferAttribute).version).toBe(version)
 })
})
