import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import concreteUrl from './yardSurveyConcrete.jpg'
import asphaltUrl from './yardSurveyAsphalt.jpg'
import paintUrl from './yardSurveyPaint.jpg'

type Point=[number,number,number]
type Plan=[number,number]
type Finish='concrete'|'render'|'paving'|'galvanized'|'rust'|'blue'|'ochre'|'rubber'|'glazing'|'white'|'red'|'kerbBlue'|'hoop'|'paint'|'screen'|'wire'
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
  concrete:surface(0xd6d6ca,.88),render:surface(0xd0d1c5,.84),paving:surface(0xc8cbca,.90),
  galvanized:surface(0x828a88,.50,.43),rust:surface(0x785745,.79,.24),
  blue:surface(0x35596f,.68,.34),ochre:surface(0xc38c47,.63,.33),
  rubber:surface(0x343b39,.86),glazing:surface(0x4b5f61,.29,.41),
  white:surface(0xc9cbc0,.81),red:surface(0x9a6559,.85),kerbBlue:surface(0x68849a,.86),
  hoop:surface(0xc6cbba,.70,.05),paint:surface(0xffffff,.86),screen:surface(0xb0a183,.90),wire:surface(0x786e62,.59,.41)
 }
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
 for(const m of [materials.white,materials.blue,materials.galvanized,materials.glazing])m.side=T.DoubleSide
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
    const size=key==='paving'?3.4:1.7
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
 const laneLevel=(x:number,z:number)=>Math.max(ground(x,z)+.055,1.70*T.MathUtils.smoothstep(x,-68,-42))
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
 // Surveyed lane and parking court: separate shaped bodies, glazing, beds and round tyres.
 function vehicle(x:number,z:number,yaw:number,pickup:boolean,tone:Finish){
  const c=Math.cos(yaw),s=Math.sin(yaw),y=Math.max(ground(x,z),x>-55&&z>6?laneLevel(x,z):0)+.035
  const at=(xx:number,yy:number,zz:number):Point=>[x+xx*c+zz*s,y+yy,z-xx*s+zz*c]
  function cub(f:Finish,X:number,Y:number,Z:number,w:number,h:number,d:number){const q=at(X,Y,Z);box(f,...q,w,h,d,yaw)}
  function tire(X:number,Z:number){
   const outer=at(X,.365,Z),inner=at(X,.365,Z*.82)
   beam('rubber',inner,outer,.327,17)
   beam('galvanized',at(X,.365,Z*1.001),at(X,.365,Z*1.01),.190,16)
  }
  for(const xx of [-1.34,1.31])for(const sz of [-1,1])tire(xx,sz*.89)
  const belt:[number,number][]=[[-2.10,.42],[-2.23,.61],[-2.08,.88],[1.46,.91],[2.10,.75],[2.20,.48]]
  const half=.858
  for(let j=0;j<belt.length;j++){
   const a=belt[j],b=belt[(j+1)%belt.length]
   quad(tone,at(...a,-half),at(...b,-half),at(...b,half),at(...a,half))
  }
  for(const sign of [-1,1]){
   const contour=new T.Shape(belt.map(([a,b])=>new T.Vector2(a,b)))
   const geo=new T.ShapeGeometry(contour);geo.translate(0,0,sign*half).rotateY(yaw).translate(x,y,z);add(tone,geo)
  }
  const rear=pickup?-.46:-1.36,roofRear=pickup?-.32:-.79
  const corners=[at(rear,.9,-.805),at(1.16,.9,-.805),at(.46,1.46,-.65),at(roofRear,1.46,-.65),
                 at(rear,.9,.805),at(1.16,.9,.805),at(.46,1.46,.65),at(roofRear,1.46,.65)]
  const pane=(i:number,j:number,k:number,l:number)=>quad('glazing',corners[i],corners[j],corners[k],corners[l])
  pane(0,1,2,3);pane(7,6,5,4);pane(1,5,6,2);pane(4,0,3,7)
  for(const [i,j] of [[0,3],[1,2],[4,7],[5,6],[2,3],[6,7]])beam(tone,corners[i],corners[j],.041,6)
  cub(tone,(.46+roofRear)*.5,1.484,0,.52-roofRear,.079,1.34)
  for(const sign of [-1,1]){
   beam('rubber',at(.04,.90,sign*.807),at(.065,1.46,sign*.65),.027)
   cub(tone,.92,1.02,sign*.927,.26,.13,.145)
   cub('white',2.10,.717,sign*.63,.085,.17,.33)
   cub('red',-2.09,.76,sign*.69,.08,.17,.23)
   if(pickup)cub(tone,-1.34,1.00,sign*.797,1.63,.20,.124)
  }
  if(pickup){cub('rubber',-1.34,.924,0,1.57,.03,1.45);cub(tone,-2.08,1.01,0,.105,.21,1.52)}
  cub('rubber',2.19,.46,0,.08,.10,1.58)
 }
 vehicle(-36,9.32,.020,true,'white')
 vehicle(-44.75,-14.4,-1.52,false,'blue')
 vehicle(-49.8,-14.2,-1.42,false,'white')
 vehicle(-58.72,-13.1,-1.58,false,'galvanized')
 vehicle(-69.45,-10.8,-.22,false,'white')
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
 for(const [key,list] of parts){
  const mesh=new T.Mesh(mergeGeometries(list),materials[key]);mesh.name='Yard · '+key
  mesh.castShadow=key!=='wire'&&key!=='paint';mesh.receiveShadow=true;group.add(mesh);list.forEach(g=>g.dispose())
 }
 for(const [key,mat] of Object.entries(materials))if(!parts.has(key as Finish))mat.dispose()
 group.rotation.y=mapYaw;group.position.set(9,0,6)
 return group
}
