import * as T from 'three'
import barkUrl from './date-diff.jpg'
import barkNormalUrl from './date-nor_gl.jpg'
import soilUrl from './paving-loam.jpg'
import fibreUrl from './palm-fibre.jpg'
import {PalmCrown} from './palmCrown'
import {gardenRandom} from './gardenSprigs'

const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const tau=Math.PI*2

class Bark {
 private pos:number[]=[]
 private uv:number[]=[]
 private faces:number[]=[]
 private colors:number[]=[]
 add(point:T.Vector3,u:number,v:number,light:number,tint:T.Color){
  const index=this.pos.length/3
  this.pos.push(point.x,point.y,point.z)
  this.uv.push(u,v)
  this.colors.push(light*tint.r,light*tint.g,light*tint.b)
  return index
 }
 quad(a:number,b:number,c:number,d:number){this.faces.push(a,b,c,a,c,d)}
 mesh(material:T.MeshStandardMaterial){
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
  geometry.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
  geometry.setIndex(this.faces)
  geometry.computeVertexNormals()
  const mesh=new T.Mesh(geometry,material)
  mesh.castShadow=mesh.receiveShadow=true
  mesh.name=material.name
  return mesh
 }
}

type Palm=[number,number,number,number,number,boolean]
// Coordinates of the planting, local ground, stem height, crown scale and form.
// The paired road trees lean inland. Stockier date palms frame the south gallery.
const palms:Palm[]=[
 [-29.6,-12.6,1.66,10.25,2.51,false],
 [-35.4,-17.04,1.788,12.12,.99,true],[-38.5,-17.08,1.788,9.89,.91,true],
 [-47.65,2.29,1.78,9.91,.91,true],[-48.8,2.91,1.78,11.86,.99,true],
 [-50.7,3.48,1.78,12.75,1.04,true],[-52.28,3.67,1.78,9.32,.81,true],
 [-44.7,2.57,1.78,8.46,.91,true],[-42.4,2.68,1.78,7.59,.86,true],
 [-33.9,-19.2,0,12.3,2.42,false],[-46.4,-17.86,0,8.8,1.94,false],
 [-68.4,2.95,0,10.38,.96,true],[-64.9,-17.88,0,8.89,.81,true]
]
/** Successive tapered cross-sections bend with the prevailing wind.
 * Pruned frond bases are attached to the same varying radius as the stem. */
export async function yardPalms(ground:(x:number,z:number)=>number,wind:{value:number}){
 const [bark,normal,fibre,soil]=await Promise.all([barkUrl,barkNormalUrl,fibreUrl,soilUrl].map(url=>new T.TextureLoader().loadAsync(url)))
 for(const tex of [bark,normal,fibre,soil]){tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=8}
 bark.colorSpace=fibre.colorSpace=soil.colorSpace=T.SRGBColorSpace
 const wood=new T.MeshStandardMaterial({name:'Palm trunk',map:bark,normalMap:normal,roughness:.91,vertexColors:true})
 wood.normalScale.set(.79,.79)
 const scars=new T.MeshStandardMaterial({name:'Palm fibre',map:fibre,bumpMap:fibre,bumpScale:.021,roughness:.93,side:T.DoubleSide,vertexColors:true})
 const group=new T.Group();group.name='Courtyard feather palms'
 const trunks=new Bark(),boots=new Bark(),canopy=new PalmCrown()
 for(const [index,[x,z,datum,h,breadth,fan]] of palms.entries()){
  const rand=gardenRandom(78211+index*523)
  const y=datum||Math.max(.38,ground(x,z)),sway=rand()*tau
  const lean=V(-.72+rand()*.96,0,-.92+rand()*1.26)
  const bend=V((rand()-.5)*.50,0,(rand()-.5)*.68)
  const offset=rand()*tau
  const core=(t:number)=>V(x,y+t*h,z).addScaledVector(lean,t*t).addScaledVector(bend,Math.sin(t*3.82))
  const girth=fan?.121+.048*rand():.192+.052*rand()
  const bootStart=fan?.52+.38*rand():.13+.22*rand()
  const crownRadius=fan?.049:.073
  const radius=(t:number,a:number)=>{
   const base=girth*(1+.026*Math.cos(3*a+offset)+.023*Math.sin(t*24+Math.cos(a)*.3))
   const low=Math.exp(-Math.max(0,t*h)*3.45)
   const flare=(fan?.061:.119)*low*(1+.21*Math.sin(7*a+offset+t*2))
   const bulge=crownRadius*(t**9+.24*Math.sin(t*9.7+sway))
   return base+flare+bulge+.006*Math.sin(41*t+offset)
  }
  const surface=(t:number,a:number,d:number)=>core(t).add(V(Math.cos(a),0,Math.sin(a)).multiplyScalar(radius(t,a)+d))
  const sides=fan?18:22,rings=Math.ceil(h*(fan?4.5:6))
  const tint=new T.Color(0xbeb3a4).lerp(new T.Color(0x958277),rand()*.64)
  for(let j=0;j<=rings;j++){
   const t=j===0?-.16/h:j===rings?1:(j+rand()*.46-.23)/rings
   const ringLight=(.88+.22*rand())*(.55+.45*T.MathUtils.smoothstep(t*h,-.04,.64))*(1.-.30*t**5)
   const edge=.005*(rand()-.5)
   for(let k=0;k<=sides;k++){
    const u=k/sides,a=tau*u
    const r=surface(t,a,edge+.004*Math.cos(7*a+t*42))
    const texU=u+.028*Math.sin(t*13+sway)+offset
    const texV=t*h/1.32+.012*Math.sin(2*a+t*14)+.022*Math.cos(a+sway+t*3)
    const n=trunks.add(r,texU,texV,ringLight*(.95+.05*Math.sin(a+offset)),tint)
    if(j&&k)trunks.quad(n-sides-2,n-1,n,n-sides-1)
   }
  }
  // The heel stays buried in the cylindrical stem. Old leaf bases spread
  // round it with variable widths, fibrous split ends and lighter cut faces.
  const turn=2.399963+(rand()-.5)*.026
  const stubs=Math.ceil(h*(fan?16:26))
  for(let i=1;i<stubs;i++){
   const t=(i+.45*rand())/stubs,a=offset+i*turn+.2*(rand()-.5)
   const density=T.MathUtils.smoothstep(t,bootStart-.18,bootStart+.05)
   if(rand()>(fan?.06:.24)+density*.84)continue
   const l=(fan?.078:.118)*(.81+.47*rand())/h
   const jut=(.014+.036*density+.085*t**8)*(.71+rand()*.59)
   const half=(fan?.46:.50)*(.71+.43*rand())
   const tint=new T.Color(1.25,.99,.78).lerp(new T.Color(2.19,1.81,1.38),rand())
   const u=rand(),v=rand()
   const toe=boots.add(surface(t-l*.86,a,-.011),u,v,.47,tint)
   boots.add(surface(t-.14*l,a-half,-.008),u+.12,v+.03,.63,tint)
   boots.add(surface(t-.14*l,a+half,-.008),u+.12,v-.03,.61,tint)
   boots.add(surface(t,a,jut*.63),u+.13,v,.96,tint)
   boots.add(surface(t+l*.51,a-half*.62,jut*.91),u+.204,v+.039,1.24,tint)
   boots.add(surface(t+l*.54,a+half*.62,jut),u+.21,v-.036,1.09,tint)
   boots.add(surface(t+l*(.78+rand()*.18),a,-.008),u+.244,v,.48,tint)
   boots.quad(toe,toe+1,toe+4,toe+3)
   boots.quad(toe,toe+3,toe+5,toe+2)
   boots.quad(toe+3,toe+4,toe+6,toe+5)
  }
  // Fine fibrous roots bind the basal flare into the bed.
  for(let i=0;i<(fan?18:29);i++){
   const a=i*2.399963+offset,jog=.21*rand()-.11
   const width=.03+.049*rand(),v=rand(),u=rand()
   const pigment=new T.Color(0xf4d2a9)
   const n=boots.add(surface(.19/h,a,-.012),u,v,.95,pigment)
   boots.add(surface(.08/h,a-width,.018),u+.06,v,.75,pigment)
   boots.add(surface(.09/h,a+width,.028),u+.06,v+.04,.74,pigment)
   boots.add(surface(.032/h,a+jog,.062),u+.12,v+.04,.89,pigment)
   boots.add(surface(-.013/h,a+jog*1.5,.16*rand()),u+.16,v+.08,.57,pigment)
   boots.quad(n,n+1,n+3,n+2)
   boots.quad(n+2,n+3,n+1,n+4)
  }
  const crown=core(1)
  if(fan)canopy.fan(crown,breadth,23641+index*71)
  else canopy.feather(crown,breadth,3449+index*112)
 }
 group.add(trunks.mesh(wood),boots.mesh(scars),canopy.mesh(wind),treePit(soil))
 return group
}

// The palm at the gallery is set into the paving. Give the photographed
// trunk a continuous bed instead of ending it in a black painted ring.
function treePit(soil:T.Texture){
 const g=new Bark(),rand=gardenRandom(58119),segments=52
 const earth=new T.Color(0xb7a78f),stone=new T.Color(0xe4decf)
 const profile=[[.15,.062,.46],[.31,.055,.62],[.51,.031,.89],[.684,.019,.84],
  [.691,.056,.75],[.72,.059,1.24],[.781,.058,1.08],[.793,.001,.63]]
 for(let j=0;j<profile.length;j++){
  const [radius,y,light]=profile[j]
  for(let i=0;i<=segments;i++){
   const a=i*tau/segments,u=radius*Math.cos(a),v=radius*Math.sin(a)
   const p=V(-29.6+u,1.66+y+(j<4?.01*Math.sin(a*17+j):0),-12.6+v)
   const k=g.add(p,u*.72,v*.72,light*(.91+.13*rand()),j<4?earth:stone)
   if(j&&i)g.quad(k-segments-2,k-segments-1,k,k-1)
  }
 }
 const mat=new T.MeshStandardMaterial({name:'Gallery tree pit',vertexColors:true,map:soil,bumpMap:soil,bumpScale:.007,roughness:.95,side:T.DoubleSide})
 return g.mesh(mat)
}
