import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {coveredSamples} from './distantCentroid'

export type WeatherDriver={value:number}

const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const up=v(0,1,0),steel=0x868988,inox=0xc1c6c4,ivory=0xe1dfd5,black=0x333b40
const cups=v(3.43,29.41,-1.20),vane=v(4.74,28.72,-.98)
const flagstaff=v(2.62,17.083,9.24)
const hoist=1.045,width=hoist*220/160

// Keep the existing surveyed rod framework, including the upper hoop.
// New collars and weather equipment share one static geometry and one
// moving geometry. All coordinates are in the final, corrected site frame.
class Hardware{
 private readonly parts:T.BufferGeometry[]=[]
 add(g:T.BufferGeometry,paint:number,joint=0){
  const p=g.index?g.toNonIndexed():g
  if(p!==g)g.dispose()
  const n=p.getAttribute('position').count,rgb=new Float32Array(3*n),c=new T.Color(paint)
  for(let i=0;i<n;i++)c.toArray(rgb,3*i)
  p.deleteAttribute('uv')
  p.setAttribute('color',new T.BufferAttribute(rgb,3))
  if(joint)p.setAttribute('shaft',new T.BufferAttribute(new Float32Array(n).fill(joint),1))
  this.parts.push(p)
 }
 box(p:T.Vector3,w:number,h:number,d:number,color:number,joint=0){
  this.add(new T.BoxGeometry(w,h,d).translate(p.x,p.y,p.z),color,joint)
 }
 rod(a:T.Vector3,b:T.Vector3,r:number,color:number,n=8,joint=0){
  const q=new T.Quaternion().setFromUnitVectors(up,b.clone().sub(a).normalize())
  const c=a.clone().lerp(b,.5)
  this.add(new T.CylinderGeometry(r,r,a.distanceTo(b),n).applyQuaternion(q).translate(c.x,c.y,c.z),color,joint)
 }
 cable(points:T.Vector3[],r:number,color:number){
  this.add(new T.TubeGeometry(new T.CatmullRomCurve3(points),points.length*3,r,6,false),color)
 }
 mesh(name:string){
  const g=mergeGeometries(this.parts)!
  for(const p of this.parts)p.dispose()
  this.parts.length=0
  const mat=new T.MeshStandardMaterial({name,vertexColors:true,roughness:.54,metalness:.34,side:T.DoubleSide})
  const o=new T.Mesh(g,mat)
  o.name=name;o.receiveShadow=true
  return o
 }
}

// The rim axes follow the planes of the radiused eight-sided shell.
// Independent bolt heads bridge the seam rails, staying normal to the
// shoulder even as the radius changes between courses.
function fastenShell(h:Hardware){
 const bands=[[21.60,1.36],[22.68,2.59],[24.55,2.59],[25.80,1.59],[26.04,.86]]
 const c=Math.cos(Math.PI/8),s=Math.sin(Math.PI/8)
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4,radial=v(Math.cos(a),0,Math.sin(a)),side=v(-Math.sin(a),0,Math.cos(a))
  const point=(x:number,y:number,r:number)=>v(4,y,-1).addScaledVector(radial,r).addScaledVector(side,x)
  for(let j=0;j<bands.length-1;j++){
   const [bottom,r0]=bands[j],[top,r1]=bands[j+1]
   const normal=radial.clone().addScaledVector(up,-c*(r1-r0)/(top-bottom)).normalize()
   const at=(u:number,f:number)=>{
    const r=T.MathUtils.lerp(r0,r1,f)
    return point(u*s*r,T.MathUtils.lerp(bottom,top,f),r*c+.039)
   }
   for(const u of [-.81,.81])for(const f of [.09,.91]){
    const p=at(u,f)
    h.rod(p.clone().addScaledVector(normal,-.003),p.clone().addScaledVector(normal,.007),.021,0x626460,7)
    h.rod(p.clone().addScaledVector(normal,.006),p.clone().addScaledVector(normal,.017),.014,inox,6)
   }
   if(j===1)for(const u of [-.866,.866]){
    const p=at(u,.5)
    h.rod(p,p.clone().addScaledVector(normal,.012),.019,steel,7)
   }
  }
  h.rod(point(0,26.073,.633),point(0,26.12,.633),.034,steel)
  // Short caps at the shoulders catch the rim light in 006.
  h.rod(point(-.135,24.617,2.396),point(.134,24.617,2.396),.016,steel,6)
 }
 // Recesses in the supporting shaft are real openings in fieldTower().
 // Keep the diamond clear instead of covering it with an opaque plate.
 for(let i=0;i<4;i++){
  const out=v(Math.cos(i*Math.PI/2),0,Math.sin(i*Math.PI/2))
  const at=(u:number,y:number,d:number)=>v(4,y,-1).addScaledVector(out,d).add(v(-out.z*u,0,out.x*u))
  const rim=[at(-.161,19.5,1.129),at(0,19.717,1.129),at(.161,19.50,1.129),at(0,19.283,1.129)]
  for(let j=0;j<4;j++)h.rod(rim[j],rim[(j+1)%4],.014,0x6e6c60,6)
  // Clamped lightning conductor from the lower bell to the roof collar.
  if(i!==1&&i!==2)continue
  const u=i===1?.93:.95
  h.rod(at(u,17.45,1.176),at(u,21.5,1.176),.018,0x776d5e)
  for(let j=0;j<6;j++)h.rod(at(u,17.6+.736*j,1.098),at(u,17.6+.736*j,1.193),.029,inox,6)
  h.cable([at(u,17.675,1.176),at(u,17.483,1.24),at(u,17.367,1.331),at(u,17.065,1.383)],.019,steel)
 }
 h.box(v(2.764,18.25,-.76),.031,.21,.077,black)
 h.rod(v(2.686,18.247,-.751),v(2.795,18.247,-.751),.021,inox)
 h.rod(v(2.686,18.247,-.751),v(2.686,18.247,-.917),.021,inox)
 for(const y of [17.642,18.944])h.box(v(2.771,y,-1.443),.046,.089,.098,inox)
}

function mastEquipment(gear:Hardware,rotors:Hardware){
 const lug=(at:T.Vector3,y:number,r:number,h:number,tint:number)=>{
  gear.rod(v(at.x,y,at.z),v(at.x,y+h,at.z),r,tint,12)
 }
 for(const pivot of [cups,vane]){
  lug(pivot,26.07,.039,pivot.y-26.14,steel)
  lug(pivot,26.09,.108,.053,black)
  lug(pivot,26.142,.069,.081,inox)
  for(let k=0;k<4;k++){
   const a=k*Math.PI*.5+.54
   const x=pivot.x+.09*Math.sin(a),z=pivot.z+.09*Math.cos(a)
   gear.rod(v(x,26.142,z),v(x,26.162,z),.014,inox,6)
  }
  for(const y of [26.42,27.33,27.85,pivot.y-.36]){
   lug(pivot,y,.049,.059,inox)
   gear.box(v(pivot.x+.043,y+.028,pivot.z+.021),.055,.024,.039,black)
  }
  lug(pivot,pivot.y-.32,.074,.239,ivory)
  lug(pivot,pivot.y-.20,.077,.032,0x526375)
  lug(pivot,pivot.y-.29,.076,.009,steel)
  lug(pivot,pivot.y-.115,.076,.014,inox)
  lug(pivot,pivot.y-.081,.045,.07,black)
 }
 // Three hemispherical cups face tangentially on the same shaft.
 rotors.rod(v(0,-.04,0),v(0,.053,0),.059,steel,12,1)
 rotors.rod(v(0,.052,0),v(0,.078,0),.026,inox,6,1)
 for(let j=0;j<3;j++){
  const a=j*2*Math.PI/3
  const tip=v(.249*Math.cos(a),0,-.249*Math.sin(a))
  rotors.rod(v(0,0,0),tip,.013,inox,7,1)
  const shell=new T.SphereGeometry(.074,12,6,0,Math.PI).rotateY(a)
  rotors.add(shell.translate(tip.x,0,tip.z),0x263138,1)
  const rim=new T.TorusGeometry(.073,.0055,4,12).rotateY(a)
  rotors.add(rim.translate(tip.x,0,tip.z),steel,1)
 }
 rotors.rod(v(-.538,0,0),v(.315,0,0),.016,inox,8,2)
 rotors.rod(v(0,-.023,0),v(0,.054,0),.037,steel,12,2)
 rotors.rod(v(.206,0,0),v(.32,0,0),.039,black,10,2)
 const tail=new T.Shape()
 tail.moveTo(-.542,-.111);tail.lineTo(-.204,-.037);tail.lineTo(-.204,.037);tail.lineTo(-.542,.111)
 tail.closePath()
 rotors.add(new T.ExtrudeGeometry(tail,{depth:.014,bevelEnabled:false}).translate(0,0,-.007),0x525c61,2)
 rotors.box(v(-.482,0,0),.047,.184,.018,0xdbb673,2)
 for(const x of [-.424,-.336])rotors.rod(v(x,0,-.018),v(x,0,.018),.013,black,6,2)
 // Shielded probe, short arm, junction housing and a drip loop. The
 // instrument types and bracket layout are an interpretation of 006.
 gear.rod(v(3.46,27.34,-1.18),v(2.74,27.34,-1.18),.024,steel)
 gear.rod(v(2.78,27.34,-1.18),v(2.78,27.61,-1.18),.02,steel)
 for(let i=0;i<7;i++)lug(v(2.78,0,-1.18),27.56+.035*i,.116,.024,ivory)
 lug(v(2.78,0,-1.18),27.779,.122,.024,ivory)
 lug(v(2.78,0,-1.18),27.526,.059,.039,steel)
 // A clamped joint carries the junction enclosure. The signal cable
 // returns under the crossarm, with a drip loop at the gland.
 for(const y of [26.566,26.795]){
  gear.box(v(4.71,y,-.979),.157,.045,.053,inox)
  gear.rod(v(4.74,y-.024,-.98),v(4.74,y+.024,-.98),.061,steel)
 }
 gear.box(v(3.438,27.07,-1.1),.078,.066,.238,steel)
 gear.box(v(4.038,27.335,-1.08),.088,.058,.203,inox)
 gear.rod(v(3.433,28.171,-1.20),v(3.434,28.287,-1.20),.047,inox)
 gear.rod(v(4.55,28.063,-1.16),v(4.55,28.15,-1.16),.031,inox)
 gear.cable([v(2.788,27.536,-1.158),v(2.838,27.314,-1.161),v(3.02,27.296,-1.163),
  v(3.407,27.311,-1.162),v(3.605,27.253,-1.176),v(4.559,27.278,-1.113),
  v(4.692,27.166,-1.036),v(4.695,26.531,-.946),v(4.62,26.447,-.92),v(4.614,26.556,-.914)],.010,black)
 gear.box(v(4.58,26.68,-.965),.19,.35,.23,0xb7b7ae)
 gear.box(v(4.58,26.68,-.836),.167,.321,.032,ivory)
 gear.box(v(4.58,26.76,-.817),.107,.045,.012,0x394c5b)
 for(const y of [26.551,26.804]){
  gear.box(v(4.495,y,-.854),.023,.048,.057,steel)
  gear.rod(v(4.636,y,-.823),v(4.636,y,-.811),.009,0x797e7b,6)
 }
 for(const x of [4.553,4.621])gear.rod(v(x,26.476,-.932),v(x,26.524,-.932),.021,black)
 for(const x of [4.543,4.565,4.587])gear.box(v(x,26.76,-.808),.011,.009,.004,0xb1baad)
 gear.cable([v(4.58,26.54,-.95),v(4.6,26.34,-.96),v(4.73,26.30,-.91),v(4.78,26.49,-.93),v(4.79,27.72,-.97)],.013,black)
 gear.cable([v(3.44,28.86,-1.16),v(3.47,28.22,-1.15),v(3.48,27.30,-1.14),v(3.39,26.53,-1.17),v(3.47,26.19,-1.11),v(3.86,26.12,-1.08)],.012,0x4f4e44)
 gear.box(v(4,26.131,-1),.212,.091,.221,0x686a67)
 gear.rod(v(4,26.151,-1),v(4,26.272,-1),.079,inox)
 gear.cable([v(3.43,26.14,-1.2),v(3.63,26.12,-1.19),v(3.92,26.129,-1.07)],.018,steel)
 gear.rod(v(4,27.407,-1),v(4,27.481,-1),.063,ivory)
 gear.rod(v(4.545,27.516,-1.16),v(4.545,27.627,-1.16),.041,black)
 // Antenna and insulated insert on the short return.
 gear.rod(v(4.77,27.48,-.98),v(5.17,27.48,-.98),.019,inox)
 gear.rod(v(5.15,27.48,-.98),v(5.15,28.09,-.98),.012,steel)
 gear.rod(v(5.15,27.63,-.98),v(5.15,27.94,-.98),.024,ivory)
 for(const x of [3.44,4.74])gear.rod(v(x,27.03,-1.018),v(x,27.107,-1.018),.054,steel)
}

// Both motions use the site's simulation time, so pausing the scene
// freezes the flag, the cups and the directional vane together.
function windInstruments(rotors:Hardware,clock:WeatherDriver,rain:WeatherDriver){
 const mesh=rotors.mesh('IOLR roof / wind instruments')
 mesh.position.copy(cups)
 mesh.geometry.boundingSphere=new T.Sphere(v(.62,-.31,.09),1.69)
 mesh.material.onBeforeCompile=s=>{
  coveredSamples(s)
  Object.assign(s.uniforms,{mastTime:clock,mastRain:rain,vaneBase:{value:vane.clone().sub(cups)}})
  s.vertexShader='attribute float shaft;uniform float mastTime,mastRain;uniform vec3 vaneBase;\n'+s.vertexShader
   .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
    float heading=.28+.18*sin(.76*mastTime)+.056*sin(mastTime*2.72);
    float turns=8.6*mastTime+1.58*sin(mastTime*.89)+.29*sin(2.17*mastTime);
    float a=shaft>1.5?heading:turns*(1.+.41*mastRain);
    mat2 spin=mat2(cos(a),-sin(a),sin(a),cos(a));
    objectNormal.xz=spin*objectNormal.xz;`)
   .replace('#include <begin_vertex>',`#include <begin_vertex>
    transformed.xz=spin*transformed.xz;
    if(shaft>1.5)transformed+=vaneBase;`)
 }
 return mesh
}

function clothTexture(){
 const c=document.createElement('canvas');c.width=440;c.height=320
 const ctx=c.getContext('2d')!
 ctx.scale(2,2)
 ctx.fillStyle='#f4f4ed';ctx.fillRect(0,0,220,160)
 ctx.fillStyle=ctx.strokeStyle='#164a95'
 for(const y of [15,120])ctx.fillRect(0,y,220,25)
 ctx.lineWidth=5.5;ctx.lineJoin='miter'
 for(const d of [-1,1]){
  ctx.beginPath();ctx.moveTo(110,80+d*34.64)
  ctx.lineTo(140,80-d*17.32);ctx.lineTo(80,80-d*17.32);ctx.closePath();ctx.stroke()
 }
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return map
}

function hoistFlag(gear:Hardware,clock:WeatherDriver,rain:WeatherDriver){
 const {x,y,z}=flagstaff
 const top=y+2.91,base=top-hoist-.09
 gear.box(v(x,y+.048,z),.43,.112,.42,0x6d716e)
 gear.box(v(x,y+.121,z),.338,.063,.327,0xc1bfb1)
 gear.rod(v(x,y+.129,z),v(x,top,z),.034,inox,12)
 gear.rod(v(x,y+.145,z),v(x,y+.58,z),.063,steel)
 for(const sign of [-1,1])gear.rod(v(x+sign*.11,y+.141,z),v(x+sign*.11,y+.179,z),.023,inox,6)
 gear.add(new T.SphereGeometry(.051,10,6).translate(x,top,z),0xe1d4ab)
 for(const h of [base,top-.09])gear.rod(v(x,h,z),v(x-.093,h,z),.017,black)
 gear.cable([v(x+.04,top-.07,z),v(x+.064,top-.92,z),v(x+.041,y+.74,z),v(x,y+.61,z)],.007,0xa79d82)
 const geometry=new T.PlaneGeometry(width,hoist,38,16)
 geometry.boundingSphere=new T.Sphere(v(-width*.5,.38,.15),1.59)
 const m=new T.MeshStandardMaterial({name:'IOLR roof / flag',map:clothTexture(),side:T.DoubleSide,roughness:.88})
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{mastTime:clock,mastRain:rain})
  s.vertexShader=`uniform float mastTime,mastRain;
   vec3 fabric(vec2 p){
    float t=mastTime,h=p.y-.5;
    float heading=.28+.18*sin(.76*t)+.056*sin(t*2.72);
    float beat=t*(4.16+1.27*mastRain)+.61*sin(t*1.29);
    vec3 point=vec3(0.,p.y*${hoist},0.);
    // Integrate a unit tangent from the hoist. Stronger gusts change
    // curvature and pitch, rather than stretching the printed motif.
    float stepSize=p.x/7.;
    for(int i=0;i<7;i++){
     float u=(float(i)+.5)*stepSize;
     float wave=u*7.32-beat+h*.88+.51*sin(u*3.61-t*1.4);
     float yaw=heading+(.34+u*.45)*sin(wave)+.09*sin(2.17*wave);
     float pitch=u*(.21*sin(wave-.7)-.196-.074*mastRain+.093*cos(.76*t));
     point+=${width.toFixed(6)}*stepSize*vec3(-cos(yaw)*cos(pitch),sin(pitch),sin(yaw)*cos(pitch));
    }
    return point;
   }
  `+s.vertexShader.replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
    vec3 base=fabric(uv);
    vec3 along=fabric(uv+vec2(.002,0.))-base,across=fabric(uv+vec2(0.,.002))-base;
    objectNormal=normalize(cross(along,across));`)
   .replace('#include <begin_vertex>','vec3 transformed=base;')
  s.fragmentShader='uniform float mastRain;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 hem=min(vMapUv,1.-vMapUv);
   float seam=1.-smoothstep(.003,.012,min(hem.x,hem.y));
   float edge=min(hem.x,hem.y);
   float stitch=1.-smoothstep(.001,.0026+fwidth(edge),abs(edge-.018));
   diffuseColor.rgb*=1.-.18*seam-.10*stitch-.19*mastRain;`)
   .replace('#include <opaque_fragment>',`
    outgoingLight+=diffuseColor.rgb*(.26-.11*mastRain);
    #include <opaque_fragment>`)
 }
 const mesh=new T.Mesh(geometry,m)
 mesh.name=m.name
 mesh.position.set(x-.093,base,z)
 return mesh
}

export function towerWeather(clock:WeatherDriver,rain:WeatherDriver,cast:T.Texture){
 const root=new T.Group(),station=new Hardware(),rotors=new Hardware()
 fastenShell(station)
 mastEquipment(station,rotors)
 const flag=hoistFlag(station,clock,rain)
 const frame=station.mesh('IOLR roof / station frames')
 const material=frame.material
 material.userData.mastCast=cast
 material.onBeforeCompile=s=>{
  coveredSamples(s)
  s.uniforms.mastCast={value:cast};s.uniforms.mastRain=rain
  s.vertexShader='centroid varying vec3 mastLocal;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nmastLocal=position;')
  s.fragmentShader='centroid varying vec3 mastLocal;uniform sampler2D mastCast;uniform float mastRain;\n'+s.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>
    vec2 uvSteel=vec2(mastLocal.x-.72*mastLocal.z,mastLocal.y+.519*mastLocal.z);
    float fine=texture2D(mastCast,uvSteel*1.67).g;
    float collar=1.-smoothstep(.012,.109,abs(mastLocal.y-26.19));
    float lime=smoothstep(.12,.49,fine);
    diffuseColor.rgb*=.871+.29*lime-.20*collar;
    diffuseColor.rgb*=1.-.087*mastRain;`)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=clamp(.57+.32*(.28-fine)-.183*mastRain,.26,.76);`)
 }
 frame.castShadow=true
 root.add(frame,windInstruments(rotors,clock,rain),flag)
 return root
}
