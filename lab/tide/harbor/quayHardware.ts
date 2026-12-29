import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import model from './quay-metal.glb?url'
import {laneAt,laneLevel,vergeRise,fenceOffset} from './serviceLane'

export const loadQuay=()=>new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(model)
type Fastening=[number,number,number,number]

/** Photo 106 fixes a cycle and two sloped yellow containers on the right
 * of the service lane. The details and exact bay positions are estimates.
 * Reuse the fence's own post centres; the camera sees both faces. */
export function quayHardware(source:Awaited<ReturnType<typeof loadQuay>>,wear:T.Texture,posts:Fastening[]){
 const group=new T.Group()
 group.name='Slip service / 106'
 function hardware(name:string){
  const mesh=source.scene.getObjectByName(name) as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
  if(!mesh?.geometry.hasAttribute('color'))throw Error('Missing hardware: '+name)
  const mat=mesh.material
  mesh.castShadow=true;mesh.receiveShadow=true
  mat.userData.salt=wear
  mat.onBeforeCompile=s=>{
   s.uniforms.saltScan={value:wear}
   s.fragmentShader='uniform sampler2D saltScan;\n'+s.fragmentShader
    .replace('#include <color_fragment>',`#include <color_fragment>
     vec3 alloy=cameraPosition-vViewPosition*mat3(viewMatrix);
     vec2 profile=vec2(.78*alloy.x+.63*alloy.z,alloy.y+.17*alloy.z-.42*alloy.x);
     vec3 oxide=texture2D(saltScan,profile*vec2(1.23,.64)).rgb;
     vec3 stipple=texture2D(saltScan,profile*4.51+.021*oxide.rg).rgb;
     float stain=smoothstep(.56,.79,.44*oxide.g+.77*stipple.b+.17*(stipple.g-.5));
     float base=1.-smoothstep(1.81,2.25,alloy.y+.21*(oxide.r-.48));
     diffuseColor.rgb*=clamp(.57+.56*oxide.r+.29*stipple.b-.27*base,.37,1.3);
     diffuseColor.rgb*=mix(vec3(1.),vec3(.61,.41,.31),stain*.65);`)
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
     roughnessFactor=clamp(roughnessFactor-.17+.11*oxide.r+.18*stain+.10*base,.24,.96);`)
  }
  return mesh
 }
 const bikeX=-35.17,bikeZ=laneAt(bikeX,fenceOffset)-.554
 for(const name of ['Rims','Cycle','Transmission']){
  const part=hardware(name)
  part.position.set(bikeX,laneLevel(bikeX)+vergeRise-.002,bikeZ)
  part.rotation.set(.182,-.014,0,'YXZ')
  // Keep the fine spokes out of the collision index. A vertical face
  // along the centreline protects both wheels and the handlebars.
  if(name==='Cycle'){
   part.userData.walkPlane=[[-.909,0],[.909,0],[.909,1.082],[-.909,1.082]].map(([x,y])=>new T.Vector3(x,y,-.088))
  }else part.userData.interiorOnly=true
  group.add(part)
 }
 const bin=hardware('ServiceBin')
 for(const [i,x] of [-31.10,-32.17].entries()){
  const obj=i?bin.clone():bin
  obj.position.set(x,laneLevel(x)+vergeRise,laneAt(x,3.76+i*.16))
  obj.rotation.y=.045-i*.164
  group.add(obj)
 }
 const template=hardware('Fixings')
 const brackets=new T.InstancedMesh(template.geometry,template.material,posts.length*3)
 brackets.name='Welded mesh / zinc clips'
 const matrix=new T.Matrix4()
 let i=0
 for(const [x,y,z,angle] of posts)for(const h of [.164,.899,1.714]){
  brackets.setMatrixAt(i++,matrix.makeRotationY(angle).setPosition(x,y+h,z))
 }
 brackets.receiveShadow=true
 group.add(brackets)
 const drain=hardware('Grating')
 for(const [index,x] of [-54.2,-71.5].entries()){
  const grate=index?drain.clone():drain
  grate.position.set(x,1.612,-11.18);grate.rotation.y=index*Math.PI
  grate.userData.interiorOnly=true;group.add(grate)
 }
 const cleanout=hardware('Cover')
 const x=-48.53
 cleanout.position.set(x,laneLevel(x)+.004,laneAt(x,1.92))
 cleanout.rotation.y=.381;cleanout.userData.interiorOnly=true
 group.add(cleanout)
 return group
}
