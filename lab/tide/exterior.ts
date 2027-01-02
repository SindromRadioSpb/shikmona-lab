import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import buildingUrl from './harbor/campus.glb?url'
import workshopUrl from './world/room.glb?url'
import stoneApronUrl from './harbor/worn-stones.glb?url'
import {fieldPassage,passageRubble,passageEye,passageEntry,passageAim,windowAim,cutPassageDaylight,trimPassageHeads,removeCircularFoundation} from './harbor/fieldPassage'
import {installStrandSurface} from './harbor/shore-selection'
import {indexStones,prepareStones} from './harbor/shoreStones'
import {EyeAdaptation} from './harbor/eyeAdaptation'
import {towerFinish} from './harbor/towerFinish'
import shoreUrl from './harbor/shore.glb?url'
import benchUrl from '../bench/bench.glb?url'
import {coastalAir} from './harbor/air'
import skyCompact from './harbor/harbor-cloud-small.hdr?url'
import eveningUrl from './harbor/harbor-evening.hdr?url'
import dayCompact from './harbor/harbor-day-small.hdr?url'
import {shot,type Landmark} from './harbor/viewpoints'
import {WalkSurface,EYE_HEIGHT,lookDirection,orientation,turn,validSavedPose,visitorFov,lookScale,type Pose} from './harbor/navigation'
import {Body,EyeRig} from './harbor/locomotion'
import {coastField,fieldAssets,installFieldGround} from './harbor/coastField'
import {thicketDepth} from './harbor/landLayout'
import {withinRails} from './harbor/railProfile'
import {loadFieldObserver,fieldObserver} from './harbor/fieldObserver'
import {seaDaffodils} from './harbor/seaDaffodil'
import {loadShade,fieldShade} from './harbor/fieldShade'
import {loadVisitors,visitors} from './harbor/promenadePeople'
import {shoreCrab} from './harbor/shoreCrab'
import {rockPool,rockPoolAim} from './harbor/rockPool'
import {southLedge} from './harbor/southLedge'
import {excavation} from './harbor/telStone'
import {insideFence} from './harbor/telCut'
import {excavationFence} from './harbor/telFence'
import {walkMaterials,concreteWalk} from './harbor/telWalk'
import {lookout} from './harbor/telLookout'
import {shorebirds} from './harbor/shorebirds'
import {transportSound} from './harbor/transportSound'
import {coastalRail} from './harbor/coastalRail'
import {coastalCycle,cycleCamera} from './harbor/cycle'
import {loadPassengers,waitingPassengers} from './harbor/roadPassengers'
import {coastalTraffic} from './harbor/avenueTraffic'
import {sloop} from './harbor/sloop'
import {passage as sailingDistance,sailingPoint} from './harbor/sloopCourse'
import {coastalLaunch} from './harbor/coastalLaunch'
import {coastalFlight} from './harbor/coastalFlight'
import {anchorage} from './harbor/anchorage'
import lampUrl from './world/task-light.hdr?url'
import {inspectMaterials,coastMaterials,surf,siteScans} from './harbor/materials'
import {macroLens} from './harbor/optics'
import {sceneCells} from './harbor/sceneCells'
import {reflectedOnly,cacheMirror,FramePacer,shoreDetail,sceneRatio} from './harbor/performance'
import {bindGlazing} from './harbor/glazing'
import {shelter} from './harbor/shelter'
import {marineLight} from './harbor/marineLight'
import {installCoastalLight} from './harbor/coastalLight'
import {sunShadow,subjectWindow} from './harbor/sunShadow'
import {fieldCamera,warmHarbor} from './harbor/fieldCamera'
import {dockModels,placeDock} from './harbor/dockside'
import dockGrain from './harbor/entry-weather.jpg'
import {groundFall} from './harbor/groundFall'
import {wetCourt,courtScans} from './harbor/wetCourt'
import {beds} from './harbor/gardens'
import {approach} from './harbor/approach'
import {rainfall} from './harbor/rain'
import {yardPalms} from './harbor/datePalms'
import {siteYard,removeOldSlipCover,trimSlipPath} from './harbor/siteYard'
import {inland,jetty,groundHeight,groundCover,coastHabitat,treeSites} from './harbor/landscape'
import {wetPanes} from './harbor/wetPanes'
import {institute as instituteShell,entranceBlock,towerAxis} from './harbor/institute'
import {workshopSound,footfall} from './roomSound'
import {defaults,read} from '../runout/physics'

export type SiteView='room'|'bench'|'detail'|'orbit'
export type {Landmark} from './harbor/viewpoints'
type Point=[number,number,number]
const V=(...p:Point)=>new T.Vector3(...p)
const up=V(0,1,0)

export async function openSiteView(root:HTMLElement,signal:AbortSignal,reduced:boolean,onProgress:(t:string,step:number)=>void,initial:()=>{mode:SiteView,spot:Landmark,day:boolean,sunset?:boolean,resume?:boolean,observe?:boolean}){
 const canvas=document.createElement('canvas')
 const context=canvas.getContext('webgl2',{antialias:true,powerPreference:'high-performance',alpha:false})
 if(!context)throw new Error('WebGL 2 unavailable')
 const compact=matchMedia('(pointer: coarse)').matches||innerWidth<650
 const restoreShaders=installCoastalLight(compact)
 const gl=new T.WebGLRenderer({canvas,context,antialias:true})
 const pacer=new FramePacer(compact,devicePixelRatio)
 let wetSurface:Awaited<ReturnType<typeof wetCourt>>|undefined
 let detailLevel:ReturnType<typeof shoreDetail>|undefined
 let cells:ReturnType<typeof sceneCells>|undefined
 gl.setPixelRatio(pacer.quality)
 gl.toneMapping=T.ACESFilmicToneMapping;gl.toneMappingExposure=1.05
 gl.shadowMap.enabled=true;gl.shadowMap.type=T.PCFShadowMap
 gl.shadowMap.autoUpdate=false;gl.shadowMap.needsUpdate=true
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(46,1,.016,6500)
 scene.fog=new T.FogExp2(0x95a6b2,.00105)
 const optics=macroLens(gl),cameraFinish=fieldCamera(gl)
 const view=gl.domElement;view.tabIndex=0;view.setAttribute('aria-label','Объёмная станция. Поворот мышью или стрелками, масштаб колесом, жестом или клавишами плюс и минус.')
 root.replaceChildren(view)
 const control=new OrbitControls(cam,view);control.enablePan=false;control.enableDamping=false
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
 // A desk lamp must not generate extra light and shadow variants for
 // every rock, window and tree. Render the room over the live window
 // with its own lights while keeping both cameras in world metres.
 const studio=new T.Scene(),cabin=new T.Group()
 const indoorSun=new T.DirectionalLight(),indoorSky=new T.HemisphereLight()
 studio.add(indoorSun,indoorSun.target,indoorSky)
 let taskShadow=true
 cabin.rotation.y=.32
 cabin.position.copy(V(30,1.32,111)).add(V(-.06,1.1175,1.09).applyAxisAngle(up,.32))
 studio.add(cabin);cabin.updateMatrixWorld()
 const inside=(p:Point)=>cabin.localToWorld(V(...p))
 const sun=new T.DirectionalLight(0xffefd9,1.78)
 sun.position.set(-50,75,48);sun.castShadow=true
 const hemisphere=new T.HemisphereLight(0xf8fcff,0x8f806d,.78);scene.add(sun,hemisphere)
 const sunMap=sunShadow(gl,scene,sun,compact)
 const taskLamp=new T.PointLight(0xffcc8e,10,3.8,2)
 taskLamp.position.set(-.61,.65,-.88);cabin.add(taskLamp)
 const fill=new T.PointLight(0xebf3ff,3.2,3.2,2);fill.position.set(.62,.86,.69);cabin.add(fill)
 const key=new T.SpotLight(0xffe2bd,15,4,Math.PI*.35,.75,2);key.position.set(-.58,.80,-.48);key.target.position.set(.02,.07,-.05);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.bias=-.00025;cabin.add(key,key.target)
 const rain=rainfall();scene.add(rain.lines)
 const pane=wetPanes();cabin.add(pane.group)
 const reflection=new T.PMREMGenerator(gl)
 const gust={value:0}
 let air:Awaited<ReturnType<typeof coastalAir>>|undefined
 let crab:ReturnType<typeof shoreCrab>|undefined
 let pool:ReturnType<typeof rockPool>|undefined
 let southern:ReturnType<typeof southLedge>|undefined
 let dig:ReturnType<typeof excavation>|undefined
 let lilies:ReturnType<typeof seaDaffodils>|undefined
 let surveyor:ReturnType<typeof fieldObserver>|undefined
 let fieldCamp:ReturnType<typeof fieldShade>|undefined
 let people:ReturnType<typeof visitors>|undefined
 let waders:ReturnType<typeof shorebirds>|undefined
 let trafficAudio:ReturnType<typeof transportSound>|undefined
 let moveTrain:ReturnType<typeof coastalRail>|undefined
 let cycling:ReturnType<typeof coastalCycle>|undefined,cycleStart=0
 let waiting:ReturnType<typeof waitingPassengers>|undefined
 let moveTraffic:ReturnType<typeof coastalTraffic>|undefined
 let railStart=0,roadStart=0,parkStart=0,tracking=false
 let yacht:ReturnType<typeof sloop>|undefined,sailingStart=0
 let launch:ReturnType<typeof coastalLaunch>|undefined
 let flight:Awaited<ReturnType<typeof coastalFlight>>|undefined
 let disposed=false,raf=0,observer:ResizeObserver|undefined,visibility:IntersectionObserver|undefined,visible=true,mode:SiteView='room',weather=!reduced
 let spin=false,angle=0,clock=0,previous=0,latestPan=-3,latestDrops=-3,latestDistance=-3
 let sea:Awaited<ReturnType<typeof surf>>|undefined
 const diffusers=new Set<T.MeshStandardMaterial>()
 let bench:T.Object3D|undefined,institute:T.Object3D|undefined
 let lampEnv:T.Texture|undefined,skyEnv:T.WebGLRenderTarget|undefined,skyMap:T.Texture|undefined
 let sunset=false,eveningMap:T.DataTexture|undefined,eveningEnv:T.WebGLRenderTarget|undefined
 let dayMap:T.DataTexture|undefined,dayEnv:T.WebGLRenderTarget|undefined,day=false
 let visitorMode:'walk'|'observe'='observe',nav:WalkSurface|undefined,yaw=0,pitch=0,walkPose:Pose|undefined,walkSpot:Landmark='passage',lastSave=0
 const walking=()=>mode==='orbit'&&visitorMode==='walk'
 const shoreSound=()=>walking()&&walkSpot==='passage'?'seaward-passage':day?'sunshore':'shore'
 const walkGround=(x:number,z:number)=>{const map=V(x,0,z).applyAxisAngle(up,T.MathUtils.degToRad(-38));return groundHeight(map.x+9,map.z+6)}
 const motion=new Set<string>();let targetWalk:T.Vector3|undefined,stuck=0
 let walker:Body|undefined
 const rig=new EyeRig(reduced),stick={forward:0,strafe:0,run:false}
 const stopMotion=()=>{motion.clear();targetWalk=undefined;stick.forward=stick.strafe=0;stick.run=false;walker?.halt()}
 function underfoot(){
  const p=walker!.position
  if(nav!.paved(p.x,p.z,walker!.foot))return 'hard'
  const map=V(p.x,0,p.z).applyAxisAngle(up,T.MathUtils.degToRad(-38))
  return groundCover(map.x+9,map.z+6)
 }
 const keyPose='shikmona.visitor.pose.v1'
 try{const saved=JSON.parse(localStorage.getItem(keyPose)||'null');if(validSavedPose(saved?.pose)&&['passage','yard','gallery','facade','lane','strand','promenade','survey'].includes(saved?.spot)){walkPose=saved.pose;walkSpot=saved.spot}}catch{}
 function savePose(force=false){
  if(!walking())return
  if(!walker||walker.mode!=='ground')return
  walkPose={x:walker.position.x,y:walker.position.y,z:walker.position.z,yaw,pitch}
  if(force||performance.now()-lastSave>350){lastSave=performance.now();try{localStorage.setItem(keyPose,JSON.stringify({pose:walkPose,spot:walkSpot}))}catch{}}
 }
 function visitorLook(){
  const eye=walking()&&walker?walker.position:cam.position
  if(walking()&&walker)cam.position.copy(walker.position).add(rig.offset)
  yaw=Math.atan2(Math.sin(yaw),Math.cos(yaw));control.target.copy(cam.position).add(lookDirection(yaw,pitch));cam.lookAt(control.target);if(walking()&&rig.roll)cam.rotateZ(rig.roll);cam.updateMatrixWorld();rain.update(clock,cam.position);sound();draw()
  if(walking())savePose()
  root.dataset.visitorPosition=eye.toArray().map(v=>v.toFixed(4)).join(',');root.dataset.visitorHeading=[yaw,pitch].map(v=>v.toFixed(4)).join(',')
 }
 function visitorState(){view.setAttribute('aria-label',walking()?'Прогулка: WASD, стрелки и перетаскивание':'Наблюдение: поворачивайте взгляд перетаскиванием или стрелками');root.dataset.visitorMode=visitorMode;root.dataset.currentSpot=spot;root.dispatchEvent(new CustomEvent('visitor-mode',{detail:{mode:visitorMode,spot}}))}
 function arrive(which:Landmark,resume=false){
  if(!nav)return false
  const key=which==='survey'||which==='promenade'||which==='strand'||which==='lane'||which==='facade'||which==='gallery'||which==='yard'?which:'passage'
  let eye:T.Vector3|undefined,dir:{yaw:number,pitch:number}|undefined
  if(resume&&walkPose){
   const map=V(walkPose.x,0,walkPose.z).applyAxisAngle(up,T.MathUtils.degToRad(-38))
   if(!withinRails(map.x+9,map.z+6))eye=nav.position(walkPose.x,walkPose.z,walkPose.y-EYE_HEIGHT)
   if(eye)dir={yaw:walkPose.yaw,pitch:walkPose.pitch}
  }
  if(!eye){
   const p=key==='survey'||key==='promenade'||key==='strand'||key==='lane'?V(...shot(key).eye):key==='passage'?passageEye(passageEntry):key==='yard'?V(9,0,-44):key==='facade'?V(-52,0,-8.46):V(-40,0,-13)
   eye=nav.spawn(p.x,p.z,key==='lane'?p.y-EYE_HEIGHT:key==='passage'?.32:walkGround(p.x,p.z),key==='lane'?.5:key==='passage'?2:6)
   if(eye)dir=orientation(eye,key==='survey'||key==='strand'||key==='promenade'?V(...shot(key).target):key==='lane'?V(-22,8.3,10.8):key==='passage'?passageAim:key==='yard'?V(-20,3.5,-22):key==='facade'?V(-24,6,-8.46):V(-8,5,0))
  }
  if(!eye||!dir)return false
  if(!resume&&key==='promenade')parkStart=clock
  if(walking()&&!resume)savePose(true)
  stopMotion();visit=undefined;visitorMode='walk';spot=walkSpot=resume&&walkPose?walkSpot:key;control.enabled=false
  eyeJump=true;walker!.place(eye);rig.reset();cam.position.copy(eye);yaw=Math.atan2(Math.sin(dir.yaw),Math.cos(dir.yaw));pitch=T.MathUtils.clamp(dir.pitch,-1.48,1.48);cam.fov=visitorFov(cam.aspect);cam.near=.045;lensShift=undefined;frame();lighting();visitorLook();savePose(true);visitorState();workshopSound(shoreSound());return true
 }
 // Manual panning always releases the observation camera. Reset restores it.
 const focusPoint=new T.Vector3(),discard=new T.Vector3()
 function frameCyclist(t:number,eye:T.Vector3,target:T.Vector3){
   // Roll to a gentle stop off the cycle lane. Look back as the rider passes.
   const brake=T.MathUtils.clamp(t-16,0,4)
   const travel=Math.min(t,20)-brake*brake/8
   cycleCamera(travel,eye,target)
   if(t>16)cycleCamera(t,discard,target)
   eye.y+=2.1*T.MathUtils.smoothstep(t,20,25)
 }
 function followSubject(){
  if(spot==='vessel'&&launch)focusPoint.copy(launch.group.position).setY(3)
  else if(spot==='shoal')rockPoolAim(clock,focusPoint)
  else if(spot==='yacht'){
   const t=clock-sailingStart
   if(t>86){tracking=false;return}
   sailingPoint(sailingDistance(t),focusPoint)
   focusPoint.set(focusPoint.x,7.78,focusPoint.y)
  }
  else if(spot==='cycle'){
   const t=clock-cycleStart
   if(t>38){tracking=false;return}
   frameCyclist(t,cam.position,focusPoint)
  }else return
  ;({yaw,pitch}=orientation(cam.position,focusPoint))
 }
 // Raise depth precision at remote lookouts.
 // Shore and walk cameras must keep nearby stones and faces in view.
 const nearClip=(key:Landmark)=>key==='yacht'?.9:key==='cycle'?.08:key==='crab'?.005:key==='lily'?.012:key==='anchorage'?40:key==='hillside'?12:key==='aerial'?8:key==='headland'||key==='vessel'?4:key==='railway'||key==='district'?1:key==='avenue'?.31:.14
 function observeAt(which:Landmark,animated=true){
  if(walking())savePose(true);stopMotion();releaseLook();visit=undefined
  if(animated&&!reduced)dissolve();visitorMode='observe';spot=which;control.enabled=false
  const p=shot(which);cam.position.copy(V(...p.eye));({yaw,pitch}=orientation(cam.position,V(...p.target)))
  if(which==='yacht')sailingStart=clock
  if(which==='cycle')cycleStart=clock
  if(which==='crab')crab?.reset()
  if(which==='railway'){railStart=clock;moveTrain?.(0)}
  if(which==='avenue')roadStart=clock
  if(which==='promenade')parkStart=clock
  tracking=which==='vessel'||which==='yacht'||which==='shoal'||which==='cycle'
  if(tracking)followSubject()
  cam.fov=visitorFov(cam.aspect,p.fov);cam.near=nearClip(which);lensShift=p.shift;frame();lighting();visitorLook();visitorState();workshopSound(shoreSound())
 }
 function walkTo(which:Landmark,animated=true){
  if(animated&&!reduced)dissolve();if(!arrive(which)){observeAt(which,false);root.dispatchEvent(new CustomEvent('visitor-unavailable',{detail:which}))}
 }
 function resumeWalk(){if(!arrive(walkSpot,true))walkTo('yard')}
 function holdMove(dir:string,active:boolean){if(active){if(walking()){targetWalk=undefined;motion.add(dir)}}else{motion.delete(dir);if(walking())savePose(true)}}
 function holdStick(forward:number,strafe:number,run:boolean){stick.forward=forward;stick.strafe=strafe;stick.run=run;if(forward||strafe)targetWalk=undefined;else savePose(true)}
 function jump(){if(walking()){targetWalk=undefined;walker?.jump()}}
 /** One rendered frame of walking. Physics slices the time by itself. */
 function stride(dt:number){
  if(!walker||!nav)return
  let forward=Number(motion.has('w'))-Number(motion.has('s'))+stick.forward,strafe=Number(motion.has('d'))-Number(motion.has('a'))+stick.strafe
  if(targetWalk&&!forward&&!strafe){
   const x=targetWalk.x-walker.position.x,z=targetWalk.z-walker.position.z,d=Math.hypot(x,z)
   stuck=walker.speed<.12?stuck+dt:0
   if(d<.12||stuck>.6)targetWalk=undefined
   else{const pace=Math.min(1,d/.55)/d;forward=(Math.sin(yaw)*x-Math.cos(yaw)*z)*pace;strafe=(Math.cos(yaw)*x+Math.sin(yaw)*z)*pace}
  }else stuck=0
  const moved=walker.step(dt,{forward,strafe,run:motion.has('shift')||stick.run},yaw)
  const felt=rig.update(dt,walker,yaw,strafe)
  const lens=visitorFov(cam.aspect)+rig.lens
  if(Math.abs(cam.fov-lens)>.002){cam.fov=lens;cam.updateProjectionMatrix()}
  root.dataset.visitorGait=walker.mode==='ground'?(walker.speed<.05?'still':walker.running?'run':'walk'):walker.mode
  if(moved||felt)visitorLook()
 }
 // The mouse turns the head directly once the visitor clicks the view.
 const looking=()=>document.pointerLockElement===view
 function releaseLook(){if(looking())document.exitPointerLock()}
 async function captureLook(){
  if(!walking()||looking()||!view.requestPointerLock)return
  try{await view.requestPointerLock({unadjustedMovement:true})}
  catch{try{await view.requestPointerLock()}catch{/* dragging still turns the view */}}
 }
 const lockChanged=()=>{root.dataset.look=looking()?'locked':'free';if(!looking())stopMotion();root.dispatchEvent(new CustomEvent('visitor-look',{detail:looking()}))}
 const lockedLook=(e:MouseEvent)=>{
  // Some drivers emit one enormous delta when the pointer is captured.
  if(!looking()||!walking()||Math.abs(e.movementX)+Math.abs(e.movementY)>600)return
  yaw+=e.movementX*.0021;pitch=T.MathUtils.clamp(pitch-e.movementY*.0021,-1.48,1.48);visitorLook()
 }
 document.addEventListener('pointerlockchange',lockChanged);document.addEventListener('mousemove',lockedLook)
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
 const fieldRain={value:0}
 let plains:ReturnType<typeof coastField>|undefined
 // Shadow windows follow the visitor, or the subject of an observation.
 const sunRay=new T.Vector3(),sunSpot=new T.Vector3()
 function aimSun(camera:T.PerspectiveCamera,which:Landmark,visitor:boolean){
  let half=16
  sunSpot.copy(camera.position)
  if(!visitor&&which!=='cycle'&&which!=='yacht'){
   sunSpot.fromArray(shot(which).target)
   const reach=camera.position.distanceTo(sunSpot)
   half=subjectWindow(reach,camera.fov,camera.aspect)
   // Near lookouts keep their own foreground inside the sharp window.
   sunSpot.lerpVectors(camera.position,sunSpot,Math.min(1,Math.max(.5,1-half*.6/Math.max(1,reach))))
  }
  sunMap.windows.elements[12]=visitor&&walker?Math.max(.1,walker.foot):1.1
  prepareStones(camera);shadowDue=sunMap.update(sunSpot,half,sunRay,day,clock,shadowPending||!!shadowView&&shadowView!==camera)
  shadowView=camera;shadowPending=false
  if(shadowDue)draw()
 }
 let shadowDue=false,shadowPending=true,shadowView:T.Camera|undefined
 let rainFilm:{value:number}|undefined
 function lighting(){
  if(!skyMap||!dayMap)return
  const clear=day&&mode==='orbit'
  const warm=clear&&sunset&&!!eveningMap
  scene.background=warm?eveningMap!:clear?dayMap:skyMap
  // Build the specular environment for the active sky only. Cache it on first use.
  scene.environment=warm?(eveningEnv??=reflection.fromEquirectangular(eveningMap!)).texture:clear?(dayEnv??=reflection.fromEquirectangular(dayMap)).texture
    :(skyEnv??=reflection.fromEquirectangular(skyMap)).texture
  marineLight(scene,sun,hemisphere,gl,sunMap.windows.elements,mode==='orbit',clear,warm);weatherExposure=gl.toneMappingExposure;eyeJump=true
  if(mode!=='orbit'||!studio.environment){
   studio.environment=scene.environment
   studio.environmentRotation.y=1.74;studio.environmentIntensity=.75
   indoorSun.position.set(-18,70,-78)
   indoorSun.color.set(0xffefd9);indoorSun.intensity=1.78
   indoorSky.color.set(0xf8fcff);indoorSky.groundColor.set(0x8f806d);indoorSky.intensity=.78
  }
  air?.select(scene,mode==='orbit',clear,sun.position,warm)
  if(sea)sea.water.material.uniforms.warmLight.value=+warm
  if(sea)sea.water.material.uniforms.sunDirection.value.copy(sun.position).normalize()
  rain.lines.visible=mode==='orbit'&&!clear
  if(rainFilm)rainFilm.value=clear?0:1
  fieldRain.value=clear?0:1
  sunRay.copy(sun.position)
  sea?.day(clear)
  launch?.update(clock,clear)
  const key=(mode==='orbit'?'outside':'inside')+(warm?'sunset':clear?'sun':'cloud')
  if(key!==shadowState){shadowState=key;shadowPending=true}
 }
 let visit:ReturnType<typeof travel>|undefined
 const pointer=new T.Vector2(),ray=new T.Raycaster()

 let dirty=true
 function draw(){dirty=true}
 // A single update path is shared by normal rendering and reference
 // captures. Actors never run on a separate wall clock.
 // Exposure set by the weather, and how far the eye has opened since.
 const eye=new EyeAdaptation();let weatherExposure=1,eyeTime=performance.now()
 function adapt(visitor:boolean){
  const now=performance.now(),seconds=Math.min(.2,(now-eyeTime)/1000),foot=walker?.foot??0;eyeTime=now
  const shade=visitor&&nav&&walker?EyeAdaptation.shade((x,z)=>nav!.roofed(x,z,foot+2),walker.position.x,walker.position.z,yaw):0
  gl.toneMappingExposure=weatherExposure*(visitor&&!eyeJump&&!reduced?eye.follow(shade,seconds):eye.settle(shade));eyeJump=false
 }
 let eyeJump=true
 function outdoorPass(camera:T.PerspectiveCamera,which:Landmark,visitor:boolean){
  adapt(visitor)
  plains?.update(camera)
  dig?.update(camera)
  southern?.update(camera)
  lilies?.update(camera)
  fieldCamp?.update(clock,camera)
  surveyor?.update(clock+5.5,day)
  moveTraffic?.(clock-roadStart,camera)
  cycling?.update(clock-cycleStart,day,camera)
  yacht?.update(gl,sunRay,clock-sailingStart,clock,day,camera)
  waiting?.update(clock-roadStart,day,camera)
  crab?.update(clock,day,sunset,camera,visitor)
  pool?.update(gl,camera,clock,day,sunset)
  waders?.update(clock,day,camera,visitor)
  people?.update(clock-parkStart,day,camera,visitor)
  aimSun(camera,which,visitor)
  wetSurface?.update(gl,camera,!day)
  if(which==='lily'||which==='crab'){
   const lens=shot(which)
   const centre=V(...lens.target).project(camera)
   const offAxis=Math.max(Math.abs(centre.x),Math.abs(centre.y))
   const iris=(1-T.MathUtils.smoothstep(offAxis,.53,1.13))*T.MathUtils.clamp(33/camera.fov,.56,1.25)
   if(iris>.01){optics.render(scene,camera,which==='crab'?.161:.212,iris);return}
  }
  if(cameraFinish)cameraFinish.paint(scene,camera)
  else gl.render(scene,camera)
 }
 function paint(){
  if(disposed||!root.clientWidth)return
  dirty=false
  detailLevel?.update(cam,view.height);cells?.update(cam,view.height)
  if(mode==='orbit'){
   outdoorPass(cam,spot,walking())
   trafficAudio?.update(clock,cam,weather,!day)
   return
  }
  trafficAudio?.stop()
  const focus=cam.position.distanceTo(control.target)
  optics.room(scene,studio,cam,mode==='bench'&&focus<.5?focus:0,taskShadow)
  taskShadow=false
 }
 function captureView(key:Landmark){
  // Pause ongoing movement before capturing; the photo never repositions the visitor.
  stopMotion();savePose(true)
  const point=shot(key),width=1280,height=640
  const photo=new T.PerspectiveCamera(point.fov,2,nearClip(key),6500)
  photo.position.copy(V(...point.eye))
  const target=V(...point.target)
  if(key==='shoal')rockPoolAim(clock,target)
  if(key==='yacht'){
   sailingPoint(sailingDistance(clock-sailingStart),target)
   target.set(target.x,7.78,target.y)
  }
  if(key==='cycle')frameCyclist(Math.min(clock-cycleStart,38),photo.position,target)
  photo.lookAt(target)
  if(point.shift)photo.setViewOffset(width,height,point.shift[0]*width,point.shift[1]*height,width,height)
  const size=gl.getSize(new T.Vector2()),ratio=gl.getPixelRatio()
  try{
   gl.setPixelRatio(1);gl.setSize(width,height,false);rain.update(clock,photo.position);photo.updateMatrixWorld();detailLevel?.update(photo,height);cells?.update(photo,height);outdoorPass(photo,key,false)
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
  return (now:number)=>{
   const t=Math.min(1,Math.max(0,(now-start)/690)),u=t*t*t*(10+t*(-15+6*t))
   control.target.lerpVectors(aim,target,u)
   cam.position.lerpVectors(from,eye,u)
   cam.fov=fov+(lens-fov)*u
   cam.lookAt(control.target);cam.updateProjectionMatrix();control.update();return t<1
  }
 }
 function pose(eye:T.Vector3,target:T.Vector3,lens:number,animated:boolean){
  if(animated&&!reduced){visit=travel(eye,target,lens)}
  else{visit=undefined;cam.position.copy(eye);control.target.copy(target);cam.fov=lens;cam.updateProjectionMatrix();control.update();draw()}
 }
 function focusAt(which:Landmark,animated=true){
  if(['passage','yard','gallery','facade','lane','strand','promenade','survey'].includes(which))walkTo(which,animated);else observeAt(which,animated)
 }
 function walkPassage(percent:number){
  if(!walking()||walkSpot!=='passage'||!nav)return
  const p=passageEye(T.MathUtils.clamp(percent/100,0,1)),eye=nav.spawn(p.x,p.z,.32,.5)
  if(eye){walker!.place(eye);rig.reset();visitorLook();savePose(true)}
 }
 function passageStop(windows:boolean){
  if(!walking()||walkSpot!=='passage')return
  walkPassage(windows?10.5:49);({yaw,pitch}=orientation(cam.position,windows?windowAim:passageAim));visitorLook()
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
  taskShadow=true;draw()
 }
 function switchTo(next:SiteView,animated=true,initialSpot:Landmark='passage',initialResume=false,initialObserve=false){
  const previousMode=mode
  if(previousMode!==next&&animated&&!reduced&&(previousMode==='orbit'||next==='orbit'))dissolve()
  if(walking())savePose(true);stopMotion();releaseLook();if(next!=='orbit')view.setAttribute('aria-label','Объёмная станция. Поворот мышью или стрелками, масштаб колесом, жестом или клавишами плюс и минус.');mode=next;control.enabled=next!=='orbit';lensShift=undefined;frame()
  if(next!=='orbit')taskShadow=true
  const outside=next==='orbit'
  rain.lines.visible=outside
  cam.near=outside?.14:.013;cam.updateProjectionMatrix()
  control.minPolarAngle=outside?.15:.44;control.maxPolarAngle=outside?Math.PI*.55:Math.PI*.486
  control.minAzimuthAngle=-Infinity;control.maxAzimuthAngle=Infinity
  control.minDistance=outside?5:next==='bench'?.16:.34;control.maxDistance=outside?175:next==='bench'?1.3:2.12
  control.enableZoom=next!=='detail';control.rotateSpeed=outside?.7:.55
  lighting()
  workshopSound(outside?(day?'sunshore':'shore'):next==='bench'?'measurement':next==='room'?'room':'detail')
  if(outside){if(initialObserve)observeAt(initialSpot,false);else if((initialResume||previousMode!=='orbit'&&animated)&&walkPose)resumeWalk();else focusAt(initialSpot,previousMode==='orbit'&&animated)}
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
 const minimumFov=()=>spot==='anchorage'?.84:spot==='yacht'?2.25:spot==='shoal'?5:6
 function zoom(factor:number){
  visit=undefined
  if(mode==='orbit'){cam.fov=T.MathUtils.clamp(cam.fov*factor,minimumFov(),100);cam.updateProjectionMatrix();draw();return}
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
 const localEye=new T.Vector3()
 const changed=()=>{
  if(mode==='orbit')return
  {
   cabin.worldToLocal(localEye.copy(cam.position))
   localEye.x=T.MathUtils.clamp(localEye.x,-2.36,2.5)
   localEye.z=T.MathUtils.clamp(localEye.z,-2.68-.39*localEye.x,1.92)
   localEye.y=Math.max(.035,localEye.y)
   cam.position.copy(cabin.localToWorld(localEye))
  }
  cam.lookAt(control.target);cam.updateMatrixWorld();rain.update(clock,cam.position);sound();if(!visit)draw()
 }
 control.addEventListener('change',changed)
 const onWheel=(e:WheelEvent)=>{if(mode==='detail'||mode==='orbit'){e.preventDefault();if(!walking())zoom(Math.exp(Math.sign(e.deltaY)*.095))}}
 view.addEventListener('wheel',onWheel,{passive:false})
 const picks=(e:MouseEvent)=>{
  if(!institute||mode==='orbit')return
  const r=view.getBoundingClientRect();pointer.set(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height)
  ray.setFromCamera(pointer,cam)
  if(mode==='room'||mode==='bench'){
   const hit=bench&&ray.intersectObject(bench,true)[0]
   if(hit){const delta=cam.position.clone().sub(hit.point).setLength(.26);control.minDistance=.065;control.maxDistance=1.4;pose(hit.point.clone().add(delta),hit.point.clone(),35,true)}
   return
  }

 }
 view.addEventListener('dblclick',picks)
 view.onkeydown=e=>{
  if(mode==='orbit'){
   const k=moveKey(e);if(['w','a','s','d','shift'].includes(k)){e.preventDefault();holdMove(k,true);return}
   if(e.code==='Space'){e.preventDefault();if(!e.repeat)jump();return}
   if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','Escape','+','-','='].includes(e.key)){
    e.preventDefault();if(e.key==='Escape'){stopMotion();return}if(e.key==='Home'){if(walking())walkTo(walkSpot,false);else observeAt(spot,false);return}
    if(['+','-','='].includes(e.key)){if(!walking())zoom(e.key==='-'?1.13:.88);return}
    const scale=lookScale(cam.fov)
    tracking=false; yaw+=scale*(e.key==='ArrowLeft'?-.09:e.key==='ArrowRight'?.09:0);pitch=T.MathUtils.clamp(pitch+scale*(e.key==='ArrowUp'?.07:e.key==='ArrowDown'?-.07:0),-1.48,1.48);visitorLook();return
   }return
  }
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-','=','Home'].includes(e.key))return
  e.preventDefault();visit=undefined
  if(e.key==='Home'){switchTo(mode,false);return}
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
  if(mode==='orbit'&&cam.aspect!==w/h){
   const source=walking()?undefined:shot(spot).fov
   const magnification=cam.fov/visitorFov(cam.aspect,source)
   cam.fov=T.MathUtils.clamp(visitorFov(w/h,source)*magnification,minimumFov(),100)
  }
  frame();gl.setPixelRatio(sceneRatio(w,h,pacer.quality,compact));gl.setSize(w,h);draw()
 }
 const touches=new Map<number,T.Vector2>();let pinch=0
 const onTouch=(e:PointerEvent)=>{
  if(e.pointerType!=='touch')return
  if(e.type==='pointermove'&&!touches.has(e.pointerId))return
  if(e.type==='pointerup'||e.type==='pointercancel'){touches.delete(e.pointerId);pinch=0;return}
  if(mode!=='detail'&&mode!=='orbit')return
  touches.set(e.pointerId,new T.Vector2(e.clientX,e.clientY))
  if(touches.size>1)pointerDrag=undefined
  if(!walking()&&touches.size===2){
   const [a,b]=Array.from(touches.values()),d=a.distanceTo(b)
   if(pinch>1&&d>1)zoom(pinch/d)
   pinch=d
  }
 }
 for(const key of ['pointerdown','pointermove','pointerup','pointercancel'])view.addEventListener(key,onTouch as EventListener)
 let pointerDrag:{id:number,x:number,y:number,startX:number,startY:number,moved:boolean}|undefined
 const moveKey=(e:KeyboardEvent)=>/^Key[WASD]$/.test(e.code)?e.code.slice(3).toLowerCase():e.key.toLowerCase()
 const releaseKey=(e:KeyboardEvent)=>{if(!motion.has(moveKey(e)))return;holdMove(moveKey(e),false);if(walking())savePose(true)}
 const blur=()=>{savePose(true);stopMotion();pointerDrag=undefined;touches.clear();pinch=0}
 const visitorPointer=(e:PointerEvent)=>{
  if(mode!=='orbit')return
  if(looking())return
  if(e.type==='pointerdown'){
   if(e.button!==0||pointerDrag||touches.size>1)return
   view.focus({preventScroll:true});view.setPointerCapture(e.pointerId);targetWalk=undefined
   pointerDrag={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false};return
  }
  if(!pointerDrag||pointerDrag.id!==e.pointerId)return
  const p=pointerDrag
  if(e.type==='pointermove'){
   const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY
   if(Math.hypot(e.clientX-p.startX,e.clientY-p.startY)>5)p.moved=true
   if(p.moved){tracking=false;const scale=lookScale(cam.fov);({yaw,pitch}=turn(yaw,pitch,dx*scale,dy*scale));yaw=Math.atan2(Math.sin(yaw),Math.cos(yaw));visitorLook()}return
  }
  pointerDrag=undefined;savePose(true)
  if(e.type==='pointerup'&&!p.moved&&walking()&&e.pointerType==='mouse'&&!e.altKey){void captureLook();return}
  if(e.type==='pointerup'&&!p.moved&&walking()&&nav){
   const box=view.getBoundingClientRect();pointer.set((e.clientX-box.left)/box.width*2-1,1-(e.clientY-box.top)/box.height*2);ray.setFromCamera(pointer,cam)
   if(ray.ray.direction.y<-.07){
    const feet=walker!.foot,point=new T.Vector3()
    // Select only reachable nearby ground; a wall or the horizon is not a destination.
    for(let d=.5;d<25;d+=.2){ray.ray.at(d,point);const trial=nav.position(point.x,point.z,feet);if(trial&&point.y<=trial.y-EYE_HEIGHT+.12){const reach=nav.move(walker!.position,trial.x-walker!.position.x,trial.z-walker!.position.z);if(reach.distanceTo(trial)<.35)targetWalk=trial;break}}
   }
  }
 }
 for(const event of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'])view.addEventListener(event,visitorPointer as EventListener)
 view.addEventListener('blur',blur);globalThis.addEventListener('keyup',releaseKey);globalThis.addEventListener('blur',blur);document.addEventListener('visibilitychange',blur);globalThis.addEventListener('pagehide',blur)
 let shaft:T.Object3D|undefined,needle:T.Object3D|undefined,small:T.Object3D|undefined,plunger:T.Object3D|undefined
 function animate(now:number){
  if(disposed)return
  if(visible&&!document.hidden&&root.clientWidth&&(pacer.due(now,dirty&&!pointerDrag?.moved))){
   const elapsed=now-previous,dt=Math.min(.09,elapsed/1000);previous=now
   if(weather||spin||visit||motion.size||targetWalk||pointerDrag?.moved){
    const fps=pacer.sample(elapsed)
    if(fps!==undefined){
     root.dataset.visitorFps=String(fps)
     const ratio=sceneRatio(root.clientWidth,root.clientHeight,pacer.quality,compact)
     if(gl.getPixelRatio()!==ratio){gl.setPixelRatio(ratio);draw()}
    }
   }else pacer.reset()
   if(weather){
    clock+=dt;flight?.update(clock);launch?.update(clock,mode==='orbit'&&day)
    if(mode==='orbit'){
     moveTrain?.(clock-railStart)
     if(tracking&&!walking()){followSubject();visitorLook()}
    }
    rain.update(clock,cam.position);gust.value=clock;sea!.water.material.uniforms.time.value=clock;pane.material.uniforms.t.value=clock
   }
   if(spin&&shaft&&needle&&small&&plunger){
    angle=(angle+dt*45)%360;const value=read(defaults,0,angle)
    shaft.rotation.x=angle*Math.PI/180;needle.rotation.z=-value*Math.PI/500;small.rotation.z=value*Math.PI/5000;plunger.position.y=value/1000
   }
   if(walking())stride(dt)
   if(visit){if(!visit(now))visit=undefined;draw()}
   if(dirty||weather||spin)paint()
  }
  else if(!visible||document.hidden){previous=now;pacer.reset();trafficAudio?.stop()}
  raf=requestAnimationFrame(animate)
 }
 function dispose(){
  if(disposed)return
  savePose(true);stopMotion();globalThis.removeEventListener('keyup',releaseKey);globalThis.removeEventListener('blur',blur);document.removeEventListener('visibilitychange',blur);releaseLook();document.removeEventListener('pointerlockchange',lockChanged);document.removeEventListener('mousemove',lockedLook);globalThis.removeEventListener('pagehide',blur)
  disposed=true;cancelAnimationFrame(raf);observer?.disconnect();visibility?.disconnect()
  view.removeEventListener('wheel',onWheel);view.removeEventListener('dblclick',picks);control.dispose()
  const geo=new Set<T.BufferGeometry>(),mats=new Set<T.Material>(),textures=new Set<T.Texture>()
  for(const rootScene of [studio,scene])rootScene.traverse(o=>{if(o instanceof T.Mesh||o instanceof T.LineSegments||o instanceof T.Points){if(o instanceof T.InstancedMesh)o.dispose();if(o instanceof T.SkinnedMesh)o.skeleton.dispose();geo.add(o.geometry);for(const m of ([] as T.Material[]).concat(o.material)){mats.add(m);for(const v of [...Object.values(m),...Object.values(m.userData)])if(v instanceof T.Texture)textures.add(v)}}})
  yacht?.dispose();crab?.dispose();pool?.dispose();trafficAudio?.dispose();sunMap.dispose();restoreShaders();people?.dispose();plains?.dispose();air?.dispose();cameraFinish?.dispose();wetSurface?.dispose();detailLevel?.dispose();cells?.dispose();sea?.water.dispose();sea?.nm.dispose();sea?.shallows.dispose();sea?.bed.dispose();outgoing?.remove()
  geo.forEach(x=>x.dispose());mats.forEach(x=>x.dispose());textures.forEach(x=>x.dispose())
  eveningEnv?.dispose();eveningMap?.dispose();dayEnv?.dispose();dayMap?.dispose();lampEnv?.dispose();skyEnv?.dispose();skyMap?.dispose();reflection.dispose();optics.dispose();sun.shadow.dispose();key.shadow.dispose();gl.dispose();gl.forceContextLoss();view.remove()
 }
 try{
  const loading='Загружаются мастерская, берег и институт…'
  onProgress(loading,2)
  const load=async(url:string,parent:T.Object3D)=>{const asset=await loader.loadAsync(url);parent.add(asset.scene);return asset.scene}
  reflection.compileEquirectangularShader()
  const attach=(object:T.Group)=>{scene.add(object);return object}
  const roomPromise=load(workshopUrl,cabin)
  const benchPromise=load(benchUrl,cabin)
  const bodyPromise=load(buildingUrl,scene)
  const shorePromise=load(shoreUrl,scene)
  const nearGround=(x:number,z:number)=>{
   const map=V(x,0,z).applyAxisAngle(up,T.MathUtils.degToRad(-38))
   return Math.max(.38,groundHeight(map.x+9,map.z+6))
  }
  const gardenPromise=beds(gust).then(attach)
  const loads=[roomPromise,benchPromise,bodyPromise,shorePromise,
   new HDRLoader().loadAsync(lampUrl).then(t=>lampEnv=t),
   new HDRLoader().loadAsync(skyCompact).then(t=>skyMap=t),
   surf().then(w=>{sea=w;scene.add(w.water);return w}),
   new HDRLoader().loadAsync(dayCompact).then(t=>dayMap=t),
   load(stoneApronUrl,scene),fieldPassage().then(attach),approach().then(attach),gardenPromise,dockModels(),new T.TextureLoader().loadAsync(dockGrain),
   Promise.all([instituteShell(fieldRain),entranceBlock()]).then(([shell,entrance])=>shell.add(entrance)).then(attach),yardPalms(nearGround,gust).then(attach),towerFinish(gust,fieldRain).then(attach),siteYard(groundHeight).then(attach),
   gardenPromise.then(gardens=>inland(gust,gardens,signal)).then(attach),
   coastalAir(compact||gl.capabilities.maxTextureSize<6144,gust).then(a=>{air=a;scene.add(a.mesh)}),
   coastalFlight().then(f=>{flight=f;scene.add(f.group)}),fieldAssets(),walkMaterials(),loadVisitors(),loadPassengers(),loadShade(),loadFieldObserver(),
   new HDRLoader().loadAsync(eveningUrl).then(t=>eveningMap=t),siteScans(),courtScans()
  ] as const
  let completed=0
  // Budget the final quarter for shader compilation, navigation and the
  // first rendered frame. This is stage progress, not downloaded bytes.
  const results=await Promise.allSettled(loads.map(async task=>{
   const value=await task
   onProgress(loading,2+Math.round(63*++completed/loads.length))
   return value
  }))
  for(const result of results)if(result.status==='rejected')throw result.reason
  const [room,stand,body,shore,env,sky,water,clearSky,worn,passage,arrival,gardens,fittings,grain,detail,palms,tower,yard,terrain,,,plainAssets,paving,actors,passengers,sail,scientist,,scans,tiles]=await Promise.all(loads)
  bench=stand;institute=body;lampEnv=env;skyMap=sky;sea=water
  if(signal.aborted){dispose();return null}
  env.mapping=T.EquirectangularReflectionMapping;sky.mapping=T.EquirectangularReflectionMapping
  clearSky.mapping=T.EquirectangularReflectionMapping
  if(eveningMap)eveningMap.mapping=T.EquirectangularReflectionMapping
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
  body.add(worn)
  worn.name='shore wave-worn apron'
  removeOldSlipCover(body)
  removeCircularFoundation(body)
  // The inferred building of the early versions gives way to the surveyed one; its yard and slipway stay.
  for(const part of [...body.children])if(/^(Main_laboratory|Stair_core|Octagonal_tower|Raised_letters)/.test(part.name))part.removeFromParent()
  const former=body.getObjectByName('Shore_palms')??body.getObjectByName('Shore palms')
  if(former)former.visible=false
  const layers=[inspectMaterials(body,gust,water.maps,scans),coastMaterials(shore,water.maps,scans)] as const
  const loadedLayers=await Promise.allSettled(layers)
  for(const layer of loadedLayers)if(layer.status==='rejected')throw layer.reason
  if(signal.aborted){dispose();return null}
  const preparing='Подготавливаем освещение и материалы…'
  onProgress(preparing,75)
  const campus=new T.Group();campus.add(body,detail);cutPassageDaylight(campus);trimPassageHeads(passage);tower.scale.set(.76,1,.76);tower.rotation.y=-Math.PI/18;tower.position.copy(new T.Vector3(-4,0,1).multiply(tower.scale).applyEuler(tower.rotation)).add(towerAxis);campus.add(tower,passage,arrival,gardens);institute=campus;scene.add(campus)
  // Map X increases west and map Z north. Local coordinates keep the approved workshop camera.
  installStrandSurface(terrain,water.maps,water.water.material.uniforms.time)
  crab=shoreCrab(water.maps.capping,water.maps.rockNormal,gust,fieldRain,compact)
  scene.add(crab.group)
  pool=rockPool(water,compact)
  waders=shorebirds(walkGround,compact,water.maps.terrainDepth)
  const path=concreteWalk(paving,fieldRain),platform=lookout(paving,fieldRain)
  fieldCamp=fieldShade(sail,walkGround,gust,fieldRain)
  lilies=seaDaffodils(walkGround,gust,fieldRain);scene.add(lilies.group)
  surveyor=fieldObserver(scientist,walkGround)
  scene.add(fieldCamp.group,surveyor.group)
  const perimeter=excavationFence(walkGround)
  scene.add(waders.group,path,platform,perimeter)
  const land=terrain.getObjectByName('Shikmona land') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
  installFieldGround(land.material,plainAssets,fieldRain)
  passage.add(passageRubble(walkGround,water.maps))
  trimSlipPath(terrain)
  moveTraffic=coastalTraffic(terrain,groundHeight,cam,fieldRain,yard,paving.slab)
  terrain.add(yard)
  terrain.rotation.y=T.MathUtils.degToRad(38)
  terrain.position.copy(V(-9,0,-6).applyAxisAngle(up,terrain.rotation.y))
  launch=coastalLaunch();scene.add(anchorage(water.maps.shoreTime,water.maps.shoreDay,water.nm),launch.group);jetty(cabin)
  scene.updateMatrixWorld(true)
  // Follow the new circular walk beyond the old southern boundary
  // without admitting the visitor into unmodelled water or backlots.
  nav=new WalkSurface((x,z)=>(z< -150&&x< -58||x>42&&z> -111||x>54&&(z> -146||z< -168)||insideFence(x,z,-.1)||thicketDepth(x,z)>.8)?-6:walkGround(x,z),
   {minX:-168,maxX:58,minZ:-187,maxZ:40})
  crab.index(nav)
  nav.addObject(path);nav.addObject(platform);nav.addObject(perimeter);fieldCamp.index(nav);surveyor.index(nav)
  nav.addObject(campus);nav.addObject(yard);nav.addObject(palms)
  indexStones(nav)
  grain.wrapS=grain.wrapT=T.RepeatWrapping
  const dock=placeDock(fittings,grain,walkGround)
  scene.add(dock.group);dock.index(nav)
  walker=new Body(nav,event=>{
   if(event.kind==='land')rig.land(event.strength)
   footfall(underfoot(),event.kind,event.strength)
  })
  rainFilm=shelter(campus,yard,terrain,palms)
  bindGlazing(campus,rainFilm,gust)
  wetSurface=await wetCourt(scene,campus,yard,terrain,water.water,matchMedia('(pointer: coarse)').matches,tiles)
  campus.add(groundFall(campus,yard))
  scene.updateMatrixWorld(true)
  const mapShade=land.userData.shade as {plant(x:number,z:number,w:number,v:number,weight:number):void}
  const shadeAt={plant(x:number,z:number,w:number,v:number,weight:number){const p=V(x,0,z).applyAxisAngle(up,T.MathUtils.degToRad(-38));mapShade.plant(p.x+9,p.z+6,w,v,weight)}}
  // Ground the four weights and two narrow poles where the contact
  // pass cannot see behind the fabric.
  for(const [x,z,w] of [[2.29,2.96,.37],[2.29,-2.95,.37],[-2.46,2.96,.38],[-2.46,-2.95,.38],[.86,1.32,.18],[.86,-1.32,.18]]){
   const at=fieldCamp.group.localToWorld(V(x,0,z));shadeAt.plant(at.x,at.z,w,w,.87)
  }
  dig=excavation(walkGround,shadeAt,water.maps.capping,water.maps.rockNormal,fieldRain,compact,plainAssets.model)
  southern=southLedge(plainAssets.model,walkGround,shadeAt,fieldRain,compact)
  scene.add(dig.group,southern.group)
  plains=coastField(gl,plainAssets,land,[campus,yard,dock.group,path,platform,fieldCamp.group],nav,walkGround,coastHabitat(),treeSites,shadeAt,gust)
  ;(land.material.userData.rootContact as T.Texture).needsUpdate=true
  scene.add(plains.group)
  people=visitors(actors,walkGround);scene.add(people.group)
  sunMap.actors([people.group,surveyor.group])
  yacht=sloop(passengers,compact);scene.add(yacht.group)
  cycling=coastalCycle(passengers[1],terrain,groundHeight,fieldRain,paving.slab,plainAssets.model,yard)
  waiting=waitingPassengers(passengers,terrain,groundHeight)
  moveTrain=coastalRail(terrain)
  trafficAudio=transportSound(terrain)
  cacheMirror(water.water,walkGround)
  detailLevel=shoreDetail(shore,terrain,gardens)
  if(!new URLSearchParams(location.search).has('nocells'))cells=sceneCells(scene)
  sunMap.refresh();shadowPending=true
  if(signal.aborted){dispose();return null}
  observer=new ResizeObserver(resize);observer.observe(root);visibility=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting});visibility.observe(root)
  const entry=initial();day=entry.day;sunset=!!entry.sunset;resize();switchTo(entry.mode,false,entry.spot,entry.resume,entry.observe)
  onProgress(preparing,87)
  await warmHarbor(gl,scene,cam,!cameraFinish,signal,studio)
  if(signal.aborted){dispose();return null}
  // The visitor can change the poster while shader linking is pending.
  // Re-read all dimensions, including walk vs observation at the same site.
  const current=initial()
  if(current.mode!==entry.mode||current.spot!==entry.spot||current.resume!==entry.resume||
      current.day!==entry.day||current.sunset!==entry.sunset||current.observe!==entry.observe){
   day=current.day;sunset=!!current.sunset
   switchTo(current.mode,false,current.spot,current.resume,current.observe)
  }
  paint()
  onProgress(preparing,100)
  // Measuring tools (scripts/recon) read the assembled scene from the development server only.
  if(import.meta.env.DEV)(globalThis as unknown as {shikmona:unknown}).shikmona={T,scene,cam,gl,campus,yard,draw}
  // Diagnostic builds only (VITE_PROBE=1). Removed from normal bundles.
  if(import.meta.env.VITE_PROBE)Object.assign(globalThis,{shikmonaProbe:{T,gl,scene,cam,sun,hemisphere,water:sea?.water,cameraFinish,cells,draw,paint,walkGround,reflectedOnly,
   place(x:number,z:number,aim:Point,height=3){const eye=nav!.position(x,z,height-EYE_HEIGHT)??nav!.spawn(x,z,walkGround(x,z),3);if(!eye)return false;walker!.place(eye);rig.reset();({yaw,pitch}=orientation(eye,V(...aim)));visitorLook();return eye.toArray()}}})
  root.dataset.ready='true';raf=requestAnimationFrame(animate)
  signal.addEventListener('abort',dispose,{once:true})
  return {switchTo,focusAt,walkTo,observeAt,resumeWalk,holdMove,holdStick,jump,captureLook,walkPassage,passageStop,captureView,daylight(value:boolean,golden=false){day=value;sunset=value&&golden;lighting();if(mode==='orbit')workshopSound(shoreSound());draw()},benchFocus,lightBench,zoom,weather(value:boolean){weather=value;draw()},shaft(value:boolean){spin=value},dispose}
 }catch(err){dispose();throw err}
}
