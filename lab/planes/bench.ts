import {installWorkshop,lessonRoom} from '../tide/workshop'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {height,points,required} from './model'
import {brushed,granite,housing,labLighting,mapBox,plate,ruby,shank,sideWall,stone} from './finishes'
import './planes.css'

export type Angle='part'|'full'|'contact'
type V3=T.Vector3
type Parent=T.Object3D
const V=T.Vector3
const half=Math.PI/2
export type Position={x:number,y:number,z:number}

// The folds are one mesh, shortened along X between the fixed endplate and
// the moving carriage. Darker valleys model the cloth's self-occlusion.
function bellows(){
 const vertices:number[]=[],colors:number[]=[],faces:number[]=[]
 const folds=32
 for(let i=0;i<=folds*2;i++){
  const ridge=i%2
  const front=5.8-ridge*3.4,halfHeight=8.6+ridge*1.65
  for(const [y,z] of [[24,-halfHeight],[front,-halfHeight],[front,halfHeight],[24,halfHeight]]){
   vertices.push(i/(2*folds),y,z)
   const light=(ridge?1:.075)*(1-.56*Math.exp(-Math.min(i,2*folds-i)*.44))
   colors.push(light,light,light)
  }
  if(i>0)for(let j=0;j<3;j++){
   const a=(i-1)*4+j
   faces.push(a,a+4,a+1,a+1,a+4,a+5)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.setIndex(faces);g.computeVertexNormals()
 return g
}

function turned(profile:[number,number][],segments=48){
 return new T.LatheGeometry(profile.map(([r,z])=>new T.Vector2(r,z)),segments).rotateX(half)
}

function contactShadow(){
 const m=new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  vertexShader:`
   varying vec2 p;
   void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }
  `,
  fragmentShader:`
   varying vec2 p;
   void main(){
    float dist=length(max(abs(p-vec2(5.,7.))-vec2(91.,65.),vec2(0.)));
    float foot=max(0.,length(abs(p)-vec2(84.,60.))-6.);
    float occlusion=.51*exp(-foot*foot/28.)+.15*exp(-foot*foot/185.);
    gl_FragColor=vec4(.04,.08,.11,min(.91,.39*exp(-dist*dist/540.)+occlusion));
   }
  `
 })
 const plane=new T.Mesh(new T.PlaneGeometry(322,278),m)
 plane.position.z=-30.51
 return plane
}

export function buildBench(root:HTMLElement,onPoint?:(n:number)=>void){
 const renderer=new T.WebGLRenderer({antialias:true,alpha:true})
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.72
 renderer.setPixelRatio(Math.min(2,devicePixelRatio))
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true
 const canvas=renderer.domElement
 canvas.tabIndex=0;canvas.setAttribute('aria-label','Измерительная машина. Стрелки поворачивают, плюс и минус изменяют масштаб.')
 root.append(canvas)
 const scene=new T.Scene()
 const pm=labLighting(renderer,true)
 scene.environment=pm.texture;scene.environmentIntensity=.67
 const sun=new T.DirectionalLight(0xfff4df,2.64)
 sun.position.set(-145,-175,260)
 sun.castShadow=true;sun.shadow.mapSize.set(1536,1536)
 Object.assign(sun.shadow.camera,{left:-154,right:154,top:154,bottom:-154,near:5,far:550})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.normalBias=.05;sun.shadow.bias=-.000035;sun.shadow.radius=8
 sun.shadow.intensity=.73
 const rim=new T.PointLight(0xdceaff,31000,410,2);rim.position.set(137,73,187)
 const fill=new T.HemisphereLight(0xdfefff,0x687489,.38)
 fill.position.set(0,0,1)
 scene.add(sun,rim,fill,contactShadow())
 // A long lens gives the bridge a small amount of perspective. Projection
 // is confined to the visualisation and never enters the plane solver.
 const distance=720
 const camera=new T.PerspectiveCamera(24,1,12,2400);camera.up.set(0,0,1)
 camera.position.set(166,-310,315)
 const controls=new OrbitControls(camera,canvas)
 controls.enablePan=false;controls.minDistance=distance/4.5;controls.maxDistance=distance/.36;controls.maxPolarAngle=1.46
 controls.target.set(0,0,9);controls.update()
 const mat=(c:number,metalness=.2,roughness=.35)=>new T.MeshStandardMaterial({color:c,metalness,roughness})
 const tipOrigin=new V(0,0,19)
 const white=housing(0xe6e6e2,.13,.32,tipOrigin),dark=housing(0x283138,.32,.38,tipOrigin)
 const teal=mat(0x007b70),black=mat(0x14181e,.15,.46)
 const chrome=mat(0xd9dde1,.94,.14),brass=mat(0xb77a36,.75,.29)
 const satin=housing(0xb7bcc3,.81,.275,tipOrigin)
 const graphite=housing(0x55595e,.78,.29,tipOrigin)
 const stoneTex=granite(),metalTex=brushed()
 const slab=stone(stoneTex,tipOrigin),cut=plate(metalTex,tipOrigin)
 const milled=sideWall(metalTex)
 const red=ruby()
 const signal=new T.MeshBasicMaterial({color:0x06ddae,toneMapped:false})
 const cylinder=new T.CylinderGeometry(1,1,1,48).rotateX(half)
 const cube=new T.BoxGeometry()
 const rounded=new Map<string,T.BufferGeometry>()
 function mesh(parent:Parent,geo:T.BufferGeometry,m:T.Material,x:number,y:number,z:number){
  const ob=new T.Mesh(geo,m)
  ob.position.set(x,y,z);parent.add(ob)
  ob.castShadow=ob.receiveShadow=true
  return ob
 }
 function box(parent:Parent,m:T.Material,x:number,y:number,z:number,w:number,d:number,h:number,r=.4){
  if(!r){const o=mesh(parent,cube,m,x,y,z);o.scale.set(w,d,h);return o}
  const key=[w,d,h,r].join()
  if(!rounded.has(key))rounded.set(key,new RoundedBoxGeometry(w,d,h,2,Math.min(r,w/2,d/2,h/2)))
  return mesh(parent,rounded.get(key)!,m,x,y,z)
 }
 function rod(parent:Parent,m:T.Material,x:number,y:number,z:number,r:number,h:number){
  const o=mesh(parent,cylinder,m,x,y,z)
  o.scale.set(r,r,h)
  return o
 }
 // Each set of turned inserts or fasteners is a single draw call.
 type Locations=[number,number,number][]
 function repeat(parent:Parent,geo:T.BufferGeometry,m:T.Material,at:Locations){
  const ob=new T.InstancedMesh(geo,m,at.length)
  const tr=new T.Matrix4()
  at.forEach(([x,y,z],i)=>ob.setMatrixAt(i,tr.makeTranslation(x,y,z)))
  ob.receiveShadow=true;parent.add(ob)
 }
 const recess=mat(0x06080b,.04,.77)
 function screws(parent:Parent,at:Locations){
  repeat(parent,turned([[1.62,-.09],[1.6,.04],[1.37,.06],[1.28,.02]]),graphite,at)
  repeat(parent,turned([[1.3,.02],[1.24,.13],[1.14,.18],[.73,.18],[.57,.12]],24),satin,at)
  repeat(parent,new T.CylinderGeometry(.69,.69,.05,6).rotateX(half).translate(0,0,.158),recess,at)
 }
 const gantry=new T.Group(),carriage=new T.Group(),probe=new T.Group()
 scene.add(gantry);gantry.add(carriage);carriage.add(probe)
 const sockets:Locations=[],anchors:Locations=[],bolts:Locations=[]
 mapBox(box(scene,slab,0,0,-7.5,208,159,15,.9).geometry,69,69)
 box(scene,black,0,0,-15.4,206,157,.85,.16)
 box(scene,white,0,0,-19.75,207,158,7.9,.65)
 box(scene,black,0,0,-24.3,200,151,1.35,.35)
 const fascia=new T.Group()
 fascia.position.set(0,-79,-19.75);fascia.rotation.x=half;scene.add(fascia)
 screws(fascia,[[-96,0,0],[96,0,0]])
 // Recessed front strip and the red mushroom switch on its yellow collar.
 box(fascia,graphite,0,0,0,106,1.04,.27,.12)
 box(fascia,black,-76,0,.57,11,7.34,1.7,.52)
 rod(fascia,mat(0xf3af04,.07,.39),-76,0,1.68,3.58,.9)
 rod(fascia,graphite,-76,0,2.73,1.65,1.22)
 mesh(fascia,turned([[1.58,3.17],[2.42,3.49],[2.65,3.8],[2.65,4.87],[2.43,5.14],[0,5.22]]),mat(0xc7180b,.12,.31),-76,0,0)
 box(fascia,black,76,0,.15,15,4.8,.6,.3)
 for(const x of [71,75,79])rod(fascia,x===71?signal:graphite,x,0,.49,.63,.19)
 for(const side of [-1,1]){
  const s=side*84,lift=side===1?13:0
  // Raised right guide and the narrow keeper on the opposite side.
  if(lift){
   box(scene,black,s+1.8,0,.31,26,156,.57,.22)
   box(scene,white,s+1.8,0,lift/2+.25,26.4,157,lift-.5,.71)
   box(scene,black,s+1.8,0,lift,24.5,154,.5,.2)
   box(scene,white,s+11.5,0,lift+1.33,4.38,155,3,.39)
   const cap=new T.Group()
   cap.position.set(s+1.8,-78.51,6.7);cap.rotation.x=half;scene.add(cap)
   screws(cap,[[-9,0,0],[9,0,0]])
   for(const z of [-1.5,0,1.5])box(cap,dark,0,z,0,9,.56,.16,.06)
  }else{
   box(scene,graphite,s,0,.34,22.9,156,.66,.22)
   box(scene,white,s-11.1,0,1.51,1.65,155,2.45,.35)
  }
  box(scene,satin,s,0,lift+1,20,153,2,.23)
  box(scene,black,s,0,lift+2.33,9,151,.68,.15)
  box(scene,graphite,s,0,lift+2.79,6.48,149,.36,.08)
  box(scene,satin,s,0,lift+2.97,4.92,149,.11,.05)
  for(const x of [-3.12,3.12])box(scene,chrome,s+x,0,lift+2.98,.47,149,.18,.058)
  for(const y of [-75,75])box(scene,dark,s,y,lift+2.3,18.8,2.4,.75,.16)
  for(const y of [-68,-34,0,34,68])anchors.push([s-7*side,y,lift+2])
  for(const y of [-60,60]){
   rod(scene,satin,s,y,-25.75,7,1.55);rod(scene,black,s,y,-28.5,7.5,4)
  }
  box(gantry,black,s,3,lift+5.31,22,46,4.44,.54)
  box(gantry,white,s,3,lift+9.5,22.4,46.4,4.5,.65)
  for(const y of [-19.95,25.95]){
   box(gantry,graphite,s,y,lift+5.09,21.2,.82,2.6,.17)
   box(gantry,black,s,y,lift+3.26,9.5,.84,.62,.11)
  }
  box(gantry,satin,s,3,lift+11.79,19,43,.32,.1)
  box(gantry,teal,s,-17.1,lift+11.95,15,.9,.17,.08)
  box(gantry,dark,s,9,lift+12.5,19,31,1.24,.25)
  for(const x of [-7,7])bolts.push([s+x,-12,lift+11.95])
  // A sloping outer skin meets the fixed cap of the crossbeam. The
  // inner column is continuous under the skin at both travel limits.
  const h=90-lift
  const core=new RoundedBoxGeometry(12,24,h,3,.63)
  core.applyMatrix4(new T.Matrix4().makeShear(0,0,0,0,-.037*side,-.013))
  mesh(gantry,core,dark,s-2.44*side,12,lift+13+h/2)
  const skin=new RoundedBoxGeometry(13,27,h,3,.87)
  skin.applyMatrix4(new T.Matrix4().makeShear(0,0,0,0,.052*side,-.013))
  mesh(gantry,skin,white,s+2.41*side,12,lift+13+h/2)
  const seam=new RoundedBoxGeometry(.24,23.8,h-1,1,.08)
  seam.applyMatrix4(new T.Matrix4().makeShear(0,0,0,0,-.037*side,-.013))
  mesh(gantry,seam,graphite,s-8.42*side,12,lift+13+h/2)
  box(gantry,black,s,12,103.15,21,26.2,.64,.16)
  box(gantry,white,s,13.2,114,22.4,28,21.2,1.3)
  box(gantry,satin,s,13.2,124.6,20,25,.36,.16)
  for(const y of [-3,-1,1,3])box(gantry,black,s+side*11.19,13,114+y,.08,12,.63,0)
  for(const y of [4,22])bolts.push([s+side*6.8,y,124.79])
 }
 for(const y of [-60,60])for(let i=-3;i<=3;i++)sockets.push([i*19,y,0])
 repeat(scene,turned([[2.18,-.05],[2.11,.014],[2.025,.025],[1.906,-.07]],48),graphite,sockets)
 repeat(scene,turned([[1.98,-.09],[1.89,.03],[1.81,.049],[1.54,.049],[1.44,.027],[1.19,-.23]],48),satin,sockets)
 repeat(scene,turned([[1.2,-.22],[1.18,-.38],[1.12,-.43],[1.2,-.56],[1.18,-.74],[1.1,-.83],[1.2,-1.1],[0,-1.1]],32),recess,sockets)
 screws(scene,anchors);screws(gantry,bolts)
 box(gantry,dark,0,16,114,148,19.5,17,.6)
 box(gantry,black,0,14.3,103.75,148,21.8,1.53,.28)
 box(gantry,dark,0,25.1,114,148,2.5,20.4,.39)
 const fabric=mat(0x3c4043,.05,.6)
 fabric.vertexColors=true;fabric.flatShading=true
 const folds=bellows()
 const left=mesh(gantry,folds,fabric,-73,0,114)
 const right=mesh(gantry,folds,fabric,11.5,0,114)
 left.scale.x=right.scale.x=61.5
 box(carriage,black,0,5,113,23,29,33,1.6)
 box(carriage,dark,0,-7,113,23.6,7.5,32,.95)
 box(carriage,white,0,-10,113,21,5.5,34,.98)
 box(carriage,graphite,0,-12.72,115,.84,.24,22,.1)
 box(carriage,teal,0,-12.84,115,.36,.1,21.8,.045)
 box(carriage,dark,0,-12.74,101,10,.4,2.25,.2)
 box(carriage,signal,0,-13,101,7,.25,.75,.11)
 for(const x of [-7.15,7.15])box(carriage,satin,x,-12.74,113,.14,.088,31,.041)
 box(carriage,satin,0,0,130.13,15,15,1.36,.48)
 box(carriage,black,0,0,131.15,12,12,.85,.26)
 box(carriage,satin,0,0,96.15,14,14,1.25,.27)
 box(probe,satin,0,0,89,10,10,112,.86)
 for(const x of [-3.86,3.86])box(probe,chrome,x,-4.99,89,.31,.066,111,.028)
 for(let i=0;i<3;i++)box(probe,dark,0,0,35+i*1.28,10.08,10.08,.28,.13)
 box(probe,black,0,0,145.35,10.35,10.35,.88,.16)
 box(probe,white,0,0,147,10.8,10.8,2.8,.68)
 box(probe,black,0,0,33,10.2,10.2,1.25,.23)
 mesh(probe,turned([[3.6,26.9],[4.85,27.65],[5.11,28.2],[5.11,31.9],[4.88,32.45]]),dark,0,0,0)
 mesh(probe,turned([[3.15,25.7],[4.25,26.02],[4.4,26.15],[4.4,26.8],[4.18,27.11],[3.6,27.3]]),chrome,0,0,0)
 mesh(probe,turned([[2.4,20],[3.2,20.61],[3.28,20.86],[3.28,25.8]]),black,0,0,0)
 for(let i=0;i<4;i++)rod(probe,satin,0,0,23.75+i*.45,3.32,.14)
 rod(probe,signal,0,0,22,3.31,.25)
 mesh(probe,turned([[1.78,17.25],[2.45,17.65],[2.5,17.86],[2.5,19.7],[2.38,20.02],[0,20.02]]),brass,0,0,0)
 mesh(probe,turned([[.68,15],[1.43,15],[1.82,15.34],[1.85,15.55],[1.85,15.75],[1.72,15.86],
  [1.85,15.97],[1.85,16.8],[1.75,17],[1.75,17.5]]),chrome,0,0,0)
 // Ø1.4 shank and Ø2 ball, with the lower pole at the measured coordinate.
 mesh(probe,turned([[.66,1.686],[.688,1.732],[.698,1.749],[.7,1.768],[.7,15.4]],112),shank(tipOrigin,metalTex),0,0,0)
 mesh(probe,new T.SphereGeometry(1,112,80).rotateX(half),red,0,0,1)
 mapBox(box(scene,milled,0,0,4.8,100,60,9.6,.06).geometry,64,12)
 const patch=new T.BufferGeometry()
 const vertices:number[]=[],uv:number[]=[],triangles:number[]=[]
 const xs=[-49.56,-40,-20,0,20,40,49.56],ys=[-29.56,-20,-10,0,10,20,29.56]
 function vertex(x:number,y:number){
  uv.push((x+50)/100,(y+30)/12)
  return vertices.push(x,y,0)/3-1
 }
 const ids=xs.map(x=>ys.map(y=>vertex(x,y)))
 for(let i=1;i<xs.length;i++)for(let j=1;j<ys.length;j++){
  const m=vertex((xs[i-1]+xs[i])/2,(ys[j-1]+ys[j])/2)
  const [a,b,c,d]=[ids[i-1][j-1],ids[i][j-1],ids[i][j],ids[i-1][j]]
  triangles.push(a,b,m,b,c,m,c,d,m,d,a,m)
 }
 // Give the 0.44 mm edge break its own normals. Sharing them with the
 // measured face would roll its reflection inward by almost ten mm.
 function bevel(values:number[],alongX:boolean,side:number){
  let previous=0
  const direction=alongX?-side:side
  for(const [i,t] of values.entries()){
   const edge=i===0||i===values.length-1?t+.44*Math.sign(t):t
   const a=alongX?vertex(t,side*29.56):vertex(side*49.56,t)
   const b=alongX?vertex(edge,side*30):vertex(side*50,edge)
   if(i){
    if(direction>0)triangles.push(previous,previous+1,b,b,a,previous)
    else triangles.push(previous,a,b,b,previous+1,previous)
   }
   previous=a
  }
 }
 for(const side of [-1,1]){bevel(xs,true,side);bevel(ys,false,side)}
 patch.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 patch.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 patch.setIndex(triangles)
 mesh(scene,patch,cut,0,0,0)
 const pos=patch.getAttribute('position')
 const marker=new T.TorusGeometry(1.6,.13,6,64)
 const dots=points.map(()=>{
  const dot=mesh(scene,marker,teal,0,0,0)
  dot.castShadow=false
  return dot
 })
 const route=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:0x17495e,transparent:true,opacity:.55}))
 scene.add(route)
 function surface(index:number){
  for(let i=0;i<pos.count;i++){
   const x=pos.getX(i),y=pos.getY(i)
   pos.setZ(i,Math.abs(x)>49.9||Math.abs(y)>29.9?9.54:10+height(index,x,y)/1000)
  }
  pos.needsUpdate=true;patch.computeVertexNormals()
  const coords:V3[]=[]
  for(const p of points.slice(0,9)){
   if(p.x<40)for(let x=p.x;x<p.x+40;x+=10)
    for(const u of [x,x+10])coords.push(new V(u,p.y,10.045+height(index,u,p.y)/1000))
   if(p.y<20)for(let y=p.y;y<p.y+20;y+=5)
    for(const v of [y,y+5])coords.push(new V(p.x,v,10.045+height(index,p.x,v)/1000))
  }
  route.geometry.setFromPoints(coords)
  route.geometry.computeBoundingSphere()
  points.forEach((p,i)=>{
   dots[i].position.set(p.x,p.y,10.085+height(index,p.x,p.y)/1000)
   dots[i].visible=route.visible&&i<required(index)
  })
 }
 let width=0,heightPx=0,framing=1,macro=0,moving=false,index=-1,selected=0,mask=0
 const labels=document.createElement('div')
 labels.className='pl-markers';labels.setAttribute('aria-hidden','true')
 root.append(labels)
 const marks=points.map((_,i)=>{
  const span=document.createElement('span')
  if(onPoint){
   span.style.pointerEvents='auto'
   span.style.cursor='pointer'
   span.title='Выбрать точку '+(i+1)
   span.onclick=()=>onPoint(i)
  }
  span.textContent=String(i+1);labels.append(span)
  return span
 })
 function draw(){
  if(width<1||heightPx<1||moving)return
  renderer.render(scene,camera)
  const matrix=new V()
  marks.forEach((span,i)=>{
   span.hidden=!dots[i].visible||framing<.76||macro>.08
   if(span.hidden)return
   span.style.opacity=String(Math.min(1,(framing-.76)/.24)*(1-macro/.08))
   matrix.copy(dots[i].position).project(camera)
   span.style.left=String((1+matrix.x)*width/2)+'px'
   span.style.top=String((1-matrix.y)*heightPx/2)+'px'
   span.className=(i===selected?'selected ':'')+(mask&(1<<i)?'taken':'')
  })
 }
 controls.addEventListener('change',draw)
 // The macro camera rides with the carriage. Its field widens on retraction,
 // keeping both the bottom of the ball and its landing point in view.
 let travel=0,steered=false
 function stopTravel(){cancelAnimationFrame(travel);travel=0}
 // Keep tracking the requested point and finish the zoom if the operator
 // starts to orbit during the transition. Their new direction takes over.
 function steer(){if(travel)steered=true}
 controls.addEventListener('start',steer)
 function level(){return index<0?10:10+height(index,tipOrigin.x,tipOrigin.y)/1000}
 function target(){
  const aim=new V(0,0,51-44*framing)
  if(macro){
   const base=level()
   aim.lerp(new V(tipOrigin.x,tipOrigin.y,base+1.35+.52*(tipOrigin.z-base)),1-(1-macro)**2.6)
  }
  return aim
 }
 function track(arm=camera.position.clone().sub(controls.target)){
  moving=true
  controls.target.copy(target())
  camera.position.copy(controls.target).add(arm)
  controls.update()
  moving=false
  resize()
 }
 function preset(angle:Angle){
  return {frame:Number(angle!=='full'),close:Number(angle==='contact'),
   arm:(angle==='full'?new V(lessonRoom(root)?-115:234,-440,lessonRoom(root)?76:186):angle==='part'?new V(110,-330,382):new V(162,-465,210)).setLength(distance)}
 }
 function move(t:number,start:ReturnType<typeof preset>,end:ReturnType<typeof preset>){
  const p=Math.min(1,Math.max(0,Number.isFinite(t)?t:0))
  const u=p*p*(3-2*p)
  framing=T.MathUtils.lerp(start.frame,end.frame,u)
  macro=T.MathUtils.lerp(start.close,end.close,u)
  route.visible=macro<.24
  dots.forEach((m,i)=>m.visible=route.visible&&(index<0||i<required(index)))
  if(steered){track();return}
  const rotation=new T.Quaternion().setFromUnitVectors(start.arm.clone().normalize(),end.arm.clone().normalize())
  const arm=start.arm.clone().applyQuaternion(new T.Quaternion().slerp(rotation,u))
  track(arm.setLength(T.MathUtils.lerp(start.arm.length(),end.arm.length(),u)))
 }
 function shot(t:number,from:Angle='full',to:Angle='part'){
  stopTravel();steered=false
  move(t,preset(from),preset(to))
 }
 function focus(angle:Angle,animate=false){
  stopTravel();steered=false
  const start={frame:framing,close:macro,arm:camera.position.clone().sub(controls.target)}
  const end=preset(angle)
  if(!animate){move(1,start,end);return}
  const then=performance.now()
  const duration=380+Math.abs(start.close-end.close)*320
  function tick(now:number){
   const t=(now-then)/duration
   move(t,start,end)
   travel=t<1?requestAnimationFrame(tick):0
  }
  travel=requestAnimationFrame(tick)
 }
 function resize(){
  const w=root.clientWidth,h=root.clientHeight
  const changed=w!==width||h!==heightPx
  width=w;heightPx=h
  if(!width||!heightPx)return
  // Leave room for the top buttons on phones, including the extreme
  // rear-left position of the lifted quill. The tour has no view bar.
  const reserve=onPoint&&width/2-.2*heightPx<270?(width<410?44:55):0
  const available=reserve?Math.max(1,heightPx-reserve-14):heightPx
  const detail=Math.max(155/width,103/heightPx),wide=Math.max(301/width,274/available)
  const lift=Math.max(0,tipOrigin.z-level())
  const close=Math.max((7.6+lift)/width,(5.7+1.12*lift)/heightPx)
  const span=wide*Math.pow(detail/wide,framing)*Math.pow(close/detail,macro)
  camera.aspect=width/heightPx
  camera.fov=T.MathUtils.radToDeg(2*Math.atan(heightPx*span/(2*distance)))
  if(reserve)camera.setViewOffset(width,heightPx,0,-(reserve-14)*.5*(1-framing),width,heightPx)
  else camera.clearViewOffset()
  if(changed)renderer.setSize(width,heightPx)
  draw()
 }
 const ro=new ResizeObserver(resize)
 ro.observe(root)
 const releaseRoom=installWorkshop(scene,root,{renderer,subject:()=>controls.target,zUp:true,table:-30.6,cameras:[camera],draw})
 focus('part')
 canvas.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','+','=','-'].includes(e.key))return
  e.preventDefault()
  steer()
  const v=camera.position.clone().sub(controls.target)
  if(e.key.startsWith('Arrow')){
   const d=(e.key==='ArrowUp'||e.key==='ArrowDown')?new V(1,0,0).applyQuaternion(camera.quaternion):new V(0,0,1)
   v.applyAxisAngle(d,e.key==='ArrowLeft'||e.key==='ArrowDown'?-.13:.13)
   camera.position.copy(v.add(controls.target))
  }else{
   const d=T.MathUtils.clamp(v.length()*(e.key==='-'?1.13:.89),controls.minDistance,controls.maxDistance)
   camera.position.copy(v.setLength(d).add(controls.target))
  }
  controls.update()
 }
 function update(next:number,point:number,observed:number,tip:Position){
  if(next!==index||tip.x!==tipOrigin.x||tip.y!==tipOrigin.y||tip.z!==tipOrigin.z)
   renderer.shadowMap.needsUpdate=true
  if(next!==index){index=next;surface(index)}
  mask=observed;selected=point
  tipOrigin.set(tip.x,tip.y,tip.z)
  left.scale.x=61.5+tip.x
  right.position.x=tip.x+11.5;right.scale.x=61.5-tip.x
  carriage.position.x=tip.x;gantry.position.y=tip.y;probe.position.z=tip.z
  dots.forEach((m,i)=>m.material=i===point?brass:observed&(1<<i)?teal:dark)
  if(macro)track()
  else draw()
 }
 function dispose(){
  releaseRoom()
  stopTravel();controls.removeEventListener('start',steer)
  ro.disconnect();controls.removeEventListener('change',draw);controls.dispose()
  const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>()
  scene.traverse(o=>{
   if(o instanceof T.InstancedMesh)o.dispose()
   if(o instanceof T.Mesh||o instanceof T.LineSegments){
    geometries.add(o.geometry)
    for(const m of ([] as T.Material[]).concat(o.material))materials.add(m)
   }
  })
  geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose())
  sun.shadow.dispose();metalTex.dispose();stoneTex.dispose();pm.dispose()
  renderer.dispose();renderer.forceContextLoss();canvas.remove();labels.remove()
 }
 return {focus,shot,update,dispose,resize,redraw:draw}
}
