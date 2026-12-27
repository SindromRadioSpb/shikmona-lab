import * as T from 'three'
import type {Pose} from './exploration'
import {virtual,type Hole} from './limits'
import {holes} from './workshop'
import {heightGauge,locators,machine,tooling} from './instruments'
import type {GaugePose} from './metrology'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {plate as P,points,g,clamp,smooth} from './model'

const V=T.Vector3,S=P.side/2,H=P.depth
const metal=new T.MeshStandardMaterial({color:0xb5bfc9,metalness:.82,roughness:.32,side:T.DoubleSide})
const ink=(color:number)=>new T.MeshBasicMaterial({color})
const blue=ink(0x1455e8),orange=ink(0xf66a19),jade=ink(0x049b7d)
const steel=new T.MeshStandardMaterial({metalness:.8,roughness:.25})
const ruby=new T.MeshPhysicalMaterial({color:0xd60936,roughness:.16,clearcoat:1})
const pin=new T.CylinderGeometry(1,1,1,48).rotateX(Math.PI/2)
const bead=new T.SphereGeometry(.72,40,24)
const halo=new T.TorusGeometry(1,.015,10,100)
const zone=new T.MeshBasicMaterial({color:0x00bd91,transparent:true,opacity:.22,depthWrite:false,side:T.DoubleSide})
function bore(x:number,y:number,r:number,dx:number,dy:number){
 // Ellipse in the plate plane, stretched along the tilt vector.
 const path=new T.Path()
 const angle=Math.atan2(dy,dx), stretch=Math.hypot(1,dx/H,dy/H)
 path.absellipse(x,y,r*stretch,r,0,Math.PI*2,true,angle)
 return path
}
export type Fixture={kind:'pins',gap:number,pattern?:Hole[]}|{kind:'bases',count:number}|{kind:'height',state:GaugePose}|{kind:'cmm',depth:number}
function solid(id:number,a:number[],d:number,sharp=false,group=false,pattern?:Hole[]){
 const outline=new T.Shape()
 outline.moveTo(-S,-S); outline.lineTo(S,-S);outline.lineTo(S,S);outline.lineTo(-S,S);outline.closePath()
 const drills=points.map(([X,Y],i)=>{
 const item=pattern?.[i]
 const [x,y,u=x,v=y]=item?[item.x,item.y]:group?holes[i]:i===id?a:[0,0]
 const dx=(u-x)/1000,dy=(v-y)/1000,cx=X-S,cy=Y-S
 outline.holes.push(bore(cx+x/1000,cy+y/1000,(item?item.d/1000:i===id?d:g.diameter)/2,dx,dy))
 return {cx,cy,dx,dy}
 })
 const bevel=sharp?0:.19
 // Keep the specified bore diameter along the wall. The edge break only opens the mouths.
 const geom=new T.ExtrudeGeometry(outline,{depth:H-2*bevel,bevelSize:bevel,bevelOffset:-bevel,bevelThickness:bevel,bevelEnabled:!sharp,bevelSegments:4,curveSegments:sharp?128:48})
 geom.translate(0,0,-H+bevel)
 const pos=geom.getAttribute('position')
 for(let i=0;i<pos.count;i++){
 const X=pos.getX(i),Y=pos.getY(i),s=-pos.getZ(i)/H
 for(const {cx,cy,dx,dy} of drills)if(Math.hypot(X-cx,Y-cy)<7)pos.setXYZ(i,X+s*dx,Y+s*dy,-H*s)
 }
 geom.computeVertexNormals()
 return geom
}
export function viewer(root:HTMLElement,labels:HTMLElement,onSelect:(id:number)=>void,stop:()=>void){
 const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.toneMappingExposure=.64
 renderer.setPixelRatio(Math.min(devicePixelRatio,2))
 const canvas=renderer.domElement
 root.prepend(canvas)
 canvas.tabIndex=0;canvas.setAttribute('aria-label','Вращение детали стрелками, масштаб клавишами плюс и минус')
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-40,40,40,-40,.1,700)
 const overview=new T.OrthographicCamera(-135,135,115,-115,.1,900)
 overview.position.set(225,-418,218);overview.up.set(0,0,1);overview.lookAt(0,0,53)
 const cmm=machine(),gauge=heightGauge(),pins=tooling(),bases=locators(),caliber=tooling(virtual/1000)
 scene.add(cmm.root,gauge.root,pins,bases.root,caliber)
 let rig:Fixture['kind']|undefined,wide=false
 const floor=new T.Mesh(new T.PlaneGeometry(800,800),new T.ShadowMaterial({opacity:.085}))
 floor.receiveShadow=true
 scene.add(floor)
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFShadowMap
 const rim=new T.DirectionalLight(0xcce6ff,1.1)
 rim.position.set(74,5,26);scene.add(rim)
 const env=new T.PMREMGenerator(renderer)
 const room=new RoomEnvironment()
 // Rectangular softboxes reflected in the machined faces.
 const panel=(x:number,y:number,z:number,width:number,height:number,value:number)=>{
  const material=new T.MeshBasicMaterial({color:new T.Color(value,value*.985,value*.96)})
  const light=new T.Mesh(new T.PlaneGeometry(width,height),material)
  light.position.set(x,y,z);light.lookAt(0,0,0);room.add(light)
 }
 panel(-1.7,2.7,2.05,3.75,1.15,5)
 panel(2.1,-2.8,.85,.8,3,4)
 panel(-2.7,-1.45,1.15,1.25,3.9,3)
 panel(1,2.85,-.5,.9,3,.01)
 scene.environment=env.fromScene(room,.04).texture
 scene.environmentIntensity=.82
 env.dispose();room.dispose()
 const sun=new T.DirectionalLight(0xfff5de,2.05);sun.position.set(-85,-95,195);scene.add(sun)
 sun.castShadow=true
 sun.shadow.mapSize.set(1536,1536)
 sun.shadow.camera.near=1;sun.shadow.camera.far=500
 sun.shadow.normalBias=.034;sun.shadow.bias=-.000018;sun.shadow.radius=5
 function equipment(next?:Fixture['kind']){
  rig=next
  cmm.root.visible=rig==='cmm';gauge.root.visible=rig==='height'
  caliber.visible=false
  pins.visible=rig==='pins';bases.root.visible=rig==='bases'
  floor.visible=!!rig
  floor.position.z=rig==='cmm'?-H-29:rig==='height'?-17.7:rig==='pins'?-38:-19.7
  const r=rig==='cmm'?154:rig==='height'?100:52
  Object.assign(sun.shadow.camera,{left:-r,right:r,bottom:-r,top:r})
  sun.shadow.camera.updateProjectionMatrix()
  renderer.shadowMap.enabled=!!rig
 }
 equipment()
 scene.add(new T.HemisphereLight(0xe9f6ff,0x7890b0,1.0))
 const body=new T.Mesh(new T.BufferGeometry(),metal)
 body.receiveShadow=body.castShadow=true
 scene.add(body)
 const grain=new Uint8Array(512*512)
 let seed=314
 for(let i=0;i<grain.length;i++){seed=(seed*16807)%2147483647;grain[i]=184+Math.floor(71*seed/2147483647)}
 const texture=new T.DataTexture(grain,512,512,T.RedFormat)
 texture.wrapS=texture.wrapT=T.RepeatWrapping
 texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;texture.generateMipmaps=true;texture.needsUpdate=true
 metal.onBeforeCompile=(shader)=>{
 shader.uniforms.grain={value:texture}
 shader.vertexShader='varying vec3 vLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vLocal=position;')
 shader.fragmentShader='uniform sampler2D grain; varying vec3 vLocal;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 p=vLocal;
    vec3 n=abs(normalize(cross(dFdx(p),dFdy(p))));
    float cut=texture2D(grain,vec2(p.x+p.y,p.z)*vec2(.012,.059)).r;
    float top=texture2D(grain,p.xy*vec2(.006,.061)).r;
    float milling=mix(cut,top,n.z);
    float inner=1.0-smoothstep(23.0,24.7,max(abs(p.x),abs(p.y)));
    float depth=clamp(-p.z/8.,0.,1.);
    float occlusion=1.-inner*(1.-n.z)*.52*sin(depth*3.14159);
    float brush=length(vec2(p.x+48.0,p.y*0.24+7.0))*12.5;
    float arcs=sin(brush)*exp(-.35*fwidth(brush));
    milling+=.046*arcs*n.z;
    // Long, shallow face-mill passes and a grazing highlight across the plate.
    float band=dot(p.xy,vec2(.08,.045));
    milling+=n.z*(.085*cos(band)+.035*sin(band*3.3));
    milling+=.034*(1.-n.z)*cos(p.z*24.)*exp(-fwidth(p.z)*12.);
    diffuseColor.rgb *= (.46+.57*milling)*occlusion;
   `).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=clamp(roughnessFactor+(milling-.86)*.55,.16,.52);
   `).replace('#include <opaque_fragment>',`
    outgoingLight *= occlusion*(.64+.43*milling);
    #include <opaque_fragment>
   `)
 }
 const extras=new T.Group();scene.add(extras)
 camera.up.set(0,0,1)
 const controls=new OrbitControls(camera,canvas)
 controls.enablePan=false;controls.minZoom=.65;controls.maxZoom=18
 const target=new V(0,0,-H/2)
 function look(angle=.61,tilt=.73,zoom=1,focus=target){
 controls.minZoom=zoom<.5?.16:zoom<.65?.38:.65
 camera.position.set(Math.sin(angle)*Math.sin(tilt),-Math.cos(angle)*Math.sin(tilt),Math.cos(tilt)).multiplyScalar(120).add(focus)
 camera.up.set(0,0,1)
 camera.zoom=zoom;camera.lookAt(focus);camera.updateProjectionMatrix()
 controls.target.copy(focus);controls.update()
 }
 look()
 let w=1,h=1,key='',id=3,base=-1,probe=false
 function project(v:T.Vector3){
 const p=v.clone().project(camera)
 return [(p.x+1)*w/2,(1-p.y)*h/2]
 }
 let highlighted:{axis:string,value:number}|undefined
 function dimension(value?:{axis:string,value:number}){highlighted=value}
 function annotation(){
  if(!highlighted)return ''
  const side=highlighted.axis==='X'
  const far=g.far-S,near=far-highlighted.value
  const at=(n:number)=>project(new V(side?n:far,side?far:n,.4))
  const [x1,y1]=at(near),[x2,y2]=at(far)
  const x=(x1+x2)/2,y=(y1+y2)/2
  return `<svg width="${w}" height="${h}" aria-hidden="true"><path stroke="#155bdc" stroke-width="3" d="M${x1} ${y1} L${x2} ${y2}"/>
  <circle cx="${x1}" cy="${y1}" r="4" fill="#155bdc"/><circle cx="${x2}" cy="${y2}" r="4" fill="#155bdc"/>
  <rect x="${x-33}" y="${y-14}" width="66" height="28" fill="white" stroke="#155bdc"/>
  <text x="${x}" y="${y+5}">${highlighted.value} мм</text></svg>`
 }
 let framing=false
 function draw(){
 if(framing||!w||!h)return
 if(rig==='cmm'&&!wide){
  const left=Math.round(w*(w<560?.48:.46)),right=w-left
  const span=Math.max(239*left/h,275)
  overview.left=-span/2;overview.right=span/2
  overview.top=span*h/left/2;overview.bottom=-overview.top
  overview.updateProjectionMatrix()
  renderer.setScissorTest(true)
  renderer.setScissor(0,0,left,h);renderer.setViewport(0,0,left,h)
  renderer.render(scene,overview)
  renderer.setScissor(left,0,right,h);renderer.setViewport(left,0,right,h)
  const side=camera.right
  camera.left=-side*right/w;camera.right=side*right/w
  camera.updateProjectionMatrix()
  renderer.render(scene,camera)
  camera.left=-side;camera.right=side;camera.updateProjectionMatrix()
  renderer.setScissorTest(false);renderer.setViewport(0,0,w,h)
 }else renderer.render(scene,camera)
 if(rig){labels.innerHTML='';return}
 labels.innerHTML=points.map(([X,Y],i)=>{
 const [x,y]=project(new V(X-S,Y-S,0))
 return '<button aria-label="Отверстие H'+(i+1)+'" data-id="'+i+'" class="tag '+(id===i?'chosen':'')+'" style="left:'+x+'px;top:'+y+'px">H'+(i+1)+'</button>'
 }).join('')+[[ -S,0,-4],[0,-S,-4],[0,0,0]].map((v,i)=>{
 const [x,y]=project(new V(...v))
 return '<span class="datum '+(base===i?'hot':'')+'" style="left:'+x+'px;top:'+y+'px">'+g.datums[i]+'</span>'
 }).join('')
 if(highlighted)labels.insertAdjacentHTML('beforeend',annotation())
 labels.classList.toggle('probing',probe)
 }
 labels.onclick=e=>{const n=(e.target as HTMLElement).dataset.id;if(n!==undefined)onSelect(+n)}
 controls.addEventListener('start',stop)
 controls.addEventListener('change',draw)
 canvas.onkeydown=e=>{
 const v=camera.position.clone().sub(controls.target)
 if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-'].includes(e.key)){
 e.preventDefault();stop()
 if(e.key.startsWith('Arrow'))v.applyAxisAngle(e.key==='ArrowUp'||e.key==='ArrowDown'?new V(1,0,0).applyQuaternion(camera.quaternion):new V(0,0,1),['ArrowLeft','ArrowDown'].includes(e.key)?-.12:.12)
 else camera.zoom=Math.max(controls.minZoom,Math.min(18,camera.zoom*(e.key==='-'?.9:1.1)))
 camera.position.copy(v.add(controls.target));camera.updateProjectionMatrix();controls.update();draw()
 }}
 function resize(){
 w=root.clientWidth;h=root.clientHeight;if(!w||!h)return
 renderer.setSize(w,h)
 const k=Math.max(80/w,68/h)
 Object.assign(camera,{left:-w*k/2,right:w*k/2,top:h*k/2,bottom:-h*k/2})
 camera.updateProjectionMatrix();draw()
 }
 new ResizeObserver(resize).observe(root)
 resize()
 function update(index:number,a:number[],d:number,ghost:boolean,datum:number,time:number|null,touch:number|null,fixture?:Fixture){
 id=index;base=datum;probe=touch!==null||ghost||!!fixture
 if(w!==root.clientWidth||h!==root.clientHeight)resize()
 if(rig!==fixture?.kind)equipment(fixture?.kind)
 body.rotation.set(0,0,0);body.position.set(0,0,0)
 const sharp=fixture?.kind==='pins'
 const group=fixture?.kind==='cmm'
 const pattern=fixture?.kind==='pins'?fixture.pattern:undefined
 const hash=[id,...a,d,sharp,group,pattern&&JSON.stringify(pattern)].join()
 if(key!==hash){body.geometry.dispose();body.geometry=solid(id,a,d,sharp,group,pattern);key=hash}
 metal.transparent=ghost;metal.opacity=ghost?.29:1;metal.depthWrite=!ghost
 extras.clear()
 const [X,Y]=points[id].map(n=>n-S),[x,y,u=x,v=y]=a
 function mesh(geo:T.BufferGeometry,mat:T.Material,x:number,y:number,z:number){
 const obj=new T.Mesh(geo,mat);obj.position.set(x,y,z);extras.add(obj);return obj
 }
 function rod(mat:T.Material,x:number,y:number,z:number,r:number,len:number){
 const m=mesh(pin,mat,x,y,z);m.scale.set(r,r,len);return m
 }
 if(fixture?.kind==='pins'){
 pins.visible=!pattern
 caliber.visible=!!pattern
 const tool=pattern?caliber:pins
 tool.position.z=-H-fixture.gap
 floor.position.z=tool.position.z-8.2
 mesh(halo,blue,X+(pattern?.[id].x??0)/1000,Y+(pattern?.[id].y??0)/1000,.05).scale.setScalar(d/2+.55)
 draw();return
 }
 if(fixture?.kind==='bases'){
 bases.place(fixture.count)
 draw();return
 }
 if(fixture?.kind==='height'){
 gauge.place(body,fixture.state)
 draw();return
 }
 for(const z of [0.08,-H-.08])mesh(halo,blue,X,Y,z).scale.setScalar(d/2+.52)
 if(fixture?.kind==='cmm'){
 const t=fixture.depth/H
 const cx=X+(x+(u-x)*t)/1000,cy=Y+(y+(v-y)*t)/1000
 const trace=mesh(halo,orange,cx,cy,-fixture.depth)
 trace.rotation.z=Math.atan2(v-y,u-x)
 trace.scale.set((d/2-.04)*Math.hypot(1,(u-x)/(1000*H),(v-y)/(1000*H)),d/2-.04,d/2)
 }
 if(touch===null&&!fixture){
 const zScale=ghost?30:1
 rod(blue,X,Y,-4,ghost?.045:.035,14)
 rod(zone,X,Y,-4,g.T*zScale/2,H)
 for(const z of [0,-H])mesh(halo,jade,X,Y,z).scale.setScalar(g.T*zScale/2)
 const delta=new V((u-x)*zScale/1000,(v-y)*zScale/1000,-H)
 const ax=rod(orange,X+(x+u)*zScale/2000,Y+(y+v)*zScale/2000,-H/2,ghost?.08:.035,delta.length())
 ax.quaternion.setFromUnitVectors(new V(0,0,1),delta.normalize())
 }
 if(fixture?.kind==='cmm'&&touch===null)cmm.place(X+x/1000,Y+y/1000,3.6)
 if(touch!==null){
 const j=Math.min(3,Math.floor(touch)),part=touch-j
 const ang=[Math.PI,0,-Math.PI/2,Math.PI/2][j]
 const r=(d/2-.72)*smooth((part-.24)/.2)*smooth((.76-part)/.2)
 const depth=fixture?.kind==='cmm'?fixture.depth:4
 const px=X+(x+(u-x)*depth/H)/1000+r*Math.cos(ang),py=Y+(y+(v-y)*depth/H)/1000+r*Math.sin(ang)
 const safe=fixture?.kind==='cmm'?3.6:9
 const z=safe-(safe+depth)*smooth(part/.23)*smooth((1-part)/.23)
 if(fixture?.kind==='cmm'){
  cmm.place(px,py,z)
  draw();return
 }
 mesh(bead,ruby,px,py,z)
 rod(steel,px,py,z+7,.31,14);rod(steel,px,py,z+15,1.6,4);rod(steel,px,py,z+23,2.5,12)
 }
 if(time!==null){
 const f=smooth((time-16)/7),m=smooth((time-10)/5)
 look(.61*m+-.94*smooth((time-35)/22),.005+.74*m+.63*smooth((time-62)/7),1+1.9*f+.85*smooth((time-36)/7),new V(X*f,Y*f,-4))
 }
 draw()
 }
 function pose():Pose{
  return {position:camera.position.toArray(),target:controls.target.toArray(),zoom:camera.zoom}
 }
 function restorePose(saved:Pose){
  controls.minZoom=.65
  camera.position.fromArray(saved.position)
  controls.target.fromArray(saved.target)
  camera.zoom=saved.zoom
  camera.updateProjectionMatrix()
  controls.update()
  draw()
 }
 function cmmView(i:number,full=wide){
  wide=full
  const [x,y]=points[i]
  if(full){
   look(.47,1.22,.257,new V(0,0,53))
   camera.position.sub(controls.target).normalize().multiplyScalar(440).add(controls.target)
   controls.update()
  }else look(.43,.62,Math.min(3.35,2.55*Math.max(.64,w/h)),new V(x-S,y-S,-2))
  draw()
 }
 function moveCmm(from:number,to:number,t:number){
  if(rig!=='cmm')return
  const [x,y]=points[from].map((p,k)=>T.MathUtils.lerp(p,points[to][k],t)-S)
  const [dx,dy]=holes[from].slice(0,2).map((p,k)=>T.MathUtils.lerp(p,holes[to][k],t)/1000)
  cmm.place(x+dx,y+dy,3.6+6*Math.sin(t*Math.PI))
  if(!wide){
   const center=new V(x,y,-2)
   camera.position.sub(controls.target).add(center)
   controls.target.copy(center);controls.update()
  }
  draw()
 }
 function gaugeView(){
  look(.34,1.31,.53,new V(9,-6,31))
  draw()
 }
 function direct(az:number,angle:number,zoom:number,xyz:number[]){
  // Set the whole camera before rendering the matching geometry.
  framing=true
  wide=true
  look(az,angle,zoom,new V(...xyz))
  camera.position.sub(controls.target).normalize().multiplyScalar(400).add(controls.target)
  controls.update()
  framing=false
 }
 return {dimension,direct,update,pose,restorePose,cmmView,moveCmm,gaugeView,setup:(bases:boolean)=>{look(bases?-.81:.65,bases?1.06:1.08,bases?.745:.76,new V(0,0,bases?-6:-14));draw()},focus:(i:number)=>{const [x,y]=points[i];look(.61,.73,2.65,new V(x-S,y-S,-4));draw()},home:()=>{look();draw()},draw}
}
