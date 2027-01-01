import * as T from 'three'
import {pathDeposits} from './landscapeDrift'
import {scans} from './gardenSprigs'
import data from './geography.json'
import {RidgePlants} from './ridgePlants'
import {inField} from './coastField'
import {thicketDepth} from './landLayout'
import {SimplexNoise} from 'three/addons/math/SimplexNoise.js'

const fade=T.MathUtils.smoothstep
let state=23863
const noise=new SimplexNoise({random:()=>((state=Math.imul(1664525,state)+1013904223|0)>>>0)/4294967296})

// Reserve the mapped paths in metre coordinates, independently of whether
// a particular strip of paving is represented by the aerial survey or a mesh.
function verges(){
 const raster=new Uint8Array(512*512)
 for(const row of data.roads){
  const width=row[0] as number,pts=row[1] as number[][],r=width*.5+3.7
  for(let i=1;i<pts.length;i++){
   const [x,z]=pts[i-1],[x1,z1]=pts[i],dx=x1-x,dz=z1-z
   const length=dx*dx+dz*dz
   if(!length)continue
   const minX=Math.max(-256,Math.floor(Math.min(x,x1)-r)),maxX=Math.min(255,Math.max(x,x1)+r)
   const minZ=Math.max(-256,Math.floor(Math.min(z,z1)-r)),maxZ=Math.min(255,Math.max(z,z1)+r)
   for(let j=minZ;j<=maxZ;j++)for(let k=minX;k<=maxX;k++){
    const f=T.MathUtils.clamp(((k-x)*dx+(j-z)*dz)/length,0,1)
    const d=Math.hypot(k-x-dx*f,j-z-dz*f)-width*.5
    const index=(j+256)*512+k+256
    raster[index]=Math.max(raster[index],Math.round((1-fade(d,-.35,2.7))*255))
   }
  }
 }
 return raster
}
const paths=verges()
function road(x:number,z:number){
 const i=Math.floor(x),j=Math.floor(z)
 if(i< -256||i>=255||j< -256||j>=255)return 0
 const k=(j+256)*512+i+256,u=x-i,v=z-j
 return ((paths[k]*(1-u)+paths[k+1]*u)*(1-v)+(paths[k+512]*(1-u)+paths[k+513]*u)*v)/255
}
export type Margin={px:number,pz:number,setback:number}
export type Terrain=(x:number,z:number)=>number
type Measure=(x:number,z:number)=>Margin

// A storm shoulder bends with the shoreline (140, 153, 162), but does
// not repeat each notch of the photographed instantaneous waterline.
function deposits(px:number,pz:number,d:number){
 const bend=noise.noise(px*.052+pz*.018,pz*.039)
 const spit=noise.noise(px*.071,pz*.106)
 const ridge=d-(5.25+1.45*bend+.52*spit)
 const first=d-(2.08+.61*bend+.29*spit)
 const older=d-(10.2+2.6*bend+.92*spit)
 return {ridge,first,bend,spit,older}
}

// The pale, compressed service track curves toward the southern wall in
// panorama 153. Distances and track widths are reconstructed, in metres.
export function wheelLine(z:number){
 return 17-.31*(z+63)+1.86*Math.sin(.081*z+.82)
}
export function foredune(px:number,pz:number,d:number){
 if(pz> -34||pz< -135||d<10||px< -82)return 0
 const swale=noise.noise(px*.12+.03*pz,pz*.084)
 const shoulder=1-fade(px-wheelLine(pz),-7,-2)
 const patch=fade(-pz,38,64)*fade(d,10,19)*(1-fade(-pz,110,135))*fade(px,-82,-54)
 return patch*shoulder*fade(swale+.35*noise.noise(px*.33,pz*.18),-.51,.36)
}

export function beachRelief({px,pz,setback:d}:Margin,x:number,z:number){
 if(pz> -22||pz< -215||px< -119||d<.45)return 0
 const limit=fade(-pz,22,43)*(1-fade(-pz,161,215))*fade(px,-119,-79)
 const {ridge,first,bend,spit,older}=deposits(px,pz,d)
 const trail=road(x,z)
 const foot=fade(d,.45,1.94)
 const lower=.113*Math.exp(-first*first*1.62)
 const crown=(.38+.112*spit)*Math.exp(-ridge*ridge*(.32+.085*bend))
 const gutter=-.107*Math.exp(-((ridge-2.32)**2)*.69)
 const crest=.215*Math.exp(-older*older*.25)*fade(spit+.68*bend,-.77,.56)
 const washboard=.039*noise.noise(d*.86+.18*px,pz*.42)+.019*noise.noise(px*1.24,pz*.78)
 const small=washboard+.061*noise.noise(px*.17,pz*.25)
 const dune=fade(d,9,32)*(.32+.61*fade(-pz,103,143))
 const hollow=dune*(.55+.54*noise.noise(px*.042,pz*.047)+.24*spit)
 // Keep the established beach track passable and the service wall flush.
 const mound=foredune(px,pz,d)*(.19+.11*spit)
 const track=px-wheelLine(pz)
 const pressure=fade(-pz,31,45)*(1-fade(-pz,77,92))
 const rut=pressure*(.038*Math.exp(-((Math.abs(track)-.82)**2)/.105)+.033*Math.exp(-track*track*.32))
 return limit*foot*(1-.73*trail)*(lower+crown+gutter+crest+small+hollow+mound-rut)
}

// Ground colour and plant placement use the same metre-space habitat.
export function habitat(x:number,z:number,{px,pz,setback:d}:Margin){
 const margin=Math.max(fade(-pz,32,61)*fade(px,-139,-97),fade(-px,91,127),fade(pz,47,68))
 const coastal=1-fade(Math.abs(px)+.28*Math.abs(pz),180,285)
 // Mapped footways are worn into open ground, not into the closed thickets.
 const path=coastal*road(x,z)*(1-fade(thicketDepth(px,pz),-1.5,.6))
 const crosswind=noise.noise(px*.030+pz*.016,pz*.057)
 const flecks=noise.noise(px*.149,pz*.22)
 const growth=fade(d+6*crosswind,12,34)*margin
 const brush=Math.max(.72*foredune(px,pz,d),coastal*growth*fade(crosswind+.46*flecks,-.52,.24))*(1-path)
 const {ridge,first,spit,bend,older}=deposits(px,pz,d)
 const shell=Math.max((1-fade(Math.abs(ridge),.44,2.85))*(.84+.16*spit),
  (1-fade(Math.abs(first),.12,1.19))*(.47+.16*flecks))
 // Stagger dark runnels below each crest. The same wind field groups
 // fine sediment and coarser shell along several successive storm lines.
 const wash=(1-fade(Math.abs(ridge+1.36),.23,1.10))*(.73+.27*spit)
 const oldBed=(1-fade(Math.abs(older),.06,2.52))*fade(spit+.68*bend,-.73,.59)
 const streaks=noise.noise(px*.17+pz*.09,pz*.052)
 const channels=fade(.42*flecks+.63*crosswind+.57*streaks,-.75,.86)
 return {brush,path,shell,margin:margin*coastal,wash,oldBed,channels}
}

function tussocks(random:()=>number,compact:boolean){
 const p:number[]=[],rgb:number[]=[],index:number[]=[]
 const v=(x:number,y:number,z:number,r:number,g:number,b:number)=>{
  p.push(x,y,z);rgb.push(r,g,b);return p.length/3-1
 }
 // A fan grows from a common, shadowed crown. The oldest leaves curl
 // downwards. Several of the taller stems carry a loose seed panicle.
 for(let i=0;i<(compact?25:42);i++){
  const a=i*2.39996+random()*.53,c=Math.cos(a),s=Math.sin(a)
  const r=.29*Math.sqrt(random()),high=i<(compact?3:5)
  const age=high?0:random()
  const h=(high?.98:.33+.63*random())*(1-.34*age)
  const reach=(high?.12:.13+.58*age)*(.75+.48*random())
  const w=(high?.0035:.003+.009*random())*(compact?1.31:1),light=.48+random()*.73
  const tone=age*.45+random()*.50
  const curl=-.03+.11*random()
  let tx=0,ty=0,tz=0
  for(let j=0;j<=3;j++){
   const t=j/3,lean=r+reach*(.11*t+.89*t*t)
   const span=w*(1-.86*t*t),twist=.83*(t-.56)
   const dx=(-s+c*twist)*span,dz=(c+s*twist)*span
   tx=lean*c+.19*t*t-curl*s*t
   tz=lean*s+curl*c*t
   ty=-.079*(1-t)+h*(t*(1.44+age*.49)-t*t*(.44+age*.88))
   const q=light*(.14+.97*Math.pow(t,.61))*(j===3&&!high?.93:1)
   const red=(.57+.59*tone)*q,green=(.79+.20*tone)*q,blue=(.36+.58*tone)*q
   const k=v(tx-dx,ty,tz-dz,red,green,blue)
   v(tx+dx,ty,tz+dz,red*.73,green*.78,blue*.67)
   if(j>0)index.push(k-2,k-1,k,k,k-1,k+1)
  }
  if(high){
   for(let j=0;j<6;j++){
    const t=j/6,turn=2.39996*j
    const u=Math.cos(turn),b=Math.sin(turn)
    const x=tx+t*.049,y=ty-.05+t*.098,z=tz+t*s*.035
    const d=.045-.019*t
    const k=v(x-.004*b,y,z+.004*u,.49,.42,.27)
    v(x+.004*b,y,z-.004*u,.89,.86,.66)
    v(x+d*u+.018,y+.04+random()*.036,z+d*b,1.28,1.16,.81)
    index.push(k,k+1,k+2)
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 g.setIndex(index)
 return g
}

// Wind-bent woody salt bushes. Stems and leaf tips share a local skeleton
// so that the crown holds together in side views as the walker passes it.
function saltBush(random:()=>number,compact:boolean){
 const g=new T.BufferGeometry(),p:number[]=[],rgb:number[]=[],index:number[]=[]
 const uv:number[]=[]
 const v=(a:T.Vector3,c:T.Color,l:number,u=856,w=499)=>{
  p.push(a.x,a.y,a.z);rgb.push(c.r*l,c.g*l,c.b*l)
  uv.push(u/1024,w/1024)
  return p.length/3-1
 }
 const wood=new T.Color(.32,.43,.39)
 const stem=(a:T.Vector3,b:T.Vector3,r:number)=>{
  const n=new T.Vector3(.8*r,0,.6*r),k=v(a.clone().sub(n),wood,.38)
  v(a.clone().add(n),wood,.73);n.multiplyScalar(.47)
  v(b.clone().sub(n),wood,.8);v(b.clone().add(n),wood,1.19)
  index.push(k,k+1,k+2,k+2,k+1,k+3)
 }
 for(let i=0;i<(compact?9:14);i++){
  const a=2.39996*i+.5*random(),h=.39+.58*random()
  const axis=new T.Vector3(Math.cos(a),0,Math.sin(a))
  const root=axis.clone().multiplyScalar(.08*random());root.y=-.12
  const knee=axis.clone().multiplyScalar(.12+.14*random());knee.y=h*.38
  stem(root,knee,.016)
  for(const branch of [-1,1]){
   const tip=axis.clone().multiplyScalar(.2+.37*random())
   tip.x+=.08-branch*.14*axis.z;tip.z+=branch*.14*axis.x
   tip.y=h*(.76+.34*random())
   stem(knee,tip,.008)
   const mineral=new T.Color(.49,.84,.88).lerp(new T.Color(1.02,.91,.73),random()**2)
   for(let j=0;j<9;j++){
    const t=.12+.106*j
    const at=knee.clone().lerp(tip,t)
    const u=a+(j%2?1:-1)*(.48+random()*.99)
    const reach=.064+.098*random(),s=Math.sin(u),c=Math.cos(u),rise=.032+.13*random()
    const half=.013+.026*random()
    const cross=new T.Vector3(s*half,.44*half,-c*half)
    const l=(.17+t*.84)*(.62+random()*.86)
    const [x,y,A,B,width]=scans[(i+j)%scans.length]
    const n=width/Math.hypot(A-x,B-y),du=(B-y)*n,dv=(x-A)*n
    const end=at.clone().add(new T.Vector3(c*reach,rise,s*reach))
    const k=v(at.clone().sub(cross),mineral,l*.48,x-du,y-dv)
    v(at.clone().add(cross),mineral,l*.69,x+du,y+dv)
    v(end.clone().add(cross),mineral,l*1.43,A+du,B+dv)
    v(end.clone().sub(cross),mineral,l*1.12,A-du,B-dv)
    index.push(k,k+1,k+2,k,k+2,k+3)
   }
  }
 }
 g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(index)
 return g
}

type Plant={matrix:T.Matrix4,color:T.Color}
export function coastalBelt(height:Terrain,measure:Measure,atlas:T.Texture,shade:import('./ridgeContact').RidgeContact,blocked:(x:number,z:number)=>number,gust:{value:number},leaf:T.MeshStandardMaterial){
 const group=new T.Group()
 group.name='Littoral scrub and dry grass'
 let seed=354716
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
 const thicket=new RidgePlants(shade),herbs=new RidgePlants(shade)
 const straw:Plant[]=[],salts:Plant[]=[]
 const axis=new T.Vector3(0,1,0)
 const olive=new T.Color(),stubble=new T.Color()
 const wetGreen=new T.Color(0xb4d9a3),dryStem=new T.Color(0xe1ba7c)
 const xz=(px:number,pz:number)=>[9+.78801075*px-.61566148*pz,6+.61566148*px+.78801075*pz]
 // A mature crown shelters smaller, paler shoots on the lee side.
 function plant(x:number,z:number,h:number,kind:number,dry:number){
  const y=height(x,z)
  if(y<.83||road(x,z)>.20||blocked(x,z))return
  const w=h*(kind===0?1.6+rand():kind===1?1.31+rand()*.5:1.53+rand())
  const angle=rand()*Math.PI*2
  const slope=Math.max(0,y-Math.min(height(x+w*.25,z),height(x-w*.25,z),height(x,z+w*.25),height(x,z-w*.25)))
  const depth=.135+Math.min(.23,slope/h)
  const tint=olive.copy(wetGreen).lerp(dryStem,dry)
  tint.multiplyScalar((kind===0?.85:kind===1?.77:1.58)+rand()*.73)
  if(kind===0)tint.g*=1.39
  if(kind===2){tint.r*=1.46;tint.b*=1.48}
  const tile=4+4*kind+Math.floor(rand()*4)
  ;(kind===0?thicket:herbs).add(x,z,y,h,w,tile,angle,tint,depth)
  if(kind<2&&Math.abs(x)<156&&Math.abs(z)<148){
   const q=new T.Quaternion().setFromAxisAngle(axis,angle)
   const matrix=new T.Matrix4().compose(new T.Vector3(x,y-.055*h,z),q,new T.Vector3(w*.76,h,w*.76))
   const color=new T.Color(.76,1.09,.89).lerp(new T.Color(1.12,.92,.74),dry)
   salts.push({matrix,color})
  }
  if(kind!==0&&Math.abs(x)<156&&Math.abs(z)<148){
   const half=h*(.84+.38*rand()),q=new T.Quaternion().setFromAxisAngle(axis,angle)
   const matrix=new T.Matrix4().compose(new T.Vector3(x,y-half*.078,z),q,new T.Vector3(half*1.29,half,half*1.29))
   straw.push({matrix,color:stubble.setHex(0x76834b).lerp(dryStem,dry).multiplyScalar(.61+rand()*.37).clone()})
  }
 }
 // Seed anisotropic pockets. The paths and storm line cut through
 // the same habitat used for the terrain shading.
 for(let i=0;i<10900;i++){
  const px=-200+rand()*254,pz=-260+rand()*361
  if(inField(px,pz)||px> -107&&pz>-42&&pz<48||px>-.31*pz-13&&pz> -91)continue
  const [x,z]=xz(px,pz),edge=measure(x,z)
  if(edge.setback<10||blocked(x,z))continue
  const {brush,path,margin}=habitat(x,z,edge)
  const exposure=noise.noise(px*.022-.4,pz*.017)
  const dry=fade(.59-.38*exposure+.27*noise.noise(x*.16,z*.17),.1,.95)
  const cover=brush+.29*margin*fade(edge.setback,11,29)
  if(path>.24||cover<rand()*.98)continue
  const large=brush>.32&&rand()<.48
  const h=large?(.66+rand()**1.35*(px> -165&&pz> -101?.57:1.38)):(.31+.64*rand())
  const w=large?2.91:1.58
  const n=large?12:9
  for(let j=0;j<n;j++){
   const t=rand()*6.28,r=j?Math.sqrt(rand())*w:0
   const xx=x+r*Math.cos(t),zz=z+r*.53*Math.sin(t)+.23*(xx-x)
   const type=large&&j<3?0:rand()<.67?2:1
   const size=j?h*(.47+.58*rand())*(large&&type!==0?.49:1):h
   plant(xx,zz,size,type,dry)
  }
 }
 // High dry seed heads in 041/116 form banks of continuous
 // grass interspersed with exposed sections of compacted sand.
 for(let i=0;i<3330;i++){
  const px=-162+rand()*186,pz=-145+rand()*197
  if(inField(px,pz)||px> -101&&pz>-41||px>-.31*pz-13&&pz> -96)continue
  const [x,z]=xz(px,pz),d=measure(x,z).setback
  if(d<13||blocked(x,z)||road(x,z)>.16)continue
  const belt=noise.noise(px*.052,pz*.041)
  const h=.54+.28*belt+.37*rand()
  for(let j=0;j<12;j++){
   const xx=x+rand()*4.7-2.35,zz=z+(rand()-.5)*2.32
   const y=height(xx,zz)
   if(y<.81||blocked(xx,zz)||road(xx,zz)>.19)continue
   const hh=h*(.61+.6*rand())
   herbs.add(xx,zz,y,hh,hh*(1.76+rand()),12+j%4,rand()*6.28,olive.setRGB(2.07+.42*belt,1.94,1.4),.154)
   if(Math.abs(xx)<156&&Math.abs(zz)<148){
    const q=new T.Quaternion().setFromAxisAngle(axis,j*.781+xx*2.36)
    const matrix=new T.Matrix4().compose(new T.Vector3(xx,y-.061*hh,zz),q,new T.Vector3(hh*1.18,hh*.96,hh*1.18))
    const color=new T.Color(0xb5986b).lerp(new T.Color(0x837e51),.44+.32*belt+.19*Math.sin(xx*zz))
    straw.push({matrix,color})
   }
  }
 }
 for(let i=0;i<3600;i++){
  const px=-86+rand()*134,pz=-153+rand()*112
  if(inField(px,pz))continue
  const [x,z]=xz(px,pz),edge=measure(x,z)
  if(edge.setback<10||edge.setback>48||noise.noise(px*.071,pz*.094)<.16||px>-.31*pz-12&&pz> -91)continue
  const h=.19+.38*rand()
  for(let j=0;j<6;j++)plant(x+rand()*1.62,z+rand()*.86,h*(.48+.61*rand()),j===0?1:2,.65+.3*rand())
 }
 // Mixed stands, rooted preferentially on the higher lee side. The
 // exclusion uses the same road raster as the older, taller brush.
 for(let i=0;i<2520;i++){
  const px=-58+rand()*76,pz=-106+rand()*67
  if(inField(px,pz))continue
  const [x,z]=xz(px,pz),edge=measure(x,z)
  const cover=foredune(px,pz,edge.setback)
  if(cover<rand()*.95+.14||road(x,z)>.14||blocked(x,z))continue
  const height=(.17+.24*rand()+.27*cover)*(.86+.27*rand())
  const radius=.31+.81*rand()
  const dry=.17+.45*rand()+.36*(1-cover)
  for(let k=0;k<8;k++){
   const a=k*2.4+rand(),r=radius*Math.sqrt(rand())
   const dx=r*Math.sin(a),dz=r*Math.cos(a)*.61
   plant(x+dx,z+dz,height*(.52+.68*rand()),k===0&&cover>.48?1:2,dry)
  }
 }
 // Drifting clumps of ankle-high grass fringe the compacted sand.
 // Leave the centre of the worn paths bare and recess each stem.
 for(let i=0;i<1850;i++){
  const px=-52+rand()*81,pz=-97+rand()*59
  if(inField(px,pz))continue
  const [x,z]=xz(px,pz)
  const edge=measure(x,z)
  if(edge.setback<9.4||px>wheelLine(pz)-2.25||blocked(x,z))continue
  const {brush,path}=habitat(x,z,edge)
  if(path>.32||brush>.51||rand()>.23+brush*.84)continue
  const h=.058+rand()*.19,extent=.21+.76*rand()
  for(let k=0;k<7;k++){
   const a=k*2.4+rand(),r=extent*rand()
   plant(x+r*Math.cos(a),z+r*.6*Math.sin(a),h*(.52+.61*rand()),2,.31+rand()*.67)
  }
 }
 // Broken seed heads above a lower carpet, visible in 041. Their shafts
 // bend independently of the lower clumps, not towards the camera.
 const shoots:number[]=[],tipTint:number[]=[]
 const shoot=(x:number,z:number,y:number,h:number)=>{
  const a=rand()*6.28,r=.11*rand(),dx=Math.cos(a)*r,dz=Math.sin(a)*r
  const stem=(ax:number,ay:number,az:number,bx:number,by:number,bz:number,r:number,lum:number)=>{
   const u=.76*r,v=.65*r
   shoots.push(ax-u,ay,az-v,ax+u,ay,az+v,bx+u,by,bz+v,ax-u,ay,az-v,bx+u,by,bz+v,bx-u,by,bz-v)
   for(const k of [.7,.7,1,.7,1,1])tipTint.push(lum*k,lum*.80*k,lum*.41*k)
  }
  const mx=x+dx,mz=z+dz,tx=x+dx*1.74+.075,tz=z+dz*1.92
  stem(x,y-.03,z,mx,y+h*.62,mz,.005,.15)
  stem(mx,y+h*.62,mz,tx,y+h,tz,.004,.22)
  for(let j=0;j<5;j++){
   const angle=1.2566*j+a,d=.034+.058*rand(),qx=tx+d*Math.cos(angle),qz=tz+d*Math.sin(angle)
   const high=y+h+.017+.024*rand()
   stem(tx,y+h,tz,qx,high,qz,.003,.25)
   shoots.push(qx-.017,high,qz,qx,high+.019,qz+.01,qx+.02,high-.003,qz)
   tipTint.push(.118,.098,.044,.39,.28,.134,.21,.20,.084)
  }
 }
 for(let i=0;i<710;i++){
  const px=-127+rand()*152,pz=-124+rand()*71
  if(px>-.31*pz-16||noise.noise(px*.062,pz*.053)<.17)continue
  const [x,z]=xz(px,pz)
  if(height(x,z)<1||road(x,z)>.18||blocked(x,z))continue
  for(let j=0;j<3;j++){
   const xx=x+rand()*.36,zz=z+rand()*.27
   shoot(xx,zz,height(xx,zz),.51+.66*rand())
  }
 }
 const seeds=new T.BufferGeometry()
 seeds.setAttribute('position',new T.Float32BufferAttribute(shoots,3))
 seeds.setAttribute('color',new T.Float32BufferAttribute(tipTint,3))
 const wild=new T.Mesh(seeds,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
 wild.name='Dry seed heads'
 group.add(wild)
 group.add(thicket.mesh(atlas,4,'Wind-pruned bushes',112),herbs.mesh(atlas,2,'Berm grass and sage',82))
 const compact=matchMedia('(pointer: coarse)').matches||innerWidth<650
 group.add(pathDeposits(height,measure,road,compact))
 const bladeRange=compact?14:19,patchSize=12
 const blade=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})
 // Grass blades are narrower than a pixel beyond the immediate swale.
 // Cull 12 m tiles and shrink each tuft before its tile leaves the near ring.
 function tilesOf(plants:Plant[]){
 const tiles=new Map<number,Plant[]>()
 for(const plant of plants){
  const e=plant.matrix.elements
  const key=Math.floor(e[12]/patchSize)*1000+Math.floor(e[14]/patchSize)
  if(!tiles.has(key))tiles.set(key,[])
  tiles.get(key)!.push(plant)
 }
 return tiles.values()
 }
 blade.onBeforeCompile=s=>{
  s.uniforms.seaGust=gust;s.uniforms.bladeRange={value:bladeRange}
  s.vertexShader='uniform float seaGust,bladeRange;\n'+s.vertexShader
  // Sample pigment inside the covered part of subpixel stems. Centre
  // interpolation otherwise produces very dark specks on MSAA edges.
  s.vertexShader=s.vertexShader.replace('#include <color_pars_vertex>',T.ShaderChunk.color_pars_vertex.replaceAll('varying vec','centroid varying vec'))
  s.fragmentShader=s.fragmentShader.replace('#include <color_pars_fragment>',T.ShaderChunk.color_pars_fragment.replaceAll('varying vec','centroid varying vec'))
  s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   vec3 plantOrigin=(modelMatrix*instanceMatrix[3]).xyz;
   float distant=distance(plantOrigin,cameraPosition);
   // Vary the lean about a fixed root. The prevailing bend faces inland.
   float curl=fract(dot(plantOrigin.xz,vec2(.7413,-.6325)));
   float angleWind=(curl-.5)*.29;
   transformed.x+=transformed.y*transformed.y*angleWind;
   transformed.z+=transformed.y*transformed.y*(curl-.5)*.43;
   float phase=.58*plantOrigin.x-.82*plantOrigin.z;
   float gustWave=sin(phase*.42+1.83*seaGust)+.33*sin(phase+3.2*seaGust+curl);
   float bend=max(0.,transformed.y)*max(0.,transformed.y)*gustWave*.041;
   transformed.xz+=bend*(vec3(-1.,0.,-.13)*mat3(modelMatrix*instanceMatrix)).xz;
   transformed.y*=.78+.41*curl;
   #ifdef USE_COLOR
    float cover=.67+.25*curl+.22*position.y;
    vColor.rgb*=vec3(.90,1.,.92)*cover;
   #endif
   transformed*=1.-smoothstep(.52*bladeRange,bladeRange,distant);`)
 }
 const twig=new T.MeshBasicMaterial({map:leaf.map,alphaMap:leaf.alphaMap,alphaTest:.29,alphaToCoverage:true,side:T.DoubleSide,vertexColors:true})
 twig.onBeforeCompile=blade.onBeforeCompile
 const grass=tussocks(rand,compact),sage=saltBush(rand,compact)
 for(const [plants,geometry,name] of [[salts,sage,'Salt shrub shoots'],[straw,grass,'Dry grass']] as const)
 for(const rows of tilesOf(plants)){
  const centre=new T.Vector3().setFromMatrixPosition(rows[0].matrix)
  centre.x=(Math.floor(centre.x/patchSize)+.5)*patchSize;centre.z=(Math.floor(centre.z/patchSize)+.5)*patchSize
  const lod=new T.LOD(),tile=new T.InstancedMesh(geometry,geometry===sage?twig:blade,rows.length)
  lod.position.copy(centre)
  rows.forEach((o,i)=>{
   const pos=new T.Vector3().setFromMatrixPosition(o.matrix).sub(centre)
   tile.setMatrixAt(i,o.matrix.setPosition(pos));tile.setColorAt(i,o.color)
  })
  tile.name=name
  lod.addLevel(tile,0);lod.addLevel(new T.Group(),bladeRange+10)
  group.add(lod)
 }
 // The wind uniforms outlive the staging matrices. InstancedMesh owns
 // copies of their components, so these lists need not survive a walk.
 salts.length=straw.length=shoots.length=tipTint.length=0
 return group
}
