import * as T from 'three'
import {lane,laneEdge,laneAt,laneLevel,fenceOffset,vergeRise,hedgePatches,rosettes} from './serviceLane'
import {loadQuay,quayHardware} from './quayHardware'
import {kerbFinish,kerbCourse} from './kerb'
import weatherSample from './entry-weather.jpg'
import {parkedCars} from './cars'
import {mergeGeometries,toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js'
import concreteUrl from './yardSurveyConcrete.jpg'
import asphaltUrl from './yardSurveyAsphalt.jpg'
import paintUrl from './yardSurveyPaint.jpg'

type Point=[number,number,number]
type Plan=[number,number]
type Finish='soil'|'asphalt'|'concrete'|'render'|'paving'|'galvanized'|'rust'|'blue'|'ochre'|'rubber'|'glazing'|'white'|'red'|'kerbBlue'|'hoop'|'paint'|'screen'|'wire'|'diffuser'|'flagstone'
const up=new T.Vector3(0,1,0)

/** Coastal service yard in the local frame of the laboratory. Anchors follow the public overhead view.
 * The cladding, screen, hoops, entry kerbs and southern paintwork are interpreted from the selected ground photographs.
 */
export async function yardSurvey(mapHeight:(x:number,z:number)=>number){
 const loader=new T.TextureLoader()
 const deck=1.612
 const [aggregate,road,paint,cars,wearMap,quay]=await Promise.all([loader.loadAsync(concreteUrl),loader.loadAsync(asphaltUrl),
  loader.loadAsync(paintUrl),parkedCars(deck,laneLevel(-36)),loader.loadAsync(weatherSample),loadQuay()])
 wearMap.wrapS=wearMap.wrapT=T.RepeatWrapping;wearMap.anisotropy=4
 for(const tex of [aggregate,road,paint]){tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8}
 for(const tex of [aggregate,road])tex.wrapS=tex.wrapT=T.RepeatWrapping
 const surface=(color:number,roughness:number,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness})
 const materials:Record<Finish,T.MeshStandardMaterial>={
  flagstone:surface(0xb4ac9c,.81),
  diffuser:new T.MeshStandardMaterial({color:0xcfc3aa,roughness:.63,emissive:0xffdfac,emissiveIntensity:.54}),
  soil:surface(0x473d2e,.95),asphalt:surface(0xd7cfc4,.94),
  concrete:surface(0xd6d6ca,.88),render:surface(0xd0d1c5,.84),paving:surface(0xc8cbca,.90),
  galvanized:surface(0x828a88,.50,.43),rust:surface(0x785745,.79,.24),
  blue:surface(0x35596f,.68,.34),ochre:surface(0xc38c47,.63,.33),
  rubber:surface(0x343b39,.86),glazing:surface(0x26343b,.146,.41),
  white:surface(0xc9cbc0,.81),red:surface(0x9a6559,.85),kerbBlue:surface(0x68849a,.86),
  hoop:surface(0xc6cbba,.70,.05),paint:surface(0xffffff,.86),screen:surface(0xb0a183,.90),wire:surface(0x786e62,.59,.41)
 }
 // Salt and old road paint on the low kerbs. The same enamel occurs
 // on higher metal frames, which are left unweathered by this mask.
 for(const mat of [materials.white,materials.red,materials.kerbBlue]){
  mat.userData.weathering=wearMap
  mat.onBeforeCompile=s=>{
   s.uniforms.roadWear={value:wearMap}
   s.fragmentShader='uniform sampler2D roadWear;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec3 kerbPoint=cameraPosition-vViewPosition*mat3(viewMatrix);
    vec2 kerbUV=kerbPoint.xz+kerbPoint.y*vec2(.55,-.79);
    vec3 weatherCoat=texture2D(roadWear,kerbUV*.81).rgb;
    vec3 weatherDetail=texture2D(roadWear,kerbUV*3.51+weatherCoat.r*.037).rgb;
    float scratch=1.-smoothstep(.255,.353,.59*weatherCoat.r+.41*weatherDetail.g);
    float atFoot=1.-smoothstep(1.605,1.78,kerbPoint.y);
    vec3 pitted=mix(diffuseColor.rgb,vec3(.175,.163,.146),scratch*.86);
    pitted*=.56+.52*weatherDetail.r+.37*weatherCoat.g;
    pitted*=1.-atFoot*vec3(.22,.255,.31);
    diffuseColor.rgb=mix(diffuseColor.rgb,pitted,1.-smoothstep(1.90,2.15,kerbPoint.y));`)
  }
 }
 materials.white.roughness=.69;materials.white.metalness=.04
 materials.blue.roughness=.29;materials.glazing.color.set(0x1a2225)
 materials.glazing.envMapIntensity=.23
 materials.concrete.map=aggregate;materials.render.map=aggregate;materials.paving.map=road;materials.paint.map=paint
 materials.concrete.bumpMap=materials.render.bumpMap=aggregate;materials.concrete.bumpScale=.025;materials.render.bumpScale=.010
 materials.paving.bumpMap=road;materials.paving.bumpScale=.028
 for(const m of [materials.concrete,materials.render]){
  m.userData.weathering=wearMap
  m.onBeforeCompile=shader=>{
   shader.uniforms.cementWear={value:wearMap}
   shader.vertexShader='varying vec3 yardPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nyardPoint=position;')
   shader.fragmentShader='uniform sampler2D cementWear;varying vec3 yardPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec3 p=yardPoint;
    vec2 faceUv=vec2(p.x*.71+p.z*.89,p.y);
    float run=texture2D(map,faceUv*vec2(.45,.084)).r;
    float drip=texture2D(map,faceUv*vec2(1.13,.094)).g;
    float joint=min(fract(p.y/.59),1.-fract(p.y/.59));
    float line=1.-smoothstep(.004,.019+fwidth(joint),joint);
    diffuseColor.rgb*=.70+.39*run+.19*drip-.075*line;
    vec3 wash=texture2D(cementWear,faceUv*vec2(.32,.28)).rgb;
    vec3 ribbon=texture2D(cementWear,faceUv*vec2(.81,.072)+wash.r*.015).rgb;
    float seamEdge=abs(fract(p.x*.393+.12)-.5);
    float wearLine=(1.-smoothstep(.002,.009+fwidth(seamEdge),seamEdge));
    float saltStain=1.-smoothstep(.19,.57,ribbon.r+.21*wash.g);
    diffuseColor.rgb*=.64+.46*wash.r+.26*ribbon.g+.11*wash.b-.29*wearLine;
    diffuseColor.rgb*=1.-vec3(.34,.42,.51)*saltStain;
    float south=1.-smoothstep(.28,1.35,abs(p.z+23.70-(p.x-3.4)*.124));
    float broken=1.-smoothstep(.32,.49,wash.r*.33+ribbon.g*.35+run*.32);
    float saltShadow=smoothstep(2.92,3.39,p.y+.14*ribbon.r)*(1.-smoothstep(3.37,3.46,p.y));
    float algae=1.-smoothstep(1.4,2.13,p.y+.33*wash.r-.29*ribbon.g);
    diffuseColor.rgb*=1.-south*(vec3(.28,.38,.45)*broken+vec3(.12,.14,.14)*saltShadow+vec3(.33,.31,.32)*algae);
    float low=1.-smoothstep(1.04,2.48,p.y+.2*sin(p.x*1.02));
    diffuseColor.rgb*=vec3(1.)-low*(vec3(.15,.14,.16)+.14*vec3(run));
    `)
  }
 }
 materials.glazing.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 yardGlass;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nyardGlass=position;')
  shader.fragmentShader='varying vec3 yardGlass;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 yardReflect=reflect(normalize(-vViewPosition),normal)*mat3(viewMatrix);
   float skyRatio=smoothstep(-.10,.63,yardReflect.y);
   float runoff=sin(yardGlass.x*83.+yardGlass.z*131.+sin(yardGlass.y*3.));
   float tint=smoothstep(.86,1.16,yardGlass.y-1.64);
   outgoingLight*=.47+.26*tint+.024*runoff;
   float bevelled=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
   float low=1.-smoothstep(2.53,3.22,yardGlass.y);
   outgoingLight+=vec3(.027,.039,.046)*skyRatio*(.74-.31*low)+vec3(.093,.12,.13)*bevelled;
   #include <opaque_fragment>`)
 }
 materials.asphalt.map=road;materials.asphalt.bumpMap=road;materials.asphalt.bumpScale=.013
 materials.asphalt.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 apronP=vMapUv*3.37;
   float oil=texture2D(map,mat2(.44,.81,-.81,.44)*apronP*.134).g;
   float dust=texture2D(map,apronP*.017).g;
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.333,.31)*(.68+.7*oil),.54);
   float cars=(1.-smoothstep(.1,1.3,abs(mod(apronP.x+44.63+1.59,3.18)-1.59)))*(1.-smoothstep(.21,2.44,abs(apronP.y+13.)));
   diffuseColor.rgb*=.76+.41*oil+.31*dust-.23*cars*smoothstep(.35,.80,1.-oil);`)
 }
 for(const key of ['blue','white','rubber','galvanized','glazing'] as const)materials[key].side=T.DoubleSide
 materials.paving.userData.weathering=wearMap
 materials.paving.onBeforeCompile=s=>{
  s.uniforms.laneWeather={value:wearMap}
  s.fragmentShader='uniform sampler2D laneWeather;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 pavingUV=vMapUv*vec2(1.23,1.65);
   float wear=texture2D(map,pavingUV*.21).r;
   vec2 joint=abs(fract(pavingUV)-.5);
   float gap=.008+fwidth(max(joint.x,joint.y));
   float mortar=smoothstep(.5-gap,.5,max(joint.x,joint.y));
   vec3 dustPattern=texture2D(laneWeather,vMapUv*.61).rgb;
   float trace=texture2D(laneWeather,vMapUv*vec2(.24,1.07)).r;
   diffuseColor.rgb*=.41+.22*wear+.42*dustPattern.r+.26*trace+.19*dustPattern.g-.15*mortar;`)
 }
 materials.screen.side=materials.hoop.side=materials.paint.side=T.DoubleSide

 // Galvanizing and rust use a common pattern through the corners of each
 // post. Scale on the sloped braces comes from the projected metre UVs.
 for(const m of [materials.rust,materials.galvanized,materials.ochre,materials.blue,materials.rubber]){
  m.bumpMap=wearMap;m.bumpScale=m===materials.rubber?.0008:.0038
  m.roughnessMap=wearMap
  m.onBeforeCompile=s=>{
   s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 uvSalt=vRoughnessMapUv;
    vec3 fleck=texture2D(roughnessMap,uvSalt*4.76).rgb;
    vec3 rustMap=texture2D(roughnessMap,uvSalt*vec2(1.7,.52)+fleck.r*.015).rgb;
    float spots=1.-smoothstep(.245,.47,rustMap.r*.6+fleck.g*.4);
    diffuseColor.rgb*=clamp(.22+.81*fleck.g+.39*rustMap.r,.42,1.18);
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.71,.34,.15),spots*.91);`)
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
     roughnessFactor=clamp(.15+.88*roughnessFactor+.38*spots,.25,.99);`)
  }
 }
 materials.flagstone.map=aggregate
 materials.flagstone.bumpMap=aggregate;materials.flagstone.bumpScale=.009
 materials.flagstone.onBeforeCompile=s=>{
  s.uniforms.leak={value:wearMap}
  s.fragmentShader='uniform sampler2D leak;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 paving=vMapUv;
   vec3 pressure=texture2D(leak,paving*.62).rgb;
   float yRow=floor(paving.y/.203);
   vec2 cell=vec2(paving.x/.307+.5*mod(yRow,2.),paving.y/.203);
   float grit=texture2D(leak,paving*2.46).b;
   vec2 margin=abs(fract(cell)-.5);
   float joint=.5-max(margin.x,margin.y);
   float aa=min(.27,max(fwidth(paving.x/.307),fwidth(paving.y/.203)));
   float crack=1.-smoothstep(.004,.019+aa*.46,joint+.015*(grit-.5));
   float variation=fract(sin(dot(floor(cell),vec2(11.63,6.81)))*2398.04);
   diffuseColor.rgb=mix(vec3(.315,.279,.229),diffuseColor.rgb,.48);
   diffuseColor.rgb*=.64+.23*variation+.29*pressure.r+.21*grit;
   vec2 q=cameraPosition.xz-(vViewPosition*mat3(viewMatrix)).xz;
   vec2 foot=max(abs(q-vec2(-51.,13.55))-vec2(.675,.427),vec2(0.));
   float cementSeat=1.-smoothstep(.0,.18,length(foot));
   float seamDark=1.-smoothstep(.0,.14,min(paving.y,1.80-paving.y));
   float silt=smoothstep(.51,.79,.39*pressure.r+.34*pressure.b+.32*grit+.18*seamDark);
   diffuseColor.rgb*=1.-.66*crack*(1.-smoothstep(.10,.30,aa));
   diffuseColor.rgb*=clamp(.55+.33*pressure.r+.49*grit+.27*texture2D(map,paving*3.).g,.55,1.33);
   diffuseColor.rgb*=1.-.36*cementSeat-.19*seamDark-.24*silt;
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.123,.117,.082),silt*.24);`)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=clamp(.77+.23*(pressure.g-.45)+.1*crack,.49,.98);`)
 }
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=256
 const ctx=canvas.getContext('2d')!
 ctx.clearRect(0,0,256,256);ctx.strokeStyle='rgba(239,239,232,.94)';ctx.lineWidth=1.65
 ctx.beginPath()
 for(let x=0;x<=256;x+=256/12){ctx.moveTo(x,0);ctx.lineTo(x,256)}
 for(const y of [0,36,74,112,150,188,225,256]){ctx.moveTo(0,y);ctx.lineTo(256,y)}
 ctx.stroke()
 const gridTex=new T.CanvasTexture(canvas);gridTex.wrapS=gridTex.wrapT=T.RepeatWrapping;gridTex.anisotropy=8
 materials.wire.alphaMap=gridTex
 // AlphaMap reads the green channel. Set the line pattern in RGB on a black backing, including antialiased edges.
 ctx.globalCompositeOperation='destination-over';ctx.fillStyle='black';ctx.fillRect(0,0,256,256);gridTex.needsUpdate=true
 materials.wire.transparent=true;materials.wire.opacity=.93;materials.wire.depthWrite=false
 materials.wire.side=T.DoubleSide;materials.wire.forceSinglePass=true

 const group=new T.Group();group.name='Photographed service frontage'
 const parts=new Map<Finish,T.BufferGeometry[]>()
 const vec=(p:Point)=>new T.Vector3(...p)
 const mapYaw=T.MathUtils.degToRad(-38),cs=Math.cos(mapYaw),sn=Math.sin(mapYaw)
 const ground=(x:number,z:number)=>mapHeight(9+cs*x+sn*z,6-sn*x+cs*z)
 let state=31125;const random=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296
 function add(key:Finish,source:T.BufferGeometry,uvMode:'metre'|'mapped'='metre'){
  const g=source.index?source.toNonIndexed():source
  if(source.index)source.dispose()
  if(uvMode==='metre'){
   const positions=g.getAttribute('position'),normals=g.getAttribute('normal'),uv=new Float32Array(positions.count*2)
   for(let i=0;i<positions.count;i++){
    const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i)
    const nx=Math.abs(normals.getX(i)),ny=Math.abs(normals.getY(i)),nz=Math.abs(normals.getZ(i))
    const size=key==='paving'?3.4:key==='asphalt'?3.37:1.7
    uv[i*2]=(nx>ny&&nx>nz?z:x)/size
    uv[i*2+1]=(ny>nx&&ny>nz?z:y)/size
   }
   g.setAttribute('uv',new T.BufferAttribute(uv,2))
  }
  let collection=parts.get(key);if(!collection){collection=[];parts.set(key,collection)}
  collection.push(g)
 }
 function box(key:Finish,x:number,y:number,z:number,w:number,h:number,d:number,rotation=0){
  add(key,new T.BoxGeometry(w,h,d).rotateY(rotation).translate(x,y,z))
 }
 function beam(key:Finish,a:Point,b:Point,r:number,sides=8){
  const aa=vec(a),bb=vec(b),dir=bb.clone().sub(aa)
  if(dir.length()<.001)return
  const g=new T.CylinderGeometry(r,r,dir.length(),sides)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,dir.normalize()))
  const mid=aa.lerp(bb,.5);add(key,g.translate(mid.x,mid.y,mid.z))
 }
 function quad(key:Finish,a:Point,b:Point,c:Point,d:Point,texture?:number[]){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c,...d],3))
  g.setAttribute('uv',new T.Float32BufferAttribute(texture??[0,0,1,0,1,1,0,1],2));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals()
  add(key,g,texture?'mapped':'metre')
 }
 function rail(key:Finish,a:Plan,b:Plan,y:number,h:number,depth:number){
  const dx=b[0]-a[0],dz=b[1]-a[1]
  box(key,(a[0]+b[0])/2,y,(a[1]+b[1])/2,Math.hypot(dx,dz),h,depth,-Math.atan2(dz,dx))
 }
 const between=(a:Plan,b:Plan,t:number):Plan=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
 const posts:[number,number,number,number][]=[]
 function fence(a:Plan,b:Plan,sill:number,height:number,solid:boolean){
  const length=Math.hypot(a[0]-b[0],a[1]-b[1]),spans=Math.max(1,Math.round(length/2.55))
  const dx=(b[0]-a[0])/length,dz=(b[1]-a[1])/length
  for(let j=0;j<spans;j++){
   const p=between(a,b,j/spans),q=between(a,b,(j+1)/spans)
   const foot=Math.max(.21,ground((p[0]+q[0])*.5,(p[1]+q[1])*.5))-.12
   const cap=sill+(solid?.035*(random()-.5):0)
   const toe=Math.min(cap-.04,foot,ground(...p)-.32,ground(...q)-.32)
   if(height>0&&height<1.2){
    const courses=Math.max(1,Math.round((cap-toe)/.61))
    for(let k=0;k<courses;k++){
     const h=(cap-toe)/courses,lo=between(p,q,.003),hi=between(p,q,.997)
     rail('concrete',lo,hi,toe+h*(k+.5),h-.025,.239+(random()-.5)*.029)
    }
   }else rail('concrete',p,q,(toe+cap)/2,cap-toe,.225)
   rail(solid?'concrete':'galvanized',p,q,cap+.019,.044,.26)
   const normal:Plan=[dz,-dx],shift=(pt:Plan,v:number):Plan=>[pt[0]+normal[0]*v,pt[1]+normal[1]*v]
   const P=shift(p,.125),Q=shift(q,.125)
   if(solid){
    rail('rubber',P,between(P,Q,.007),cap-.75,1.48,.011)
    if(j%3!==1)rail('rust',P,between(P,Q,.020),toe+.38,.58,.014)
    continue
   }
   const base=cap+.015,top=cap+height,tip=shift(p,.18)
   if(height===1.83){
    posts.push([p[0],base,p[1],-Math.atan2(dz,dx)])
    box('galvanized',p[0],base+.016,p[1],.175,.038,.156,-Math.atan2(dz,dx))
    for(const end of [-1,1]){
     const cx=p[0]+end*.063*dx,cz=p[1]+end*.063*dz
     beam('rust',[cx,base+.019,cz],[cx,base+.056,cz],.013,6)
    }
   }
   beam(j%4===2?'rust':'galvanized',[p[0],cap-.18,p[1]],[p[0],top,p[1]],.035)
   beam('galvanized',[p[0],top,p[1]],[tip[0],top+.26,tip[1]],.032)
   beam('galvanized',[p[0],top,p[1]],[q[0],top,q[1]],.024)
   const texture=[0,0,length/spans/.63,0,length/spans/.63,height/.81,0,height/.81]
   quad('wire',[p[0],base,p[1]],[q[0],base,q[1]],[q[0],top,q[1]],[p[0],top,p[1]],texture)
   const otherTip=shift(q,.18)
   quad('wire',[p[0],top,p[1]],[q[0],top,q[1]],[otherTip[0],top+.26,otherTip[1]],[tip[0],top+.26,tip[1]],[0,0,length/spans/.63,0,length/spans/.63,.37,0,.37])
  }
 }

 // The beach-side screen jogs around the low annex. The green paint fragment is rectified from file 037.
 const southBase=1.04,southCap=3.34
 fence([3.4,-23.70],[-15.2,-26.0],southCap,1.02,false)
 fence([-15.2,-26],[-16.27,-26.092],southCap,.98,false)
 fence([-18.71,-26.301],[-30.6,-27.32],southCap,.98,false)
 rail('concrete',[-16.27,-26.092],[-18.71,-26.301],1.21,.81,.32)
 quad('wire',[-16.27,1.55,-26.39],[-18.71,1.55,-26.6],[-18.71,3.34,-26.6],[-16.27,3.34,-26.39],[0,0,3.8,0,3.8,2.2,0,2.2])
 for(const y of [1.79,3.02]){
  beam('galvanized',[-16.32,y,-26.48],[-16.32,y+.194,-26.48],.036)
  box('rust',-16.54,y+.078,-26.473,.40,.088,.031,-.086)
 }
 box('galvanized',-18.46,2.45,-26.68,.38,.12,.036,-.086)
 box('rubber',-18.39,2.45,-26.72,.034,.24,.074)
 fence([-30.6,-27.32],[-35.4,-27.72],southCap,0,true)
 // The short gate, shuttering, flexible pipes and skewed reinforcement
 // mesh along the south apron are read from view 037. Recesses are estimated.
 const wallZ=(x:number)=>-23.70+(x-3.4)*2.30/18.6
 for(const x of [-.85,-4.1,-6.71,-9.43,-12.8,-15.1]){
  const z=wallZ(x),h=ground(x,z-.3)
  box('rust',x,(h+3.67)*.5,z-.185,.119,3.67-h+.23,.142,-.122)
  box('galvanized',x,3.62,z-.207,.133,.083,.157,-.122)
  for(const y of [2.01,3.19])beam('rubber',[x,y,z-.23],[x,y,z-.285],.028,6)
 }
 for(const [x,w] of [[-.91,3.09],[-4.17,2.44],[-9.51,3.16]]){
  for(let j=0;j<6;j++){
   const y=1.72+j*.297
   const a:Plan=[x-.09,wallZ(x-.09)-.168],b:Plan=[x-w,wallZ(x-w)-.168]
   rail(j===0?'rust':'render',a,b,y,.288,.058)
  }
 }
 for(const x of [-16.27,-18.71]){
  const z=-26+(x+15.2)*.086
  box('rust',x,2.92,z-.223,.121,3.41,.14,-.086)
  beam('rust',[x,4.09,z-.25],[x+(x< -17?.65:-.65),4.62,z-.32],.028)
 }
 for(const x of [-18.66,-18.19,-17.72,-17.25,-16.78,-16.31])
  box('rust',x,2.42,-26.37+(x+16.3)*.086,.049,1.84,.072,-.086)
 for(const y of [1.56,2.47,3.33])rail('rust',[-18.71,-26.611],[-16.27,-26.401],y,.076,.106)
 for(const [x,rise] of [[-12.95,.76],[-12.94,.57],[-5.4,.73]]){
  const tubePath:T.Vector3[]=[]
  for(let j=0;j<=18;j++){
   const u=j/18,dx=x-1.96+3.92*u,z=wallZ(dx)
   const at:Point=[dx,1.25+rise*Math.sin(Math.PI*u)+.085*Math.sin(u*6.28),z-.38-.25*Math.sin(Math.PI*u)]
   tubePath.push(vec(at))
  }
  add('rubber',new T.TubeGeometry(new T.CatmullRomCurve3(tubePath),24,.081,10,false))

 }
 // Bent welded grille leaning against the wall, each rod on the same rake.
 for(let j=0;j<=17;j++){
  const x=-6.97-j*.13,z=wallZ(x)
  beam('rust',[x,1.16,z-.76],[x-.218,3.02,z-.34],.009,5)
 }
 for(let j=0;j<=12;j++){
  const t=j/12,x=-6.97-.218*t,z=wallZ(-6.97)-.76+.42*t
  beam('rust',[x,1.16+1.86*t,z],[x-2.21,1.16+1.86*t,z-.274],.008,5)
 }
 const wallA:Plan=[-20.02,-26.42],wallB:Plan=[-23.76,-26.74]
 quad('paint',[wallB[0],1.98,wallB[1]-.16],[wallA[0],1.98,wallA[1]-.16],[wallA[0],2.72,wallA[1]-.16],[wallB[0],2.72,wallB[1]-.16],[1,0,0,0,0,1,1,1])
 const gateA:Plan=[-35.4,-27.72],gateB:Plan=[-40.72,-28.16],gateY=southBase+1.19
 for(const [y,h] of [[gateY-1.16,.095],[gateY+1.16,.095]])rail('blue',gateA,gateB,y,h,.12)
 for(let i=0;i<=27;i++){const p=between(gateA,gateB,i/27);box('blue',p[0],gateY,p[1],i%9===0?.105:.044,2.32,.065)}
 beam('blue',[gateA[0],gateY-1.05,gateA[1]],[gateB[0],gateY+1.05,gateB[1]],.047)
 fence([-40.72,-28.16],[-46.8,-28.82],southCap,0,true)
 fence([-46.8,-28.82],[-62.65,-30.34],3.09,.81,false)
 fence([-62.65,-30.34],[-63.66,-19.0],3.09,.81,false)

 const south= [-28.1,-23.75] as Plan
 const sw=16.2,sd=4.35,sh=2.82
 box('render',south[0],southBase+sh/2,south[1],sw,sh,sd,-.08)
 box('white',south[0],southBase+sh+.082,south[1],sw+.35,.16,sd+.33,-.08)
 for(let i=0;i<6;i++){
  const x=south[0]-6.94+i*2.64,z=south[1]-sd/2+.08*(x-south[0])-.05
  box('galvanized',x,3.02,z,1.56,.62,.09,-.08)
  box('glazing',x,3.02,z-.048,1.43,.51,.028,-.08)
  box('white',x,3.02,z-.075,.045,.53,.027,-.08)
 }
 box('blue',-34.62,2.03,-26.58,.99,1.95,.10,-.08)
 // Visible rail and trolley under the higher ochre portal. Both rest on the original frame.
 for(const z of [-21.85,-18.30]){
  box('ochre',-11.17,5.42,z,11.92,.24,.105)
  box('ochre',-11.17,5.28,z,11.99,.050,.24)
 }
 for(const x of [-13.2,-12.66])beam('rubber',[x,5.44,-21.85],[x,5.44,-21.63],.129,12)
 for(const x of [-16.82,-13.97,-11.12,-8.27,-5.48]){
  box('ochre',x,5.612,-20.07,.119,.183,3.81)
  for(const z of [-21.85,-18.30]){
   box('rust',x,5.438,z-.07,.234,.232,.025)
   for(const dx of [-.069,.069])for(const y of [5.38,5.49])
    beam('galvanized',[x+dx,y,z-.074],[x+dx,y,z-.11],.021,6)
  }
 }
 for(const x of [-16.71,-5.59]){
  for(const z of [-21.85,-18.30]){
   const step=x< -11?1:-1
   box('ochre',x,3.37,z,.146,4.27,.146)
   box('rust',x,3.37,z-.082,.204,4.26,.021)
   beam('ochre',[x,4.29,z],[x+step*1.26,5.31,z],.061)
   box('rust',x,4.28,z-.099,.23,.32,.033)
   for(const y of [4.19,4.31,5.23,5.47])beam('galvanized',[x,y,z-.1],[x,y,z-.15],.026,6)
  }
 }
 box('ochre',-12.93,5.16,-21.75,.90,.20,.35)
 beam('rubber',[-12.93,5.06,-21.74],[-12.93,4.24,-21.74],.014)

 // The low suncloth between the higher ochre portal and the parking
 // court has two independent catenaries. Its wall edge attaches above
 // the sloped shed fascia, clear of the roof rather than through it.
 const skirtPts:number[]=[],skirtUv:number[]=[],skirtIndices:number[]=[]
 const columns=72,rows=16
 function skirtPoint(t:number,s:number):Point{
  const x=-25.54-8.66*t,zOpen=-18.22-1.92*t,zShed=-21.76-.76*t
  const tension=Math.sin(Math.PI*t),across=Math.sin(Math.PI*s)
  const open=4.516-.387*t-.247*tension,shed=4.504-.32*t-.043*tension
  const wrinkle=.019*Math.sin(t*33.5+s*2.3)+.012*Math.sin(s*38.7+t*3.6)
  const y=open*(1-s)+shed*s-.146*across*tension+wrinkle*across*tension
  return [x,y,zOpen+(zShed-zOpen)*s]
 }
 for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
  const t=i/columns,s=j/rows
  skirtPts.push(...skirtPoint(t,s));skirtUv.push(t,s)
  if(i&&j){
   const k=j*(columns+1)+i
   skirtIndices.push(k-1,k,k-columns-1,k-1,k-columns-1,k-columns-2)
  }
 }
 const shade=new T.BufferGeometry()
 shade.setAttribute('position',new T.Float32BufferAttribute(skirtPts,3))
 shade.setAttribute('uv',new T.Float32BufferAttribute(skirtUv,2))
 shade.setIndex(skirtIndices);shade.computeVertexNormals();add('screen',shade,'mapped')
 const cloth=materials.screen
 cloth.userData.fabric=wearMap
 cloth.onBeforeCompile=shader=>{
  shader.uniforms.canvasWear={value:wearMap}
  shader.vertexShader='varying vec2 seamUV;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nseamUV=uv;')
  shader.fragmentShader='uniform sampler2D canvasWear;varying vec2 seamUV;\n'+shader.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>
    vec2 cloth=seamUV*vec2(8.66,3.33-1.05*seamUV.x);
    vec2 edge=min(seamUV,1.-seamUV)*vec2(8.66,3.);
    float border=min(edge.x,edge.y);
    float aa=clamp(fwidth(cloth.x)+fwidth(cloth.y),.0005,.096);
    float panel=abs(fract(seamUV.x*7.+.5)-.5)*1.237;
    float selvage=1.-smoothstep(.031,.051+aa*.5,border);
    float hem=1.-smoothstep(.013,.019+aa*.45,panel);
    float stitch=1.-smoothstep(.0008,.0029+aa*.29,abs(panel-.012));
    float knot=sin(cloth.y*722.5)*(.5-.5*smoothstep(.002,.011,aa));
    vec3 weather=texture2D(canvasWear,cloth*vec2(.207,.317)).rgb;
    vec3 fleck=texture2D(canvasWear,cloth*vec2(1.86,2.04)).rgb;
    float stain=smoothstep(.49,.77,weather.g+.221*(fleck.r-.47)+.16*selvage);
    vec2 grain=sin(1980.*cloth)*(1.-smoothstep(.001,.004,aa));
    diffuseColor.rgb*=.74+.257*weather.r+.181*fleck.g+.051*(grain.x+grain.y);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.756,.69,.57),stain);
    diffuseColor.rgb*=1.-.17*selvage-.12*hem-.07*stitch*(.75+knot);
   `)
   .replace('#include <opaque_fragment>',`
    // Diffuse transmission through the weave, subdued at doubled hems.
    float scatter=(1.-.34*hem-.44*selvage)*(.132+.125*weather.g);
    if(!gl_FrontFacing)outgoingLight+=diffuseColor.rgb*vec3(1.,.90,.73)*scatter;
    #include <opaque_fragment>`)
 }
 for(const v of [0,1]){
  const edge=Array.from({length:13},(_,i)=>vec(skirtPoint(i/12,v)))
  add('galvanized',new T.TubeGeometry(new T.CatmullRomCurve3(edge),24,.026,6))
  beam('galvanized',[-34.2,v?4.02:1.03,edge[12].z],skirtPoint(1,v),.056)
  box('galvanized',-34.2,edge[12].y,edge[12].z,.167,.128,.172)
  box('rubber',-34.2,v?4.022:1.714,edge[12].z,.226,.076,.239)
  if(!v)box('concrete',-34.2,1.541,edge[12].z,.228,.284,.241)
 }
 for(const i of [1,3,5]){
  const [x,y,z]=skirtPoint(i/7,1)
  box('galvanized',x,4.043,z,.268,.054,.186)
  beam('galvanized',[x,4.045,z],[x,y,z],.035,6)
 }
 for(let j=1;j<7;j++){
  const [x,y,z]=skirtPoint(j/7,0)
  box('rubber',x,y-.011,z-.016,.096,.041,.08)
  beam('galvanized',[x,y-.042,z-.033],[x,y+.032,z-.033],.017,6)
 }
 beam('galvanized',skirtPoint(1,0),skirtPoint(1,1),.041)
 beam('galvanized',[-34.2,3.705,-20.14],skirtPoint(.919,0),.029,6)
 // Shielded wall lights on the inside of the service return.
 // Use the existing slope of the shed to locate every fixing.
 const returnZ=(x:number)=>south[1]+sd/(2*Math.cos(.08))+Math.tan(.08)*(x-south[0])
 const cable=(x:number,y:number):Point=>[x,y,returnZ(x)+.049]
 beam('galvanized',cable(-35.12,3.675),cable(-25.62,3.675),.017,6)
 for(let j=0;j<12;j++){
  const x=-34.93+j*.817
  box('rust',x,3.675,returnZ(x)+.033,.042,.108,.084,-.08)
 }
 beam('galvanized',cable(-35.12,3.675),cable(-35.12,2.109),.017,6)
 box('rubber',-35.12,2.193,returnZ(-35.12)+.051,.148,.205,.108,-.08)
 for(const x of [-32.431,-27.12]){
  const z=returnZ(x)
  beam('galvanized',cable(x,3.68),cable(x,3.518),.022)
  box('rubber',x,3.468,z+.031,.463,.20,.087,-.08)
  box('galvanized',x,3.468,z+.086,.422,.162,.064,-.08)
  box('galvanized',x,3.557,z+.109,.475,.019,.205,-.08)
  box('diffuser',x,3.461,z+.14,.385,.129,.091,-.08)
  for(let j=-2;j<=2;j++){
   const dx=j*.081
   box('galvanized',x+dx,3.462,z+.194+dx*.08,.009,.166,.013,-.08)
  }
  for(const y of [3.39,3.531])box('galvanized',x,y,z+.193,.414,.01,.014,-.08)
 }
 // The low slipway canopy in 106, 174 and 205 is beyond the seaward fence.
 // Its hoop feet sit on the plinth. The cover tucks in between successive ribs.
 const x0=-70.84,x1=-57.16,zMid=17,halfSpan=3.83,plinth=1.13,spring=plinth+.145
 const arc=(x:number,t:number,sag=0):Point=>[x,spring+(3.9-sag)*Math.sin(t),zMid+(halfSpan-sag)*Math.cos(t)]
 box('concrete',-64,.32,zMid,14,2*(plinth-.32),7.99)
 const shell=new T.BufferGeometry(),vertices:number[]=[],indices:number[]=[]
 const segments=40,cols=40
 for(let j=0;j<=segments;j++)for(let i=0;i<=cols;i++){
  const x=T.MathUtils.lerp(x0,x1,i/cols),bow=Math.sin(Math.PI*(i%8)/8)
  const ripple=.011*Math.sin(x*15+j*.34)+.004*Math.cos(x*27-j*.47)
  vertices.push(...arc(x,Math.PI*j/segments,bow*(.055+ripple)))
  if(i&&j){
   const p=j*(cols+1)+i
   indices.push(p-1,p-cols-1,p,p-1,p-cols-2,p-cols-1)
  }
 }
 shell.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 shell.setIndex(indices);shell.computeVertexNormals();add('hoop',shell)
 for(let k=0;k<=5;k++){
  const x=T.MathUtils.lerp(x0,x1,k/5)
  for(let i=0;i<segments;i++)beam('white',arc(x,i*Math.PI/segments),arc(x,(i+1)*Math.PI/segments),.026,6)
  for(const z of [zMid-halfSpan,zMid+halfSpan]){
   beam('galvanized',[x,plinth,z],[x,spring,z],.047)
   box('galvanized',x,plinth+.036,z,.185,.072,.164)
  }
 }
 for(const sign of [-1,1]){
  box('galvanized',-64,plinth+.086,zMid+sign*(halfSpan-.022),x1-x0,.179,.073)
  const hem=(x:number)=>arc(x,sign===1?.51:Math.PI-.51)
  beam('galvanized',hem(x0),hem(x1),.021)
 }
 for(const x of [x0,x1]){
  const side=x===x0?-1:1
  for(let j=0;j<segments;j++){
   const a=arc(x,j*Math.PI/segments),b=arc(x,(j+1)*Math.PI/segments)
   if(side<0)quad('hoop',[x,plinth,b[2]],[x,plinth,a[2]],a,b)
   else quad('hoop',[x,plinth,a[2]],[x,plinth,b[2]],b,a)
  }
  // The wide rectangular seam and folded valance are visible on 205.
  const frameX=x+.042*side,top=3.96
  for(const z of [zMid-2.2,zMid+2.2]){
   beam('galvanized',[frameX,plinth,z],[frameX,top+.16,z],.029)
   box('galvanized',frameX,plinth+.095,z,.126,.19,.12)
  }
  box('hoop',frameX,(top+plinth)/2,zMid,.045,top-plinth,4.32)
  beam('white',[frameX,top,zMid-2.38],[frameX,top,zMid+2.38],.077)
  beam('galvanized',[frameX+.027*side,plinth,zMid],[frameX+.027*side,top,zMid],.018)
  beam('galvanized',[frameX,plinth+.039,zMid-2.21],[frameX,plinth+.039,zMid+2.21],.042)
 }
 materials.hoop.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 filmPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfilmPoint=position;')
  shader.fragmentShader='varying vec3 filmPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float alongFilm=filmPoint.x+70.84;
   float seam=abs(fract(alongFilm/2.736+.5)-.5);
   float verticalFilm=filmPoint.y+sin(filmPoint.z*.92+alongFilm)*.024;
   float run=.5+.5*sin(alongFilm*17.+sin(filmPoint.z*1.8)+verticalFilm*.73);
   float folds=.5+.5*sin((alongFilm+.36*verticalFilm)*24.+sin(3.*verticalFilm+alongFilm));
   float dustFilm=1.-smoothstep(1.13,2.72,verticalFilm+.18*run);
   float stripeFilm=1.-smoothstep(.013,.036,abs(verticalFilm-3.157));
   diffuseColor.rgb*=.93+.035*run-.11*(1.-smoothstep(.004,.021,seam));
   diffuseColor.rgb*=1.-.25*dustFilm-.14*stripeFilm-(.027+.077*dustFilm)*folds;
   diffuseColor.rgb*=mix(vec3(1.),vec3(.95,.89,.81),dustFilm);`)
 }

 // Gate-side access lane. Its left retaining wall and the lighter, open fencing on the seaward side
 // provide the paired vanishing lines apparent in 106. The terminal apron joins the elevated slab.
 const kerbs=kerbFinish(aggregate,wearMap)
 // The paved strip in 106 lies between the cabinet and the road. The
 // transverse return at the bend and last bay seals the raised shoulder.
 for(let j=0;j<lane.length-1;j++){
  const a=lane[j],b=lane[j+1],len=Math.hypot(b[0]-a[0],b[1]-a[1])
  const pt=(t:number,side:number):Point=>{
   const [x,z]=between(laneEdge(j,side),laneEdge(j+1,side),t)
   return [x,laneLevel(x),z]
  }
  const segs=Math.ceil(len/2)
  const skirt=(a:Point,b:Point)=>quad('concrete',a,b,[b[0],.06,b[2]],[a[0],.06,a[2]])
  for(let i=0;i<segs;i++){
   const a=pt(i/segs,-2.81),b=pt(i/segs,2.81),c=pt((i+1)/segs,2.81),d=pt((i+1)/segs,-2.81)
   quad('paving',a,b,c,d)
   skirt(a,d);skirt(c,b)
   if(j>0){
    const tile=(f:number,side:number):Point=>{const [x,y,z]=pt(f,side);return [x,y+vergeRise,z]}
    const h=tile(i/segs,2.83),l=tile(i/segs,fenceOffset)
    const r=tile((i+1)/segs,fenceOffset),m=tile((i+1)/segs,2.83)
    const span=(p:Point)=>p[0]-81
    const w=fenceOffset-2.83
    quad('flagstone',h,l,r,m,[span(h),0,span(h),w,span(m),w,span(m),0])
    skirt(l,r);skirt(m,h)
    if(j===1&&!i)skirt(h,l)
    if(j===lane.length-2&&i===segs-1)skirt(r,m)
   }
   if(!j&&!i)skirt(b,a)
   if(j===lane.length-2&&i===segs-1)skirt(d,c)
  }
  const curbCount=Math.ceil(len/.86)
  for(const side of [-1,1]){
   group.add(kerbCourse(pt,side,j,curbCount,kerbs))
   const left=pt(j===0&&side<0?4/curbCount:0,side*2.75),right=pt(1,side*2.75)
   rail('concrete',[left[0],left[2]],[right[0],right[2]],(left[1]+right[1])*.5+.016,.044,.195)
  }
  if(j>0){
   const a0=pt(0,fenceOffset),a1=pt(1,fenceOffset)
   fence([a0[0],a0[2]],[a1[0],a1[2]],Math.max(a0[1],a1[1])+.42,1.83,false)
   const l0=pt(0,-3.05),l1=pt(1,-3.05);fence([l0[0],l0[2]],[l1[0],l1[2]],Math.max(l0[1],l1[1])+1.75,0,true)
  }
 }
 // On the seaward fence the rescue float is mounted on a small backing plate.
 const floatZ=laneAt(-46.1,fenceOffset)
 box('blue',-46.1,2.92,floatZ-.052,.62,.82,.051,-.05)
 for(const side of [-1,1]){
  const x=-46.10+side*.245,z=laneAt(x,fenceOffset)
  beam('galvanized',[x,1.98,z-.061],[x,3.38,z-.061],.029)
  box('rust',x,2.136,z-.112,.094,.203,.042,-.05)
 }
 for(const [a,b] of hedgePatches){
  const zA=laneAt(a,-2.513),zB=laneAt(b,-2.513)
  rail('soil',[a,zA],[b,zB],laneLevel((a+b)*.5)+.104,.085,.586)
  rail('concrete',[a,zA+.32],[b,zB+.32],laneLevel((a+b)*.5)+.078,.175,.079)
  for(const [x,z] of [[a,zA],[b,zB]])box('concrete',x,laneLevel(x)+.076,z,.079,.185,.688)
 }
 for(const [x,h] of rosettes){
  const y=laneLevel(x)+vergeRise,z=laneAt(x,3.92),r=.19+h*.25
  const ring=new T.CylinderGeometry(r,r-.025,.12,12)
  add('concrete',ring.translate(x,y+.051,z))
  add('soil',new T.CylinderGeometry(r-.026,r-.029,.049,12).translate(x,y+.105,z))
 }
 const cabinetY=laneLevel(-51)+vergeRise
 box('concrete',-51,cabinetY-.42,13.55,1.38,.92,.87)
 box('render',-51,cabinetY+.94,13.55,1.22,1.89,.71)
 box('white',-51,cabinetY+1.90,13.55,1.32,.10,.82)
 for(const x of [-51.24,-50.75]){
  box('galvanized',x,cabinetY+1.01,13.188,.427,1.60,.026)
  box('rubber',x+.115,cabinetY+1.01,13.156,.031,.149,.022)
 }
 // In 027/086/176 the lane widens into a worn paved forecourt. It sits just
 // below the institute floor, rather than being a blurred patch of aerial image.
 box('asphalt',-62.6,deck-.45,-9.05,40.4,.9,15.9)
 box('asphalt',-60.0,deck-.45,.72,20,.9,3.64)
 for(const x of [-43.04,-46.22,-49.40,-52.58,-55.76,-58.94,-62.12,-65.30,-68.48]){
  for(let i=0;i<9;i++){
   const z=-16.34+i*.51
   if(random()>.12)box('white',x,deck+.003,z,.072,.006,.40+.1*random())
  }
  box('concrete',x-1.55,deck+.081,-15.99,1.51,.154,.17)
 }
 for(let i=0;i<35;i++){
  const x=-43.3-1.09*i
  box(i%4?'white':'concrete',x,deck+.062,-16.88,1.078,.17,.215)
  if(x< -50)box(i%3?'white':'concrete',x,deck+.061,x< -70?-1.21:2.48,1.078,.17,.215)
 }
 // The asphalt cut is visual only. A steel grate carries the visitor
 // across each recessed opening at the original support height.
 group.add(cars)
 group.add(quayHardware(quay,wearMap,posts))
 // Stand-off service pipe follows the wall and turns below the photo's apron.
 beam('rubber',[2.3,1.42,-24.03],[-12.4,1.45,-26.02],.082,12)
 beam('rubber',[-12.4,1.45,-26.02],[-14.0,1.23,-26.21],.082,12)
 // Jointed beds hold the palms and low salt-pruned shrubs above the paved apron.
 function bed(x:number,z:number,w:number,d:number,y:number){
  box('soil',x,y+.078,z,w-.1,.14,d-.1)
  for(const k of [-1,1]){
   box('concrete',x,y+.112,z+k*(d-.06)*.5,w,.25,.084)
   box('concrete',x+k*(w-.08)*.5,y+.112,z,.08,.25,d-.15)
  }
  const stones=Math.ceil(w*d*7)
  for(let i=0;i<stones;i++){
   const size=.045+random()*.08
   const chip=new T.IcosahedronGeometry(size,0).scale(1,.35,.77).rotateY(random()*6.28)
   add(random()>.26?'rust':'concrete',chip.translate(x+(random()-.5)*(w-.3),y+.156,z+(random()-.5)*(d-.3)))
  }
 }
 bed(-34.57,-17.02,9.19,1.08,1.64)
 bed(-30.13,-14.69,1.17,3.49,1.66)
 bed(-34.16,-3.15,.89,5.61,1.66)
 bed(-45.53,-.29,4.41,1.38,1.49)
 // Turned-up pipe, clamps and shadowed coupling rings visible at the south wall.
 for(const t of [.04,.25,.49,.73,.94]){
  const x=2.3-14.7*t,z=-24.03-1.99*t,y=1.42+.03*t
  beam('rust',[x-.058,y,z-.008],[x+.058,y,z+.008],.101,12)
  box('galvanized',x,y+.12,z+.036,.058,.163,.068)
 }
 beam('rubber',[2.3,1.42,-24.03],[2.47,1.25,-24.04],.083,12)
 beam('rubber',[2.47,1.25,-24.04],[2.47,.63,-24.04],.083,12)
 for(const x of [-35.35,-40.77]){
  const z=x===-35.35?-27.72:-28.16
  box('rust',x,2.45,z,.128,2.93,.13)
  for(const y of [1.41,3.01])beam('galvanized',[x,y,z-.08],[x,y+.212,z-.08],.052)
 }
 // Service supply to the two cast bulkhead luminaires. Run just proud
 // of the wall, with straps and a right-angle drop into each housing.
 const local=(s:number,y:number,t:number):Point=>[11.9+.145*s-.98943*t,y,2.65-.98943*s-.145*t]
 beam('galvanized',local(4.65,3.32,1.97),local(13.36,3.32,1.97),.018)
 beam('rust',local(4.65,3.32,1.97),local(4.65,3.75,1.97),.018)
 for(let i=0;i<10;i++){
  const s=4.83+.89*i
  beam('rust',local(s,3.32,1.97),local(s+.036,3.32,1.97),.028)
  beam('galvanized',local(s,3.32,1.97),local(s,3.32,2.03),.018)
 }
 for(const s of [7.74,12.12]){
  beam('galvanized',local(s,3.32,1.97),local(s,2.933,1.97),.016)
  beam('rust',local(s,3.32,2.027),local(s,3.32,1.93),.061,14)
  beam('galvanized',local(s,3.32,1.93),local(s,3.32,1.919),.052,14)
 }
 for(const [key,list] of parts){
  const merged=mergeGeometries(list)
  const geometry=['blue','white','glazing'].includes(key)?toCreasedNormals(merged,.91):merged
  const mesh=new T.Mesh(geometry,materials[key]);mesh.name='Yard · '+key
  mesh.castShadow=key!=='wire'&&key!=='paint';mesh.receiveShadow=true;group.add(mesh);list.forEach(g=>g.dispose())
 }
 for(const [key,mat] of Object.entries(materials))if(!parts.has(key as Finish))mat.dispose()
 group.rotation.y=mapYaw;group.position.set(9,0,6)
 return group
}
