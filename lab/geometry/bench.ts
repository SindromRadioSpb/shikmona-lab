import {installWorkshop,lessonRoom} from '../tide/workshop'
import * as T from 'three'
import {machineFinish} from '../fundamentals/finishes'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {mapBox,shank,labLighting,granite as stoneTexture,brushed,ruby as jewel} from '../planes/finishes'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {location,isProfile,type Id,type P,type Config,type Result} from './model'
type XZ=[number,number]
/** Front outline. Depth-varying sections use the same vertex ordering. */
export function outline(id:Id,c:Config,y:number):XZ[]{
 const v=(y-20)/15
 const xz=(u:number,side=1):XZ=>{
  const [x,,z]=location(id,c,u,v,side).point
  return [x,z]
 }
 if(isProfile(id)){
  const arc=Array.from({length:91},(_,i)=>xz((i-45)/30))
  return [[-22,0],[-22,8],[arc[0][0],8],...arc,[arc[90][0],8],[22,8],[22,0]]
 }
 if(id==='angularity'){
  const f=xz(-4/3),g=xz(4/3)
  return [[f[0],0],f,xz(-1),xz(0),xz(1),g,[g[0],0]]
 }
 if(id==='perpendicularity'){
  return [[-20,0],[-20,40],xz(4/3),xz(1),xz(0),xz(-1),xz(-4/3)]
 }
 const l=xz(v,-1)[0],r=xz(v)[0]
 return [[-22,0],[-22,20],[l,20],[l,6],[r,6],[r,20],[22,20],[22,0]]
}
function billet(id:Id,c:Config){
 const positions:number[]=[],uv:number[]=[],colors:number[]=[],crown:number[]=[]
 const sections=[0,5,20,35,40].map(y=>({y,pts:outline(id,c,y)}))
 const emit=(s:number,k:number,level=1,onArc=false)=>{
  if(onArc)crown.push(positions.length/3)
  const {y,pts}=sections[s]
  const [x,z]=pts[k]
  positions.push(x,y,z)
  colors.push(level,level,level)
  uv.push((x+.46*y)/100,(z+.71*y)/12)
 }
 for(const s of [0,sections.length-1]){
  const poly=sections[s].pts.map(([x,z])=>new T.Vector2(x,z))
  for(const f of T.ShapeUtils.triangulateShape(poly,[]))for(const k of s?f.reverse():f)emit(s,k)
 }
 for(let s=1;s<sections.length;s++){
  const n=sections[s].pts.length
  for(let a=0;a<n;a++){
   const b=(a+1)%n
   const level=id==='symmetry'?(a===3?.26:a===2||a===4?.62:.9):1
   const onArc=isProfile(id)&&a>=3&&a<93
   emit(s-1,a,level,onArc);emit(s-1,b,level,onArc);emit(s,b,level,onArc)
   emit(s-1,a,level,onArc);emit(s,b,level,onArc);emit(s,a,level,onArc)
  }
 }
 const mesh=new T.BufferGeometry()
 mesh.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 mesh.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 mesh.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 mesh.computeVertexNormals()
 // Radial sections must reflect a continuous strip of light. Keep both
 // clipped end faces and the shoulders sharp. Measurement points are unchanged.
 const n=mesh.getAttribute('normal')
 for(const i of crown){
  const x=positions[i*3],z=positions[i*3+2]-8
  const r=Math.hypot(x,z)
  n.setXYZ(i,x/r,0,z/r)
 }
 return mesh
}
const V=T.Vector3
export function buildBench(container:HTMLElement,id:Id,c:Config,m:Result,select:(index:number)=>void){
 const renderer=new T.WebGLRenderer({antialias:true,alpha:true})
 renderer.setPixelRatio(Math.min(2,devicePixelRatio))
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.86
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 const scene=new T.Scene()
 const env=labLighting(renderer,true)
 scene.environment=env.texture;scene.environmentIntensity=.78
 const sunlight=new T.DirectionalLight(0xfff4e7,2.1)
 sunlight.position.set(-70,-50,160);sunlight.castShadow=true
 Object.assign(sunlight.shadow.camera,{left:-80,right:80,top:80,bottom:-80,near:.1,far:400})
 sunlight.shadow.camera.updateProjectionMatrix();sunlight.shadow.mapSize.set(1536,1536)
 sunlight.shadow.normalBias=.015;sunlight.shadow.bias=-.0001
 const rim=new T.DirectionalLight(0xc1ebff,1.6)
 rim.position.set(45,64,75)
 scene.add(sunlight,rim,new T.HemisphereLight(0xe1f4ff,0x364754,.56))
 const canvas=renderer.domElement;container.append(canvas)
 canvas.setAttribute('aria-label','Щуп и деталь. Поворот стрелками, масштаб клавишами плюс и минус.')
 canvas.tabIndex=0
 const camera=new T.OrthographicCamera(-40,40,40,-40,.1,700)
 camera.up.set(0,0,1)
 const controls=new OrbitControls(camera,canvas)
 controls.enablePan=false;controls.minZoom=.6;controls.maxZoom=3;controls.maxPolarAngle=1.53
 const metal=brushed(),granite=stoneTexture()

 const finish=new T.MeshStandardMaterial({color:0xb9bec2,roughness:.25,metalness:.84,side:T.DoubleSide,vertexColors:true})
 const probe=new V(),pole=new V(),axis=id==='perpendicularity'?new V(1,0,0):new V(0,0,1)
 machineFinish(finish,'profile',.62,{surface:metal,probe,fixture:new T.Vector4(),ring:new T.Vector4()})
 const deck=new T.MeshStandardMaterial({color:0xf7f8ff,roughness:.42,metalness:.09,map:granite})
 deck.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 stoneWorld;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n stoneWorld=(modelMatrix*vec4(position,1.)).xyz;')
  shader.fragmentShader='varying vec3 stoneWorld;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 rel=abs(stoneWorld.xy-vec2(0.,20.));
    float gap=length(max(rel-vec2(${isProfile(id)||id==='symmetry'?'22.':id==='angularity'?'17.3':'20.'},20.),vec2(0.)));
    float ground=.61*exp(-2.4*gap)+.32*exp(-.21*gap);
    vec3 worldEye=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
    float lamp=(stoneWorld.y-.27*stoneWorld.x+120.*worldEye.y)/23.;
    outgoingLight=(mix(outgoingLight,vec3(.032,.036,.04),.57)+vec3(.022,.025,.029)*exp(-lamp*lamp))*(1.-ground);
    // Model the line of sight into a sunken threaded insert. Its far
    // inside rim moves with the eye; the top annulus stays on the bed.
    vec2 pitch=vec2(sign(stoneWorld.x)*mix(37.,62.,step(49.5,abs(stoneWorld.x))),-23.+24.*clamp(floor((stoneWorld.y+35.)/24.),0.,4.));
    vec2 socket=stoneWorld.xy-pitch;
    float r=length(socket);
    float aa=clamp(fwidth(r)*.64,.012,.39);
    if(abs(stoneWorld.z)<.02 && r<2.8){
     vec2 dir=socket/max(.001,r);
     float ring=.065+.48*pow(abs(dot(dir,vec2(.8,.6))),4.)+.04*dir.y;
     vec3 collar=vec3(.89,.94,.97)*ring;
     vec2 shift=worldEye.xy/max(.24,worldEye.z);
     float slope=length(socket-.6*shift);
     float edge=smoothstep(1.23-aa,1.46+aa,slope);
     vec3 recess=vec3(.0028,.0031,.0037)+vec3(.038,.045,.052)*edge*(.69+dir.x*.31);
     vec3 top=mix(recess,collar,smoothstep(1.46-aa,1.46+aa,r));
     outgoingLight=mix(top,outgoingLight,smoothstep(1.71-aa,1.71+aa,r));
    }
    #include <opaque_fragment>`)
 }
 deck.customProgramCacheKey=()=>id+'-fixture'
 const chrome=new T.MeshStandardMaterial({color:0xbfc5c9,roughness:.21,metalness:.86})
 const black=new T.MeshStandardMaterial({color:0x16232f,metalness:.44,roughness:.33})
 const alloy=new T.MeshStandardMaterial({color:0xe4be77,metalness:.8,roughness:.26})
 const ruby=jewel()
 const glow=new T.MeshBasicMaterial({color:0x13e3cd})
 const target=new T.MeshBasicMaterial({color:0xd45a16,side:T.DoubleSide})
 const guide=new T.LineBasicMaterial({color:0x0e4776})
 const circle=new T.CylinderGeometry(1,1,1,48).rotateX(Math.PI/2)
 const mesh=(parent:T.Object3D,geometry:T.BufferGeometry,material:T.Material,p:P)=>{
  const a=new T.Mesh(geometry,material);a.position.set(...p);a.castShadow=a.receiveShadow=true;parent.add(a);return a
 }
 const rod=(parent:T.Object3D,mat:T.Material,p:P,r:number,h:number)=>mesh(parent,circle,mat,p).scale.set(r,r,h)
 const table=new RoundedBoxGeometry(167,150,16,2,1)
 mapBox(table,69,69)
 mesh(scene,table,deck,[0,20,-8])
 for(const x of [-72,72]){
  mesh(scene,new RoundedBoxGeometry(10,143,2,1,.25),chrome,[x,20,1])
  mesh(scene,new RoundedBoxGeometry(3,142,1,1,.15),black,[x,20,2.5])
 }
 const body=mesh(scene,billet(id,c),finish,[0,0,0])
 const head=new T.Group()
 scene.add(head)
 mesh(head,new T.SphereGeometry(1,72,48),ruby,[0,0,0])
 rod(head,shank(pole,metal),[0,0,7.21],.7,13.17)
 rod(head,chrome,[0,0,14.8],1.6,2.4)
 rod(head,black,[0,0,14.54],1.612,.12)
 rod(head,chrome,[0,0,15.74],1.72,.23)
 rod(head,alloy,[0,0,17.4],2.4,3.2)
 rod(head,black,[0,0,22],3.45,6.2)
 for(let i=0;i<6;i++)rod(head,chrome,[0,0,23+i*.32],3.49,.12)
 rod(head,glow,[0,0,20.45],3.48,.27)
 rod(head,chrome,[0,0,25.8],4.25,1.6)
 if(id==='perpendicularity'){
  head.rotation.y=Math.PI/2
  rod(head,black,[0,0,30],4.5,7.1)
  mesh(head,new RoundedBoxGeometry(8.8,8.8,9,2,.85),black,[0,0,34])
  mesh(head,new RoundedBoxGeometry(84,8,8,2,.6),chrome,[-46,0,34])
 }else{
  rod(head,black,[0,0,30],5.15,7.1)
  const shell=new T.MeshStandardMaterial({color:0xabb2b7,metalness:.74,roughness:.29})
  machineFinish(shell,'probe',1,{surface:metal,probe,fixture:new T.Vector4(),ring:new T.Vector4()})
  mesh(head,new RoundedBoxGeometry(10,10,84,3,.7),shell,[0,0,75])
  mesh(head,new RoundedBoxGeometry(10.6,10.6,1.6,3,.42),black,[0,0,33.5])
  mesh(head,new RoundedBoxGeometry(10.3,10.3,.56,2,.19),alloy,[0,0,34.44])
  for(const x of [-4.18,4.18]){
   mesh(head,new RoundedBoxGeometry(.39,.23,81,1,.09),black,[x,-5,75.2])
   const cap=mesh(head,new T.CylinderGeometry(.39,.39,.32,18),chrome,[x*.73,-5,36.1])
   cap.castShadow=false
  }
 }
 // The measuring head travels with the same bridge in the overview and close-ups.
 const bridge=new T.Group(),carriage=new T.Group()
 scene.add(bridge);bridge.add(carriage)
 for(const x of [-72,72]){
  mesh(bridge,new RoundedBoxGeometry(11,30,7,2,.6),black,[x,0,6])
  mesh(bridge,new RoundedBoxGeometry(10,17,96,2,.7),chrome,[x,0,56])
  mesh(bridge,new RoundedBoxGeometry(14,23,12,2,.8),black,[x,0,106])
 }
 mesh(bridge,new RoundedBoxGeometry(146,12,10,2,.6),black,[0,0,107])
 mesh(bridge,new RoundedBoxGeometry(140,1,2.3,2,.18),chrome,[0,-6.3,109])
 mesh(carriage,new RoundedBoxGeometry(14,19,24,2,.65),chrome,[0,0,106])
 mesh(carriage,new RoundedBoxGeometry(10.3,10.3,66,2,.45),black,[0,0,108])
 const active=mesh(scene,new T.RingGeometry(1.7,1.94,40),target,[0,0,0])
 active.castShadow=false
 let paths:T.Line[]=[]
 let current=m,configuration=c,selected=0
 const badges=m.contacts.map((_,i)=>{
  const node=document.createElement('button')
  node.className='gm-mark';node.type='button';node.tabIndex=-1
  node.textContent=String(i+1);node.setAttribute('aria-hidden','true')
  node.onclick=()=>select(i);container.append(node)
  return node
 })
 const refresh=()=>{
  for(const item of paths){scene.remove(item);item.geometry.dispose()}
  paths=[]
  const segments=id==='symmetry'?[[0,2,4],[1,3,5]]:id==='profileSurface'?[[0,1,2],[3,4,5],[6,7,8]]:[[0,1,2]]
  for(const ids of segments){
   const pts: T.Vector3[]=[]
   for(let j=0;j<=60;j++){
    const {point,normal}=location(id,configuration,(j-30)/30,id==='profileSurface'?ids[0]/3-1:0,ids[0]===0?-1:1)
    pts.push(new V(...point).addScaledVector(new V(...normal),.045))
   }
   const line=new T.Line(new T.BufferGeometry().setFromPoints(pts),guide)
   scene.add(line);paths.push(line)
  }
 }
 refresh()
 let w=0,h=0,overview=false,macro=false,flight=0,steered=false
 const draw=()=>{
  if(!w||!h)return
  active.visible=!macro
  paths.forEach(s=>s.visible=!macro)
  renderer.render(scene,camera)
  badges.forEach((node,i)=>{
   node.hidden=macro||overview
   if(macro||overview)return
   const p=new V(...current.contacts[i].point).project(camera)
   node.style.left=(w*(1+p.x)/2)+'px'
   node.style.top=(h*(1-p.y)/2)+'px'
  })
 }
 const center=new V(0,20,id==='perpendicularity'?21:id==='symmetry'?10:14)
 const normalView=new V(id==='angularity'?-68:id==='perpendicularity'?145:id==='symmetry'?46:67,-172,id==='symmetry'?237:124)
 const travel=(point:T.Vector3,arm:T.Vector3,zoom:number)=>{
  controls.target.copy(point);camera.position.copy(point).add(arm)
  camera.zoom=zoom;camera.updateProjectionMatrix()
  controls.update();draw()
 }
 const closePoint=()=>head.position.clone().add(new V(id==='perpendicularity'?-.48:0,0,id==='perpendicularity'?.28:-.10))
 function closeArm(){
  const px=head.position.x
  const v=id==='perpendicularity'?new V(.32,-1,.31):
   id==='symmetry'?new V(-.082*px,-.58,1):
   id==='angularity'?new V(-.27,-1,.3):new V(.032*px,-1,.32)
  return v.normalize().multiplyScalar(207)
 }
 function stop(){cancelAnimationFrame(flight);flight=0}
 controls.addEventListener('start',()=>{stop();steered=true})
 function setFocus(close:boolean,animate=false,wide=false){
  stop();steered=false;macro=close;overview=wide
  controls.maxZoom=16
  controls.minZoom=.35
  const zoom=wide?.385:macro?8.9:1
  const t0=performance.now(),start=controls.target.clone(),arm=camera.position.clone().sub(start),f=camera.zoom
  const step=(now:number)=>{
   const t=animate?Math.min(1,Math.max(0,(now-t0)/690)):1
   const u=t*t*t*(10+t*(-15+t*6))
   const focus=wide?new V(0,20,54):macro?closePoint():center,end=wide?new V(-47,-235,48):macro?closeArm():normalView
   const delta=arm.clone().normalize().lerp(end.clone().normalize(),u).normalize().multiplyScalar(arm.length()+(end.length()-arm.length())*u)
   travel(start.clone().lerp(focus,u),delta,f*Math.pow(zoom/f,u))
   flight=t<1?requestAnimationFrame(step):0
  }
  step(t0)
 }
 const home=()=>setFocus(false)
 const resize=()=>{
  w=container.clientWidth;h=container.clientHeight
  if(!w||!h)return
  const px=Math.max(84/w,(id==='perpendicularity'?88:74)/h)
  Object.assign(camera,{left:-w*px/2,right:w*px/2,top:h*px/2,bottom:-h*px/2})
  camera.updateProjectionMatrix();renderer.setSize(w,h);draw()
 }
 const ro=new ResizeObserver(resize)
 ro.observe(container);home();resize()
 canvas.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-'].includes(e.key))return
  e.preventDefault();stop();steered=true
  if(e.key.startsWith('Arrow')){
   const axis=e.key==='ArrowLeft'||e.key==='ArrowRight'?new V(0,0,1):new V(1,0,0).applyQuaternion(camera.quaternion)
   const p=camera.position.clone().sub(controls.target)
   p.applyAxisAngle(axis,e.key==='ArrowLeft'||e.key==='ArrowDown'?-.13:.13)
   camera.position.copy(p.add(controls.target))
  }else camera.zoom=Math.max(controls.minZoom,Math.min(16,camera.zoom*(e.key==='-'?.88:1.12)))
  camera.updateProjectionMatrix();controls.update();draw()
 }
 controls.addEventListener('change',draw)
 const move=(p:P)=>{
  head.position.set(...p);bridge.position.y=p[1];carriage.position.x=p[0]+(id==='perpendicularity'?34:0);probe.copy(head.position);pole.copy(probe).sub(axis)
  if(macro&&!flight){
   const arm=steered?camera.position.clone().sub(controls.target):closeArm()
   travel(closePoint(),arm,camera.zoom)
  }else draw()
 }
 const update=(c:Config,m:Result,index:number,mask:number,p:P)=>{
  current=m;selected=index
  if(configuration!==c){
   configuration=c
   body.geometry.dispose();body.geometry=billet(id,c)
   refresh()
  }
  const hit=current.contacts[selected]
  const normal=new V(...hit.normal)
  active.position.set(...hit.point).addScaledVector(normal,.055)
  active.quaternion.setFromUnitVectors(new V(0,0,1),normal)
  badges.forEach((node,i)=>{
   node.dataset.focus=String(i===selected)
   node.dataset.recorded=String(Boolean(mask&(1<<i)))
   node.title=current.contacts[i].caption
  })
  move(p)
 }
 const releaseRoom=installWorkshop(scene,container,{renderer,subject:()=>controls.target,zUp:true,table:-16,cameras:[camera],draw})
 const dispose=()=>{
  releaseRoom()
  stop();ro.disconnect();controls.removeEventListener('change',draw);controls.dispose()
  const geometries=new Set<T.BufferGeometry>(),mats=new Set<T.Material>()
  scene.traverse(o=>{
   if(o instanceof T.Mesh||o instanceof T.Line){
    geometries.add(o.geometry)
    for(const a of ([] as T.Material[]).concat(o.material))mats.add(a)
   }
  })
  geometries.forEach(g=>g.dispose());mats.forEach(z=>z.dispose())
  sunlight.shadow.dispose();metal.dispose();granite.dispose();env.dispose()
  renderer.dispose();renderer.forceContextLoss();container.replaceChildren()
 }
 return {home,setFocus,dispose,update,move,redraw:draw}
}
