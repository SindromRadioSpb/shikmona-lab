import * as T from 'three'
import {avenue,boulevard} from './distantTerrain'
import {RoadMesh,ink,sides,steel,type Point} from './roadBody'
import {coveredSamples} from './distantCentroid'
import type {RidgeContact} from './ridgeContact'

type Floor=(x:number,z:number)=>number
const aluminium=0xb5b3ac,darkMetal=0x606465,concrete=0xb9b4ab
// The bus origin is at body centre, the front door at +5.07 m.
// Each shelter is on the approach to the corresponding bridge ramp.
export const busStops=[-14,16] as const

function lightPole(){
 const m=new RoadMesh()
 m.box(0,.123,0,.465,.282,.465,0xaca499)
 m.box(0,.298,0,.313,.074,.313,darkMetal)
 m.rod([0,.326,0],[0,1.073,0],.128,0x656768,10)
 m.rod([0,1.07,0],[0,5.91,0],.086,aluminium,10)
 m.rod([0,5.91,0],[0,7.94,0],.061,steel,8)
 m.box(0,.754,.122,.114,.278,.02,0x4e514e)
 m.box(0,1.076,0,.197,.049,.196,0x494c4d)
 for(const s of sides){
  m.box(s*.109,.356,.118,.033,.047,.033,0x393b3b)
  m.box(s*.109,.356,-.118,.033,.047,.033,0x393b3b)
  const arm:Point[]=[[0,7.681,0],[0,7.98,.207*s],[0,8.136,.539*s],[0,8.279,1.754*s]]
  for(let j=1;j<arm.length;j++)m.rod(arm[j-1],arm[j],.044,aluminium)
  m.oval(0,8.28,1.849*s,.208,.1,.473,0x919596,0,.34)
  m.box(0,8.214,1.891*s,.352,.04,.772,darkMetal)
  m.box(0,8.183,1.92*s,.274,.032,.538,0xd9ded7)
 }
 return m.build()
}

function platform(){
 const m=new RoadMesh(),glass=new RoadMesh(),bronze=0x485056,roof=0x92978e
 for(const x of [-1.861,0,1.861]){
  m.box(x,1.17,.548,.076,2.348,.089,bronze)
  m.box(x,.059,.548,.151,.111,.17,darkMetal)
 }
 for(const s of sides){
  m.box(s*1.872,1.243,.19,.061,2.18,.054,bronze)
  m.box(s*1.872,1.345,.37,.061,.035,.41,steel)
  m.box(s*.929,1.244,.534,1.764,.036,.031,0xf2e0ab)
  glass.box(s*.926,1.196,.565,1.777,2.011,.017,0x527489)
  glass.box(s*1.868,1.257,.37,.015,1.989,.356,0x64767e)
  m.box(s*.899,.226,.297,.081,.47,.104,bronze)
  for(let i=0;i<3;i++)m.box(s*.83,.465,.139+.135*i,1.598,.066,.107,0xb19c7d)
 }
 m.box(0,2.318,0,4.131,.122,1.587,bronze)
 m.box(0,2.41,0,4.212,.076,1.644,roof)
 m.box(0,2.22,-.774,3.981,.072,.04,0xeee4da)
 // A timetable case, steel waste bin and yellow stop plate.
 m.box(-1.464,1.466,.49,.545,.715,.039,bronze)
 m.box(-1.463,1.466,.452,.503,.663,.033,0xe9e4d8)
 m.box(-1.463,1.716,.431,.469,.088,.012,0x2a6598)
 for(let i=0;i<7;i++)m.box(-1.45,1.238+i*.053,.428,.374,.015,.016,0xa6a19e)
 m.box(-2.506,.411,.321,.446,.74,.469,0x525b55)
 m.box(-2.506,.789,.321,.458,.055,.499,0x9a998d)
 m.rod([2.306,0,-.53],[2.306,2.76,-.53],.034,darkMetal)
 m.box(2.306,2.451,-.53,.548,.65,.049,ink)
 m.box(2.306,2.451,-.53,.505,.61,.068,0xf0b926)
 m.box(2.306,2.519,-.53,.328,.34,.085,ink)
 m.box(2.306,2.563,-.53,.248,.149,.1,0xe1e9e8)
 for(const s of sides)m.box(2.306+.107*s,2.326,-.53,.063,.086,.113,ink)
 return {frame:m.build(),glass:glass.build()}
}

/** Road, kerbs, shelters and lighting share survey metres. No additional
 * layer can rise into the four running lanes or become a floating decal. */
export function roadside(root:T.Group,height:Floor,contact:RidgeContact){
 const curb=new RoadMesh(),rails=new RoadMesh(),shade=new RoadMesh()
 const point=(t:number,d:number,h:number):Point=>{
  const [x,z]=boulevard(t,d)
  return [x,height(x,z)+h,z]
 }
 const beam=(m:RoadMesh,t:number,u:number,d:number,w:number,h:number,rise:number,c:number)=>{
  const a=point(t,d,h),b=point(u,d,h),p=point(t,d+w,h+rise),q=point(u,d+w,h+rise)
  m.panel([a,b,q,p],c)
 }
 const base=(t:number,d:number,h:number,s=1)=>{
  const a=point(t-1,d,0),b=point(t+1,d,0)
  const ax=new T.Vector3(b[0]-a[0],0,b[2]-a[2]).normalize().multiplyScalar(s)
  return new T.Matrix4().makeBasis(ax,new T.Vector3(0,1,0),new T.Vector3(-ax.z,0,ax.x))
   .setPosition(...point(t,d,h))
 }
 const matte=new T.MeshStandardMaterial({name:'Haifa / stone and kerbs',vertexColors:true,side:T.DoubleSide,roughness:.83})
 const metal=new T.MeshStandardMaterial({name:'Haifa / zinc',vertexColors:true,metalness:.31,side:T.DoubleSide,roughness:.43})
 matte.onBeforeCompile=metal.onBeforeCompile=coveredSamples
 const fittings=(g:T.BufferGeometry,mat:T.Material,poses:T.Matrix4[],name:string)=>{
  const mesh=new T.InstancedMesh(g,mat,poses.length)
  mesh.name=name
  poses.forEach((pose,i)=>mesh.setMatrixAt(i,pose))
  root.add(mesh)
 }
 const poles:T.Matrix4[]=[],stops:T.Matrix4[]=[]
 for(let t=-581;t<471;t+=31){
  if(t> -19&&t<31)continue
  poles.push(base(t,0,.044))
  const [x,,z]=point(t,0,0)
  contact.plant(x,z,.96,.96,.62)
  // The survey is outside the shadow map. Project the centre column
  // and its two luminaire heads onto the varying grade.
  const pv=(dx:number,dz:number):Point=>[x+dx,height(x+dx,z+dz)+.017,z+dz]
  for(let j=0;j<4;j++){
   const f=j/4,g=(j+1)/4
   shade.panel([pv(-6.31*f,2.12*f-.085),pv(-6.31*g,2.12*g-.085),pv(-6.31*g,2.12*g+.085),pv(-6.31*f,2.12*f+.085)],ink)
  }
  shade.panel([pv(-7.76,.719),pv(-7.89,.786),pv(-4.88,3.84),pv(-4.766,3.736)],ink)
 }
 fittings(lightPole(),metal,poles,'distant · roadside lights')

 for(const s of sides){
  // A narrow raised island, pale precast kerbs alternating with basalt.
  for(let t=-630;t<582;t+=2){
   const clr=(t/2)%2===0?0xb7b5ae:0x464748
   beam(curb,t,t+2,.732*s,0,-.008,.146,clr)
   beam(curb,t,t+2,.732*s,-.172*s,.138,.006,clr)
   beam(curb,t,t+2,.56*s,-.56*s,.143,-.04,0x797155)
  }
  // The ramp-side stop in the local 085 photograph has a raised platform
  // and a red/yellow painted edge, with planting beyond the paved strip.
  const stop=busStops[s>0?0:1]
  const x=stop+s*1.16
  stops.push(base(x,s*10.221,.136,s))
  const [cx,,cz]=point(x,s*10.22,0)
  contact.plant(cx,cz,4.156,3.193,.91)
  const edge=s*10.221+.812
  // Projection of the canopy onto the concrete platform.
  shade.panel([point(x-.28,edge-.79,.17),point(x-.28,edge+.79,.17),point(x+3.82,edge+.79,.17),point(x+3.82,edge-.79,.17)],ink)
  for(let t=-154;t<158;t++){
   const near=Math.abs(t-stop)<13
   const c=near?(t%2?0xae3533:0xe9c343):concrete
   beam(curb,t,t+1,8.373*s,0,-.009,.152,c)
   beam(curb,t,t+1,8.373*s,.196*s,.143,.008,c)
   // A broken joint every metre, with a small colour variation.
   const tone=0xa49582+Math.round(Math.sin(t*4.52)*4)*0x010101
   beam(curb,t,t+.981,8.569*s,2.951*s,.145,-.016,tone)
   beam(curb,t+.981,t+1,8.569*s,2.951*s,.145,-.016,0x746c61)
   beam(curb,t,t+1,11.52*s,0,.129,-.17,0x817d70)
   if(near)beam(curb,t,t+1,8.818*s,.35*s,.155,0,0xdbc685)
  }
 }
 // Galvanised W-beam on the railway side of the two outer bends.
 // Leave the footbridge, both waiting areas and their approaches open.
 for(const [lo,hi] of [[-582,-158],[160,528]]){
  for(let t=lo;t<hi;t+=4){
   const u=t+4
   const [x,y,z]=point(t,-8.869,0)
   rails.box(x,y+.324,z,.106,.734,.097,0x777673)
   const fold=[[-8.765,.394],[-8.663,.463],[-8.733,.548],[-8.663,.632],[-8.755,.714]]
   for(let i=1;i<fold.length;i++){
    const [a,h]=fold[i-1],[b,k]=fold[i]
    beam(rails,t,u,a,b-a,h,k-h,i%2?0xa7a5a0:0x777976)
   }
   if(t%12===0)beam(rails,t,t+.129,-8.644,0,.467,.172,0xdba477)
  }
 }
 const stopsMesh=platform()
 const tinted=new T.MeshStandardMaterial({name:'Avenue / stop glazing',side:T.DoubleSide,vertexColors:true,transparent:true,opacity:.31,depthWrite:false,roughness:.13})
 tinted.forceSinglePass=true
 fittings(stopsMesh.frame,metal,stops,'Haifa / stop shelter')
 fittings(stopsMesh.glass,tinted,stops,'Haifa / stop screens')
 const shadow=new T.MeshBasicMaterial({color:0x191c22,side:T.DoubleSide,depthWrite:false,transparent:true,opacity:.32})
 shadow.forceSinglePass=true
 const pavement=new T.Mesh(curb.build(),matte)
 pavement.name='Haifa / raised paving'
 // Texture coordinates remain stationary and metric through both bends.
 const {uv,position}=pavement.geometry.attributes
 for(let i=0;i<position.count;i++){
  const x=position.getX(i),z=position.getZ(i)
  const t=(x-avenue.x)*avenue.dx+(z-avenue.z)*avenue.dz
  const [a,b]=boulevard(t,0)
  uv.setXY(i,t,(z-b)*avenue.dx-(x-a)*avenue.dz)
 }
 root.add(pavement,new T.Mesh(rails.build(),metal),new T.Mesh(shade.build(),shadow))
}

/** Borrow the promenade's brushed-concrete scan without loading a copy. */
export function paveAvenue(root:T.Group,slab:T.Texture,wet:{value:number}){
 const walk=root.getObjectByName('Haifa / raised paving')
 if(!(walk instanceof T.Mesh))return
 const mat=walk.material as T.MeshStandardMaterial
 mat.map=slab
 mat.onBeforeCompile=s=>{
  coveredSamples(s)
  s.uniforms.streetRain=wet
  s.fragmentShader='uniform float streetRain;\n'+s.fragmentShader
   .replace('#include <map_fragment>',`
    vec2 p=vMapUv;
    float across=abs(p.y);
    float grain=texture2D(map,p*.43).g;
    float broad=texture2D(map,p.yx*.097).r;
    float grit=texture2D(map,p*mat2(1.91,-.79,.79,1.91)).r;
    float wash=clamp(1.61*grain+.65*broad+.62*grit+.19,.29,1.39);
    float edge=min(abs(across-8.53),abs(across-11.52));
    float dirt=(1.-smoothstep(.025,.42,edge+.21*(grain-.15)))*(.77+1.6*grit);
    vec2 tile=vec2(p.x*2.,p.y*2.);
    tile.x+=.5*mod(floor(tile.y),2.);
    vec2 footprint=fwidth(2.*p);
    vec2 seam=(1.-smoothstep(vec2(.006),vec2(.018)+footprint,abs(fract(tile+.5)-.5)))*(1.-smoothstep(.03,.38,footprint));
    float bond=max(seam.x,seam.y)*step(8.55,across);
    float wetPatch=streetRain*(1.-smoothstep(.12,.38,grain*.58+broad*.49));
    float ramp=step(-25.,p.x)*step(p.x,27.);
    float sideStop=step(0.,p.y)*step(p.x,0.)+step(p.y,0.)*step(3.,p.x);
    float studs=(1.-smoothstep(.14,.29,length(fract(p*15.)-.5)))*(1.-smoothstep(.035,.094,footprint.x));
    studs*=step(8.82,across)*step(across,9.167)*sideStop*ramp;
    diffuseColor.rgb*=wash*(1.-.3*dirt-.32*bond-.37*wetPatch+.29*studs);
   `)
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(.88,.36,wetPatch);')
 }
}
