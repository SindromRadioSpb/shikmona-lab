import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {laneAt,fenceOffset,vergeRise} from './serviceLane'
import dockUrl from './dockside.glb?url'
import type {WalkSurface} from './navigation'

type XYZ=[number,number,number]
type Bounds=[XYZ,XYZ,number]
const yAxis=new T.Vector3(0,1,0)
export function dockModels(){
 return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(dockUrl)
}

// Models face +Z. Geometry in the .blend is arranged for editing; the GLB
// resets origins so every fitting can be attached to the measured plane.
export function placeDock(asset:Awaited<ReturnType<typeof dockModels>>,grain:T.Texture,floor:(x:number,z:number)=>number){
 const group=new T.Group(),colliders:Bounds[]=[]
 group.name='Dock fittings'
 function fit(name:string,at:XYZ,yaw:number,metal:number,depth:XYZ){
  const mesh=asset.scene.getObjectByName(name)
  if(!(mesh instanceof T.Mesh))throw Error('Missing dock model '+name)
  const geo=mesh.geometry as T.BufferGeometry,p=geo.getAttribute('position'),norm=geo.getAttribute('normal')
  const uv=new Float32Array(2*p.count)
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
   uv[i*2]=(Math.abs(norm.getX(i))>.72?z:x)*(name==='FishBox'?.63:1.76)
   uv[i*2+1]=(Math.abs(norm.getY(i))>.72?z:y)*(name==='FishBox'?4.81:1.76)
  }
  geo.setAttribute('uv',new T.BufferAttribute(uv,2))
  const m=new T.MeshStandardMaterial({vertexColors:true,metalness:metal,roughness:.82,roughnessMap:grain,bumpMap:grain,bumpScale:name==='FishBox'?.003:.00065})
  m.onBeforeCompile=s=>{
   s.uniforms.woodBox={value:name==='FishBox'?1:0}
   s.fragmentShader='uniform float woodBox;\n'+s.fragmentShader
   s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec3 patina=texture2D(roughnessMap,vRoughnessMapUv).rgb;
    float surface=texture2D(roughnessMap,vRoughnessMapUv*.29).g;
    diffuseColor.rgb*=clamp(.32+.57*patina.g+.47*surface,.39,1.18);
    if(woodBox>.5){
     vec3 timber=cameraPosition-vViewPosition*mat3(viewMatrix);
     float grainY=timber.y*96.+patina.g*.24+sin(timber.x*7.+timber.z*3.)*.15;
     float ring=sin(grainY*6.283);
     float fibre=texture2D(roughnessMap,vec2(timber.x*.59+timber.z*.35,grainY*.11)).r;
     float dust=1.-smoothstep(1.45,1.79,timber.y+.067*patina.r);
     float wood=smoothstep(.018,.09,diffuseColor.r-diffuseColor.b)*(1.-smoothstep(.22,.31,diffuseColor.r-diffuseColor.g));
     diffuseColor.rgb*=mix(1.,clamp(.59+.43*fibre+.11*ring-.26*dust,.36,1.08),wood);
    }
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.74,.49,.31),1.-smoothstep(.14,.33,patina.r*.64+surface*.36));`)
  }
  mesh.material=m;mesh.receiveShadow=mesh.castShadow=true
  mesh.position.set(...at);mesh.rotation.y=yaw;group.add(mesh)
  const mid=new T.Vector3(0,0,depth[2]*.5).applyAxisAngle(yAxis,yaw).add(mesh.position)
  colliders.push([mid.toArray(),depth,yaw])
  return mesh
 }
 const theta=Math.atan2(.98943,.145)
 for(const s of [7.74,12.12]){
  const at:XYZ=[11.9+.145*s-.98943*2.012,2.815,2.65-.98943*s-.145*2.012]
  if(s===7.74)fit('Bulkhead',at,theta,.41,[.32,.28,.157])
  else{const other=group.getObjectByName('Bulkhead')!.clone();other.position.set(...at);group.add(other)}
 }
 fit('Louvers',[-51,2.70+vergeRise,13.168],Math.PI,.43,[1,1.64,.07])
 fit('Hose',[-53.19,2.687,6.39],-.163,.18,[1.16,1.19,.25])
 fit('Float',[-46.1,2.92,laneAt(-46.1,fenceOffset)-.081],Math.PI-.05,.045,[.81,.81,.20])
 const x=-14.94,z=-26.86,base=floor(x,z)
 fit('FishBox',[x,base-.045,z],Math.PI-.19,.013,[1.02,1.08,.66])
 return {group,index(nav:WalkSurface){
  // The detailed screws, rope coils and individual slats are not walkable.
  for(const [position,size,yaw] of colliders){
   const box=new T.Mesh(new T.BoxGeometry(...size),new T.MeshBasicMaterial())
   box.position.set(...position);box.rotation.y=yaw;box.updateMatrixWorld()
   nav.addObject(box);box.geometry.dispose();box.material.dispose()
  }
 }}
}
