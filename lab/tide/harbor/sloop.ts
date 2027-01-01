import * as T from 'three'
import type {GLTF} from 'three/addons/loaders/GLTFLoader.js'
import {sloopHull} from './sloopHull'
import {sloopRig} from './sloopRig'
import {sloopWake} from './sloopWake'
import {deckSun} from './sloopSun'
import {crewMember} from './sloopCrew'
import {sailingPoint,passage,yachtAttitude} from './sloopCourse'

export function sloop(assets:(GLTF|null)[],compact:boolean){
 const group=new T.Group(),vessel=new T.Group()
 const rig=sloopRig(compact),wake=sloopWake(compact),hull=sloopHull()
 const crew=assets.flatMap((asset,i)=>asset?[crewMember(asset,i===1)]:[])
 group.name='Shikmona / Gal'
 vessel.add(hull,rig.group,...crew.map(c=>c.person))
 group.add(vessel,wake.mesh)
 const shadows=deckSun(vessel,compact)
 const frame=new T.Vector3(),sphere=new T.Sphere(new T.Vector3(),23)
 const frustum=new T.Frustum(),clip=new T.Matrix4()
 let last=-Infinity
 function update(gl:T.WebGLRenderer,sun:T.Vector3,t:number,time:number,day:boolean,camera:T.PerspectiveCamera){
  const d=passage(t)
  sailingPoint(d,frame)
  group.position.set(frame.x,0,frame.y)
  sphere.center.copy(group.position);sphere.center.y=6.7
  frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  const visible=frustum.intersectsSphere(sphere)
  const size=camera.position.distanceTo(group.position)*Math.tan(camera.fov*Math.PI/360)
  const close=visible&&size<76
  for(const c of crew)c.person.visible=close
  wake.mesh.visible=size<129
  if(!visible&&time>=last&&time-last<.34){shadows.update(gl,sun,false);return}
  last=time
  const {tack,gust,lift,pitch,roll}=yachtAttitude(frame,time,day)
  vessel.position.y=lift
  vessel.rotation.set(roll,-frame.z,pitch,'YZX')
  rig.update(time,tack,gust)
  if(close)for(const c of crew)c.update(time,roll)
  shadows.update(gl,sun,day&&close)
  if(wake.mesh.visible)wake.update(d,time,day,group.position)
 }
 return {group,update,dispose:shadows.dispose}
}
