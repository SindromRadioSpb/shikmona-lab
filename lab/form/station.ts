import {installWorkshop,lessonRoom} from '../tide/workshop'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {brushed,granite,ruby} from '../planes/finishes'
import {graniteBed,grip,machined,rule} from './appearance'
import {barrelDial,carriagePlate,consolePanel,degreeNumbers,profilePlate,profilerFace,settingLabel,stopLabel} from './markings'
import {floorContact,paintHousing,pedestal,powder,studio} from './studio'
import {batchCastings,groundBar,groundCylinder,slope,upperCover,weldLatheSeam} from './fabrication'
import {barrel,levels,radius,value,type State} from './physics'
import {ballCenter,mag,linearBall,radialBall,type Travel} from './motion'

const Y=new T.Vector3(0,1,0)
const rad=(a:number)=>a*Math.PI/180
type V=[number,number,number]
export async function instrument(root:HTMLElement,initial:State){
 const straight=initial.id==='straightness'
 const view=document.createElement('canvas')
 const context=view.getContext('webgl2',{antialias:true,alpha:true})
 if(!context)throw Error('WebGL 2 недоступен')
 const renderer=new T.WebGLRenderer({canvas:view,context,antialias:true,alpha:true})
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.7))
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.84
 renderer.shadowMap.autoUpdate=false
 view.tabIndex=0;view.setAttribute('aria-label','Стенд в 3D. Стрелки поворачивают камеру, плюс и минус меняют масштаб.')
 root.replaceChildren(view)
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(30,1,.8,4800)
 const orbit=new OrbitControls(camera,view)
 orbit.enablePan=false;orbit.minDistance=52;orbit.maxDistance=2950
 orbit.maxPolarAngle=Math.PI*.54;orbit.minPolarAngle=.02
 const room=studio(renderer)
 scene.environment=room.texture;scene.environmentIntensity=.85
 const sun=new T.DirectionalLight(0xfff5e9,1.48)
 sun.castShadow=true;sun.position.set(-300,630,365)
 sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=straight?.056:.23
 sun.shadow.radius=5;sun.shadow.bias=-.000045
 const span=straight?130:463
 Object.assign(sun.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:1,far:1800})
 sun.shadow.camera.updateProjectionMatrix()
 const rim=new T.DirectionalLight(0xd5edff,.64)
 rim.position.set(4,1,-4)
 scene.add(sun,rim)
 const paint=(color:number,metalness=.12,roughness=.42)=>new T.MeshStandardMaterial({color,metalness,roughness})
 const steel=paint(0xd9d8d7,.94,.22),silver=paint(0xb9bcc0,.81,.36),nickel=paint(0xebe8e1,.97,.14)
 const shell=paint(0xccc9c5,.06,.48),black=paint(0x1c1d22,.24,.40),rubber=paint(0x101014,.04,.69)
 const orange=paint(0xe26417,.18)
 const cast=paint(0x28292e,.45,.35)
 // A painted track has no radial thickness and must not intersect the stylus.
 const track=new T.MeshStandardMaterial({color:0x006858,roughness:.68,metalness:.03,envMapIntensity:.4,
  polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})
 const solids=[steel,silver,nickel,shell,black,rubber,orange,cast]
 const mats=new Set<T.Material>([...solids,track])
 const grain=brushed(),enamel=powder()
 const textures:T.Texture[]=[grain,enamel]
 function add(parent:T.Object3D,g:T.BufferGeometry,m:T.Material,x:number,y:number,z:number){
  const obj=new T.Mesh(g,m);obj.position.set(x,y,z)
  obj.castShadow=true;obj.receiveShadow=true;parent.add(obj);mats.add(m);return obj
 }
 const group=(node:T.Object3D=scene)=>{const obj=new T.Group();node.add(obj);return obj}
 function box(o:T.Object3D,m:T.Material,w:number,h:number,l:number,x:number,y:number,z:number,bevel=0){
  const g=bevel?new RoundedBoxGeometry(w,h,l,2,bevel):new T.BoxGeometry(w,h,l)
  if(m===shell){
   const p=g.getAttribute('position'),uv=g.getAttribute('uv')
   const tile=straight?39:118
   for(const face of g.groups){
    const side=face.materialIndex!
    for(let i=face.start;i<face.start+face.count;i++){
     uv.setXY(i,(side<2?p.getZ(i):p.getX(i))/tile,(side===2||side===3?p.getZ(i):p.getY(i))/tile)
    }
   }
  }
  return add(o,g,m,x,y,z)
 }
 function drum(o:T.Object3D,m:T.Material,r:number,h:number,x:number,y:number,z:number,top=r){
  return add(o,new T.CylinderGeometry(top,r,h,r>24?100:32),m,x,y,z)
 }
 function ring(o:T.Object3D,m:T.Material,r:number,y:number,size:number){
  const item=add(o,new T.TorusGeometry(r,size,8,112),m,0,y,0);item.rotation.x=Math.PI/2;return item
 }
 function turned(o:T.Object3D,m:T.Material,profile:number[][],x=0,z=0,segments=64){
  const section=profile.map(([r,y])=>new T.Vector2(r,y))
  return add(o,new T.LatheGeometry(section,segments),m,x,0,z)
 }
 function decal(o:T.Object3D,map:T.Texture,w:number,h:number,at:V,pitch=0,cutout=false){
  textures.push(map)
  const m=new T.MeshStandardMaterial({map,metalness:.08,roughness:.52,transparent:cutout,depthWrite:!cutout,
   polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
  const mesh=add(o,new T.PlaneGeometry(w,h),m,...at)
  mesh.rotation.x=pitch;mesh.castShadow=false
  return mesh
 }
 function bolt(o:T.Object3D,x:number,y:number,z:number,r:number){
  drum(o,rubber,r*1.12,.23*r,x,y,z).rotation.x=Math.PI/2
  drum(o,steel,r,.31*r,x,y,z+.09*r).rotation.x=Math.PI/2
  add(o,new T.CylinderGeometry(.51*r,.51*r,.14*r,6),black,x,y,z+.21*r).rotation.x=Math.PI/2
 }
 function scale(o:T.Object3D,w:number,h:number,at:V,offset:number,step:number,vertical=false,reverse=false){
  const map=rule(vertical?h:w,vertical?w:h,offset,step,vertical,reverse)
  decal(o,map,w,h,at)
 }
 function knobs(o:T.Object3D,x:number,y:number,z:number,r:number,screw=false){
  // The positive axis points towards the operator. The ferrule seats
  // inside the support, the grip ends in a chamfered face with a recess.
  drum(o,screw?black:silver,r*.92,r*.54,x,y,z).rotation.x=Math.PI/2
  add(o,grip(r,r*.60),screw?silver:black,x,y,z+.53*r).rotation.x=Math.PI/2
  const profile=[[1,.82],[.99,.89],[.91,.98],[.83,1],[.35,1],[.30,.96],[.29,.87]]
  const cap=new T.LatheGeometry(profile.map(([a,b])=>new T.Vector2(a*r,b*r)),48)
  add(o,cap,screw?steel:cast,x,y,z).rotation.x=Math.PI/2
  const socket=new T.CylinderGeometry(.30*r,.30*r,.08*r,6)
  add(o,socket,screw?cast:rubber,x,y,z+.86*r).rotation.x=Math.PI/2
 }
 const baseFrame=group(),body=group(),piece=group(body),holder=group(),probe=group(holder)
 paintHousing(shell,enamel,straight,holder.position)
 const centre=new T.Vector3(),baseRadius=new T.Vector2()
 const part=machined(straight?'profile':'cylinder',grain,centre,piece.position)
 const gem=add(probe,new T.SphereGeometry(straight?linearBall:radialBall,48,32),ruby(),0,0,0)
 gem.rotation.x=-Math.PI/2
 const supports:{stem:T.Mesh,pad:T.Mesh}[]=[]
 let stylus:T.Group|undefined
 const floor=add(scene,new T.PlaneGeometry(2400,2000),floorContact(straight),0,straight?-30:-253,0)
 floor.rotation.x=-Math.PI/2;floor.castShadow=false
 let specimen:T.Mesh,guide:T.Mesh
 const contact=new T.MeshBasicMaterial({color:0xf68834});mats.add(contact)
 if(straight){
  const frame=baseFrame
  box(frame,cast,184,17,98,0,-14.5,0,3)
  box(frame,rubber,183,1.5,96,0,-6,0,.54)
  box(frame,silver,183,.58,96.5,0,-5.72,0,.21)
  const stone=granite();textures.push(stone)
  const bed=box(frame,graniteBed(stone),185,5,97,0,-3,0,1.2)
  const pos=bed.geometry.getAttribute('position'),uv=bed.geometry.getAttribute('uv')
  for(const face of bed.geometry.groups){
   const side=face.materialIndex!
   for(let i=face.start;i<face.start+face.count;i++){
    uv.setXY(i,(side<2?pos.getZ(i):pos.getX(i))/69,(side===2||side===3?pos.getZ(i):pos.getY(i))/69)
   }
  }
  box(frame,black,49,10,.74,-58,-14,49,.34)
  decal(frame,profilePlate(),47,9,[-58,-14,49.44])
  for(const x of [-81,-35])bolt(frame,x,-14,49.55,.72)
  for(const x of [-72,72])for(const z of [-29,29]){
   drum(frame,rubber,8,3,x,-28.5,z)
   drum(frame,silver,7.8,1,x,-26.5,z,7.15)
   drum(frame,black,4.6,4,x,-24.5,z)
  }
  for(const x of [-45,45]){
   drum(frame,black,7,3,x,1,0)
   drum(frame,steel,5.8,.5,x,2.62,0)
   supports.push({stem:drum(scene,nickel,3,1,x,5,0),pad:drum(scene,silver,4,1.4,x,6.3,0)})
  }
  for(const x of [-79,79]){
   box(frame,shell,16,79,22,x,42,-28,1.6)
   box(frame,black,25,2,32,x,.5,-28,.7)
   box(frame,cast,24,3,31,x,3,-28,.88)
   box(frame,silver,19,1.5,24,x,5,-28,.5)
   box(frame,cast,21,.85,24,x,82.4,-28,.36)
   box(frame,silver,21,2.5,25,x,83.98,-28,.55)
   for(const dx of [-6.8,6.8])for(const z of [-20,-36]){
    drum(frame,steel,1.44,.44,x+dx,85.18,z)
    add(frame,new T.CylinderGeometry(.75,.75,.28,6),black,x+dx,85.39,z)
   }
   box(frame,cast,9,61,1,x,35.7,-17,.4)
   box(frame,nickel,4.5,61,1,x,35.7,-16.4,.25)
   for(const y of [9,35,61])bolt(frame,x,y,-15.83,1.28)
   for(const dx of [-6.2,6.2])box(frame,silver,.41,60.1,.32,x+dx,36,-17,.1)
  }
  box(frame,shell,180,16,21,0,74,-23,2)
  box(frame,cast,177,12,3,0,74,-12,.5)
  box(frame,nickel,176,2,2,0,76,-9.8,.24)
  box(frame,silver,176,.82,1,0,68.6,-10.22,.17)
  scale(frame,160,6,[0,72,-10.4],-30,1)
  for(const x of [-84,84])bolt(frame,x,71.96,-10.4,1.55)
  box(holder,black,32,24,31,0,74,-7,2)
  box(holder,cast,33,5,32,0,84,-7,1.3)
  box(holder,silver,27,1.14,26,0,86.6,-7,.55)
  box(holder,rubber,31.6,21.7,1.1,0,74,7.8,.5)
  box(holder,shell,31,21,9,0,74,11.8,1.5)
  box(holder,black,26.5,13.4,.89,0,75,16.28,.37)
  decal(holder,profilerFace(),26,12.5,[0,75,16.78])
  for(const x of [-11.7,11.7])bolt(holder,x,66.3,16.31,.91)
  drum(holder,cast,8,3,0,61.48,0)
  drum(holder,nickel,6.8,.7,0,59.88,0)
  drum(holder,black,6.5,1.6,0,58.8,0)
  drum(holder,silver,6,15,0,51.5,0)
  ring(holder,steel,6,56.8,.18)
  ring(holder,cast,6,47.1,.18)
  add(holder,grip(6.45,3.4),cast,0,45.15,0)
  drum(holder,nickel,6.2,.95,0,43,0)
  drum(holder,steel,4.6,1.4,0,41.85,0,6.2)
  drum(holder,black,4.6,3,0,40,0)
  drum(holder,nickel,3.7,.45,0,38.4,0)
  drum(holder,cast,2.13,1.25,0,37.6,0,3.2)
  drum(holder,steel,1.63,.55,0,36.95,0)
  // A short screened lead and two glands move with the scanning head.
  drum(holder,cast,1.62,2.7,6.35,52,0).rotation.z=Math.PI/2
  drum(holder,nickel,1.38,.83,7.9,52,0).rotation.z=Math.PI/2
  drum(holder,rubber,1.08,1.81,8.97,52,0).rotation.z=Math.PI/2
  drum(holder,cast,1.52,2.3,11.2,61.24,0)
  drum(holder,steel,1.31,.6,11.2,60.08,0)
  drum(holder,rubber,.99,1.6,11.2,59.15,0)
  const lead=new T.CubicBezierCurve3(new T.Vector3(9.4,52,0),new T.Vector3(14.6,52,.5),
   new T.Vector3(11.2,55,-.18),new T.Vector3(11.2,58.6,0))
  add(holder,new T.TubeGeometry(lead,32,.64,10),black,0,0,0)
  drum(probe,nickel,.77,17,0,9,0)
  drum(probe,cast,1.07,.65,0,2.58,0)
  drum(probe,steel,.97,.7,0,1.91,0,1.06)
  drum(probe,steel,.89,.38,0,3.1,0)
  piece.position.y=7
  specimen=add(piece,groundBar(),part,0,10,0)
  guide=add(piece,new T.PlaneGeometry(100,1.45,100).rotateX(-Math.PI/2),track,0,20,0)
  for(const z of [-13,13])box(piece,silver,100,.7,.6,0,1,z)
 }else{
  // The work surface is Y=0. The front and side elevations put the
  // pedestal at -52, the lower edge 181 below that, then 20 mm of feet.
  // The top of the column is thus 636-253 = 383 above the table.
  const frame=baseFrame
  box(frame,black,436,54,348,109,-206,65,7)
  box(frame,black,450,29,360,109,-166,65,8)
  box(frame,rubber,447,2,357,109,-151.7,65,.8)
  for(const x of [-91,309])for(const z of [-70,200]){
   drum(frame,rubber,15,5,x,-250.5,z)
   drum(frame,silver,14,3,x,-246.5,z,12)
   drum(frame,cast,7,13,x,-239,z)
   drum(frame,nickel,10,2,x,-235,z)
  }
  // Lower grille. Repeated molded ribs use one instanced draw call.
  const vents=new T.InstancedMesh(new RoundedBoxGeometry(2.15,47,1.7,1,.68),cast,202)
  const pose=new T.Matrix4()
  for(let i=0;i<101;i++){
   for(let j=0;j<2;j++)vents.setMatrixAt(2*i+j,pose.makeTranslation(-96+i*4.10,-207,65+(j?174:-174)))
  }
  frame.add(vents);vents.receiveShadow=true
  box(frame,cast,104,21,4,-23,-168,245,1.9)
  box(frame,rubber,99,17,2,-23,-168,247,1)
  box(frame,black,96,12,1.3,-23,-169,248,.55)
  box(frame,rubber,90,5,1,-23,-169,249,.42)
  box(frame,silver,87,.64,.7,-23,-171.4,249.5,.18)
  bolt(frame,-71,-159,245.2,1.8)
  add(frame,upperCover(),shell,0,0,0)
  const consoleBody=group(frame)
  consoleBody.position.set(214,-90-(127-8)*slope,127)
  consoleBody.rotation.x=Math.atan(slope)
  box(consoleBody,rubber,171,2,202,0,-.17,0,.9)
  decal(consoleBody,consolePanel(),170,200,[0,.88,0],-Math.PI/2)
  // A recessed display and jog wheel. Legends belong to the inclined deck.
  const lens=paint(0xa4b5c4,.16,.15)
  lens.transparent=true;lens.opacity=.17;lens.depthWrite=false
  box(consoleBody,lens,128,.38,66,0,1.22,-45.3,.18).castShadow=false
  drum(consoleBody,rubber,23,2.7,30,1.9,56)
  add(consoleBody,grip(20.2,10),black,30,8.1,56)
  turned(consoleBody,cast,[[20.2,13],[20.2,13.7],[19.5,15],[18,15.7],[0,15.7]],30,56)
  drum(consoleBody,black,16,1,30,15.6,56)
  box(consoleBody,silver,1,.35,4,30,16.23,42,.15)
  const panelRibs=new T.InstancedMesh(new RoundedBoxGeometry(1.6,1.7,15,1,.6),shell,46)
  for(let i=0;i<46;i++)panelRibs.setMatrixAt(i,pose.makeTranslation(-85+i*3.78,0,108.5))
  consoleBody.add(panelRibs)
  // Stepped taper of the stationary plinth and bearing race.
  const plinth=pedestal()
  turned(frame,plinth,[[96,-104],[96,-93],[95,-90],[83,-55],[82,-53],[80,-52],[0,-52]],0,0,120)
  decal(frame,stopLabel(),25,25,[0,-70,89.5],-.33,true)
  turned(frame,nickel,[[69,-52],[70,-51],[70,-44],[69,-43],[0,-43]],0,0,120)
  drum(frame,black,68,3,0,-42,0)
  ring(frame,black,70,-51,.65)
  turned(body,black,[[0,-41],[69,-41],[72,-40],[74,-36],[76,-11],[75,-8],[0,-8]],0,0,100)
  ring(body,rubber,73,-38,.8);ring(body,cast,75.6,-12,.68)
  const scaleInsert=settingLabel()
  for(let i=0;i<4;i++){
   const knob=group(body);knob.rotation.y=i*Math.PI/2+.68
   box(knob,black,40,22,35,0,-20,87,4)
   box(knob,cast,43,7,31,0,-7.5,90,2)
   box(knob,black,42,3,29,0,-4,90,1)
   box(knob,steel,25,1,13,0,-2.35,92,.44)
   decal(knob,scaleInsert,24,11,[0,-1.79,92],-Math.PI/2)
   drum(knob,black,15.5,15,0,-23,104).rotation.x=Math.PI/2
   drum(knob,cast,14.2,4.6,0,-23,112).rotation.x=Math.PI/2
   drum(knob,silver,13.4,7,0,-23,116).rotation.x=Math.PI/2
   drum(knob,silver,14.6,8,0,-23,123,14.1).rotation.x=Math.PI/2
   drum(knob,silver,13.9,7,0,-23,130).rotation.x=Math.PI/2
   knobs(knob,0,-23,130,14.3,true)
   drum(knob,steel,4,4,0,-23,145.4,3.2).rotation.x=Math.PI/2
   for(const x of [-15.6,15.6])bolt(knob,x,-18,104,2)
  }
  // Ground steel face with a true beveled rim and four countersunk fixings.
  const disk=machined('table',grain,centre,piece.position,baseRadius)
  turned(body,disk,[[0,-8.3],[73.7,-8.3],[74.9,-7.3],[75,-7.1],[75,-.78],[74.85,-.54],[74.31,-.1],[74,0],[0,0]],0,0,168)
  ring(body,nickel,74.7,-7.52,.22)
  decal(body,degreeNumbers(),150,150,[0,.012,0],-Math.PI/2,true)
  for(let i=0;i<4;i++){
   const hub=group(body);hub.rotation.y=i*Math.PI/2+.68
   drum(hub,black,2.5,.15,0,.015,54)
   drum(hub,steel,2.17,.22,0,.035,54,2.05)
   add(hub,new T.CylinderGeometry(1.17,1.17,.09,6),cast,0,.14,54)
  }

  // Extruded column, linear guide and return rod, all stationary.
  box(frame,cast,60,6,102,274,-88,-61,2.3)
  box(frame,silver,54,463,92,274,144,-61,4)
  box(frame,black,32,458,2,274,144,-14.4,.8)
  box(frame,orange,4,460,2,291,144,-14.4,.4)
  box(frame,orange,28,16,2,275,367,-14.2,.4)
  for(const x of [252,296]){
   box(frame,steel,4.3,461,2,x,144,-15,.82)
   box(frame,nickel,1,462,1.7,x+1.7,144,-14.8,.35)
  }
  for(const x of [247,301])for(const z of [-73,-66,-27])box(frame,cast,1,455,1,x,145,z,.33)
  box(frame,black,55,9,93,274,378.5,-61,3)
  box(frame,steel,7,455,9,340,139,-61,.9)
  for(const y of [-74,364]){
   box(frame,silver,42,10,13,320,y,-61,1)
   box(frame,cast,10,15,16,340,y,-61,1.4)
   bolt(frame,340,y,-52.6,2.2)
  }
  // Z zero coincides with the top cursor when the ball is at table height.
  scale(frame,29,440,[274,139,-13.26],-149,5,true)
  // The full cross slide clears the rotary table at the 10 mm belt.
  box(holder,black,302,33,24,256,10,0,1.9)
  for(const h of [26,-6])box(holder,steel,302,4,25,256,h,0,.8)
  scale(holder,286,23,[256,10,12.14],139,5,false,true)
  box(holder,black,4,36,25,407,10,0,.9)
  box(holder,cast,104,104,128,282,14,-37,7)
  box(holder,shell,106,108,119,282,14,-24,8)
  box(holder,shell,105,105,14,282,14,31,5)
  decal(holder,carriagePlate(),90,20,[281,14,38.09])
  knobs(holder,308,45,43,19.5);knobs(holder,308,-17,43,19.5)
  for(const y of [45,-17])drum(holder,black,7,2,308,y,62.4).rotation.x=Math.PI/2
  box(holder,cast,4,42,44,229,10,0,1.4)
  box(holder,silver,1.2,1,13,226.9,10,10,.25)
  box(holder,orange,.76,11,.6,227,10,22.14,.16)
  box(holder,orange,12,.76,2,274,68,-12,.2)
  // The detector is isolated from the upright by a long offset bracket.
  box(holder,black,18,119,22,104,53,0,1.6)
  box(holder,cast,18.6,25,22.6,104,10,0,1.7)
  box(holder,black,73,20,23,77,107,0,2.4)
  box(holder,cast,62,2.3,19,79,116,0,.62)
  knobs(holder,104,10,13,10)
  knobs(holder,70,107,13.2,10)
  for(const y of [30,87])bolt(holder,104,y,11.1,2.1)
  const detector=group(holder);detector.position.x=48
  turned(detector,black,[[0,57],[10,57],[11.6,58.1],[11.7,59],[11.7,151],[11.4,153],[0,153]])
  drum(detector,cast,13.8,19,0,107,0)
  drum(detector,nickel,12.2,3,0,118,0)
  drum(detector,black,12.76,27,0,133.6,0)
  drum(detector,cast,13.1,10.3,0,142.1,0)
  const dial=barrelDial();textures.push(dial)
  add(detector,new T.CylinderGeometry(13.16,13.16,8.3,96,1,true),new T.MeshStandardMaterial({
   map:dial,alphaTest:.4,roughness:.44
  }),0,141.9,0).castShadow=false
  box(detector,orange,.65,3.1,.4,0,136.3,12.79,.12)
  add(detector,grip(13.76,3.3),cast,0,149,0)
  drum(detector,steel,12.7,1.4,0,151.2,0)
  drum(detector,black,12.5,1.4,0,152.4,0,11.3)
  ring(detector,cast,11.67,62,.34)
  ring(detector,nickel,10.8,57.9,.68)
  drum(detector,cast,8,5.1,0,55.3,0)
  drum(detector,steel,5.4,4,0,51,0,7.8)
  drum(detector,black,3.6,3.5,0,48.6,0)
  drum(detector,nickel,2.8,1.4,0,46.4,0)
  for(const x of [-6.1,6.1])bolt(detector,x,55,5.3,1.25)
  // Spring guard spans the pivot, leaving the full swing of the stylus free.
  for(const side of [-1,1]){
   const guard=new T.CubicBezierCurve3(new T.Vector3(-6.1,55,5.5*side),new T.Vector3(-9.4,48,7.6*side),
    new T.Vector3(9.4,48,7.6*side),new T.Vector3(6.1,55,5.5*side))
   add(detector,new T.TubeGeometry(guard,36,.36,8),nickel,0,0,0)
  }
  // Two strain reliefs keep each end coaxial with its ferrule. Tangent
  // Beziers give the cable slack in depth without an abrupt bend at the apex.
  const cable=paint(0x242328,.1,.46)
  for(const [x,y,z] of [[48,153,0],[105,117,-4]]){
   drum(holder,cast,5,3,x,y+1.3,z)
   drum(holder,black,3.8,8,x,y+6,z,2.7)
   for(let i=0;i<3;i++)drum(holder,cable,3.9-i*.21,.95,x,y+3.7+i*1.65,z)
  }
  const wire=new T.CurvePath<T.Vector3>()
  const p=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
  wire.add(new T.CubicBezierCurve3(p(48,162,0),p(48,188,0),p(61,204,-4),p(76,204,-6)))
  wire.add(new T.CubicBezierCurve3(p(76,204,-6),p(91,204,-8),p(109,185,-9),p(106,149,-5)))
  wire.add(new T.CubicBezierCurve3(p(106,149,-5),p(105,137,-3.67),p(105,134,-4),p(105,125,-4)))
  add(holder,new T.TubeGeometry(wire,84,1.84,12),cable,0,0,0)
  stylus=group(holder)
  drum(stylus,steel,.94,.98,0,.51,0)
  drum(stylus,black,1.13,.13,0,.924,0)
  drum(stylus,nickel,1.17,.026,0,.065,0,1.06)
  drum(stylus,cast,1.19,.022,0,.089,0)
  drum(stylus,nickel,1.13,.032,0,.829,0)
  specimen=add(piece,groundCylinder(),part,0,50,0)
  guide=add(piece,new T.CylinderGeometry(25,25,2,144,2,true),track,0,50,0)
  box(piece,contact,15,.055,1.1,14,100.01,0)
 }
 batchCastings(baseFrame,solids)
 batchCastings(body,solids,[piece])
 batchCastings(holder,solids,stylus?[probe,stylus]:[probe])
 guide.castShadow=false
 const base=(mesh:T.Mesh)=>(mesh.geometry.getAttribute('position') as T.BufferAttribute).clone()
 const initialVertices=base(specimen),initialGuide=base(guide)
 function deform(s:State,mesh:T.Mesh,origin:T.BufferAttribute){
  const pos=mesh.geometry.getAttribute('position')
  for(let i=0;i<pos.count;i++){
   const x=origin.getX(i),y=origin.getY(i),z=origin.getZ(i)
   if(straight){
    const dy=(value(s.id,s.params,x+50,1)-20000)*mag
    pos.setXYZ(i,x,y+(mesh===guide||y>0?dy:0),z)
   }else{
    const v=s.id==='roundness'?value(s.id,s.params,Math.atan2(z,x)*180/Math.PI,1):
     barrel(s.params,T.MathUtils.clamp((y+(mesh===guide?levels[s.station]-50:0))/40,-1,1))
    const k=1+(v-radius)*mag/25
    pos.setXYZ(i,x*k,y,z*k)
   }
  }
  pos.needsUpdate=true;mesh.geometry.computeVertexNormals();mesh.geometry.computeBoundingSphere()
  if(mesh.geometry instanceof T.LatheGeometry)weldLatheSeam(mesh.geometry)
 }
 let signature='',prior:State['view']|undefined,disposed=false
 function draw(){
  if(disposed||!view.isConnected)return
  // At the full-machine working distance the near plane must move away from
  // the lens, or thin dial inserts compete for the same depth sample.
  const near=T.MathUtils.clamp(camera.position.distanceTo(orbit.target)*.012,.8,24)
  if(Math.abs(camera.near-near)>.01){camera.near=near;camera.updateProjectionMatrix()}
  renderer.render(scene,camera)
 }
 function aim(detail:boolean,contact=false){
  if(contact){
   orbit.minDistance=9;camera.fov=28;camera.updateProjectionMatrix()
   orbit.target.copy(centre)
   const arm=straight?new T.Vector3(.26,.35,1):new T.Vector3(.48,.23,1)
   const dist=Math.max(14,23/camera.aspect)/(2*Math.tan(rad(14)))
   camera.position.copy(arm.normalize().multiplyScalar(dist).add(centre));orbit.update();draw();return
  }
  orbit.minDistance=52
  const target=straight?(detail?[0,36,0]:[0,27,-4]):detail?[32,55,0]:[107,46,55]
  const [w,h]=straight?(detail?[133,79]:[239,170]):detail?[176,163]:[588,744]
  // A slightly longer lens keeps the deck and column in proportion. On a
  // tall viewport the horizontal fit takes precedence over the vertical fit.
  camera.fov=detail?25:28
  camera.updateProjectionMatrix()
  const d=Math.max(h,w/camera.aspect)/(2*Math.tan(rad(camera.fov/2)))
  orbit.target.set(target[0],target[1],target[2])
  // In close-up view the camera is on the probe side of the contact plane.
  const dir=straight?new T.Vector3(.38,.41,1):new T.Vector3(detail?.47:.08,detail?.36:.125,1)
  camera.position.copy(dir.normalize().multiplyScalar(d).add(orbit.target));orbit.update();draw()
 }
 function update(s:State,travel?:Travel){
  const code=[s.params.amp,s.params.bias,s.station].join(',')
  if(signature!==code){
   if(!straight){
    const r=(a:number)=>radius/1000+(value(s.id,s.params,a,0)-radius)*mag
    baseRadius.set((r(0)+r(90))*.5,(r(0)-r(90))*.5)
   }
   deform(s,specimen,initialVertices);deform(s,guide,initialGuide);signature=code
  }
  const ball=ballCenter(s,travel)
  if(straight){
   const alpha=ball.tilt
   piece.rotation.z=alpha
   holder.position.x=ball.x
   probe.position.y=ball.y
   for(const {stem,pad} of supports){
    const x=stem.position.x,y=7+x*Math.tan(alpha)
    stem.scale.y=y-2.5-1.2
    stem.position.y=2.5+stem.scale.y/2
    pad.rotation.z=alpha
    pad.position.set(x+.7*Math.sin(alpha),y-.7*Math.cos(alpha),0)
   }
  }else{
   piece.position.x=ball.bias
   body.rotation.y=s.aligned?rad(s.at):0
   holder.position.y=ball.y
   guide.visible=!travel
   guide.position.y=levels[s.station]
   probe.position.set(ball.x,0,ball.z)
   const axis=new T.Vector3(48,47,0).sub(probe.position)
   stylus!.position.copy(probe.position)
   stylus!.scale.y=axis.length()
   stylus!.quaternion.setFromUnitVectors(Y,axis.normalize())
   gem.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),axis)
  }
  const previous=centre.clone()
  centre.copy(probe.position).add(holder.position)
  if(s.view==='contact'&&prior==='contact'){
   const delta=centre.clone().sub(previous);camera.position.add(delta);orbit.target.add(delta);orbit.update()
  }
  renderer.shadowMap.needsUpdate=true
  if(s.view!==prior&&s.view!=='section')aim(s.view==='detail',s.view==='contact')
  prior=s.view
  if(prior!=='section')draw()
 }
 const resize=()=>{
  const w=root.clientWidth,h=root.clientHeight
  if(!w||!h||disposed)return
  camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h)
  if(prior!=='section')aim(prior==='detail',prior==='contact')
 }
 orbit.addEventListener('change',draw)
 view.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-','='].includes(e.key))return
  e.preventDefault()
  const d=camera.position.clone().sub(orbit.target)
  if(e.key.startsWith('Arrow'))d.applyAxisAngle(['ArrowLeft','ArrowRight'].includes(e.key)?Y:new T.Vector3(1,0,0).applyQuaternion(camera.quaternion),['ArrowLeft','ArrowUp'].includes(e.key)?-.10:.10)
  else d.multiplyScalar(e.key==='-'?1.10:.89)
  camera.position.copy(d.add(orbit.target));orbit.update()
 }
 const observer=new ResizeObserver(resize);observer.observe(root)
 const releaseRoom=installWorkshop(scene,root,{renderer,subject:()=>orbit.target,zUp:false,table:straight?-30:-253,cameras:[camera],draw})
 prior=initial.view;update(initial);resize()
 return {update,redraw:draw,home:()=>aim(prior==='detail',prior==='contact'),dispose(){
  releaseRoom();disposed=true;observer.disconnect();orbit.removeEventListener('change',draw);orbit.dispose()
  scene.traverse(o=>{
   if(o instanceof T.Mesh)o.geometry.dispose()
   if(o instanceof T.InstancedMesh)o.dispose()
  })
  for(const material of mats)material.dispose()
  textures.forEach(t=>t.dispose());room.dispose();sun.shadow.dispose()
  view.onkeydown=null;view.remove();scene.clear();renderer.dispose();renderer.forceContextLoss()
 }}
}
