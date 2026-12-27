import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries,toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js'
import concreteUrl from './yardSurveyConcrete.jpg'
import asphaltUrl from './yardSurveyAsphalt.jpg'
import paintUrl from './yardSurveyPaint.jpg'

type Point=[number,number,number]
type Plan=[number,number]
type Finish='soil'|'alloy'|'lens'|'tail'|'graphite'|'plate'|'asphalt'|'concrete'|'render'|'paving'|'galvanized'|'rust'|'blue'|'ochre'|'rubber'|'glazing'|'white'|'red'|'kerbBlue'|'hoop'|'paint'|'screen'|'wire'
const up=new T.Vector3(0,1,0)

/** Coastal service yard in the local frame of the laboratory. Anchors follow the public overhead view.
 * The cladding, screen, hoops, entry kerbs and southern paintwork are interpreted from the selected ground photographs.
 */
export async function yardSurvey(mapHeight:(x:number,z:number)=>number){
 const loader=new T.TextureLoader()
 const [aggregate,road,paint]=await Promise.all([concreteUrl,asphaltUrl,paintUrl].map(url=>loader.loadAsync(url)))
 for(const tex of [aggregate,road,paint]){tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8}
 for(const tex of [aggregate,road])tex.wrapS=tex.wrapT=T.RepeatWrapping
 const surface=(color:number,roughness:number,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness})
 const materials:Record<Finish,T.MeshStandardMaterial>={
  soil:surface(0x473d2e,.95),alloy:surface(0xb9bcb8,.34,.65),lens:surface(0xdce6e1,.17,.48),tail:surface(0x9a261b,.21,.35),
  plate:surface(0xc39d46,.58),graphite:surface(0x31393e,.33,.29),asphalt:surface(0xd7cfc4,.94),
  concrete:surface(0xd6d6ca,.88),render:surface(0xd0d1c5,.84),paving:surface(0xc8cbca,.90),
  galvanized:surface(0x828a88,.50,.43),rust:surface(0x785745,.79,.24),
  blue:surface(0x35596f,.68,.34),ochre:surface(0xc38c47,.63,.33),
  rubber:surface(0x343b39,.86),glazing:surface(0x26343b,.146,.41),
  white:surface(0xc9cbc0,.81),red:surface(0x9a6559,.85),kerbBlue:surface(0x68849a,.86),
  hoop:surface(0xc6cbba,.70,.05),paint:surface(0xffffff,.86),screen:surface(0xb0a183,.90),wire:surface(0x786e62,.59,.41)
 }
 materials.white.roughness=.38;materials.white.metalness=.15
 materials.blue.roughness=.29;materials.glazing.color.set(0x1a2225)
 materials.glazing.envMapIntensity=.23
 materials.concrete.map=aggregate;materials.render.map=aggregate;materials.paving.map=road;materials.paint.map=paint
 materials.concrete.bumpMap=materials.render.bumpMap=aggregate;materials.concrete.bumpScale=.025;materials.render.bumpScale=.010
 materials.paving.bumpMap=road;materials.paving.bumpScale=.028
 for(const m of [materials.concrete,materials.render]){
  m.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 yardPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nyardPoint=position;')
   shader.fragmentShader='varying vec3 yardPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec3 p=yardPoint;
    vec2 faceUv=vec2(p.x*.71+p.z*.89,p.y);
    float run=texture2D(map,faceUv*vec2(.45,.084)).r;
    float drip=texture2D(map,faceUv*vec2(1.13,.094)).g;
    float joint=min(fract(p.y/.59),1.-fract(p.y/.59));
    float line=1.-smoothstep(.004,.019+fwidth(joint),joint);
    diffuseColor.rgb*=.70+.39*run+.19*drip-.075*line;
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
   diffuseColor.rgb*=.76+.41*oil+.31*dust-.35*cars*smoothstep(.35,.80,1.-oil);`)
 }
 for(const key of ['blue','graphite','white','alloy','rubber','galvanized','glazing'] as const)materials[key].side=T.DoubleSide
 materials.paving.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 pavingUV=vMapUv*vec2(1.23,1.65);
   float wear=texture2D(map,pavingUV*.21).r;
   vec2 joint=abs(fract(pavingUV)-.5);
   float gap=.008+fwidth(max(joint.x,joint.y));
   float mortar=smoothstep(.5-gap,.5,max(joint.x,joint.y));
   diffuseColor.rgb*=.72+.32*wear-.24*mortar;`)
 }
 materials.screen.side=materials.hoop.side=materials.paint.side=T.DoubleSide

 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=256
 const ctx=canvas.getContext('2d')!
 ctx.clearRect(0,0,256,256);ctx.strokeStyle='rgba(239,239,232,.94)';ctx.lineWidth=3.3
 ctx.beginPath()
 for(let x=0;x<=256;x+=32){ctx.moveTo(x,0);ctx.lineTo(x,256)}
 for(const y of [0,36,74,112,150,188,225,256]){ctx.moveTo(0,y);ctx.lineTo(256,y)}
 ctx.stroke()
 const gridTex=new T.CanvasTexture(canvas);gridTex.wrapS=gridTex.wrapT=T.RepeatWrapping;gridTex.anisotropy=8
 materials.wire.alphaMap=gridTex
 // AlphaMap reads the green channel. Set the line pattern in RGB on a black backing, including antialiased edges.
 ctx.globalCompositeOperation='destination-over';ctx.fillStyle='black';ctx.fillRect(0,0,256,256);gridTex.needsUpdate=true
 materials.wire.transparent=true;materials.wire.opacity=.88;materials.wire.depthWrite=false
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
 fence([-15.2,-26],[-30.6,-27.32],southCap,.98,false)
 fence([-30.6,-27.32],[-35.4,-27.72],southCap,0,true)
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
 box('ochre',-12.93,5.16,-21.75,.90,.20,.35)
 beam('rubber',[-12.93,5.06,-21.74],[-12.93,4.24,-21.74],.014)

 // Lower, lightly bowed rectangular suncloth extends landward beyond the high rigid portal.
 const skirtPts:number[]=[],skirtUv:number[]=[],skirtIndices:number[]=[]
 for(let j=0;j<=5;j++)for(let i=0;i<=22;i++){
  const t=i/22,s=j/5
  skirtPts.push(-24.95-9.25*t,4.58-.48*t-.39*Math.sin(Math.PI*t)-.14*Math.sin(Math.PI*s)+.026*Math.cos(t*6*Math.PI+s),-18.32-3.24*s-1.82*t)
  skirtUv.push(t,s)
  if(i&&j){const k=j*23+i;skirtIndices.push(k-1,k,k-23,k-1,k-23,k-24)}
 }
 const shade=new T.BufferGeometry()
 shade.setAttribute('position',new T.Float32BufferAttribute(skirtPts,3));shade.setAttribute('uv',new T.Float32BufferAttribute(skirtUv,2));shade.setIndex(skirtIndices);shade.computeVertexNormals();add('screen',shade)
 for(const z of [-20.14,-23.38])beam('galvanized',[-34.2,1.03,z],[-34.2,4.09,z],.056)
 for(const z of [-20.14,-23.38])beam('galvanized',[-34.2,4.10,z],[-34.2,3.92,z-.53],.014)
 // White polymer and spaced hoops of the covered structures at the slipway in 001, 065 and 153.
 const roofPos:number[]=[],roofUv:number[]=[],roofIx:number[]=[]
 const arc=(x:number,t:number):Point=>[x,3.53+2.53*Math.sin(t),4.6+3.86*Math.cos(t)]
 for(let j=0;j<=18;j++){
  for(let i=0;i<=12;i++){
   const pt=arc(-46.05+13.68*i/12,j*Math.PI/18)
   roofPos.push(...pt);roofUv.push(i/12,j/18);if(i&&j){const k=j*13+i;roofIx.push(k-1,k,k-13,k-1,k-13,k-14)}
  }
 }
 const cover=new T.BufferGeometry();cover.setAttribute('position',new T.Float32BufferAttribute(roofPos,3));cover.setAttribute('uv',new T.Float32BufferAttribute(roofUv,2));cover.setIndex(roofIx);cover.computeVertexNormals();add('hoop',cover)
 materials.hoop.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 filmPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfilmPoint=position;')
  shader.fragmentShader='varying vec3 filmPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float rib=abs(fract((filmPoint.x+46.02)/2.70)-.5);
   float run=.5+.5*sin(filmPoint.x*19.+sin(filmPoint.z*1.8));
   diffuseColor.rgb*=.92+.05*run-.23*(1.-smoothstep(.015,.045,rib));
   diffuseColor.rgb*=.91+.09*smoothstep(3.6,5.9,filmPoint.y);`)
 }
 for(const x of [-46.06,-43.32,-40.59,-37.86,-35.13,-32.39]){
  for(let i=0;i<12;i++)beam('white',arc(x,i*Math.PI/12),arc(x,(i+1)*Math.PI/12),.043)
 }

 // Gate-side access lane. Its left retaining wall and the lighter, open fencing on the seaward side
 // provide the paired vanishing lines apparent in 106. The terminal apron joins the elevated slab.
 const lane:Plan[]=[[-81,0.8],[-67,6],[-52,9.5],[-38,10.2],[-24.1,10.4]]
 const laneLevel=(x:number,z:number)=>Math.max(ground(x,z)+.102,1.70*T.MathUtils.smoothstep(x,-68,-42))
 for(let j=0;j<lane.length-1;j++){
  const a=lane[j],b=lane[j+1],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),sx=-dz/len,sz=dx/len
  const pt=(t:number,side:number):Point=>{
   const x=a[0]+dx*t+sx*side,z=a[1]+dz*t+sz*side
   return [x,laneLevel(x,z),z]
  }
  const segs=Math.ceil(len/2)
  for(let i=0;i<segs;i++)quad('paving',pt(i/segs,-2.7),pt(i/segs,2.7),pt((i+1)/segs,2.7),pt((i+1)/segs,-2.7))
  const curbCount=Math.ceil(len/.86)
  for(const side of [-1,1]){
   for(let i=0;i<curbCount;i++){
    const a0=pt(i/curbCount,side*2.75),a1=pt((i+1)/curbCount,side*2.75)
    rail(i%2===0?'white':side===1?'red':'kerbBlue',[a0[0],a0[2]],[a1[0],a1[2]],(a0[1]+a1[1])*.5+.059,.142,.20)
   }
  }
  if(j>0){
   const a0=pt(0,3.13),a1=pt(1,3.13);fence([a0[0],a0[2]],[a1[0],a1[2]],Math.max(a0[1],a1[1])+.24,1.94,false)
   const l0=pt(0,-3.05),l1=pt(1,-3.05);fence([l0[0],l0[2]],[l1[0],l1[2]],Math.max(l0[1],l1[1])+1.75,0,true)
  }
 }
 const cabinetY=laneLevel(-51,13.5)
 box('render',-51,cabinetY+.94,13.55,1.22,1.89,.71)
 box('white',-51,cabinetY+1.90,13.55,1.32,.10,.82)
 for(const x of [-51.24,-50.75]){
  box('galvanized',x,cabinetY+1.01,13.188,.427,1.60,.026)
  box('rubber',x+.115,cabinetY+1.01,13.156,.031,.149,.022)
 }
 // In 027/086/176 the lane widens into a worn paved forecourt. It sits just
 // below the institute floor, rather than being a blurred patch of aerial image.
 const deck=1.612
 box('asphalt',-62.6,deck-.15,-9.05,40.4,.3,15.9)
 box('asphalt',-60.0,deck-.15,.72,20,.3,3.64)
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
 for(const x of [-54.2,-71.5]){
  box('galvanized',x,deck+.005,-11.18,.72,.01,.48)
  for(let j=-6;j<=6;j++)box('rubber',x+j*.05,deck+.013,-11.18,.025,.008,.39)
 }
 // Soft undercarriage contact complements directional shadows in overcast light.
 const contacts:number[]=[],contactUvs:number[]=[]
 function vehicle(x:number,z:number,yaw:number,pickup:boolean,tone:Finish){
  const c=Math.cos(yaw),s=Math.sin(yaw),y=x>-42?laneLevel(x,z):deck
  const at=(xx:number,yy:number,zz:number):Point=>[x+xx*c+zz*s,y+yy,z-xx*s+zz*c]
  function cub(f:Finish,X:number,Y:number,Z:number,w:number,h:number,d:number){
   if(Math.min(w,h,d)>.064){
    const part=new RoundedBoxGeometry(w,h,d,1,Math.min(.061,.41*Math.min(w,h,d)))
    add(f,part.rotateY(yaw).translate(...at(X,Y,Z)))
   }else box(f,...at(X,Y,Z),w,h,d,yaw)
  }
  function rod(f:Finish,a:Point,b:Point,r:number,n=6){beam(f,at(...a),at(...b),r,n)}
  for(const [u,v] of [[-1,-1],[-1,1],[1,1],[-1,-1],[1,1],[1,-1]]){
   contacts.push(...at(u*2.85,.014,v*1.46));contactUvs.push(u,v)
  }
  const wheel=pickup?.375:.329,axle=pickup?1.49:1.32
  for(const xx of [-axle,axle])for(const sign of [-1,1]){
   const p=(z:number):Point=>[xx,wheel,z*sign]
   // Rounded tread, inset rim, stamped radial spokes and separate central boss.
   rod('rubber',p(.665),p(.879),wheel,24)
   rod('rubber',p(.879),p(.896),wheel-.022,24)
   rod('alloy',p(.896),p(.904),wheel*.623,20)
   rod('rubber',p(.904),p(.910),wheel*.551,20)
   rod('alloy',p(.910),p(.932),.071,12)
   for(let k=0;k<7;k++){
    const a=k*2*Math.PI/7
    const spoke=(r:number):Point=>[xx+r*Math.cos(a),wheel+r*Math.sin(a),sign*.916]
    rod('alloy',spoke(.057),spoke(wheel*.57),.018,5)
   }
  }
  cub('rubber',0,.273,0,2*axle+1.1,.146,1.31)
  const shell=pickup?2.43:2.193
  const belt=pickup?1.056:.927
  const stations=[-shell,-shell+.057,-shell+.18,-shell+.39]
  const radius=wheel+.064
  for(const pos of [-axle,axle])for(let i=0;i<=12;i++)stations.push(pos-radius*Math.cos(i*Math.PI/12))
  stations.push(shell-.39,shell-.18,shell-.057,shell)
  // Rolled shoulders and actual arch openings, lofted in vehicle coordinates.
  type Section={points:Point[],keys:Finish[]}
  function skin(rows:Section[]){
   for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i]
    for(let j=0;j<a.keys.length;j++)quad(a.keys[j],a.points[j],b.points[j],b.points[j+1],a.points[j+1])
   }
  }
  const sections:Section[]=[]
  for(const u of stations.sort((a,b)=>a-b)){
   const d=Math.abs(Math.abs(u)-axle),curve=T.MathUtils.smoothstep(Math.abs(u),shell-.45,shell)
   const low=d<=radius+.0001?wheel+Math.sqrt(Math.max(0,radius**2-d*d)):.245+.067*curve
   const h=belt-(u>0?.136:.071)*curve-.057*T.MathUtils.smoothstep(u,.84,shell)
   const w=.89+.013*Math.cos(u*4.68)-.178*curve
   const side=(k:number)=>[at(u,low,k*(w-.071)),at(u,low+.029,k*(w-.022)),at(u,Math.max(low+.046,h-.126),k*w),at(u,h-.04,k*(w-.043)),at(u,h,k*(w-.126))]
   sections.push({points:[...side(1),...side(-1).reverse()],keys:['rubber',tone,tone,tone,tone,tone,tone,tone,'rubber']})
  }
  skin(sections)
  for(const index of [0,sections.length-1]){
   const row=sections[index].points
   for(let j=0;j<4;j++)quad(tone,row[j],row[j+1],row[8-j],row[9-j])
  }
  const rear=pickup?-.65:tone==='blue'?-1.49:-1.79
  const roofRear=pickup?-.55:tone==='blue'?-.829:-1.217
  const roof=pickup?1.78:tone==='blue'?1.46:1.56
  const upper:Section[]=[]
  for(const [u,y0,w] of [[rear,belt-.023,.792],[roofRear,roof-.048,.69],[roofRear+.126,roof,.671],[-.13,roof+.026,.66],[.356,roof-.012,.666],[.477,roof-.062,.696],[1.181,belt-.02,.787]]){
   const side=(k:number)=>[at(u,belt-.032,.795*k),at(u,y0-.051,w*k),at(u,y0,w*k*.94)]
   upper.push({points:[...side(1),...side(-1).reverse()],keys:['glazing',tone,upper.length===0||upper.length===5?'glazing':tone,tone,'glazing']})
  }
  skin(upper)
  for(const sign of [-1,1]){
   const loc=(xx:number,yy:number,zz:number):Point=>[xx,yy,sign*zz]
   rod(tone,loc(rear,belt-.012,.788),loc(roofRear,roof-.054,.68),.052)
   rod(tone,loc(.449,roof-.07,.67),loc(1.178,belt-.01,.782),.044)
   rod('rubber',loc(rear,belt,.788),loc(1.15,belt,.788),.022)
   rod('rubber',loc(-.162,belt,.797),loc(-.17,roof-.034,.665),.051)
   if(!pickup)rod('rubber',loc(-.85,belt,.797),loc(-.83,roof-.054,.689),.023)
   for(const xx of pickup?[-.22]:[-.912,-.158]){
    cub('rubber',xx,belt*.626,.899*sign,.013,belt*.458,.016)
    cub('alloy',xx+.146,belt-.122,.892*sign,.184,.034,.032)
   }
   cub('rubber',.75,belt+.05,.882*sign,.125,.039,.225)
   cub(tone,.749,belt+.12,.998*sign,.166,.123,.22)
   cub('glazing',.658,belt+.12,.998*sign,.021,.094,.183)
   cub('rubber',shell-.046,belt-.292,.602*sign,.17,.154,.35)
   for(const dz of [.54,.665]){
    rod('alloy',loc(shell,belt-.29,dz),loc(shell+.044,belt-.29,dz),.064,16)
    rod('lens',loc(shell+.044,belt-.29,dz),loc(shell+.049,belt-.29,dz),.049,16)
    rod('glazing',loc(shell+.049,belt-.29,dz),loc(shell+.053,belt-.29,dz),.03,12)
   }
   cub('ochre',shell+.041,belt-.293,.75*sign,.02,.081,.034)
   cub('alloy',shell-.009,belt-.372,.60*sign,.103,.023,.35)
   cub('rubber',shell+.01,.39,.585*sign,.087,.105,.193)
   cub('lens',shell+.052,.39,.585*sign,.022,.035,.106)
   rod('rubber',loc(1.165,belt+.017,.53),loc(1.030,belt+.119,.094),.012)
   rod('rubber',loc(rear,belt+.004,.72),loc(rear,belt+.004,.034),.014)
   cub('tail',-shell+.02,belt-.206,.624*sign,.078,.165,.264)
   if(pickup)cub(tone,-1.54,belt+.085,sign*.788,1.671,.21,.119)
  }
  if(pickup){cub('rubber',-1.514,belt+.012,0,1.6,.028,1.45);cub(tone,-shell+.057,belt+.07,0,.107,.201,1.55)}
  for(const sign of [-1,1]){
   cub('rubber',sign*shell,.358,0,.085,.129,1.452)
   cub('plate',sign*(shell+.043),.54,0,.047,.121,.489)
   cub('alloy',sign*(shell+.044),.676,0,.034,.042,.67)
   // Decorative plate strokes, never a real registration.
   for(let k=0;k<7;k++){
    const tz=(k-3)*.057
    cub('rubber',sign*(shell+.068),.54,tz,.006,.061,.009)
    cub('rubber',sign*(shell+.068),.568,tz+.016,.006,.009,.032)
    if(k%3) cub('rubber',sign*(shell+.068),.547,tz+.031,.006,.046,.008)
   }
  }
  cub('rubber',shell+.008,.558,0,.023,.218,.845)
  for(let k=0;k<3;k++)cub('alloy',shell+.024,.475+.065*k,0,.019,.011,.82)
 }
 vehicle(-36,10.03,.020,true,'white')
 vehicle(-44.63,-13.68,-1.52,false,'blue')
 vehicle(-47.82,-13.50,-1.57,false,'white')
 vehicle(-57.40,-13.45,-1.59,true,'alloy')
 vehicle(-60.61,-13.64,1.61,false,'graphite')
 vehicle(-70.08,-13.58,-1.54,false,'white')
 const contact=new T.BufferGeometry()
 contact.setAttribute('position',new T.Float32BufferAttribute(contacts,3))
 contact.setAttribute('uv',new T.Float32BufferAttribute(contactUvs,2))
 const contactMat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:'varying vec2 footprint;void main(){footprint=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 footprint;void main(){vec2 p=abs(footprint);float falloff=smoothstep(.38,1.,pow(p.x,3.)+pow(p.y,3.));gl_FragColor=vec4(.06,.055,.04,.66*(1.-falloff));}'})
 contactMat.forceSinglePass=true
 const contactMesh=new T.Mesh(contact,contactMat)
 contactMesh.name='Vehicle contact only';group.add(contactMesh)
 // Yellow lidded service bins along the dock appear in the arrival photograph.
 for(let j=0;j<2;j++){
  const x=-31.10-j*1.02,z=12.64,y=laneLevel(x,z)
  box('ochre',x,y+.47,z,.84,.87,.66)
  box('ochre',x,y+.933,z,.91,.10,.71)
  for(const dx of [-.31,.31])beam('rubber',[x+dx,y+.10,z-.23],[x+dx,y+.10,z-.12],.095,8)
 }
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
 // Head of the arched cover, tension ties and low perimeter ties.
 for(let j=0;j<18;j++){
  const a=arc(-46.055,j*Math.PI/18),b=arc(-46.055,(j+1)*Math.PI/18)
  quad('hoop',[a[0],3.39,a[2]],[b[0],3.39,b[2]],b,a)
  if(j%3===0)beam('white',[a[0]-.016,3.39,a[2]],a,.023)
 }
 for(const z of [.76,8.48]){
  for(const x of [-46.06,-43.32,-40.59,-37.86,-35.13,-32.39]){
   beam('galvanized',[x,1.65,z],[x,3.59,z],.042)
   box('galvanized',x,1.707,z,.162,.061,.16)
  }
  beam('galvanized',[-46.06,3.34,z],[-32.39,3.34,z],.041)
 }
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
 for(const [key,list] of parts){
  const merged=mergeGeometries(list)
  const geometry=['blue','white','alloy','graphite','glazing'].includes(key)?toCreasedNormals(merged,.91):merged
  const mesh=new T.Mesh(geometry,materials[key]);mesh.name='Yard · '+key
  mesh.castShadow=key!=='wire'&&key!=='paint';mesh.receiveShadow=true;group.add(mesh);list.forEach(g=>g.dispose())
 }
 for(const [key,mat] of Object.entries(materials))if(!parts.has(key as Finish))mat.dispose()
 group.rotation.y=mapYaw;group.position.set(9,0,6)
 return group
}
