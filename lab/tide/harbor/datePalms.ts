import * as T from 'three'
import barkUrl from './date-diff.jpg'
import barkNormalUrl from './date-nor_gl.jpg'
import soilUrl from './paving-loam.jpg'
import fibreUrl from './palm-fibre.jpg'
import {palmStudies} from './palmCrown'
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
 triangle(a:number,b:number,c:number){this.faces.push(a,b,c)}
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
// Heights and narrow heads follow photographs 106, 116 and 204.
// The paired road trees lean inland. Stockier date palms frame the south gallery.
const palms:Palm[]=[
 [-29.6,-12.6,1.66,10.25,2.51,false],
 [-35.4,-17.04,1.788,15.39,0.85,true],[-38.5,-17.08,1.788,12.56,0.78,true],
 [-47.65,2.29,1.78,12.59,0.78,true],[-48.8,2.91,1.78,12.94,0.85,true],
 [-50.7,3.48,1.78,13.38,0.89,true],[-52.28,3.67,1.78,11.84,0.70,true],
 [-44.7,2.57,1.78,10.74,0.78,true],[-42.4,2.68,1.78,9.64,0.74,true],
 [-33.9,-19.2,0,12.3,2.42,false],[-46.4,-17.86,0,8.8,1.94,false],
 [-68.4,2.95,0,13.18,0.83,true],[-64.9,-17.88,0,8.89,.81,true]
]
/** Successive tapered cross-sections bend with the prevailing wind.
 * Pruned frond bases are attached to the same varying radius as the stem. */
export async function yardPalms(ground:(x:number,z:number)=>number,wind:{value:number}){
 const [canopy,[bark,normal,fibre,soil]]=await Promise.all([palmStudies(),Promise.all([barkUrl,barkNormalUrl,fibreUrl,soilUrl].map(url=>new T.TextureLoader().loadAsync(url)))])
 for(const tex of [bark,normal,fibre,soil]){tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=8}
 bark.colorSpace=fibre.colorSpace=soil.colorSpace=T.SRGBColorSpace
 const wood=new T.MeshStandardMaterial({name:'Palm trunk',map:bark,normalMap:normal,roughness:.91,vertexColors:true})
 wood.normalScale.set(.98,.98)
 wood.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   vec2 barkUV=vMapUv;
   vec3 fibres=texture2D(map,barkUV*vec2(2.46,1.41)).rgb;
   float seamY=barkUV.y*9.9+.31*sin(barkUV.x*6.283)+fibres.g*.32;
   float seam=abs(fract(seamY)-.5);
   float crease=1.-smoothstep(.015,.094,seam);
   vec3 dust=texture2D(map,barkUV*vec2(7.02,1.7)).rgb;
   diffuseColor.rgb*=clamp(.69+1.41*dust.g-.41*crease,.31,1.66);
   diffuseColor.rgb*=vec3(1.18,1.19,1.22);`)
 }
 const scars=new T.MeshStandardMaterial({name:'Palm fibre',map:fibre,bumpMap:fibre,bumpScale:.021,roughness:.93,side:T.DoubleSide,vertexColors:true})
 scars.onBeforeCompile=s=>{
  s.uniforms.scaleTexture={value:bark}
  s.fragmentShader='uniform sampler2D scaleTexture;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   vec3 grain=texture2D(scaleTexture,vMapUv*vec2(2.7,1.3)).rgb;
   float crosscut=texture2D(scaleTexture,vMapUv*vec2(4.9,.72)).g;
   float fibres=texture2D(scaleTexture,vMapUv*vec2(2.1,.58)).r;
   diffuseColor.rgb*=clamp(.36+grain*1.31+crosscut*.94+fibres*.82,.44,1.47);`)
 }
 const group=new T.Group();group.name='Courtyard feather palms'
 const trunks=new Bark(),boots=new Bark()
 for(const [index,[x,z,datum,h,breadth,fan]] of palms.entries()){
  const rand=gardenRandom(78211+index*523)
  const y=datum||Math.max(.38,ground(x,z)),sway=rand()*tau
  const lean=V(-.72+rand()*.96,0,-.92+rand()*1.26)
  const bend=V((rand()-.5)*.50,0,(rand()-.5)*.68)
  const offset=rand()*tau
  const core=(t:number)=>V(x,y+t*h,z).addScaledVector(lean,t*t).addScaledVector(bend,Math.sin(t*3.82))
  const girth=fan?.121+.048*rand():.192+.052*rand()
  const bootStart=fan?.27+.57*rand():.77+.13*rand()
  const crownRadius=fan?.049:.073
  const radius=(t:number,a:number)=>{
   const base=girth*(1+.026*Math.cos(3*a+offset)+.023*Math.sin(t*24+Math.cos(a)*.3))
   const low=Math.exp(-Math.max(0,t*h)*3.45)
   const flare=(fan?.061:.119)*low*(1+.21*Math.sin(7*a+offset+t*2))
   const bulge=crownRadius*(t**9+.24*Math.sin(t*9.7+sway))
   return base+flare+bulge+.006*Math.sin(41*t+offset)
  }
  const surface=(t:number,a:number,d:number)=>core(t).add(V(Math.cos(a),0,Math.sin(a)).multiplyScalar(radius(t,a)+d))
  const sides=fan?18:26,rings=Math.ceil(h*(fan?7:8))
  const tint=new T.Color(0xe3ddd2).lerp(new T.Color(0xab9985),rand()*.65)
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
  const stubs=Math.ceil(h*(fan?19:29))
  for(let i=1;i<stubs;i++){
   const t=(i+.45*rand())/stubs,a=offset+i*turn+.2*(rand()-.5)
   const band=fan&&index%3===1?1-T.MathUtils.smoothstep(t,.57,.78):0
   const density=Math.max(band,T.MathUtils.smoothstep(t,bootStart-.12,bootStart+.07))
   const irregular=.52+.42*Math.sin(t*26+offset)+.23*Math.sin(t*8+a)
   if(density<.19||rand()>.92*density+.13*irregular)continue
   const height=(fan?.82:1.08)*(.8+.42*rand())
   const width=(fan?.72:1.05)*(.78+.45*rand())
   const jut=(.31+.47*density+.81*t**10)*(.82+.39*rand())
   const tone=(.87+.43*rand())*(1-.21*t**4)
   canopy.heel(surface(t,a,-.004),a,height,width,jut,tone,(rand()-.5)*.57)
  }
  // Tight diamonds left after cutting the older date petioles. Each is
  // fitted to the actual bent trunk rather than placed on its tangent.
  if(!fan){
   const layers=Math.floor(h*9.64)
   const ranks=9,halfAngle=Math.PI/ranks
   for(let j=1;j<layers*bootStart;j++){
    const phase=offset+j*halfAngle+.10*Math.sin(.43*j)
    for(let i=0;i<ranks;i++){
     if(rand()<.113)continue
     const a=phase+2*halfAngle*i+.039*(rand()-.5)
     const f=(j+rand()*.13)/layers
     const width=halfAngle*(1.11+rand()*.31)
     const depth=(.009+.015*rand())*(.81+f*.74)
     const u=rand(),v=rand(),tilt=(rand()-.5)*.23
     const colour=new T.Color(2.78,2.71,2.47).multiplyScalar(.71+.52*rand())
     for(const [row,t,extent,rad,shade] of [
      [0,-.82,.19,-.012,.49],[1,-.24,.95,depth*.74,.73],
      [2,.17,.98,depth,1.07],[3,.38,.89,depth*.71,1.46],[4,.53,.56,-.01,.73]
     ]){
      for(let k=-2;k<=2;k++){
       const cross=k*.5
       const high=f+(t+tilt*cross-.066*cross*cross+.161*rand())/layers
       const peak=rad-.011*cross*cross+.009*(rand()-.5)
       const n=boots.add(surface(high,a+cross*extent*width,peak),
        u+cross*extent*.159+t*.07,v+t*.17-cross*.038,shade*(.91+.21*rand()),colour)
       if(row&&k> -2)boots.quad(n-6,n-5,n,n-1)
      }
     }
     // Short, uneven bundles of fibres left at the sheared lip.
     const strands=1+Math.floor(rand()*6)
     for(let k=0;k<strands;k++){
      const at=a+width*(rand()-.5)*1.27
      const n=boots.add(surface(f+.08/layers,at,depth*.64),u,v,.71,colour)
      boots.add(surface(f+.06/layers,at+.015+.021*rand(),depth*.74),u+.01,v,.67,colour)
      boots.add(surface(f+(.32+.40*rand())/layers,at+.09*rand()-.045,depth+.022*rand()),u,v+.07,1.27,colour)
      boots.triangle(n,n+1,n+2)
     }
    }
   }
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
  canopy.crown(crown,breadth,fan,fan?23641+index*71:3449+index*112)
 }
 group.add(trunks.mesh(wood),boots.mesh(scars),canopy.build(wind,fibre),treePit(soil))
 return group
}

// The palm at the gallery is set into the paving. Give the photographed
// trunk a continuous bed instead of ending it in a black painted ring.
function treePit(soil:T.Texture){
 const g=new Bark(),rand=gardenRandom(58119),segments=52
 const earth=new T.Color(0xb7a78f),stone=new T.Color(1.8,1.95,2.24)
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
 // Dry pinnae collect near the raised rim and under the root flare.
 for(let i=0;i<156;i++){
  const a=rand()*tau,r=.32+.34*rand(),side=tau*rand()
  const length=.017+rand()**2*.17,w=.003+rand()*.009
  const u=rand(),v=rand(),tint=new T.Color(.99,.85,.47).multiplyScalar(.44+1.29*rand())
  for(let j=0;j<=3;j++){
   const t=j/3
   const angle=a+Math.sin(side)*length*t/r
   for(const s of [-1,1]){
    const d=T.MathUtils.clamp(r+Math.cos(side)*length*t,.31,.666)+s*w*(1-.73*t)
    const elevation=1.66+.055-(d-.31)*.093+.01*Math.sin(angle*17+2)
    const y=elevation+.019*Math.sin(t*Math.PI)+.006*rand()
    const n=g.add(V(-29.6+d*Math.cos(angle),y,-12.6+d*Math.sin(angle)),u+t*.17,v+s*.012,.89+t*.28,tint)
    if(s===1&&j)g.quad(n-3,n-2,n,n-1)
   }
  }
 }
 const mat=new T.MeshStandardMaterial({name:'Gallery tree pit',vertexColors:true,map:soil,bumpMap:soil,bumpScale:.007,roughness:.95,side:T.DoubleSide})
 return g.mesh(mat)
}
