import * as T from 'three'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import models from './littoral.glb?url'
import type {Terrain} from './landscapeHabitat'
import {habitat,foredune,wheelLine} from './landscapeHabitat'
import shoreline from './landscapeShoreline.json'

export async function loadSpecimens(){
 const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(models)
 const geometry=(name:string)=>{
  const found=scene.getObjectByName(name)
  if(!(found instanceof T.Mesh)||!found.geometry.hasAttribute('color'))throw Error('Invalid littoral mesh '+name)
  return found.geometry as T.BufferGeometry
 }
 return {channel:geometry('Channel'),notch:geometry('Notch'),bed:geometry('Bedrock'),flake:geometry('Flake'),
  herbs:[geometry('SandSpurge'),geometry('Umbels'),geometry('StrapLeaves')]}
}
export type Specimens=Awaited<ReturnType<typeof loadSpecimens>>

// Botanical reconstruction of the wind-pruned margin in 026, 041 and 150.
// Dimensions, root clustering and flowering stages are artistic estimates.
export function duneFlowers(floor:Terrain,plants:T.BufferGeometry[],clock:{value:number}){
 const group=new T.Group()
 const mobile=matchMedia('(pointer: coarse)').matches||innerWidth<650
 const radius=mobile?14:24
 const mat=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.69,envMapIntensity:.57})
 mat.name='Salt-tolerant foliage'
 mat.onBeforeCompile=s=>{
  s.uniforms.sunWind=clock
  s.uniforms.herbRange={value:radius}
  s.vertexShader='uniform float sunWind,herbRange;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   mat4 localFrame=modelMatrix*instanceMatrix;
   vec3 foot=localFrame[3].xyz;
   float offset=fract(dot(foot.xz,vec2(.848,1.31)));
   float cycle=.24*foot.x-.31*foot.z+sunWind*1.71;
   float flex=sin(cycle)+.28*sin(3.42*sunWind+offset*6.28);
   float blade=max(0.,position.y);
   transformed.xz+=blade*blade*vec2(.10*offset-.041,.013);
   transformed.xz+=blade*blade*flex*.064*(vec3(-.98,0.,-.2)*mat3(localFrame)).xz;
   transformed*=1.-smoothstep(.61*herbRange,herbRange,distance(cameraPosition,foot));`)
  // A little transmission through the back of the blade, strongest at the tip.
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
    outgoingLight+=diffuseColor.rgb*vec3(.14,.16,.07)*(1.-abs(dot(normal,normalize(vViewPosition))));
    #include <opaque_fragment>`)
 }
 let seed=410150
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
 const cs=Math.cos(38*Math.PI/180),sn=Math.sin(38*Math.PI/180)
 type Tile={centre:T.Vector3,values:number[],tones:number[],shape:number}
 const tiles=new Map<number,Tile>()
 const loose=new T.Color(0xb7c197),ripe=new T.Color(0xf9d4a7),tint=new T.Color()
 const foot=new T.Vector3(),scale=new T.Vector3(),spin=new T.Quaternion(),euler=new T.Euler(),matrix=new T.Matrix4()
 const roots:number[]=[],shading:number[]=[],indices:number[]=[]
 function root(x:number,z:number,spread:number){
  const n=8,k=shading.length
  roots.push(x,floor(x,z)+.002,z);shading.push(.90)
  for(let i=0;i<n;i++){
   const a=i*2*Math.PI/n,X=x+.91*spread*Math.cos(a),Z=z+spread*Math.sin(a)
   roots.push(X,floor(X,Z)+.002,Z);shading.push(0)
   indices.push(k,k+1+(i+1)%n,k+1+i)
  }
 }
 for(let i=0;i<810;i++){
  const px=-54+rand()*78,pz=-104+rand()*65
  const k=Math.floor((pz+132)*2)
  const d=shoreline[k]-px
  const cover=foredune(px,pz,d)
  if(cover<.21||rand()>cover+.27)continue
  const count=1+Math.floor(5*rand())
  const ripeLeaves=rand()
  for(let j=0;j<count;j++){
   const a=rand()*6.28,r=rand()**.65*1.41
   const X=px+Math.cos(a)*r,Z=pz+Math.sin(a)*r*.69
   const x=9+cs*X-sn*Z,z=6+sn*X+cs*Z,y=floor(x,z)
   const {path}=habitat(x,z,{px:X,pz:Z,setback:d})
   if(path>.12||y<.91||Math.abs(X-wheelLine(Z))<2.6)continue
   const species=j===0&&ripeLeaves<.16?2:j<2&&rand()<.53?1:0
   const w=(.54+.71*rand())*(species===0?1.24:1.1)
   const u=Math.floor(x/16),v=Math.floor(z/16),key=u*1000+v*3+species
   let tile=tiles.get(key)
   if(!tile){
    tile={centre:new T.Vector3(16*u+8,1.6,16*v+8),values:[],tones:[],shape:species}
    tiles.set(key,tile)
   }
   foot.set(x,y-.007,z).sub(tile.centre)
   spin.setFromEuler(euler.set(rand()*.22-.11,rand()*6.28,rand()*.22-.11,'YXZ'))
   scale.set(w,w*(.71+.38*rand()),w*(.67+.5*rand()))
   tint.copy(loose).lerp(ripe,ripeLeaves).multiplyScalar(.59+.48*rand())
   if(species===2)tint.lerp(ripe,.45)
   if(mobile&&j>1)continue
   tile.values.push(...matrix.compose(foot,spin,scale).elements)
   tile.tones.push(tint.r,tint.g,tint.b)
   root(x,z,(species===1?.32:.45)*w)
  }
 }
 for(const {centre,shape,values,tones} of tiles.values()){
  if(!values.length)continue
  const lod=new T.LOD(),mesh=new T.InstancedMesh(plants[shape],mat,values.length/16)
  mesh.name=['Sea spurge','Wild umbels','Sand lily'][shape]
  mesh.layers.set(3);mesh.receiveShadow=true
  mesh.instanceMatrix.array.set(values)
  mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(tones),3)
  lod.position.copy(centre);lod.addLevel(mesh,0);lod.addLevel(new T.Group(),radius+12)
  group.add(lod)
 }
 const shadow=new T.BufferGeometry()
 shadow.setAttribute('position',new T.Float32BufferAttribute(roots,3))
 shadow.setAttribute('weight',new T.Float32BufferAttribute(shading,1))
 shadow.setIndex(indices)
 const shade=new T.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,side:T.DoubleSide,
  vertexShader:'attribute float weight;varying float ambient;void main(){ambient=weight;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying float ambient;void main(){gl_FragColor=vec4(.039,.035,.020,ambient*.87);}'})
 const contact=new T.Mesh(shadow,shade)
 contact.name='Root contact';group.add(contact)
 roots.length=shading.length=indices.length=0
 tiles.clear()
 return group
}
