import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import * as T from 'three'
import {filmWorkshop} from './filmWorkshop'
import {worldEnabled,watchWorld} from './worldPreference'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import roomUrl from './world/room.glb?url'
import coastUrl from './world/shikmona.jpg'
import reflections from './world/task-light.hdr?url'

export function lessonRoom(container:HTMLElement){
 return !!container.closest('[data-lesson],.comparison')||new URLSearchParams(location.search).has('lab')
}
type Options={renderer:T.WebGLRenderer;subject:(camera:T.Camera)=>T.Vector3;zUp:boolean,table:number|(()=>number),cameras:T.Camera[],draw:()=>void}
export function installWorkshop(scene:T.Scene,container:HTMLElement,options:Options){
 if(!lessonRoom(container))return ()=>{}
 let leave:(()=>void)|undefined
 let active:boolean|undefined
 function switchWorld(enabled:boolean,redraw:boolean){
  if(active===enabled)return
  active=enabled
  if(enabled){container.dataset.workshop='loading';leave=attachWorkshop(scene,container,options)}
  else{leave?.();leave=undefined;container.dataset.workshop='off';if(redraw)options.draw()}
 }
 const unsubscribe=watchWorld(enabled=>switchWorld(enabled,true))
 switchWorld(worldEnabled(),false)
 return ()=>{unsubscribe();leave?.();leave=undefined;delete container.dataset.workshop}
}
function attachWorkshop(scene:T.Scene,container:HTMLElement,options:Options){
 const group=new T.Group()
 group.name='Shikmona workshop'
 group.scale.setScalar(1000)
 if(options.zUp)group.rotation.x=Math.PI/2
 const place=()=>{
  const level=typeof options.table==='number'?options.table:options.table()
  group.position[options.zUp?'z':'y']=level-.12
 }
 const set=new T.Scene();place();set.add(group)
 let stopFilm:(()=>void)|undefined
 const originalEnvironment=scene.environment,originalIntensity=scene.environmentIntensity,originalRotation=scene.environmentRotation.clone()
 const farPlanes=new Map<T.PerspectiveCamera|T.OrthographicCamera,number>()
 for(const camera of options.cameras){
  if(camera instanceof T.PerspectiveCamera||camera instanceof T.OrthographicCamera){
   farPlanes.set(camera,camera.far);camera.far=Math.max(camera.far,32000);camera.updateProjectionMatrix()
  }
 }
 let disposed=false,env:T.Texture|undefined,sky:T.Texture|undefined
 const geo=new Set<T.BufferGeometry>(),materials=new Set<T.Material>(),textures=new Set<T.Texture>()
 const right=new T.Vector3(),localEye=new T.Vector3(),source=new T.Vector3(-.5,.8,-3)
 const atWindow=new T.Vector3(.92,.72,-2.75),dir=new T.Vector3()
 const axisX=new T.Vector3(1,0,0)
 let lastPan=-3,lastNear=-3,lastDistance=-1
 function listener(camera:T.Camera){
  place()
  group.updateMatrixWorld()
  localEye.setFromMatrixPosition(camera.matrixWorld)
  group.worldToLocal(localEye)
  right.setFromMatrixColumn(camera.matrixWorld,0)
  if(options.zUp)right.applyAxisAngle(axisX,-Math.PI/2)
  const pan=dir.copy(source).sub(localEye).normalize().dot(right)
  const distance=dir.copy(atWindow).sub(localEye).length(),dropsPan=dir.normalize().dot(right)
  if(Math.abs(pan-lastPan)>.015||Math.abs(dropsPan-lastNear)>.015||Math.abs(distance-lastDistance)>.08){
   lastPan=pan;lastNear=dropsPan;lastDistance=distance
   const target=window.parent===window?window:window.parent
   target.dispatchEvent(new CustomEvent('workshop-listener',{detail:{pan,dropsPan,distance}}))
  }
 }
 Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(roomUrl),new HDRLoader().loadAsync(reflections),new T.TextureLoader().loadAsync(coastUrl)]).then(([g,roomLight,coast])=>{
  env=roomLight;sky=coast
  env.mapping=T.EquirectangularReflectionMapping;coast.colorSpace=T.SRGBColorSpace
  g.scene.traverse(o=>{
   if(!(o instanceof T.Mesh))return
   geo.add(o.geometry)
   for(const material of ([] as T.MeshStandardMaterial[]).concat(o.material)){
    materials.add(material)
    for(const value of Object.values(material))if(value instanceof T.Texture)textures.add(value)
    const name=material.name.toLowerCase()
    if(name.includes('granite')){material.color.set(0x8e9797);material.metalness=.22;material.roughness=.33}
    if(name.includes('iron')||name.includes('enamel'))material.roughness=.46
   }
   o.receiveShadow=true
  })
  if(disposed){release();return}
  scene.environment=env;scene.environmentIntensity=.92
  scene.environmentRotation.set(options.zUp?Math.PI/2:0,0,0)
  set.environment=env;set.environmentIntensity=.96;set.environmentRotation.copy(scene.environmentRotation)
  set.add(new T.HemisphereLight(0xf2f8ff,0x645342,1.0))
  group.add(g.scene)
  const shell=new T.SphereGeometry(18,48,24)
  const skymat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{map:{value:coast}},
   vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`uniform sampler2D map;varying vec3 d;
    void main(){vec3 n=normalize(d);vec2 uv=vec2(.5+atan(n.x,-n.z)/6.2831853,.5+asin(n.y)/3.14159265);gl_FragColor=texture2D(map,uv);
    #include <colorspace_fragment>
    }`})
  const dome=new T.Mesh(shell,skymat);dome.renderOrder=-10;dome.frustumCulled=false
  // Camera-relative sound is updated on each instrument view, including cache hits.
  geo.add(shell);materials.add(skymat);group.add(dome)
  const lamp=new T.PointLight(0xffcc8b,550000,1900,2)
  lamp.position.set(-540,750,-850)
  if(options.zUp)lamp.position.applyAxisAngle(new T.Vector3(1,0,0),Math.PI/2)
  const bounce=new T.DirectionalLight(0xecf5ff,.52);bounce.position.set(-.85,1.8,2.1);if(options.zUp)bounce.position.applyAxisAngle(axisX,Math.PI/2)
  scene.add(bounce);group.userData.bounce=bounce
  scene.add(lamp);set.add(lamp.clone());group.userData.lamp=lamp
  stopFilm=filmWorkshop(scene,set,options,listener,()=>options.zUp?group.position.z:group.position.y)
  container.dataset.workshop='ready'
  options.draw()
 }).catch(e=>{if(!disposed){container.dataset.workshop='unavailable';console.warn('Workshop materials unavailable',e)}})
 function release(){
  for(const a of geo)a.dispose();for(const m of materials)m.dispose();for(const tx of textures)tx.dispose()
  env?.dispose();sky?.dispose()
 }
 return ()=>{
  if(disposed)return
  disposed=true;stopFilm?.();set.remove(group)
  if(group.userData.lamp)scene.remove(group.userData.lamp,group.userData.bounce)
  if(env&&scene.environment===env){scene.environment=originalEnvironment;scene.environmentIntensity=originalIntensity;scene.environmentRotation.copy(originalRotation)}
  for(const [camera,far] of farPlanes){camera.far=far;camera.updateProjectionMatrix()}
  release()
 }
}
