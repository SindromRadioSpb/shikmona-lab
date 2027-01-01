import * as T from 'three'
import type {surf} from './shore-water'
import {rockPoolGarden} from './rockPoolGarden'
import {seabream} from './rockPoolFish'
import {poolCentre,school,swimTrack} from './rockPoolMotion'
import {fishShade,fishSkin} from './rockPoolOptics'

const leaders=[0,2,3,5,6].map(swimTrack)
const pose=new T.Matrix4(),signalAt=new T.Vector4()
/** Focus on the shoal's apparent centroid. A Snell correction restores
 * apparent depth as the fish pass from the near lip to the far wall. */
export function rockPoolAim(seconds:number,out:T.Vector3){
 out.set(0,0,0)
 for(const track of leaders){
  track(seconds,pose,signalAt)
  out.x+=pose.elements[12];out.y+=pose.elements[13];out.z+=pose.elements[14]
 }
 out.multiplyScalar(1/leaders.length)
 const h=1.36,d=Math.hypot(out.x-79.72,out.z+116.38)
 let depth=-out.y/1.333
 for(let i=0;i<3;i++)depth=-out.y/Math.sqrt(1.776889+.776889*(d/(h+depth))**2)
 out.y=-depth
 return out
}

/** A local, camera-dependent underwater pass, sampled by the real sea.
 * No extra world geometry is visible in the planar reflection. The
 * target is allocated only upon first seeing the pool. */
export function rockPool(sea:Awaited<ReturnType<typeof surf>>,compact:boolean){
 const water=sea.water.material.uniforms,visible=water.poolVisible
 const scene=new T.Scene(),model=seabream(compact)
 const uniforms={
  lightRay:water.sunDirection,poolClock:water.time,clearWater:water.clearDay,splitLine:{value:1},
  lateSun:water.warmLight,focusMap:{value:sea.maps.foam},basinMap:{value:sea.maps.poolShape},
  limestone:{value:sea.maps.capping},aggregate:{value:sea.maps.shellColour},relief:{value:sea.maps.shellRelief}
 }
 const movement=school.map((_,i)=>swimTrack(i))
 const signal=new T.InstancedBufferAttribute(new Float32Array(4*school.length),4).setUsage(T.DynamicDrawUsage)
 const footprint=new T.PlaneGeometry(1.32,.62,6,3)
 function batch(g:T.BufferGeometry,mat:T.ShaderMaterial,order:number){
  g.setAttribute('swim',signal)
  const mesh=new T.InstancedMesh(g,mat,school.length)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled=false;mesh.renderOrder=order;mesh.name=mat.name
  scene.add(mesh)
  return mesh
 }
 const garden=rockPoolGarden(uniforms,compact)
 scene.add(garden)
 const fish=batch(model.body,fishSkin(uniforms),0)
 const shade=batch(footprint,fishShade(uniforms),1)
 const fins=batch(model.fins,fishSkin(uniforms,true),2)
 const frame=new T.Matrix4(),pulse=new T.Vector4(),size=new T.Vector2()
 const aperture=new T.Frustum(),bound=new T.Sphere(poolCentre,2.35)
 const clip=new T.Matrix4(),last=new T.Matrix4(),previousColour=new T.Color()
 let target:T.WebGLRenderTarget|undefined
 let stamp=-1,clear=false,evening=false
 function update(gl:T.WebGLRenderer,camera:T.PerspectiveCamera,seconds:number,day:boolean,sunset:boolean){
  const distance=camera.position.distanceTo(poolCentre)*Math.tan(camera.fov*Math.PI/360)
  visible.value=0
  if(camera.position.y<.12||distance>18)return
  clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  if(!aperture.setFromProjectionMatrix(clip).intersectsSphere(bound))return
  visible.value=1-T.MathUtils.smoothstep(distance,12,18)
  gl.getDrawingBufferSize(size)
  // Two layers in a single texture unit. On portrait displays the
  // packed height must also fit the device's renderbuffer limit.
  const scale=Math.min(1,(compact?896:1536)/Math.max(1,size.x,size.y),
   gl.capabilities.maxTextureSize/(2*Math.max(1,size.y)))
  const width=Math.max(1,Math.round(size.x*scale)),height=2*Math.max(1,Math.round(size.y*scale))
  uniforms.splitLine.value=height/2
  if(target?.width===width&&target.height===height&&stamp===seconds&&clear===day&&evening===sunset&&last.equals(clip))return
  if(!target){
   target=new T.WebGLRenderTarget(width,height,{depthBuffer:true,generateMipmaps:false})
   target.texture.name='Tide pool / submerged pass'
   water.poolLife.value=target.texture
  }else target.setSize(width,height)
  water.poolClip.value.copy(clip)
  for(let i=0;i<movement.length;i++){
   movement[i](seconds,frame,pulse)
   for(const mesh of [fish,shade,fins])mesh.setMatrixAt(i,frame)
   signal.setXYZW(i,pulse.x,pulse.y,pulse.z,pulse.w)
  }
  fish.instanceMatrix.needsUpdate=shade.instanceMatrix.needsUpdate=fins.instanceMatrix.needsUpdate=true
  signal.needsUpdate=true
  const previous=gl.getRenderTarget(),alpha=gl.getClearAlpha(),auto=gl.autoClear,shadow=gl.shadowMap.needsUpdate
  gl.getClearColor(previousColour)
  try{
   gl.setRenderTarget(target);gl.setClearColor(0,0);gl.autoClear=true
   gl.render(scene,camera)
   stamp=seconds;clear=day;evening=sunset;last.copy(clip)
  }finally{
   gl.setRenderTarget(previous);gl.setClearColor(previousColour,alpha);gl.autoClear=auto
   gl.shadowMap.needsUpdate=shadow
  }
 }
 function dispose(){
  visible.value=0;water.poolLife.value=null
  target?.dispose();garden.geometry.dispose();garden.material.dispose()
  for(const mesh of [fish,shade,fins]){
   mesh.dispose();mesh.geometry.dispose();mesh.material.dispose()
  }
 }
 return {update,dispose}
}
