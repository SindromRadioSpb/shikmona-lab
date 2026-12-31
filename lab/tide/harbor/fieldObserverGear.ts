import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {Surface} from './navigation'

const amber=0xe2a32d,ochre=0xb87320,orange=0xcd5625,black=0x242831,graphite=0x424b50
const alloy=0xb5bac0,steel=0x72787a,white=0xe2e0d5,glass=0x1e4954
const Y=new T.Vector3(0,1,0)
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)

// Merge opaque components once. Different painted, machined and rubber
// surfaces retain independent roughness within one draw per rigid assembly.
export class Assembly {
 private parts:T.BufferGeometry[]=[]
 private append(geometry:T.BufferGeometry,tint:number,rough:number){
  const g=geometry.index?geometry.toNonIndexed():geometry
  if(geometry!==g)geometry.dispose()
  const c=new T.Color(tint),p=g.getAttribute('position')
  const rgba=new Float32Array(p.count*3),finish=new Float32Array(p.count)
  for(let i=0;i<p.count;i++){
   c.toArray(rgba,3*i)
   finish[i]=rough
  }
  g.deleteAttribute('uv')
  g.setAttribute('color',new T.BufferAttribute(rgba,3))
  g.setAttribute('coating',new T.BufferAttribute(finish,1))
  this.parts.push(g)
 }
 curve(points:T.Vector3[],radius:number,tint:number,loop=false){
  this.append(new T.TubeGeometry(new T.CatmullRomCurve3(points,loop),points.length*2,radius,6,loop),tint,.34)
 }
 sling(points:T.Vector3[],width:T.Vector3){
  const line=new T.CatmullRomCurve3(points).getPoints(15)
  const p:number[]=[],ix:number[]=[]
  line.forEach((point,k)=>{
   const w=width.clone().multiplyScalar(.5+.044*Math.sin(k))
   p.push(...point.clone().add(w).toArray(),...point.clone().sub(w).toArray())
   if(!k)return
   const j=2*k
   ix.push(j-2,j-1,j,j,j-1,j+1,j,j-1,j-2,j+1,j-1,j)
  })
  const fabric=new T.BufferGeometry()
  fabric.setAttribute('position',new T.Float32BufferAttribute(p,3));fabric.setIndex(ix)
  const sides=fabric.toNonIndexed()
  sides.computeVertexNormals();fabric.dispose()
  this.append(sides,0x3a4140,.94)
 }
 box(x:number,y:number,z:number,w:number,h:number,d:number,tint:number,bevel=0,rough=.59,pitch=0){
  const g=bevel?new RoundedBoxGeometry(w,h,d,1,bevel):new T.BoxGeometry(w,h,d)
  this.append(g.rotateX(pitch).translate(x,y,z),tint,rough)
 }
 rod(a:T.Vector3,b:T.Vector3,r:number,tint:number,segments=10,rough=.42,endRadius=r){
  const rotation=new T.Quaternion().setFromUnitVectors(Y,b.clone().sub(a).normalize())
  const mid=a.clone().lerp(b,.5)
  const g=new T.CylinderGeometry(endRadius,r,a.distanceTo(b),segments)
  this.append(g.applyQuaternion(rotation).translate(mid.x,mid.y,mid.z),tint,rough)
 }
 beam(a:T.Vector3,b:T.Vector3,w:number,d:number,tint:number,rough=.44,side?:T.Vector3){
  const u=b.clone().sub(a).normalize()
  const rotation=new T.Quaternion()
  if(side)rotation.setFromRotationMatrix(new T.Matrix4().makeBasis(side,u,side.clone().cross(u)))
  else rotation.setFromUnitVectors(Y,u)
  const mid=a.clone().lerp(b,.5)
  this.append(new T.BoxGeometry(w,a.distanceTo(b),d).applyQuaternion(rotation).translate(mid.x,mid.y,mid.z),tint,rough)
 }
 mesh(name:string){
  const g=mergeGeometries(this.parts)!
  for(const source of this.parts)source.dispose()
  this.parts.length=0
  const m=new T.MeshStandardMaterial({name,vertexColors:true,roughness:.7,envMapIntensity:.70})
  m.onBeforeCompile=s=>{
   const vary='centroid varying float finish;centroid varying vec3 equipment;\n'
   s.vertexShader='attribute float coating;'+vary+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfinish=coating;equipment=position;')
   s.fragmentShader=vary+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float slope=length(fwidth(equipment));
    float grain=sin(dot(equipment,vec3(1263.,1997.,341.)))*sin(dot(equipment,vec3(1405.,108.,1521.)));
    diffuseColor.rgb*=1.+.048*grain*(1.-smoothstep(.0007,.0028,slope));
    if(finish<0.){
     vec2 r=(equipment.xy-vec2(0.,1.489))/.033;
     vec3 ray=normalize(vViewPosition)*mat3(viewMatrix);
     float iris=1.-smoothstep(.35,.55,length(r+.29*ray.xy));
     float coatingRing=1.-smoothstep(.008,.061,abs(length(r)-.83));
     float gleam=1.-smoothstep(.0,.22,length(r-vec2(-.36,.48)+.22*ray.xy));
     diffuseColor.rgb*=mix(vec3(1.),vec3(.12,.19,.22),iris);
     diffuseColor.rgb+=vec3(.049,.097,.093)*coatingRing+vec3(.44,.51,.48)*gleam;
    }`).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=abs(finish);`).replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
    metalnessFactor=mix(.45,.028,smoothstep(.28,.59,abs(finish)));`)
  }
  const mesh=new T.Mesh(g,m)
  mesh.name=name;mesh.receiveShadow=true
  return mesh
 }
}

export function fieldTablet(clock:{value:number}){
 const tablet=new T.Group(),casework=new Assembly()
 tablet.name='Field survey / slate'
 casework.box(0,0,0,.306,.021,.207,black,.008)
 casework.box(0,-.009,0,.275,.011,.172,graphite,.005,.72)
 casework.box(0,-.015,0,.081,.006,.106,0x303638,.003)
 casework.box(0,-.019,0,.043,.004,.033,0x858a85,.002)
 // Rubber hand rests under the outer fingers give both palms purchase.
 for(const side of [-1,1]){
  casework.box(.106*side,-.022,-.032,.044,.04,.108,0x343e40,.016,.83)
  casework.box(.127*side,-.016,-.035,.027,.024,.093,black,.010,.81)
  casework.box(.106*side,-.013,.034,.058,side<0?.024:.015,.052,0x31373a,.007,.84)
  for(let k=0;k<7;k++)casework.box(.106*side,-.041,-.061+.011*k,.024,.004,.003,black)
 }
 for(let k=0;k<3;k++)casework.box(0,-.0215,.008-.008*k,.030-.003*k,.001,.002,0x40494c)
 for(const side of [-1,1])for(const end of [-1,1]){
  casework.box(.135*side,0,.09*end,.045,.027,.036,0x242b2d,.008,.84)
  casework.box(.134*side,-.014,.090*end,.029,.002,.011,orange,.001)
  casework.rod(v(side*.147,-.0145,end*.09),v(side*.147,-.013,end*.09),.0027,steel,8)
 }
 casework.rod(v(-.11,-.017,.065),v(-.11,-.013,.065),.0104,black,18)
 casework.rod(v(-.11,-.0175,.065),v(-.11,-.0169,.065),.0062,glass,18,.16)
 casework.box(0,-.016,.085,.131,.008,.007,0xb4bbb7,.003)
 tablet.add(casework.mesh('Field survey / reinforced case'))

 // Illustrative coastal trace, not a live data feed. Painted once.
 const canvas=document.createElement('canvas')
 canvas.width=640;canvas.height=408
 const ctx=canvas.getContext('2d')!
 ctx.fillStyle='#192b34';ctx.fillRect(0,0,640,408)
 ctx.fillStyle='#28525b';ctx.fillRect(14,58,400,322)
 for(let i=0;i<8;i++){
  ctx.strokeStyle=i===0?'#eecc97':'#487781'
  ctx.lineWidth=i===0?4:1.5;ctx.beginPath()
  for(let j=0;j<=322;j+=2){
   const x=148+15*Math.sin(j*.042+i*.37)+33*Math.cos(j*.026+i*.16)+i*29
   ctx.lineTo(x,58+j)
  }
  if(i===0){ctx.lineTo(14,380);ctx.lineTo(14,58);ctx.closePath();ctx.fillStyle='#716a50';ctx.fill()}
  ctx.stroke()
 }
 ctx.strokeStyle='#cee9e84a';ctx.lineWidth=1
 for(let i=0;i<=8;i++){ctx.beginPath();ctx.moveTo(14+i*50,58);ctx.lineTo(14+i*50,380);ctx.stroke()}
 for(let j=0;j<=6;j++){ctx.beginPath();ctx.moveTo(14,58+j*53.6);ctx.lineTo(414,58+j*53.6);ctx.stroke()}
 ctx.strokeStyle='#9ee0da';ctx.lineWidth=3;ctx.beginPath()
 for(const [x,y] of [[149,317],[177,267],[232,164],[302,138],[378,119]])ctx.lineTo(x,y)
 ctx.stroke()
 for(const [x,y] of [[149,317],[177,267],[232,164],[302,138],[378,119]]){
  ctx.fillStyle='#f6d48b';ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.fill()
 }
 ctx.fillStyle='#cdf2e9';ctx.font='600 21px Arial';ctx.fillText('SHIKMONA   /   04',18,36)
 ctx.fillStyle='#74c8ba';ctx.fillRect(571,21,40,12)
 ctx.font='18px monospace';ctx.fillText('P  014',444,91)
 ctx.fillStyle='#eaf3e9';ctx.font='bold 31px monospace'
 ctx.fillText('321° 14′',444,143);ctx.fillText('42.18 m',444,195)
 ctx.fillStyle='#3e5960';ctx.fillRect(440,241,170,78);ctx.strokeStyle='#aee4cf';ctx.beginPath()
 for(let j=0;j<158;j++)ctx.lineTo(446+j,280+13*Math.cos(.29*j)+6*Math.sin(.45*j))
 ctx.stroke()
 ctx.fillStyle='#dda359';ctx.fillRect(440,341,170,39)
 ctx.fillStyle='#192b34';ctx.font='bold 22px monospace';ctx.fillText('P  +',498,369)
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const screen=new T.Mesh(new T.PlaneGeometry(.268,.171).rotateX(-Math.PI/2).rotateY(Math.PI),
  new T.MeshStandardMaterial({name:'Field survey / profile',map,roughness:.46,envMapIntensity:.23,emissiveMap:map,emissive:0x858f91}))
 screen.material.onBeforeCompile=s=>{
  s.uniforms.profileTime=clock
  s.fragmentShader='uniform float profileTime;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
   vec2 trace=vec2(vMapUv.x,1.-vMapUv.y)*vec2(640.,408.);
   float pulse=fract(profileTime/3.);
   float ring=abs(length(trace-vec2(232.,164.))-5.-16.*pulse);
   totalEmissiveRadiance+=vec3(.22,.97,.78)*(1.-smoothstep(.32,2.,ring))*(1.-pulse);`)
 }
 screen.position.y=.0109
 screen.receiveShadow=true
 tablet.add(screen)
 return tablet
}

const footRadius=.617
export function totalStation(ground:Surface,x:number,z:number,yaw:number){
 const g=new Assembly(),top=1.24,y=ground(x,z)
 const feet:T.Vector3[]=[],head=v(0,top,0)
 const rot=new T.Quaternion().setFromAxisAngle(Y,yaw)
 for(let i=0;i<3;i++){
  const u=i*2*Math.PI/3,facing=v(Math.sin(u),0,Math.cos(u)),side=v(Math.cos(u),0,-Math.sin(u))
  const local=facing.clone().multiplyScalar(footRadius),world=local.clone().applyQuaternion(rot)
  const level=ground(x+world.x,z+world.z)
  const foot=local.setY(level-y),hinge=head.clone().addScaledVector(facing,.082)
  feet.push(world.set(x+world.x,level,z+world.z))
  const at=(t:number,d=0)=>foot.clone().lerp(hinge,t).addScaledVector(side,d)
  g.rod(at(-.007),at(.044),.010,steel,10,.41,.023)
  g.rod(at(.043),at(.090),.025,black)
  g.beam(at(.081),at(.67),.044,.033,alloy,.35,side)
  g.beam(at(.66),at(.675),.048,.037,graphite,.64,side)
  for(const sign of [-1,1]){
   const rib=side.clone().multiplyScalar(.015*sign).addScaledVector(facing,.017)
   rib.y+=.0075
   g.beam(at(.115).add(rib),at(.612).add(rib),.0027,.0032,steel,.43,side)
  }
  for(const d of [-.036,.036]){
   g.rod(at(.319,d),at(.953,d),.0145,alloy,10,.35)
   g.rod(at(.31,d),at(.35,d),.0171,orange)
   g.rod(at(.914,d),at(.965,d),.018,orange)
  }
  g.beam(at(.299),at(.351),.113,.052,orange,.57,side)
  g.beam(at(.54),at(.564),.109,.048,graphite,.61,side)
  g.beam(at(.938),at(.989),.117,.055,orange,.57,side)
  g.beam(at(.974),at(1.),.094,.047,black,.54,side)
  for(const d of [-.035,.035]){
   const stud=at(.323,d)
   g.rod(stud,stud.clone().addScaledVector(facing,.036),.0051,steel,8)
   const bolt=at(.955,d)
   g.rod(bolt,bolt.clone().addScaledVector(facing,.041),.0053,graphite,8)
  }
  g.rod(at(.974,-.073),at(.974,.073),.0175,steel)
  g.rod(at(.974,.072),at(.974,.085),.013,black)
  g.rod(at(.323,.051),at(.323,.074),.017,black)
  g.rod(at(.323,.067),at(.276,.078),.011,graphite)
  g.beam(at(.096),at(.101),.045,.036,orange,.51,side)
  g.beam(at(.113),at(.117),.045,.036,orange,.51,side)
  g.rod(at(.963),v(0,top-.026,0),.012,orange)
  if(i===2){
   const pick=(t:number,q:number)=>at(t).addScaledVector(facing,q)
   for(const t of [.323,.962])g.rod(pick(t,.03),pick(t,.057),.013,steel)
   g.sling([pick(.323,.054),pick(.405,.118),pick(.632,.129),pick(.91,.081),pick(.962,.054)],
    side.clone().multiplyScalar(.036))
   g.beam(pick(.671,.122),pick(.718,.116),.049,.012,black,.49,side)
  }
 }
 const ring=(base:number,h:number,r:number,tint:number)=>g.rod(v(0,top+base,0),v(0,top+base+h,0),r,tint,24)
 ring(-.034,.031,.126,orange);ring(-.003,.018,.109,alloy)
 ring(.014,.022,.087,black)
 for(let i=0;i<3;i++){
  const a=2*Math.PI*i/3,u=.066*Math.sin(a),w=.066*Math.cos(a)
  g.rod(v(u,top+.032,w),v(u,top+.071,w),.012,steel)
  g.rod(v(u,top+.043,w),v(u,top+.061,w),.022,black,16)
 }
 ring(.066,.014,.086,amber);ring(.079,.017,.083,graphite);ring(.095,.029,.094,amber)
 const axis=top+.249
 for(const sign of [-1,1]){
  const U=.084*sign
  g.box(U,top+.217,0,.063,.235,.142,amber,.018)
  g.box(U,top+.302,.004,.058,.078,.123,amber,.022)
  g.box(U,top+.233,.072,.046,.114,.013,ochre,.005)
  g.box(.114*sign,top+.237,.001,.011,.125,.099,0xe5b544,.005)
  g.box(U,top+.33,0,.032,.107,.061,white,.009)
  g.box(U,top+.334,0,.044,.027,.065,graphite,.005)
  g.rod(v(.105*sign,axis,-.018),v(.135*sign,axis,-.018),.024,black,18)
  g.rod(v(.134*sign,axis,-.018),v(.142*sign,axis,-.018),.0155,steel,14)
  for(let j=0;j<18;j++){
   const a=2*Math.PI*j/18
   g.box(.129*sign,axis+.024*Math.cos(a),-.018+.024*Math.sin(a),.014,.003,.003,graphite,0,.48,a)
  }
  g.rod(v(.102*sign,top+.153,-.025),v(.127*sign,top+.153,-.025),.018,black,14)
  g.rod(v(.124*sign,top+.153,-.025),v(.129*sign,top+.153,-.025),.012,steel,14)
  for(let j=0;j<5;j++)g.box(.120*sign,top+.278+j*.006,.022,.003,.003,.039,ochre)
  for(const h of [-.042,.044])g.rod(v(U,top+.233+h,.078),v(U,top+.233+h,.08),.004,steel)
 }
 g.box(0,top+.383,0,.20,.028,.063,white,.009)
 g.box(0,top+.377,0,.112,.029,.066,graphite,.008)
 for(let k=0;k<8;k++)g.box(-.042+.012*k,top+.397,0,.004,.002,.054,black)
 g.box(0,top+.221,0,.100,.148,.109,amber,.017)
 const tube=(from:number,to:number,r:number,tint:number,rough=.43)=>g.rod(v(0,axis,from),v(0,axis,to),r,tint,24,rough)
 tube(-.097,.089,.049,graphite)
 tube(.065,.12,.044,black)
 tube(.1199,.121,.039,steel)
 tube(.121,.122,.035,0x091820)
 tube(.122,.123,.033,glass,-.13)
 tube(.081,.086,.045,0x535864)
 tube(.098,.102,.045,graphite)
 tube(-.12,-.096,.031,black)
 tube(-.123,-.12,.022,0x162e39,.15)
 tube(-.117,-.113,.032,graphite)
 tube(-.105,-.101,.032,graphite)
 for(let j=0;j<18;j++){
  const a=j*Math.PI/9
  g.box(.031*Math.cos(a),axis+.031*Math.sin(a),-.108,.004,.004,.012,0x32363a)
 }
 g.box(0,top+.139,-.103,.209,.093,.047,graphite,.009,.57,.35)
 g.box(-.026,top+.1487,-.129,.116,.065,.006,0xbad1bb,.002,.31,.35)
 for(let row=0;row<4;row++)for(let col=0;col<4;col++){
  const d=.015*(row-1.5)
  const center=v(.046+.014*col,top+.149+d,-.129+d*.36)
  g.rod(center,center.clone().add(v(0,.0018,-.005)),.0056,col===3?0x86b9bb:black,10,.57)
  g.box(center.x,center.y+.002,center.z-.0052,.004,.0016,.001,white,0,.52,.35)
 }
 const mesh=g.mesh('Field survey / total station')
 mesh.add(controller(top))
 mesh.position.set(x,y,z);mesh.quaternion.copy(rot)
 return {mesh,feet}
}

function controller(top:number){
 const canvas=document.createElement('canvas')
 canvas.width=512;canvas.height=256
 const ctx=canvas.getContext('2d')!
 ctx.fillStyle='#b9c5a4';ctx.fillRect(0,0,320,156)
 ctx.fillStyle='#2c3a32';ctx.fillRect(0,0,320,32)
 ctx.font='bold 22px monospace';ctx.fillStyle='#d4e1b9';ctx.fillText('TS   04           P014',10,24)
 ctx.fillStyle='#1e2e29';ctx.font='bold 31px monospace'
 ctx.fillText('Hz   321°14′',12,70)
 ctx.fillText('SD    42.18 m',12,112)
 ctx.fillRect(0,121,320,2)
 ctx.font='bold 21px monospace';ctx.fillText('EDM    ANG    MEM    F4',10,148)
 ctx.fillStyle='#efeddc';ctx.fillRect(328,0,184,156)
 ctx.fillStyle='#242b31';ctx.fillRect(328,0,184,34)
 ctx.font='bold 18px Arial';ctx.fillStyle='#efeddc';ctx.fillText('OPTICS    TS / 04',338,23)
 ctx.fillStyle='#242b31'
 ctx.font='bold 16px monospace';ctx.fillText('0041  2706  328',340,141)
 for(let i=0;i<38;i++)ctx.fillRect(342+i*4,48,1+(i*13)%3,58)
 ctx.fillStyle='#28343c';ctx.fillRect(0,168,320,88)
 ctx.font='bold 42px Arial';ctx.fillStyle='#ecefe6';ctx.fillText('TS  /  04',102,226)
 ctx.strokeStyle='#95dbdc';ctx.lineWidth=5
 for(const k of [0,1]){
  ctx.beginPath()
  for(let x=0;x<61;x++)ctx.lineTo(18+x,210+11*k+5*Math.sin(x*.094))
  ctx.stroke()
 }
 const geometry=new T.BufferGeometry(),p:number[]=[],uv:number[]=[],ix:number[]=[]
 const decal=(center:T.Vector3,right:T.Vector3,up:T.Vector3,l:number,t:number,r:number,b:number)=>{
  const i=p.length/3
  for(const [u,w] of [[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]]){
   p.push(...center.clone().addScaledVector(right,u).addScaledVector(up,w).toArray())
   uv.push((u>0?r:l)/512,1-(w>0?t:b)/256)
  }
  ix.push(i,i+1,i+2,i,i+2,i+3)
 }
 decal(v(-.026,top+.150,-.133),v(-.108,0,0),v(0,.055*Math.cos(.35),.055*Math.sin(.35)),1,1,319,155)
 for(const sign of [-1,1]){
  decal(v(sign*.1201,top+.203,.022),v(0,0,-sign*.045),v(0,.038,0),329,1,511,155)
  decal(v(sign*.084,top+.219,.079),v(.037,0,0),v(0,.011,0),1,169,319,255)
 }
 geometry.setAttribute('position',new T.Float32BufferAttribute(p,3))
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geometry.setIndex(ix);geometry.computeVertexNormals()
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const panel=new T.Mesh(geometry,
  new T.MeshStandardMaterial({name:'Field survey / control panel',map,roughness:.37,envMapIntensity:.32}))
 return panel
}
