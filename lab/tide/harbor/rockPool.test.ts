import {expect,it} from 'vitest'
import * as T from 'three'
import {seabream} from './rockPoolFish'
import {rockPool,rockPoolAim} from './rockPool'
import {rockPoolRim} from './rockPoolRim'
import {poolCentre,school,swimTrack} from './rockPoolMotion'
import {viewpoints} from './viewpoints'

it('keeps the fins and the forked tail within the swept body envelope',()=>{
 for(const compact of [true,false]){
  const model=seabream(compact)
  let highest=0,triangles=0
  for(const mesh of [model.body,model.fins]){
   const p=mesh.getAttribute('position'),part=mesh.getAttribute('fishMark')
   triangles+=mesh.index!.count/3
   expect(mesh.index!.array.every(k=>k<p.count)).toBe(true)
   for(const attr of Object.values(mesh.attributes))expect(attr.array.every(Number.isFinite)).toBe(true)
   for(let i=0;i<p.count;i++){
    // Integrating a unit spine vector cannot increase arc length.
    // Worst combined roll (0.337 rad) and pitch (0.22) put less than
    // 0.4 of the horizontal displacement into the vertical direction.
    const fan=part.getZ(i)===9
    const reach=Math.abs(p.getX(i))+Math.abs(p.getZ(i))+(fan?.041:0)
    const height=Math.abs(p.getY(i))+(fan?.024:0)
    highest=Math.max(highest,height+.4*reach)
   }
   mesh.dispose()
  }
  expect(highest).toBeLessThan(.48)
  expect(triangles).toBeLessThan(compact?1900:3500)
 }
})

it('stays clear of the bed, the moving surface and the other shoal through the countercurrent',()=>{
 const paths=school.map((_,i)=>swimTrack(i)),frames=paths.map(()=>new T.Matrix4())
 const points=paths.map(()=>new T.Vector3()),rot=new T.Matrix4(),attitude=new T.Quaternion()
 const previous=new T.Quaternion(),signal=new T.Vector4()
 let min=Infinity,max=-Infinity,turn=0,radius=0,gap=Infinity,vertical=Infinity
 const times=Array.from({length:481},(_,i)=>i*.5)
 // A surge near 200.05 s nearly stops the third follower. Check that
 // the heading sees the current instead of instantly turning around.
 for(let i=-9;i<=9;i++)times.push(200.05+i/60)
 for(const t of times){
  for(const [i,track] of paths.entries()){
   const p=points[i],frame=frames[i],length=school[i][2]
   track(t,frame,signal)
   p.setFromMatrixPosition(frame)
   radius=Math.max(radius,Math.hypot(p.x-poolCentre.x,p.z-poolCentre.z)+length*.61)
   min=Math.min(min,p.y-.48*length)
   max=Math.max(max,p.y+.48*length)
   previous.setFromRotationMatrix(rot.extractRotation(frame))
   track(t+1/60,frame,signal)
   attitude.setFromRotationMatrix(rot.extractRotation(frame))
   turn=Math.max(turn,attitude.angleTo(previous))
   for(let j=0;j<i;j++){
    if((i<7)===(j<7))gap=Math.min(gap,p.distanceTo(points[j])-(length+school[j][2])*.5)
    else vertical=Math.min(vertical,Math.abs(p.y-points[j].y))
   }
  }
 }
 // The live tile under this disc is at most -0.433 m; individual
 // submerged stones rise up to 26 mm. The wave shelter limits the
 // displaced sea to less than 72 mm of travel above and below datum.
 expect(radius).toBeLessThan(1.79)
 expect(min).toBeGreaterThan(-.407)
 expect(max).toBeLessThan(-.072)
 expect(gap).toBeGreaterThan(0)
 expect(vertical).toBeGreaterThan(.08)
 expect(turn).toBeLessThan(.11)
})

it('focuses through the water on the same shoal at every phase',()=>{
 const eye=new T.Vector3(...viewpoints.shoal.eye)
 const world=new T.Matrix4(),mean=new T.Vector3(),aim=new T.Vector3(),pulse=new T.Vector4()
 const leaders=[0,2,3,5,6].map(swimTrack)
 for(const t of [0,1.4,4.6,7,11.4,15,18,21,27.4,31.51]){
  mean.setScalar(0)
  for(const track of leaders){
   track(t,world,pulse);mean.add(new T.Vector3().setFromMatrixPosition(world))
  }
  mean.multiplyScalar(1/leaders.length)
  expect(rockPoolAim(t,aim)).toBe(aim)
  const hit=eye.clone().lerp(aim,eye.y/(eye.y-aim.y))
  const incoming=hit.clone().sub(eye).normalize(),refracted=mean.clone().sub(hit).normalize()
  expect(Math.hypot(incoming.x,incoming.z)).toBeCloseTo(1.333*Math.hypot(refracted.x,refracted.z),4)
 }
})

it('batches the submerged pass, skips hidden and paused frames and restores renderer state',()=>{
 const camera=new T.PerspectiveCamera(12,2,.14,6500)
 camera.position.set(...viewpoints.shoal.eye);camera.lookAt(rockPoolAim(0,new T.Vector3()));camera.updateMatrixWorld()
 const visible={value:0},texture={value:null as T.Texture|null}
 const sea={water:{material:{uniforms:{poolVisible:visible,poolLife:texture,poolClip:{value:new T.Matrix4()}}}},maps:{}}
 const actor=rockPool(sea as unknown as Parameters<typeof rockPool>[0],true)
 const clear=new T.Color(0xa9a28d)
 let target:T.WebGLRenderTarget|null=null,alpha=.71,draws=0,disposed=false
 const mock={
  shadowMap:{needsUpdate:true},capabilities:{maxTextureSize:2048},autoClear:false,
  getDrawingBufferSize:(size:T.Vector2)=>size.set(1350,720),
  getRenderTarget:()=>target,setRenderTarget:(v:T.WebGLRenderTarget|null)=>{target=v},
  getClearColor:(c:T.Color)=>c.copy(clear),getClearAlpha:()=>alpha,
  setClearColor:(c:T.Color|number,a:number)=>{alpha=a;clear.set(c)},
  render(scene:T.Scene){
   expect(scene.children).toHaveLength(4)
   expect(target!.width).toBeLessThanOrEqual(896)
   expect(target!.height).toBeLessThanOrEqual(2048)
   expect(scene.children.filter(o=>o instanceof T.InstancedMesh)).toHaveLength(3)
   target!.addEventListener('dispose',()=>{disposed=true})
   draws++
  }
 }
 const gl=mock as unknown as T.WebGLRenderer
 actor.update(gl,camera,1,true,false);actor.update(gl,camera,1,true,false)
 expect(draws).toBe(1)
 expect(visible.value).toBe(1)
 expect(texture.value).toBeInstanceOf(T.Texture)
 expect(target).toBeNull();expect(clear.getHex()).toBe(0xa9a28d)
 expect(alpha).toBe(.71);expect(mock.autoClear).toBe(false)
 actor.update(gl,camera,1,true,true)
 expect(draws).toBe(2)
 camera.lookAt(95,2,-122);camera.updateMatrixWorld()
 actor.update(gl,camera,2,true,false)
 expect(visible.value).toBe(0)
 expect(draws).toBe(2)
 actor.dispose()
 expect(disposed).toBe(true);expect(texture.value).toBeNull()
})

it('seats the calcareous colonies just inside the actual shelf triangles',()=>{
 const surface=new T.PlaneGeometry(1.3,1.1,54,45).rotateX(-Math.PI/2).translate(81.28,.12,-113.4)
 const lod=rockPoolRim(surface,false),mesh=lod.levels[0].object as T.InstancedMesh
 expect(mesh.count).toBeGreaterThan(1)
 expect(mesh.layers.isEnabled(0)).toBe(false)
 const matrix=new T.Matrix4()
 let low=1,high=0
 for(let i=0;i<mesh.count;i++){
  mesh.getMatrixAt(i,matrix)
  low=Math.min(low,matrix.elements[13]);high=Math.max(high,matrix.elements[13])
 }
 expect(low).toBeCloseTo(.119,5);expect(high).toBeCloseTo(.119,5)
 surface.dispose();mesh.geometry.dispose();(mesh.material as T.Material).dispose();mesh.dispose()
})
