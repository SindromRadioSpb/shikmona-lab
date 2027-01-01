import * as T from 'three'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import type {GLTF} from 'three/addons/loaders/GLTFLoader.js'

// Independent copies of the two existing CC0 bodies. Keep the feet on
// the moving deck and reach the rim from measured shoulder and arm lengths.
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const position=(o:T.Object3D)=>o.getWorldPosition(V())
const orientation=(o:T.Object3D)=>o.getWorldQuaternion(new T.Quaternion())
function reach(start:T.Object3D,end:T.Object3D,point:T.Vector3){
 const q=orientation(start.parent!)
 const delta=new T.Quaternion().setFromUnitVectors(
  position(end).sub(position(start)).normalize(),point.clone().sub(position(start)).normalize())
 start.quaternion.premultiply(q.clone().invert().multiply(delta).multiply(q));start.updateMatrixWorld(true)
}
export function crewMember(asset:GLTF,helm:boolean){
 const person=clone(asset.scene)
 person.name=helm?'Gal / helm':'Gal / lookout'
 const joint=(key:string)=>person.getObjectByName(key)!
 person.updateMatrixWorld(true)
 let crownY=0
 person.traverse(o=>{
  if(o instanceof T.SkinnedMesh){
   o.material=(o.material as T.MeshStandardMaterial).clone()
   o.material.roughness=.86;o.material.envMapIntensity=.56
   o.frustumCulled=false
   // Store the metric position in the bind pose, independent of bone
   // motion or the current heading. Keep the original face and hands.
   const g=o.geometry.clone()
   const points=g.attributes.position,at=new Float32Array(points.count*3)
   const metric=o.skeleton.bones[0].matrixWorld.clone().multiply(o.skeleton.boneInverses[0]).multiply(o.bindMatrix)
   const p=V()
   for(let i=0;i<points.count;i++){
    p.fromBufferAttribute(points,i).applyMatrix4(metric)
    p.toArray(at,3*i);crownY=Math.max(crownY,p.y)
   }
   g.setAttribute('garment',new T.BufferAttribute(at,3))
   o.geometry=g
   const mat=o.material as T.MeshStandardMaterial
   mat.customProgramCacheKey=()=>helm?'Gal / helm shirt':'Gal / deck jacket'
   mat.onBeforeCompile=s=>{
    s.vertexShader='attribute vec3 garment;centroid varying vec3 cut;\n'+s.vertexShader
     .replace('#include <begin_vertex>','#include <begin_vertex>\ncut=garment;')
    s.fragmentShader='centroid varying vec3 cut;\n'+s.fragmentShader
     .replace('#include <map_fragment>',`#include <map_fragment>
       vec3 cloth=diffuseColor.rgb;
       float edge=abs(cut.x),y=cut.y;
       float sh=smoothstep(.91,1.,y)*(1.-smoothstep(1.384,1.49,y));
       sh*=1.-smoothstep(.013,.05,cloth.r-cloth.b);
       float weave=clamp(.39+4.76*dot(cloth,vec3(.29,.58,.13)),.24,1.);
       vec3 fabric=${helm?'vec3(.049,.124,.179)':'vec3(.822,.146,.022)'};
       float cuff=1.-smoothstep(.004,.011,abs(y-1.239-.061*edge));
       fabric=mix(fabric,vec3(.78,.79,.677),cuff);
       diffuseColor.rgb=mix(cloth,fabric*weave,sh);
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.034,.041,.064)*weave,.79*(1.-smoothstep(.79,.974,y)));
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.43,.399,.333)*weave,.88*(1.-smoothstep(.099,.156,y)));
      `)
   }
  }
 })
 person.rotation.y=helm?Math.PI/2:1.83
 person.updateMatrixWorld(true)
 const feet=position(joint('LeftFoot')).lerp(position(joint('RightFoot')),.5)
 const ankles=helm?V(-5.043,1.448,-1.032):V(-3.525,1.376,.291)
 person.position.add(ankles.sub(feet));person.updateMatrixWorld(true)
 for(const [i,side] of ['Left','Right'].entries()){
  const sign=i?1:-1
  const arm=joint(side+'Arm'),elbow=joint(side+'ForeArm'),hand=joint(side+'Hand')
  const base=position(arm),mid=position(elbow),tip=position(hand)
  const a=base.distanceTo(mid),b=mid.distanceTo(tip)
  const target=helm?V(-4.674,2.301,-1.032+.328*sign):base.clone().add(V(.17,-.5,sign*.119))
  const axis=target.clone().sub(base)
  const d=T.MathUtils.clamp(axis.length(),Math.abs(a-b)+.001,a+b-.001)
  axis.normalize()
  const u=(d*d+a*a-b*b)/(2*d)
  const pole=V(-.76,-.89,sign*.58)
  pole.addScaledVector(axis,-pole.dot(axis)).normalize()
  mid.copy(base).addScaledVector(axis,u).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-u*u)))
  reach(arm,elbow,mid)
  reach(elbow,hand,target)
  if(hand.children[0])reach(hand,hand.children[0],target.clone().add(V(.12,-.079,0)))
 }
 const cap=new T.Group(),mat=new T.MeshStandardMaterial({color:helm?0x163556:0xe9d9b8,roughness:.88})
 const crown=new T.SphereGeometry(.106,14,8,0,2*Math.PI,0,Math.PI*.54)
 cap.add(new T.Mesh(crown.scale(1.18,.908,1),mat))
 const peak=new T.Mesh(new T.SphereGeometry(1,12,6).scale(.107,.011,.1),mat)
 peak.position.set(.092,-.003,0)
 cap.add(peak)
 const head=joint('Head'),neck=joint('neck')
 cap.position.copy(position(joint('Head'))).add(V(.015,0,0))
 cap.position.y=person.position.y+crownY-.069
 cap.scale.set(1.05,1.24,1.085)
 cap.updateMatrixWorld(true);head.attach(cap)
 const spine=joint('Spine')
 const normal=spine.quaternion.clone(),rest=neck.quaternion.clone()
 const yaw=V(0,1,0).applyQuaternion(orientation(neck.parent!).invert())
 const lean=V(1,0,0).applyQuaternion(orientation(joint('Spine').parent!).invert())
 function update(t:number,roll:number){
  const glance=helm?.15*Math.sin(.54*t)+.42*Math.sin(t*.238)**7:.83*Math.cos(t*.37)
  neck.quaternion.setFromAxisAngle(yaw,glance).multiply(rest)
  spine.quaternion.setFromAxisAngle(lean,(helm?-.142:-.414)*roll+.016*Math.sin(1.18*t)).multiply(normal)
 }
 return {person,update}
}
