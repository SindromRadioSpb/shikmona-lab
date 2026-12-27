import {installWorkshop,lessonRoom} from '../tide/workshop'
import * as T from 'three'
import {machineFinish,backdrop,fixtureBed} from './finishes'
import {brushed as surfaceMap,shank} from '../planes/finishes'
import {turned,sleeve,knurl,inscription} from './solids'
import {ruby as jewel} from '../planes/finishes'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import hdr from '../bench/studio_small_08_1k.hdr?url'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {calculate,stages,supports,offsetsFor,turn,travel,type Task,type Inputs} from './model'

export function buildStage(target:HTMLElement,k:Task,reduce:boolean){
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
 renderer.setPixelRatio(Math.min(devicePixelRatio,2))
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.toneMappingExposure=.96
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFShadowMap
 const canvas=renderer.domElement
 canvas.tabIndex=0
 canvas.setAttribute('aria-label','Учебная установка. Поворот стрелками, масштаб клавишами плюс и минус.')
 target.append(canvas)
 const scene=new T.Scene(), pm=new T.PMREMGenerator(renderer)
 const room=new RoomEnvironment()
 const env=pm.fromScene(room,.04)
 room.dispose();pm.dispose()
 scene.environment=env.texture
 scene.environmentIntensity=.83
 const camera=new T.OrthographicCamera(-60,60,60,-60,.1,1000)
 camera.up.set(0,0,1)
 const controls=new OrbitControls(camera,canvas)
 controls.enablePan=false;controls.minZoom=.45;controls.maxZoom=4
 const plate=k==='intro'||k==='datums'
 const factor=plate?1:.25
 const V=T.Vector3
 const origin=new V(0,0,(k==='datums'?4:k==='shaftMMC'?12:k==='intro'?8:k==='concentricity'?11:8)*factor)
 let mode:'stand'|'measure'|'feature'='stand'
 const feature=new V()
 const reset=()=>{
  const point=mode==='feature'?feature:origin.clone()
  if(mode==='stand'&&k==='intro')point.z=23
  camera.position.copy(point).add(new V(k==='lmc'?130:-90,-215,mode==='stand'?52:plate?122:169))
  camera.zoom=mode==='stand'?.84:mode==='feature'?(k==='intro'?5:2.2):1.25;camera.updateProjectionMatrix()
  controls.target.copy(point);controls.update()
 }
 const bulb=new T.DirectionalLight(0xfffaf1,2.55)
 bulb.position.set(-100,-96,162)
 bulb.castShadow=true
 bulb.shadow.mapSize.set(1024,1024)
 Object.assign(bulb.shadow.camera,{left:-79*factor,right:79*factor,top:79*factor,bottom:-79*factor,near:2,far:390})
 bulb.shadow.camera.updateProjectionMatrix()
 bulb.shadow.normalBias=.06*factor
 bulb.shadow.bias=-.00018
 const edge=new T.DirectionalLight(0xe6f3ff,.85);edge.position.set(66,85,30)
 scene.add(bulb,edge)
 const light={surface:surfaceMap(),probe:new V(400,400,400),fixture:new T.Vector4(0,0,-1,0),ring:new T.Vector4(0,0,-1,1000)}
 const satin=new T.MeshStandardMaterial({metalness:.92,roughness:.235,color:0xc1c4c6})
 const steel=new T.MeshStandardMaterial({metalness:.84,roughness:.19,color:0x899098})
 const baseSteel=new T.MeshStandardMaterial({metalness:.91,roughness:.255,color:0x939ca4})
 const toolSteel=new T.MeshStandardMaterial({metalness:.9,roughness:.19,color:0xb3b5b7})
 machineFinish(satin,k==='shaftMMC'||k==='concentricity'?'turned':'ground',factor,light)
 machineFinish(steel,'probe',factor,light)
 machineFinish(baseSteel,'flange',factor,light)
 machineFinish(toolSteel,'probe',factor,light)
 const black=new T.MeshStandardMaterial({metalness:.63,roughness:.35,color:0x27353d})
 const teal=new T.MeshStandardMaterial({metalness:.38,roughness:.35,color:0x00887d})
 const socket=new T.MeshStandardMaterial({metalness:.33,roughness:.68,color:0x07090a})
 const orange=new T.MeshStandardMaterial({metalness:.37,roughness:.33,color:0xdf7727})
 const red=new T.MeshStandardMaterial({metalness:.28,roughness:.29,color:0xb3381d})
 const ground=backdrop(k,light,lessonRoom(target))
 const mark=inscription()
 const ruby=jewel()
 const pale=new T.MeshStandardMaterial({color:0x879197,metalness:.8,roughness:.37})
 const bronze=new T.MeshStandardMaterial({color:0xb59456,metalness:.84,roughness:.33})
 const pole=new V(),stem=shank(pole,light.surface)
 const stage=new T.Group()
 const tip=new T.Group()
 scene.add(tip)
 const block=new T.Group()
 scene.add(stage,block)
 const fixture=fixtureBed(block,light.surface)
 const materials=[fixture,satin,steel,black,teal,orange,red,ground,ruby,pale,bronze,baseSteel,toolSteel,mark,stem,socket]
 function mesh(parent:T.Group,g:T.BufferGeometry,m:T.Material,x=0,y=0,z=0){
  const a=new T.Mesh(g,m)
  a.position.set(x,y,z);a.castShadow=m!==ground;a.receiveShadow=true
  parent.add(a);return a
 }
 function post(parent:T.Group,r:number,h:number,m:T.Material,x:number,y:number,z:number){
  return mesh(parent,turned(r,h,.09*factor,64),m,x,y,z)
 }
 function gauge(pass:boolean){
  const group=new T.Group()
  stage.add(group)
  mesh(group,sleeve(8,2.1,5.05,0,0,true),toolSteel)
  mesh(group,knurl(8.004,1.0),steel,0,0,.71)
  mesh(group,new T.CylinderGeometry(8.015,8.015,.26,160,1,true).rotateX(Math.PI/2),pass?teal:red,0,0,.44)
  const label=mesh(group,new T.PlaneGeometry(6,1.04),mark,0,-6.02,2.104)
  label.castShadow=false;label.receiveShadow=false
  return group
 }
 function plateProfile(v:Inputs){
  const s=new T.Shape()
  const h=v.d/1000
  s.moveTo(-40,0);s.lineTo(40,0);s.lineTo(40,h);s.lineTo(0,h+v.x/1000);s.lineTo(-40,h);s.closePath()
  mesh(block,new T.ExtrudeGeometry(s,{depth:44.64,bevelEnabled:true,bevelOffset:-.18,bevelThickness:.18,bevelSize:.18,bevelSegments:2}).rotateX(Math.PI/2),satin,0,22.32,0)
 }
 function tag(parent:T.Group,x:number,y:number,z:number,label:string){
  const anchor=new T.Object3D()
  parent.add(anchor);anchor.position.set(x,y,z)
  const span=document.createElement('span');span.className='fu-label';span.textContent=label
  target.append(span);tags.push({anchor,span})
 }
 let ball:T.Mesh|undefined,collar:T.Group|undefined
 let tags:{anchor:T.Object3D,span:HTMLSpanElement}[]=[]
 let w=0,h=0,disposed=false,raf=0
 const render=()=>{
  if(!w||!h||disposed)return
  if(ball){ball.getWorldPosition(light.probe);pole.copy(light.probe);pole.z-=1}
  if(k==='datums'){light.fixture.x=8+block.position.x;light.fixture.y=4+block.position.y}
  if(collar)light.ring.w=collar.position.z
  if(k==='intro'&&ball)feature.copy(light.probe)
  if(mode==='feature'&&controls.target.distanceToSquared(feature)>.00001){
   camera.position.add(new V().subVectors(feature,controls.target));controls.target.copy(feature);controls.update()
  }
  renderer.render(scene,camera)
  for(const mark of tags){
   const p=mark.anchor.getWorldPosition(new V()).project(camera)
   mark.span.style.left=(1+p.x)*w/2+'px'
   mark.span.style.top=(1-p.y)*h/2+'px'
  }
 }
 let panorama:T.Texture|undefined
 if(!lessonRoom(target))new HDRLoader().load(hdr,map=>{
  if(disposed){map.dispose();return}
  panorama=map
  map.mapping=T.EquirectangularReflectionMapping
  scene.environment=map
  scene.environmentRotation.set(Math.PI/2,0,.28)
  scene.environmentIntensity=.8
  render()
 })
 const clear=()=>{
  cancelAnimationFrame(raf)
  for(const parent of [stage,block,tip]){
   parent.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose()})
   parent.clear();parent.position.set(0,0,0);parent.rotation.set(0,0,0)
  }
  tags.forEach(t=>t.span.remove());tags=[]
  ball=collar=undefined;light.ring.w=1000
 }
 function update(v:Inputs,step:number){
  clear()
  const a=calculate(k,v),x=v.x/1000,y=v.y/1000,r=v.d/2000
  if(k==='datums'){const i=Math.min(2,Math.max(0,step-1));const [ax,ay]=supports[i][0];feature.set(ax,ay,i?4:0)}
  else if(k==='lmc')feature.set(6-a.wall/2000,0,4)
  else if(k==='shaftMMC')feature.set(2,-4.4,step===3&&a.inZone?2:7)
  else if(k==='concentricity')feature.set(0,-4.8,5)
  const bed=k==='datums'?-12:k==='shaftMMC'?-3:0
  mesh(stage,new T.PlaneGeometry(1600,1600),ground,0,0,bed-.025*factor)
  if(k==='datums'){
   mesh(stage,new RoundedBoxGeometry(115,84,6,3,1),fixture,0,0,-9)
   light.fixture.set(8,4,5,12)
   const body=new T.Shape()
   body.moveTo(-39.7,-24.7);body.lineTo(39.7,-24.7);body.lineTo(39.7,24.7);body.lineTo(-39.7,24.7);body.closePath()
   const drill=new T.Path();drill.absarc(8,4,5.3,0,2*Math.PI,true)
   body.holes.push(drill)
   mesh(block,new T.ExtrudeGeometry(body,{depth:11.4,curveSegments:60,bevelEnabled:true,bevelSegments:2,bevelThickness:.3,bevelSize:.3}),satin,0,0,.3)
   for(const xx of [-51,51])for(const yy of [-36,36]){
    post(stage,3.77,.11,black,xx,yy,-5.948)
    post(stage,3.4,.36,steel,xx,yy,-5.82)
    mesh(stage,new T.CylinderGeometry(1.58,1.58,.08,6).rotateX(Math.PI/2),socket,xx,yy,-5.63)
   }
   for(const xx of [-36,-18,0,18,36]){
    post(stage,1.65,.08,pale,xx,34,-5.97)
    post(stage,1.3,.1,black,xx,34,-5.96)
   }
   for(const [ax,ay] of supports[0]){
    post(stage,4,4,black,ax,ay,-4)
    post(stage,4.4,.8,bronze,ax,ay,-5.6)
    post(stage,3,2,step>=1?teal:steel,ax,ay,-1)
   }
   const support=(xx:number,yy:number,b:boolean)=>{
    post(stage,4,2,steel,xx,yy,-5)
    post(stage,2.94,12,black,xx,yy,2)
    post(stage,3,.38,steel,xx,yy,7.29)
    post(stage,3,2,(step>=(b?2:3)?teal:steel),xx,yy,5)
    post(stage,2.6,1,steel,xx,yy,8)
    post(stage,3.4,.55,bronze,xx,yy,-2.6)
    mesh(stage,new T.CylinderGeometry(1.14,1.14,.08,6).rotateX(Math.PI/2),socket,xx,yy,8.51)
   }
   for(const [xx,yy] of supports[1])support(xx,yy,true)
   for(const [xx,yy] of supports[2])support(xx,yy,false)
   for(const [i,list] of supports.entries()){
    const [xx,yy]=list[0]
    tag(stage,xx,yy,i===0?-2:8,'ABC'[i])
   }
   Object.assign(block.position,offsetsFor(step))
  }else if(k==='intro'){
   plateProfile(v)
   const px=step?(step-2)*40:-40
   const pz=(v.d+(step===2?v.x:0))/1000+(step===0?6:0)
   // The numerical readings are compensated height values on an ideal datum.
   ball=mesh(tip,new T.SphereGeometry(1,56,44),ruby,px,0,pz+1)
   post(tip,.7,14,stem,px,0,pz+8.6)
   post(tip,1.65,2.4,bronze,px,0,pz+16.8)
   post(tip,2.25,4,steel,px,0,pz+20)
   post(tip,4.7,7,black,px,0,pz+25.5)
   post(tip,4.8,.85,teal,px,0,pz+24.5)
   for(let j=0;j<5;j++)post(tip,4.73,.15,steel,px,0,pz+25.8+.48*j)
   post(tip,2.32,.35,black,px,0,pz+18.6)
   post(tip,2.32,.22,black,px,0,pz+19.1)
   post(tip,5.5,20,satin,px,0,pz+39)
   post(tip,7.4,42,black,px,0,pz+70)
   tip.children.forEach(part=>part.castShadow=false)
   for(let i=0;i<3;i++){
    if(i>=step)break
    const z=(v.d+(i===1?v.x:0))/1000
    const ax=(i-1)*40
    const symbol=mesh(stage,new T.RingGeometry(1.6,1.85,48),teal,ax,0,z+.023)
    symbol.castShadow=false
    tag(stage,ax,-8,z+3,String(i+1))
   }
  }else if(k==='concentricity'){
   light.fixture.set(x,y,5,6)
   mesh(block,sleeve(10,6,5,x,y),satin)
   if(step>=1){
    mesh(stage,new T.RingGeometry(4.97,5.03,120),orange,0,0,6.02)
    for(let i=0;i<step*2;i++){
     const f=[0,Math.PI,Math.PI/2,Math.PI*1.5][i]
     const px=x+5*Math.cos(f),py=y+5*Math.sin(f)
     mesh(stage,new T.SphereGeometry(.19,24,16),teal,px,py,6)
    }
   }
  }else if(k==='shaftMMC'){
   light.ring.set(x,y,r,1000)
   mesh(block,turned(10,3,.18,192),baseSteel,0,0,-1.5)
   mesh(block,turned(r,8,.012,192),satin,x,y,4)
   mesh(block,new T.RingGeometry(.31,.43,48),black,x,y,8.002)
   if(step===3){
    collar=gauge(a.inZone)
    collar.position.z=a.inZone?1:8.12
    tag(stage,7.8,0,collar.position.z+2.2,a.inZone?'Проходит':'Упор')
   }
  }else{
   const s=new T.Shape()
   s.moveTo(-12,-8);s.lineTo(6,-8);s.lineTo(6,8);s.lineTo(-12,8);s.closePath()
   const hole=new T.Path();hole.absarc(x,0,r,0,Math.PI*2,true);s.holes.push(hole)
   light.fixture.set(x,0,r,4)
   mesh(block,new T.ExtrudeGeometry(s,{depth:3.88,curveSegments:96,bevelEnabled:true,bevelOffset:-.06,bevelThickness:.06,bevelSize:.06,bevelSegments:2}),satin,0,0,.06)
   if(step===3){
    mesh(stage,new T.BoxGeometry(a.wall/1000,1.2,.03),a.wall>=900?teal:red,6-a.wall/2000,0,4.025)
    tag(stage,5.5,0,4,'Стенка')
   }
  }
  render()
 }
 function sequence(v:Inputs,step:number,done:()=>void){
  if(reduce||!(k==='intro'||k==='datums'||(k==='shaftMMC'&&step===2))){done();return}
  cancelAnimationFrame(raf)
  const start=performance.now()
  const duration=k==='intro'&&step>0?1040:640
  const from=offsetsFor(step),to=offsetsFor(step+1)
  const ringTool=k==='shaftMMC'?(collar=gauge(true)):null
  const stop=calculate(k,v).inZone?1:8.12
  function smooth(t:number){
   const u=Math.max(0,Math.min(1,t))
   return u*u*(3-2*u)
  }
  const tick=(now:number)=>{
   if(disposed)return
   const t=Math.max(0,Math.min(1,(now-start)/duration))
   if(k==='datums'){
    block.rotation.set(0,0,0)
    block.position.set(from.x,from.y,from.z).lerp(new V(to.x,to.y,to.z),smooth(t))
   }else if(k==='intro'){
    if(!step)tip.position.z=-6*smooth(t)
    else{
     const dz=(step===1?1:-1)*v.x/1000
     tip.position.x=40*smooth((t-.22)/.56)
     tip.position.z=6*smooth(t/.22)-(6-dz)*smooth((t-.78)/.22)
    }
   }else if(ringTool)ringTool.position.z=12+(stop-12)*smooth(t)
   render()
   if(t<1)raf=requestAnimationFrame(tick)
   else done()
  }
  tick(start)
 }
 function tryMotion(step:number,n:number){
  if(k!=='datums'||stages[step].locks.includes(n)||reduce)return
  cancelAnimationFrame(raf)
  const axis=(['x','y','z'] as const)[n%3],key=n<3?'position':'rotation'
  Object.assign(block.position,offsetsFor(step));block.rotation.set(0,0,0)
  const base=block[key][axis],t0=performance.now()
  const frame=(t:number)=>{
   const u=Math.min(1,Math.max(0,(t-t0)/1200))
   block[key][axis]=base+(n<3?travel:turn)*Math.sin(Math.PI*u)**2
   render()
   if(u<1)raf=requestAnimationFrame(frame)
  }
  raf=requestAnimationFrame(frame)
 }
 function resize(){
  w=target.clientWidth;h=target.clientHeight
  if(w*h===0)return
  const width=Math.max((k==='datums'?151:105)*factor,(k==='datums'?111:k==='intro'?85:102)*factor*w/h)
  camera.left=-width/2;camera.right=width/2;camera.top=width*h/w/2;camera.bottom=-camera.top
  camera.updateProjectionMatrix();renderer.setSize(w,h);render()
 }
 controls.addEventListener('change',render)
 canvas.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-'].includes(e.key))return
  e.preventDefault()
  const direction=camera.position.clone().sub(controls.target)
  if(e.key.startsWith('Arrow')){
   const axis=e.key==='ArrowUp'||e.key==='ArrowDown'?new V().crossVectors(direction,camera.up).normalize():camera.up
   direction.applyAxisAngle(axis,(e.key==='ArrowLeft'||e.key==='ArrowUp'?1:-1)*.12)
   camera.position.copy(controls.target).add(direction)
  }else camera.zoom=Math.min(4,Math.max(.45,camera.zoom*(e.key==='-'?.87:1.15)))
  camera.updateProjectionMatrix();controls.update();render()
 }
 reset()
 const releaseRoom=installWorkshop(scene,target,{renderer,subject:()=>controls.target,zUp:true,table:k==='datums'?-12:k==='shaftMMC'?-3:0,cameras:[camera],draw:render})
 const ro=new ResizeObserver(resize);ro.observe(target);resize()
 return {update,sequence,tryMotion,frame:(v:typeof mode)=>{mode=v;reset();render()},redraw:render,reset:()=>{reset();render()},dispose(){
  releaseRoom();disposed=true;ro.disconnect();controls.dispose();clear()
  mark.map?.dispose();light.surface.dispose();panorama?.dispose();materials.forEach(m=>m.dispose())
  bulb.shadow.dispose();env.dispose();renderer.dispose();renderer.forceContextLoss();canvas.remove()
 }}
}
