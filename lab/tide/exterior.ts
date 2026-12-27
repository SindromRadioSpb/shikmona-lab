import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import buildingUrl from './harbor/campus.glb?url'
import workshopUrl from './world/room.glb?url'
import stoneApronUrl from './harbor/worn-stones.glb?url'
import {fieldPassage,passageEye,passageEntry,passageAim,windowAim,cutPassageDaylight,removeCircularFoundation,outsidePassageWall} from './harbor/fieldPassage'
import {installStrandSurface} from './harbor/shore-selection'
import {removeOldTowerStem} from './harbor/fieldTower'
import {towerFinish} from './harbor/towerFinish'
import shoreUrl from './harbor/shore.glb?url'
import benchUrl from '../bench/bench.glb?url'
import dayUrl from './harbor/selected-day.hdr?url'
import {shot,type Landmark} from './harbor/viewpoints'
import {anchorage} from './harbor/anchorage'
import skyUrl from './harbor/selected-overcast.hdr?url'
import lampUrl from './world/task-light.hdr?url'
import {inspectMaterials,coastMaterials,surf} from './harbor/materials'
import {macroLens} from './harbor/optics'
import {rainfall} from './harbor/rain'
import {yardPalms} from './harbor/datePalms'
import {siteYard} from './harbor/siteYard'
import {inland,jetty,groundHeight} from './harbor/landscape'
import {facadeDetails,cutRegisteredAtrium,registerSeawardWing,wetPanes} from './harbor/details'
import {workshopSound} from './roomSound'
import {defaults,read} from '../runout/physics'

export type SiteView='room'|'bench'|'detail'|'orbit'
export type {Landmark} from './harbor/viewpoints'
type Point=[number,number,number]
const V=(...p:Point)=>new T.Vector3(...p)
const up=V(0,1,0)

export async function openSiteView(root:HTMLElement,signal:AbortSignal,reduced:boolean,onProgress:(t:string)=>void,initial:()=>{mode:SiteView,spot:Landmark,day:boolean}){
 const canvas=document.createElement('canvas')
 const context=canvas.getContext('webgl2',{antialias:true,powerPreference:'high-performance',alpha:false})
 if(!context)throw new Error('WebGL 2 unavailable')
 const gl=new T.WebGLRenderer({canvas,context,antialias:true})
 gl.setPixelRatio(Math.min(devicePixelRatio,1.65))
 gl.toneMapping=T.ACESFilmicToneMapping;gl.toneMappingExposure=1.05
 gl.shadowMap.enabled=true;gl.shadowMap.type=T.PCFSoftShadowMap
 gl.shadowMap.autoUpdate=false;gl.shadowMap.needsUpdate=true
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(46,1,.016,6500)
 scene.fog=new T.FogExp2(0x95a6b2,.00105)
 const optics=macroLens(gl)
 const view=gl.domElement;view.tabIndex=0;view.setAttribute('aria-label','Объёмная станция. Поворот мышью или стрелками, масштаб колесом, жестом или клавишами плюс и минус.')
 root.replaceChildren(view)
 const control=new OrbitControls(cam,view);control.enablePan=false;control.enableDamping=false
 const loader=new GLTFLoader()
 const cabin=new T.Group()
 cabin.rotation.y=.32
 cabin.position.copy(V(30,1.32,111)).add(V(-.06,1.1175,1.09).applyAxisAngle(up,.32))
 scene.add(cabin);cabin.updateMatrixWorld()
 const inside=(p:Point)=>cabin.localToWorld(V(...p))
 const sun=new T.DirectionalLight(0xffefd9,1.78)
 sun.position.set(-50,75,48);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
 Object.assign(sun.shadow.camera,{left:-65,right:65,top:62,bottom:-62,near:1,far:200})
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00018;sun.shadow.normalBias=.035
 const hemisphere=new T.HemisphereLight(0xf8fcff,0x8f806d,.78);scene.add(sun,hemisphere)
 const taskLamp=new T.PointLight(0xffcc8e,10,3.8,2)
 taskLamp.position.set(-.61,.65,-.88);cabin.add(taskLamp)
 const fill=new T.PointLight(0xebf3ff,3.2,3.2,2);fill.position.set(.62,.86,.69);cabin.add(fill)
 const key=new T.SpotLight(0xffe2bd,15,4,Math.PI*.35,.75,2);key.position.set(-.58,.80,-.48);key.target.position.set(.02,.07,-.05);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.bias=-.00025;cabin.add(key,key.target)
 const rain=rainfall();scene.add(rain.lines)
 const pane=wetPanes();cabin.add(pane.group)
 const reflection=new T.PMREMGenerator(gl)
 const gust={value:0}
 let disposed=false,raf=0,observer:ResizeObserver|undefined,visibility:IntersectionObserver|undefined,visible=true,mode:SiteView='room',weather=!reduced
 let spin=false,angle=0,clock=0,previous=0,latestPan=-3,latestDrops=-3,latestDistance=-3
 let sea:Awaited<ReturnType<typeof surf>>|undefined
 const diffusers=new Set<T.MeshStandardMaterial>()
 let bench:T.Object3D|undefined,institute:T.Object3D|undefined
 let lampEnv:T.Texture|undefined,skyEnv:T.WebGLRenderTarget|undefined,skyMap:T.Texture|undefined
 let dayMap:T.DataTexture|undefined,dayEnv:T.WebGLRenderTarget|undefined,day=false
 let passagePosition=0
 const walking=()=>mode==='orbit'&&spot==='passage'
 const shoreSound=()=>walking()?'seaward-passage':day?'sunshore':'shore'
 let lensShift:[number,number]|undefined,spot:Landmark='facade'
 function frame(){
  const width=root.clientWidth,height=root.clientHeight
  if(!width||!height)return
  cam.aspect=width/height
  if(lensShift)cam.setViewOffset(width,height,lensShift[0]*Math.min(width,height*2),lensShift[1]*height,width,height)
  else cam.clearViewOffset()
  cam.updateProjectionMatrix()
 }
 let shadowState=''
 function lighting(){
  if(!skyMap||!skyEnv||!dayMap||!dayEnv)return
  const clear=day&&mode==='orbit',far=mode==='orbit'&&(spot==='aerial'||spot==='hillside')
  scene.background=clear?dayMap:skyMap
  scene.environment=clear?dayEnv.texture:skyEnv.texture
  scene.backgroundIntensity=clear?.82:.65;scene.environmentIntensity=clear?.56:.75
  scene.backgroundRotation.y=clear?0:.87;scene.environmentRotation.y=scene.backgroundRotation.y
  const fog=scene.fog as T.FogExp2;fog.color.set(clear?0xb9d3e0:0x95a6b2);fog.density=clear?.00036:far?.00073:.00105
  sun.position.copy(clear?V(-36,78,-54):V(-50,75,48))
  if(sea)sea.water.material.uniforms.sunDirection.value.copy(sun.position).normalize()
  sun.color.set(clear?0xffefd3:0xffefd9);sun.intensity=clear?3.3:1.78
  hemisphere.intensity=clear?.55:.78
  rain.lines.visible=mode==='orbit'&&!clear
  sea?.day(clear)
  const key=(mode==='orbit'?'outside':'inside')+(clear?'sun':'cloud')
  if(key!==shadowState){shadowState=key;gl.shadowMap.needsUpdate=true}
 }
 let visit:ReturnType<typeof travel>|undefined
 const destination=new T.Vector3(),pointer=new T.Vector2(),ray=new T.Raycaster()

 let dirty=true
 function draw(){dirty=true}
 function paint(){
  if(disposed||!root.clientWidth)return
  dirty=false
  const focus=cam.position.distanceTo(control.target)
  if(mode==='bench'&&focus<.5)optics.render(scene,cam,focus);else gl.render(scene,cam)
 }
 function captureView(key:Landmark){
  // Use the authored photographic frame without moving the visitor's camera.
  const point=shot(key),width=1280,height=640
  const photo=new T.PerspectiveCamera(point.fov,2,.14,6500)
  photo.position.copy(V(...point.eye));photo.lookAt(V(...point.target))
  if(point.shift)photo.setViewOffset(width,height,point.shift[0]*width,point.shift[1]*height,width,height)
  const size=gl.getSize(new T.Vector2()),ratio=gl.getPixelRatio()
  try{
   gl.setPixelRatio(1);gl.setSize(width,height,false);rain.update(clock,photo.position);gl.render(scene,photo)
   return view.toDataURL('image/jpeg',.94)
  }finally{
   gl.setPixelRatio(ratio);gl.setSize(size.x,size.y);rain.update(clock,cam.position);paint()
  }
 }
 function sound(){
  const ear=cam.position,right=new T.Vector3().setFromMatrixColumn(cam.matrixWorld,0)
  const window=inside([0,.5,-2.85]),ocean=V(50,1,29)
  const pan=ocean.sub(ear).normalize().dot(right),drops=window.sub(ear)
  const distance=Math.min(5,drops.length()),dropsPan=drops.normalize().dot(right)
  if(Math.abs(latestPan-pan)>.012||Math.abs(latestDrops-dropsPan)>.025||Math.abs(latestDistance-distance)>.08){
   latestPan=pan;latestDrops=dropsPan;latestDistance=distance
   globalThis.dispatchEvent(new CustomEvent('workshop-listener',{detail:{pan,dropsPan,distance}}))
  }
 }
 function travel(eye:T.Vector3,target:T.Vector3,lens:number){
  const start=performance.now(),from=cam.position.clone(),aim=control.target.clone(),fov=cam.fov
  const outside=mode==='orbit'
  const first=new T.Spherical().setFromVector3(from.clone().sub(aim)),last=new T.Spherical().setFromVector3(eye.clone().sub(target))
  const arc=Math.atan2(Math.sin(last.theta-first.theta),Math.cos(last.theta-first.theta))
  const orbit=new T.Spherical(),offset=new T.Vector3()
  return (now:number)=>{
   const t=Math.min(1,Math.max(0,(now-start)/690)),u=t*t*t*(10+t*(-15+6*t))
   control.target.lerpVectors(aim,target,u)
   if(outside){
    orbit.set(first.radius*(last.radius/Math.max(.001,first.radius))**u,T.MathUtils.lerp(first.phi,last.phi,u),first.theta+arc*u)
    cam.position.copy(control.target).add(offset.setFromSpherical(orbit))
    cam.position.y+=Math.sin(Math.PI*u)*Math.min(14,6*Math.abs(arc))
   }else cam.position.lerpVectors(from,eye,u)
   cam.fov=fov+(lens-fov)*u
   cam.lookAt(control.target);cam.updateProjectionMatrix();control.update();return t<1
  }
 }
 function pose(eye:T.Vector3,target:T.Vector3,lens:number,animated:boolean){
  if(animated&&!reduced){visit=travel(eye,target,lens)}
  else{visit=undefined;cam.position.copy(eye);control.target.copy(target);cam.fov=lens;cam.updateProjectionMatrix();control.update();draw()}
 }
 function focusAt(which:Landmark,animated=true){
  const view=shot(which)
  const walk=which==='passage',cut=animated&&!reduced&&(walk||walking())
  if(cut)dissolve()
  spot=which;lensShift=view.shift;frame();lighting()
  cam.near=walk?.022:.14
  control.enableZoom=!walk
  control.minPolarAngle=walk?.08:.15;control.maxPolarAngle=walk?Math.PI-.08:Math.PI*.55
  workshopSound(shoreSound())
  control.minDistance=view.near;control.maxDistance=view.far
  const fov=cam.aspect<1.5?T.MathUtils.radToDeg(2*Math.atan(Math.tan(T.MathUtils.degToRad(view.fov)/2)*1.5/cam.aspect)):view.fov
  if(walk){
   passagePosition=passageEntry;root.dispatchEvent(new CustomEvent('passage-position',{detail:Math.round(100*passagePosition)}))
   const eye=passageEye(passageEntry)
   const facing=passageAim.clone().sub(eye).normalize()
   control.minDistance=control.maxDistance=.10
   pose(eye,eye.clone().addScaledVector(facing,.10),view.fov,false)
  }else pose(V(...view.eye),V(...view.target),fov,animated&&!cut)
  root.dataset.currentSpot=which
 }
 function walkPassage(percent:number){
  if(!walking())return
  visit=undefined
  const fraction=T.MathUtils.clamp(percent/100,0,1)
  const delta=passageEye(fraction).sub(passageEye(passagePosition))
  passagePosition=fraction;cam.position.add(delta);control.target.add(delta);control.update();sound();draw()
 }
 function passageStop(windows:boolean){
  if(!walking())return
  passagePosition=windows?.105:passageEntry
  const eye=passageEye(passagePosition),aim=windows?windowAim:passageAim
  const direction=aim.clone().sub(eye).normalize()
  pose(eye,eye.clone().addScaledVector(direction,.1),windows?84:70,false)
  root.dispatchEvent(new CustomEvent('passage-position',{detail:Math.round(100*passagePosition)}))
 }
 let outgoing:HTMLCanvasElement|undefined
 function dissolve(){
  if(!bench||!gl.domElement.width)return
  paint()
  outgoing?.remove()
  const image=document.createElement('canvas')
  image.width=view.width;image.height=view.height;image.getContext('2d')?.drawImage(view,0,0)
  image.className='harbor-dissolve';root.append(image);outgoing=image
  image.animate([{opacity:1},{opacity:0}],{duration:390,easing:'ease-out',fill:'forwards'}).onfinish=()=>image.remove()
 }
 function benchFocus(f:'stand'|'dial'|'tip'){
  if(f==='stand'){switchTo('bench');return}
  const target=inside(f==='dial'?[0,.314,.061]:[0,.250,.044]),arm=(f==='dial'?V(.022,.011,.136):V(.048,.016,.095)).applyAxisAngle(up,.32)
  control.minDistance=.065;control.maxDistance=.67
  pose(target.clone().add(arm),target,f==='dial'?29:24,true)
 }
 function lightBench(on:boolean){
  taskLamp.intensity=on?10:0;key.intensity=on?15:0
  diffusers.forEach(m=>{m.emissiveIntensity=on?2.8:.02})
  gl.shadowMap.needsUpdate=true;draw()
 }
 function switchTo(next:SiteView,animated=true,initialSpot:Landmark='facade'){
  const previousMode=mode
  if(previousMode!==next&&animated&&!reduced&&(previousMode==='orbit'||next==='orbit'))dissolve()
  mode=next;lensShift=undefined;frame()
  if(next==='orbit')cabin.removeFromParent()
  else if(!cabin.parent)scene.add(cabin)
  const outside=next==='orbit'
  rain.lines.visible=outside
  cam.near=outside?.14:.013;cam.updateProjectionMatrix()
  control.minPolarAngle=outside?.15:.44;control.maxPolarAngle=outside?Math.PI*.55:Math.PI*.486
  control.minAzimuthAngle=-Infinity;control.maxAzimuthAngle=Infinity
  control.minDistance=outside?5:next==='bench'?.16:.34;control.maxDistance=outside?175:next==='bench'?1.3:2.12
  control.enableZoom=next!=='detail';control.rotateSpeed=outside?.7:.55
  lighting()
  workshopSound(outside?(day?'sunshore':'shore'):next==='bench'?'measurement':next==='room'?'room':'detail')
  if(outside)focusAt(initialSpot,previousMode==='orbit'&&animated)
  else if(next==='detail'){
   const eye=inside([.18,.44,-.74]),toward=V(-4,11.6,0).sub(eye).normalize()
   const target=eye.clone().addScaledVector(toward,1)
   const theta=Math.atan2(-toward.x,-toward.z)
   control.minAzimuthAngle=theta-.29;control.maxAzimuthAngle=theta+.29
   control.minDistance=.9;control.maxDistance=1.02
   pose(eye,target,29,animated&&previousMode!=='orbit')
  }else if(next==='bench')pose(inside([.23,.34,.78]),inside([0,.235,0]),35,animated&&previousMode!=='orbit')
  else pose(inside([.14,.40,1.50]),inside([-.10,.28,-.24]),36,animated&&previousMode!=='orbit')
  root.dataset.mode=next;sound();draw()
 }
 function zoom(factor:number){
  visit=undefined
  if(walking())cam.fov=T.MathUtils.clamp(cam.fov*factor,36,92)
  else if(mode==='detail')cam.fov=T.MathUtils.clamp(cam.fov*factor,12,46)
  else{
   const delta=cam.position.clone().sub(control.target)
   const len=T.MathUtils.clamp(delta.length()*factor,control.minDistance,control.maxDistance)
   cam.position.copy(control.target).add(delta.setLength(len))
  }
  cam.updateProjectionMatrix();control.update();draw();sound()
 }
 const started=()=>{visit=undefined}
 control.addEventListener('start',started)
 // Keep the orbit outside the enclosed floors; the open undercroft remains accessible.
 const floors=[
  new T.Box3(V(-4.6,4.0,-8.0),V(12.0,7.12,1.7)),
  new T.Box3(V(-5.1,7.12,-9.5),V(12.0,17.04,1.7)),
  new T.Box3(V(-21.5,3.8,-2.0),V(-2.0,16.90,13.8)),
  new T.Box3(V(-29.1,1.82,-5.65),V(-7.6,7.32,5.65))
 ]
 const guardRay=new T.Ray(),exitPoint=new T.Vector3(),localEye=new T.Vector3()
 const changed=()=>{
  if(mode==='orbit'){
   const mapped=localEye.copy(cam.position).applyAxisAngle(up,T.MathUtils.degToRad(-38))
   const floorHeight=groundHeight(mapped.x+9,mapped.z+6)
   cam.position.y=walking()?cam.position.y:Math.max(.55,floorHeight+.44,cam.position.y)
   outsidePassageWall(cam.position)
   for(const floor of floors)if(floor.containsPoint(cam.position)){
    guardRay.origin.copy(cam.position);guardRay.direction.copy(cam.position).sub(control.target).normalize()
    if(guardRay.intersectBox(floor,exitPoint))cam.position.copy(exitPoint).addScaledVector(guardRay.direction,.10)
   }
  }else{
   cabin.worldToLocal(localEye.copy(cam.position))
   localEye.x=T.MathUtils.clamp(localEye.x,-2.36,2.5)
   localEye.z=T.MathUtils.clamp(localEye.z,-2.68-.39*localEye.x,1.92)
   localEye.y=Math.max(.035,localEye.y)
   cam.position.copy(cabin.localToWorld(localEye))
  }
  cam.lookAt(control.target);cam.updateMatrixWorld();rain.update(clock,cam.position);sound();if(!visit)draw()
 }
 control.addEventListener('change',changed)
 const onWheel=(e:WheelEvent)=>{if(mode==='detail'||walking()){e.preventDefault();zoom(Math.exp(Math.sign(e.deltaY)*.095))}}
 view.addEventListener('wheel',onWheel,{passive:false})
 const picks=(e:MouseEvent)=>{
  if(!institute||walking())return
  const r=view.getBoundingClientRect();pointer.set(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height)
  ray.setFromCamera(pointer,cam)
  if(mode==='room'||mode==='bench'){
   const hit=bench&&ray.intersectObject(bench,true)[0]
   if(hit){const delta=cam.position.clone().sub(hit.point).setLength(.26);control.minDistance=.065;control.maxDistance=1.4;pose(hit.point.clone().add(delta),hit.point.clone(),35,true)}
   return
  }
  if(mode!=='orbit')return
  const hit=ray.intersectObject(institute,true).find(contact=>{
   for(let node:T.Object3D|null=contact.object;node;node=node.parent)if(!node.visible)return false
   return true
  })
  if(hit){lensShift=undefined;frame();destination.copy(hit.point);const delta=cam.position.clone().sub(hit.point).setLength(Math.max(5,Math.min(22,hit.distance*.52)))
   control.minDistance=3.4;control.maxDistance=150;pose(hit.point.clone().add(delta),destination.clone(),39,true)}
 }
 view.addEventListener('dblclick',picks)
 view.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-','=','Home'].includes(e.key))return
  e.preventDefault();visit=undefined
  if(e.key==='Home'){if(mode==='orbit')focusAt(spot,false);else switchTo(mode,false);return}
  if(['+','-','='].includes(e.key)){zoom(e.key==='-'?1.13:.88);return}
  const spherical=new T.Spherical().setFromVector3(cam.position.clone().sub(control.target))
  if(e.key==='ArrowLeft')spherical.theta-=.08
  if(e.key==='ArrowRight')spherical.theta+=.08
  if(e.key==='ArrowUp')spherical.phi-=.06
  if(e.key==='ArrowDown')spherical.phi+=.06
  spherical.phi=T.MathUtils.clamp(spherical.phi,control.minPolarAngle,control.maxPolarAngle)
  cam.position.copy(control.target).add(new T.Vector3().setFromSpherical(spherical));control.update();draw()
 }
 function resize(){
  if(disposed)return
  const w=root.clientWidth,h=root.clientHeight;if(!w||!h)return
  frame();gl.setSize(w,h);draw()
 }
 const touches=new Map<number,T.Vector2>();let pinch=0
 const onTouch=(e:PointerEvent)=>{
  if(e.pointerType!=='touch')return
  if(e.type==='pointermove'&&!touches.has(e.pointerId))return
  if(e.type==='pointerup'||e.type==='pointercancel'){touches.delete(e.pointerId);pinch=0;return}
  touches.set(e.pointerId,new T.Vector2(e.clientX,e.clientY))
  if((mode==='detail'||walking())&&touches.size===2){const [a,b]=Array.from(touches.values());const d=a.distanceTo(b);if(pinch>1&&d>1)zoom(pinch/d);pinch=d}
 }
 for(const key of ['pointerdown','pointermove','pointerup','pointercancel'])view.addEventListener(key,onTouch as EventListener)
 let shaft:T.Object3D|undefined,needle:T.Object3D|undefined,small:T.Object3D|undefined,plunger:T.Object3D|undefined
 function animate(now:number){
  if(disposed)return
  if(visible&&!document.hidden&&root.clientWidth&&(dirty||now-previous>=32)){
   const dt=Math.min(.09,(now-previous)/1000);previous=now
   if(weather){clock+=dt;rain.update(clock,cam.position);gust.value=clock;sea!.water.material.uniforms.time.value=clock;pane.material.uniforms.t.value=clock}
   if(spin&&shaft&&needle&&small&&plunger){
    angle=(angle+dt*45)%360;const value=read(defaults,0,angle)
    shaft.rotation.x=angle*Math.PI/180;needle.rotation.z=-value*Math.PI/500;small.rotation.z=value*Math.PI/5000;plunger.position.y=value/1000
   }
   if(visit){if(!visit(now))visit=undefined;draw()}
   if(dirty||weather||spin)paint()
  }
  raf=requestAnimationFrame(animate)
 }
 function dispose(){
  if(disposed)return
  disposed=true;cancelAnimationFrame(raf);observer?.disconnect();visibility?.disconnect()
  view.removeEventListener('wheel',onWheel);view.removeEventListener('dblclick',picks);control.dispose()
  const geo=new Set<T.BufferGeometry>(),mats=new Set<T.Material>(),textures=new Set<T.Texture>()
  if(!cabin.parent)scene.add(cabin)
  scene.traverse(o=>{if(o instanceof T.Mesh||o instanceof T.LineSegments||o instanceof T.Points){geo.add(o.geometry);for(const m of ([] as T.Material[]).concat(o.material)){mats.add(m);for(const v of [...Object.values(m),...Object.values(m.userData)])if(v instanceof T.Texture)textures.add(v)}}})
  sea?.water.dispose();sea?.nm.dispose();sea?.shallows.dispose();sea?.bed.dispose();outgoing?.remove()
  geo.forEach(x=>x.dispose());mats.forEach(x=>x.dispose());textures.forEach(x=>x.dispose())
  dayEnv?.dispose();dayMap?.dispose();lampEnv?.dispose();skyEnv?.dispose();skyMap?.dispose();reflection.dispose();optics.dispose();sun.shadow.dispose();key.shadow.dispose();gl.dispose();gl.forceContextLoss();view.remove()
 }
 try{
  onProgress('Загружаются мастерская, берег и институт…')
  const load=async(url:string,parent:T.Object3D)=>{const asset=await loader.loadAsync(url);parent.add(asset.scene);return asset.scene}
  const roomPromise=load(workshopUrl,cabin)
  const benchPromise=load(benchUrl,cabin)
  const bodyPromise=load(buildingUrl,scene)
  const shorePromise=load(shoreUrl,scene)
  const loads=[roomPromise,benchPromise,bodyPromise,shorePromise,new HDRLoader().loadAsync(lampUrl).then(t=>lampEnv=t),new HDRLoader().loadAsync(skyUrl).then(t=>skyMap=t),surf().then(w=>{sea=w;scene.add(w.water);return w}),new HDRLoader().loadAsync(dayUrl).then(t=>dayMap=t)] as const
  const results=await Promise.allSettled(loads)
  for(const result of results)if(result.status==='rejected')throw result.reason
  const [room,stand,body,shore,env,sky,water,clearSky]=await Promise.all(loads)
  bench=stand;institute=body;lampEnv=env;skyMap=sky;sea=water
  if(signal.aborted){dispose();return null}
  env.mapping=T.EquirectangularReflectionMapping;sky.mapping=T.EquirectangularReflectionMapping
  scene.background=sky;scene.backgroundIntensity=.65;scene.backgroundRotation.y=.87;scene.environmentRotation.y=.87;skyEnv=reflection.fromEquirectangular(sky)
  clearSky.mapping=T.EquirectangularReflectionMapping;dayEnv=reflection.fromEquirectangular(clearSky)
  stand.scale.setScalar(.001);stand.position.y=.0895
  shaft=stand.getObjectByName('Shaft');needle=stand.getObjectByName('Needle');small=stand.getObjectByName('SmallHand');plunger=stand.getObjectByName('Plunger')
  stand.traverse(o=>{if(o instanceof T.Mesh){o.receiveShadow=true;o.castShadow=true
   const m=o.material as T.MeshStandardMaterial
   m.envMap=env;m.envMapIntensity=.86
   if(m.name==='Enamel'){m.color.set(0x485055);m.metalness=.54}
   if(m.name==='Watch glass'){m.transparent=true;m.opacity=.085;m.depthWrite=false;o.castShadow=false}
  }})
  room.traverse(o=>{if(o instanceof T.Mesh){o.receiveShadow=true;for(const m of ([] as T.MeshStandardMaterial[]).concat(o.material)){
   m.envMap=env;m.envMapIntensity=.62
   if(/plaster/i.test(m.name))m.color.setScalar(.62)
   if(/oak/i.test(m.name))m.roughness=.44
   if(/rain/i.test(m.name)){m.transparent=true;m.opacity=.23;m.depthWrite=false}
   if(/lamp glass/i.test(m.name)){diffusers.add(m);m.emissive.set(0xffc17a);m.emissiveIntensity=2.8}
  }}})
  const apron=body.getObjectByName('Littoral_shelf_&_stone_apron')??body.children.find(o=>/littoral/i.test(o.name))
  if(apron)apron.visible=false
  const worn=await load(stoneApronUrl,body)
  worn.name='shore wave-worn apron'
  removeCircularFoundation(body);removeOldTowerStem(body)
  cutRegisteredAtrium(body)
  const former=body.getObjectByName('Shore_palms')??body.getObjectByName('Shore palms')
  if(former)former.visible=false
  const nearGround=(x:number,z:number)=>{
   const map=V(x,0,z).applyAxisAngle(up,T.MathUtils.degToRad(-38))
   return Math.max(.38,groundHeight(map.x+9,map.z+6))
  }
  const attach=(object:T.Group)=>{scene.add(object);return object}
  const passage=await fieldPassage();scene.add(passage)
  const layers=[facadeDetails().then(attach),inland().then(attach),yardPalms(nearGround,gust).then(attach),inspectMaterials(body,gust),coastMaterials(shore,water.maps)] as const
  const loadedLayers=await Promise.allSettled(layers)
  for(const layer of loadedLayers)if(layer.status==='rejected')throw layer.reason
  const [detail,terrain]=await Promise.all(layers)
  if(signal.aborted){dispose();return null}
  const campus=new T.Group();campus.add(body,detail);registerSeawardWing(campus);cutPassageDaylight(campus);campus.add(await towerFinish(),passage);institute=campus;scene.add(campus)
  // Map X increases west and map Z north. Local coordinates keep the approved workshop camera.
  installStrandSurface(terrain,water.maps,water.water.material.uniforms.time)
  terrain.add(await siteYard(groundHeight))
  terrain.rotation.y=T.MathUtils.degToRad(38)
  terrain.position.copy(V(-9,0,-6).applyAxisAngle(up,terrain.rotation.y))
  scene.add(anchorage());jetty(cabin)
  gl.shadowMap.needsUpdate=true
  if(signal.aborted){dispose();return null}
  observer=new ResizeObserver(resize);observer.observe(root);visibility=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting});visibility.observe(root)
  const entry=initial();day=entry.day;resize();switchTo(entry.mode,false,entry.spot)
  onProgress('Подготавливаем освещение и материалы…')
  await gl.compileAsync(scene,cam)
  if(signal.aborted){dispose();return null}
  paint()
  root.dataset.ready='true';raf=requestAnimationFrame(animate)
  signal.addEventListener('abort',dispose,{once:true})
  return {switchTo,focusAt,walkPassage,passageStop,captureView,daylight(value:boolean){day=value;lighting();if(mode==='orbit')workshopSound(shoreSound());draw()},benchFocus,lightBench,zoom,weather(value:boolean){weather=value;draw()},shaft(value:boolean){spin=value},dispose}
 }catch(err){dispose();throw err}
}
