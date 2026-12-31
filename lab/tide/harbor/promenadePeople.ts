import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {trailPace} from './telPace'
import {telPath,pavingStart,pavingEnd} from './telPath'
import type {Surface} from './navigation'
import runnerUrl from './tel-runner.glb?url'
import walkerUrl from './tel-hiker.glb?url'

export async function loadVisitors(){
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
 return Promise.all([loader.loadAsync(runnerUrl),loader.loadAsync(walkerUrl)])
}

// Project the animated joints onto the local tangent plane. Soft edges
// increase with caster height. This never invalidates the static campus
// shadow map, even when the runner crosses the edge of its footprint.
const bones=[
 ['Hips','Spine',.175],['Spine','neck',.189],['neck','Head',.09],['Head','head_end',.096],
 ...(['Left','Right'] as const).flatMap(s=>[
  [s+'Arm',s+'ForeArm',.063],[s+'ForeArm',s+'Hand',.052],
  [s+'UpLeg',s+'Leg',.088],[s+'Leg',s+'Foot',.065],[s+'Foot',s+'ToeBase',.068]
 ])
] as [string,string,number][]
export function shadowFor(person:T.Object3D,hiker:boolean){
 const span=new Float32Array(bones.length*8)
 const links=bones.map(([a,b,r])=>({a:person.getObjectByName(a)!,b:person.getObjectByName(b)!,r}))
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,
  polygonOffsetFactor:-1,polygonOffsetUnits:-1,uniforms:{limbBounds:{value:span},sun:{value:1}},
  vertexShader:`varying vec2 uvM;uniform vec2 inclination;
   void main(){
    uvM=position.xz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x,dot(uvM,inclination),position.z,1.);
   }`,
  fragmentShader:`varying vec2 uvM;
   uniform float sun;
   uniform vec4 limbBounds[${2*bones.length}];
   void main(){
    float shade=0.,sole=0.;
    for(int i=0;i<${2*bones.length};i+=2){
     vec2 a=limbBounds[i].xy,b=limbBounds[i+1].xy;
     vec2 v=b-a;
     float t=clamp(dot(uvM-a,v)/max(.0001,dot(v,v)),0.,1.);
     float h=max(.0,mix(limbBounds[i].z,limbBounds[i+1].z,t));
     float r=limbBounds[i].w;
     float d=length(uvM-a-t*v);
     float blur=.014+h*.036;
     float coverage=1.-smoothstep(r-blur,r+blur,d);
     shade=max(shade,coverage);
     sole=max(sole,(1.-smoothstep(.0,.23+h*.2,d))*(1.-smoothstep(.0,.48,h)));
    }
    float ambient=(1.-smoothstep(.0,.68,length(uvM*vec2(.94,1.))))*.18;
    gl_FragColor=vec4(.009,.012,.016,max(ambient,max(shade*mix(.09,.55,sun),sole*.78)));
   }`})
 const gradient=new T.Vector2()
 material.uniforms.inclination={value:gradient}
 const mesh=new T.Mesh(new T.PlaneGeometry(3.68,4.24).rotateX(-Math.PI/2),material)
 mesh.name='Tel / moving cast shadow'
 mesh.layers.set(3)
 const v=new T.Vector3()
 function point(bone:T.Object3D,r:number,offset:number,sx:number,sz:number){
  v.setFromMatrixPosition(bone.matrixWorld).sub(mesh.position)
  const height=(v.y-v.x*gradient.x-v.z*gradient.y)/(1-sx*gradient.x-sz*gradient.y)
  span[offset]=v.x-height*sx;span[offset+1]=v.z-height*sz
  span[offset+2]=height;span[offset+3]=r
 }
 function update(anchor:T.Vector3,slope:T.Vector3,day:boolean){
  mesh.position.copy(anchor);mesh.position.y+=.015
  gradient.set(slope.x,slope.z)
  const sun=day?1:0
  material.uniforms.sun.value=sun
  const sx=day?35/78:-.06,sz=day?-53/78:-.17
  for(let i=0;i<links.length;i++){
   const {a,b,r}=links[i],radius=hiker&&i<2?r*1.42:r
   point(a,radius,i*8,sx,sz);point(b,radius,i*8+4,sx,sz)
  }
 }
 return {mesh,update}
}

export const visitLengths={walk:1.46,run:2.98}
export function visitors(assets:Awaited<ReturnType<typeof loadVisitors>>,ground:Surface){
 const group=new T.Group()
 group.name='Tel / trail users'
 const forward=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),anchor=new T.Vector3()
 const gradient=new T.Vector3(),eye=new T.Vector3()
 const jobs=assets.map(({scene,animations},index)=>{
  const runner=index===0,sign=runner?1:-1,pace=trailPace(runner)
  const length=runner?visitLengths.run:visitLengths.walk
  const mixer=new T.AnimationMixer(scene)
  const clip=animations.find(c=>c.name===(runner?'run':'walk'))!
  mixer.clipAction(clip).play()
  const shadow=shadowFor(scene,!runner)
  scene.updateMatrixWorld(true)
  scene.traverse(o=>{
   if(!(o instanceof T.SkinnedMesh))return
   const mat=o.material as T.MeshStandardMaterial
   mat.side=T.FrontSide;mat.envMapIntensity=.68;mat.roughness=.96
   mat.metalness=0
   if(mat.map)mat.map.anisotropy=4
   o.receiveShadow=true
   // gltfpack places the integer decode scale below the armature.
   // Convert the complete moving envelope, not just its centre, into
   // that local frame so a toe near the screen edge keeps the body live.
   o.boundingSphere=new T.Sphere(new T.Vector3(0,.94,0),1.32)
    .applyMatrix4(o.matrixWorld.clone().invert())
  })
  scene.name=runner?'Tel / runner':'Tel / hiker'
  group.add(scene,shadow.mesh)
  let side=sign*.55,last=-1
  function update(seconds:number,day:boolean,cam:T.PerspectiveCamera,walking:boolean){
   const {s,distance,bank}=pace.at(seconds)
   telPath.sample(s,0,anchor)
   telPath.sample(s+.41,0,a);telPath.sample(s-.41,0,b)
   forward.subVectors(a,b).setY(0).normalize()
   const range=cam.position.distanceTo(anchor)
   scene.visible=range*Math.tan(cam.fov*Math.PI/360)<165
   shadow.mesh.visible=scene.visible&&range<185
   if(!scene.visible){last=-1;return}
   const dt=last<0||seconds<last?1:Math.max(0,Math.min(.12,seconds-last))
   last=seconds
   const desired=sign*(.53+.05*Math.sin(seconds*.64))
   let avoid=desired
   if(walking&&range<6){
    eye.subVectors(cam.position,anchor)
    const cross=forward.x*eye.z-forward.z*eye.x
    const delta=side-cross
    const away=delta<0?-1:1
    const error=(1-T.MathUtils.smoothstep(range,2.25,5.9))*Math.max(0,1.04-Math.abs(delta))
    avoid=T.MathUtils.clamp(desired+away*error,-.94,.94)
    if(Math.abs(avoid-cross)<.51&&range<3.8)avoid=cross>0?-.76:.76
   }
   side=T.MathUtils.damp(side,avoid,4.8,dt)
   telPath.sample(s,side,anchor);telPath.sample(s+.41,side,a);telPath.sample(s-.41,side,b)
   if(s<pavingStart||s>pavingEnd){
    for(const p of [anchor,a,b])p.y=ground(p.x,p.z)
   }
   const stride=(a.y-b.y)/Math.max(.4,Math.hypot(a.x-b.x,a.z-b.z))
   gradient.set(forward.x*stride,0,forward.z*stride)
   const phase=distance/length+(runner?.35:.68)
   scene.position.copy(anchor);scene.position.y-=runner?.011:.019
   scene.rotation.set(-Math.atan(stride*sign),Math.atan2(sign*forward.x,sign*forward.z),bank,'YXZ')
   mixer.setTime(clip.duration*(phase%1))
   scene.updateMatrixWorld(true)
   if(shadow.mesh.visible)shadow.update(anchor,gradient,false)
  }
  return {update,dispose(){mixer.stopAllAction();mixer.uncacheRoot(scene)}}
 })
 return {group,update(seconds:number,day:boolean,cam:T.PerspectiveCamera,walking:boolean){
  for(const job of jobs)job.update(seconds,day,cam,walking)
 },dispose(){jobs.forEach(job=>job.dispose())}}
}
