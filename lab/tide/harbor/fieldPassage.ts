import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {southService} from './southService'
import {marineApron,talus} from './marineApron'
import poreUrl from './tidal-grain.webp'
import returnUrl from './tidal-concrete.glb?url'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {cutSiteVolume} from './campusCourt'
import {surveyedPoint} from './campusSurvey'
import frontUrl from './field-wall.jpg'
import flankUrl from './field-return.jpg'
import ceilingUrl from './field-soffit.jpg'
import pierUrl from './field-pier.jpg'
import treadUrl from './field-path.jpg'
import concreteUrl from './concrete_wall_006-diff.jpg'
import gravelUrl from './shore-kurkar.jpg'
import normalUrl from './entry-grain.jpg'
import weatherUrl from './entry-weather.jpg'
import abrasionUrl from './breakwater-cast.jpg'
import corrosionUrl from './breakwater-corrosion.jpg'

const along=new T.Vector3(.145,0,-.98943).normalize(),inward=new T.Vector3(along.z,0,-along.x)
const upright=new T.Vector3(0,1,0)
const origin=new T.Vector3(11.9,0,2.65)
const pos=(s:number,y:number,t:number)=>origin.clone().addScaledVector(along,s).addScaledVector(inward,t).setY(y)
const rotation=new T.Matrix4().makeBasis(along,upright,inward.clone().negate())

export const passageEntry=.49
export function passageEye(fraction:number){
 if(fraction<=.30)return pos(3.15,1.73,T.MathUtils.lerp(6.35,1.70,fraction/.30))
 if(fraction<.45){
  const u=(fraction-.30)/.15
  return pos(3.15+.85*u*u,1.73,.85+.85*(1-u)*(1-u))
 }
 return pos(T.MathUtils.lerp(4.,11.20,(fraction-.45)/.55),1.73,.85)
}
export const passageAim=pos(13.9,1.69,1.37)
export const windowAim=pos(4.64,1.90,4.63)

export function cutPassageDaylight(model:T.Object3D){
 const s0=11.78,s1=23,t0=.18,t1=2.26,low=-1.,high=3.717
 const plane=(axis:T.Vector3,at:number,sign:number)=>[sign*axis.x,sign*axis.y,sign*axis.z,-sign*(origin.dot(axis)+at)]
 const planes=[plane(along,s0,1),plane(along,s1,-1),plane(inward,t0,1),plane(inward,t1,-1),[0,1,0,-low],[0,-1,0,high]]
 const box=new T.Box3()
 for(const s of [s0,s1])for(const t of [t0,t1])for(const y of [low,high])box.expandByPoint(pos(s,y,t))
 cutSiteVolume(model,box,planes,'passageCut')
}

export function outsidePassageWall(eye:T.Vector3){
 if(eye.y>3.78)return
 const dx=eye.x-origin.x,dz=eye.z-origin.z
 const s=dx*along.x+dz*along.z,t=dx*inward.x+dz*inward.z
 if(s<=4.48||s>=13.91||t<=1.90||t>=7.62)return
 const gaps=[s-4.48,13.91-s,t-1.9,7.62-t]
 const i=gaps.indexOf(Math.min(...gaps))
 eye.addScaledVector(i<2?along:inward,(i%2?1:-1)*gaps[i])
}

/** Remove only the two circular rings of the former inferred foundation. Six supporting piles remain. */
export function removeCircularFoundation(model:T.Object3D){
 const rings=[[-.8,7],[1.4,7],[1.52,6.82],[3.8,6.82],[3.8,7.12],[4.23,7.12]]
 model.traverse(object=>{
  if(!(object instanceof T.Mesh)||Array.isArray(object.material)||!/IOLR \/ (concrete|soaked)$/.test(object.material.name))return
  const geometry=object.geometry,index=geometry.index,position=geometry.getAttribute('position')
  if(!index||!position)return
  const ring=new Uint8Array(position.count)
  for(let i=0;i<ring.length;i++){
   const radius=Math.hypot(position.getX(i)-14,position.getZ(i)-2),y=position.getY(i)
   const distalPile=Math.abs(position.getX(i)-22)<.64&&Math.abs(position.getZ(i)+6)<.75&&y<5.84
   ring[i]=Number(distalPile||rings.some(([h,r])=>Math.abs(h-y)<.008&&Math.abs(r-radius)<.012))
  }
  const keep:number[]=[]
  for(let i=0;i<index.count;i+=3){
   const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
   if(!(ring[a]&&ring[b]&&ring[c]))keep.push(a,b,c)
  }
  if(keep.length<index.count)geometry.setIndex(keep)
 })
}

export const passageRubble=(floor:Parameters<typeof talus>[1],maps:Parameters<typeof talus>[2])=>talus(pos,floor,maps)
export async function fieldPassage(){
 const loader=new T.TextureLoader()
 const [relief,[front,side,ceiling,tread,concrete,normal,pier,gravel,abrasion,oxidation,weather,pores]]=await Promise.all([
  new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(returnUrl),
  Promise.all([frontUrl,flankUrl,ceilingUrl,treadUrl,concreteUrl,normalUrl,pierUrl,gravelUrl,abrasionUrl,corrosionUrl,weatherUrl,poreUrl].map(url=>loader.loadAsync(url)))])
 for(const tex of [front,side,ceiling,tread,concrete,normal,pier,gravel,abrasion,oxidation,weather,pores]){tex.anisotropy=8;tex.wrapS=tex.wrapT=T.RepeatWrapping}
 for(const tex of [front,side,ceiling,tread,concrete,pier,gravel,abrasion,oxidation])tex.colorSpace=T.SRGBColorSpace
 const surface=(map:T.Texture,roughness:number,color=0xffffff)=>new T.MeshStandardMaterial({map,roughness,color,side:T.DoubleSide})
 const north=surface(front,.85),sea=surface(side,.78),soffit=surface(ceiling,.88,0xccc9c0)
 const walkway=surface(tread,.36,0xbdbbb1),form=surface(concrete,.79,0xccccbd)
 walkway.envMapIntensity=1.10
 const ballast=surface(gravel,.82,0xcbbfab)
 const render=surface(concrete,.82);render.color.setRGB(2.9,3.88,5.13)
 const wetPost=surface(pier,.72),chalk=surface(concrete,.84);chalk.color.setRGB(3.81,4.82,6.36)
 const trim=surface(concrete,.79);trim.color.setRGB(2.03,2.52,2.88)
 const mortar=surface(concrete,.86);mortar.color.setRGB(1.99,2.60,3.14)
 mortar.name='Passage / mortar'
 const dark=new T.MeshStandardMaterial({color:0x26322f,roughness:.66})
 const glass=new T.MeshStandardMaterial({color:0x668089,roughness:.22,metalness:.18,transparent:true,opacity:.62,depthWrite:false})
 const steel=new T.MeshStandardMaterial({color:0xd4b282,map:oxidation,roughness:.81,metalness:.21})
 trim.name='Passage / stone repairs'
 const aluminium=new T.MeshStandardMaterial({color:0x828783,roughness:.56,metalness:.58})
 // Stable names allow the same fabric to be identified after export.
 ;[north,sea,soffit,form,walkway,wetPost,render,ballast,glass,steel,aluminium,chalk,dark].forEach((m,i)=>{
  m.name='Passage / '+['north','return','soffit','precast','spray tread','wet pier','limewash','gravel','glass','rust','aluminium','reveal','seal'][i]
 })
 // Local bounce beneath the slab fades at the wall/slab and wall/curb junctions.
 // A thinner film persists on the exposed outer edge of the tread after spray.
 for(const m of [north,sea,soffit,form,walkway,wetPost,render,ballast,chalk,trim,mortar]){
  const pale=m===render||m===chalk||m===trim||m===mortar
  const gravelBed=m===ballast
  m.normalMap=normal
  m.normalScale.setScalar(m===walkway?.13:.18)
  const treadFace=m===walkway,pierFace=m===wetPost,wallFace=m===sea
  Object.assign(m.userData,{abrasion,oxidation,weather,pores})
  m.onBeforeCompile=s=>{
   Object.assign(s.uniforms,{
    poreMap:{value:pores},abrasionScan:{value:abrasion},rustScan:{value:oxidation},depositScan:{value:weather}
   })
   if(treadFace)s.uniforms.shoreGrit={value:gravel}
   s.vertexShader='varying vec3 passageP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npassageP=position;')
   s.fragmentShader=`varying vec3 passageP;
    uniform sampler2D abrasionScan,rustScan,depositScan,poreMap;
    ${treadFace?'uniform sampler2D shoreGrit;':''}
   `+s.fragmentShader
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
     vec2 delta=passageP.xz-vec2(11.90,2.65);
     mat2 passageAxes=mat2(.145,-.98943,-.98943,-.145);
     vec2 st=passageAxes*delta;
     vec3 castN=normalize(cross(dFdx(passageP),dFdy(passageP)));
     float horizontal=step(.68,abs(castN.y));
     float below=step(.68,-castN.y);
     float deck=step(.68,castN.y);
     // Use metres on each return and run the narrow streaks vertically.
     // Artwork on the registered front wall stays in its survey coordinates.
     float alongFace=abs(dot(castN.xz,vec2(.145,-.98943)))>.69?st.y:st.x;
     vec2 meter=mix(vec2(alongFace,passageP.y),st,horizontal);
     vec2 grit=texture2D(normalMap,meter*1.47+vec2(.16,.31)).rg-.5;
     vec3 field=texture2D(depositScan,meter*.34+vec2(.63,.09)).rgb;
     vec3 finish=texture2D(abrasionScan,meter*.20+vec2(.13,.36)).rgb;
     float gravelTone=clamp((finish.g-.056)*10.,-.36,.64);
     float dust=texture2D(depositScan,meter*vec2(2.26,.26)+vec2(.19,.63)).g;
     float pits=smoothstep(.69,.87,field.b+.37*grit.r);
     ${wallFace?`
      // The grazing end of the photographed wall has very low texel density.
      // Fade into a scanned, chipped pour instead of magnifying panorama blur.
      float farPour=smoothstep(8.14,12.39,st.x);
      float band=1.-smoothstep(1.09,2.42,passageP.y+gravelTone*.82+.25*(field.r-.5));
      vec3 limeTone=mix(vec3(.385,.377,.365),vec3(.199,.187,.179),band);
      diffuseColor.rgb=mix(diffuseColor.rgb,limeTone*(.98+.54*gravelTone-.28*pits),farPour*.79);
     `:pierFace?`
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.307,.308,.307)*(.85+gravelTone-.32*pits),.44);
     `:''}
     ${wallFace||pierFace||m===north?`
      // Close to the cast face the panorama no longer resolves the binder.
      // Sample the CC0 breakwater at aggregate scale, preserving stains and
      // writing from the registered source underneath the mineral layer.
      vec2 matrixUV=mat2(.83,-.56,.56,.83)*meter;
      vec3 cement=texture2D(abrasionScan,matrixUV*1.12+field.rg*.026).rgb;
      vec3 lime=texture2D(depositScan,matrixUV*1.78).rgb;
      float inclusion=clamp((cement.g-.062)*9.4,-.29,.45);
      float airPocket=1.-smoothstep(.155,.29,lime.r*.51+lime.g*.49);
      float closePour=1.-smoothstep(1.6,5.8,length(cameraPosition-passageP));
      float worn=clamp(.14+.51*field.b+.32*field.r,.18,.81);
      diffuseColor.rgb*=1.+closePour*worn*(inclusion+.37*(lime.g-.5)-.44*airPocket);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.48,.443,.381),closePour*.11*smoothstep(.05,.24,inclusion)*worn);
      roughnessFactor+=closePour*(.13*inclusion+.083*airPocket);
     `:''}
     vec2 mineralUv=meter*mat2(.946,-.324,.324,.946);
     vec3 matrixGrain=texture2D(poreMap,mineralUv).rgb;
     vec3 hairline=texture2D(poreMap,.42*mineralUv.yx+.034*field.rg+.003*grit).rgb;
     float nearFace=1.-smoothstep(1.22,7.,length(cameraPosition-passageP));
     float darkPore=matrixGrain.g*nearFace;
     float crack=hairline.b*smoothstep(.24,.58,field.r+.19*gravelTone);
     float aggregate=(matrixGrain.r-.5)*nearFace;
     diffuseColor.rgb*=clamp(1.+.74*aggregate-.53*darkPore-.63*crack,.23,1.38);
     float grainScale=.45+.55*(1.-smoothstep(2.,12.,length(cameraPosition-passageP)));
     diffuseColor.rgb*=clamp(1.+grainScale*(.94*grit.r+.61*grit.g+.23*(field.r-.50)),.61,1.36);
     ${pale?`
      diffuseColor.rgb=mix(vec3(.39,.397,.389),diffuseColor.rgb,.62);
      diffuseColor.rgb*=1.+.65*gravelTone-.19*pits;
     `:gravelBed?`
      vec3 fragments=texture2D(map,st*vec2(3.41,3.37)).rgb;
      diffuseColor.rgb=mix(diffuseColor.rgb,fragments,.64)*vec3(.64,.71,.82);
      // Sand is blown over the outer apron beyond the beam in 157.
      // Keep it damp but granular, out of the planar mirror on the walkway.
      float outer=step(13.8,st.x);
      float drift=smoothstep(14.13,16.68,st.x+.95*gravelTone+.48*(field.g-.5));
      float soak=1.-smoothstep(.24,.78,field.r+.31*gravelTone-.12*st.y);
      float eddy=1.-smoothstep(.34,.69,st.y+.17*gravelTone+.04*grit.g);
      vec3 wetBed=mix(vec3(.094,.078,.059)*(1.+.55*gravelTone),diffuseColor.rgb,drift);
      wetBed*=1.-.24*soak-.21*eddy;
      wetBed*=clamp(.97+.79*aggregate-.41*darkPore-.57*crack,.27,1.44);
      diffuseColor.rgb=mix(diffuseColor.rgb,wetBed,outer);
     `:`
      diffuseColor.rgb*=1.+.39*gravelTone-.18*pits;
     `}
     float clearOfWall=length(max(max(vec2(4.60,2.02)-st,st-vec2(13.80,7.50)),0.));
     float junction=min(abs(passageP.y-.32),abs(passageP.y-3.728));
     float shade=.51+.49*smoothstep(0.,.34,junction+clearOfWall);
     // 149, 152 and 157 show a pale salt fringe above a damp dark plinth.
     // Separate the irregular wash mark from the patchy green growth.
     float bandY=passageP.y-.49+.25*(field.r-.49)+.13*gravelTone+.085*grit.g;
     float wash=1.-smoothstep(-.18,.117,bandY);
     float salt=(1.-smoothstep(.005,.096,abs(bandY)))*smoothstep(.18,.68,field.g+.25*grit.x);
     float bloom=(1.-horizontal)*smoothstep(.27,.61,field.b-field.r+.16*dust);
     float growth=(1.-smoothstep(-.33,.03,bandY))*smoothstep(.18,.79,.74*dust+.39*field.b+.32*grit.x);
     diffuseColor.rgb*=mix(vec3(1.),vec3(.36,.39,.37),wash);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.056,.023),growth*.72);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.54,.53,.47),.54*salt*(1.-horizontal)+.47*bloom);
     roughnessFactor=clamp(mix(roughnessFactor,.31,wash)+.14*(field.r-.5),.18,.94);
     ${gravelBed?`
      roughnessFactor=mix(roughnessFactor,.43+.19*drift-.12*soak-.09*eddy,outer);
      diffuseColor.rgb*=1.+.65*outer;
     `:''}
    ${treadFace?`
     // A salt-encrusted arris and local pools along the outer 50 cm. Their
     // boundaries follow the same pitted field that perturbs the reflection.
     float seaEdge=abs(st.y-.34);
     float fringe=1.-smoothstep(.09,.76,seaEdge+.37*(field.g-.5));
     float moss=1.-smoothstep(.04,.47,clearOfWall+.27*(field.r-.5));
     vec3 shell=texture2D(shoreGrit,st*3.2).rgb;
     float puddle=deck*smoothstep(.42,.85,.64*field.g+.18*gravelTone+.22*dust+.36*fringe+.18*moss);
     float algae=clamp(moss+.6*fringe+.72*(1.-smoothstep(.4,3.62,st.x)),0.,1.);
     float strand=smoothstep(13.21,14.51,st.x+.35*gravelTone);
     float sand=smoothstep(.37,.80,.38*field.g+.53*shell.g+.12*dust+.26*moss+.20*strand)*deck;
     vec3 exposed=vec3(.177,.137,.106)*(1.+gravelTone+.36*grit.y);
     diffuseColor.rgb=mix(diffuseColor.rgb,exposed,.53);
     diffuseColor.rgb*=mix(vec3(1.),vec3(.48,.66,.27),algae*(.23+growth));
     diffuseColor.rgb=mix(diffuseColor.rgb,shell*vec3(.56,.51,.46),sand*.76);
     diffuseColor.rgb*=1.-.22*puddle;
     float lipSeal=1.-smoothstep(.013,.053,seaEdge+.052*(dust-.5)+.041*grit.x);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.31,.243,.157),lipSeal*.69);
     roughnessFactor=mix(.43,.153,puddle);
    `:gravelBed?'':`
     // Keep only the measured oxidation masks and the colour of exposed
     // iron. The scan's yellow paint does not belong on this concrete.
     vec3 iron=texture2D(rustScan,meter*vec2(.49,.48)+.14).rgb;
     float scar=1.-smoothstep(.015,.063,iron.g);
     float jointDist=abs(fract((st.x-3.47)/.697+.5)-.5)*.697;
     float beamEdge=1.-smoothstep(.01,.10,jointDist+.055*(field.b-.5));
     float pierLine=1.-smoothstep(.01,.15,abs(fract(alongFace*3.12+.041*field.g)-.5));
     float peel=smoothstep(.51,.89,scar*.67+.59*pits+.31*field.r);
     float ironDust=below*(.1+.44*beamEdge+.22*peel)+(1.-horizontal)*(.10+.22*wash+.19*peel${pierFace?'+.39*pierLine':''});
     float oxide=scar*ironDust;
     ${pierFace||wallFace?`
      float groove=abs(fract(meter.x*.839+.32+.006*grit.y)-.50);
      float fissure=1.-smoothstep(.001,.007+.36*fwidth(meter.x),groove);
      float stainRun=(1.-smoothstep(.007,.104,groove+.019*gravelTone))*(1.-smoothstep(.16,.58,dust));
      float brine=smoothstep(.22,.72,field.g-gravelTone*.36);
      diffuseColor.rgb*=1.-.26*brine*fissure;
      oxide+=.61*stainRun+.13*scar*brine;
     `:''}
     diffuseColor.rgb*=1.-below*(.08+.26*beamEdge+.21*peel);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.182,.078,.032)*(1.+gravelTone),clamp(oxide,.0,.83));
     diffuseColor.rgb*=1.-.26*peel;
     ${pierFace?`
      diffuseColor.rgb*=1.-.16*pierLine*(.41+scar);
      diffuseColor.rgb*=.84+.25*dust;
     `:''}
    `}`)
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
     // Height is in metres. Derivatives preserve the apparent aggregate
     // size across the stretched patch at the pier and oblique views.
     float micro=.0011*aggregate-.002*darkPore-.0027*crack+.0022*field.b+.0012*gravelTone-.0015*pits+.00058*grit.x;
     ${treadFace?'micro*=1.-.57*puddle;':pierFace||wallFace?'micro-=.0028*fissure*brine+.002*peel;':''}
     ${wallFace||pierFace||m===north?'micro+=closePour*(.00072*inclusion-.0011*airPocket);':''}
     vec3 dxCast=dFdx(-vViewPosition),dyCast=dFdy(-vViewPosition);
     vec3 aCast=cross(dyCast,normal),bCast=cross(normal,dxCast);
     float detCast=dot(dxCast,aCast);
     normal=normalize(max(abs(detCast),1.e-9)*normal-sign(detCast)*(aCast*dFdx(micro)+bCast*dFdy(micro)));`)
    .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
     // Daylight enters below the deck from the open edge and from the
     // south exit. The occluded upper corners catch less sea bounce.
     float deepBay=smoothstep(-.53,2.48,st.y)*(1.-smoothstep(12.15,15.74,st.x));
     float head=1.-smoothstep(.02,.82,abs(passageP.y-3.714));
     float toe=1.-smoothstep(.04,.42,abs(passageP.y-.27));
     float shelter=clamp(.135*deepBay+.22*head+.10*toe+.07*below,0.,.45);
     shade*=1.-shelter;
     reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.17,.19,.20)*(1.-shelter*.58);
     reflectedLight.indirectDiffuse*=shade;
     reflectedLight.indirectSpecular*=shade;
     ${treadFace?`
      // Trace only the two open sides in the existing sky reflection.
      vec3 wetRay=reflect(normalize(passageP-cameraPosition),normal*mat3(viewMatrix));
      vec2 r=passageAxes*wetRay.xz;
      float toEdge=max(.0,st.y-.13)/max(.001,-r.y);
      float through=1.-smoothstep(2.68,3.69,wetRay.y*toEdge+.32);
      float toGate=max(0.,13.67-st.x)/max(.001,r.x);
      float opening=(1.-smoothstep(.39,.74,abs(st.y+r.y*toGate-1.42)))*(1.-smoothstep(1.8,2.4,.32+wetRay.y*toGate));
      float access=max(through,opening);
      reflectedLight.indirectSpecular*=mix(.66,1.19+.64*puddle,access);
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.17,.166,.14);
     `:''}`)
  }
  m.customProgramCacheKey=()=>treadFace?'passage-spray':pale?'passage-pale':gravelBed?'passage-gravel':pierFace?'passage-pier':wallFace?'passage-return':m===north?'passage-north':'passage-wall'
 }
 // Dust and salt collect around the inner gasket. Tint the recess using
 // local pane coordinates, independent of the observer and time of day.
 glass.normalMap=normal;glass.normalScale.setScalar(.029)
 glass.userData.mineral=weather;glass.userData.concrete=concrete
 glass.onBeforeCompile=s=>{
  s.uniforms.saltMap={value:weather}
  s.uniforms.bayMap={value:concrete}
  s.fragmentShader='uniform sampler2D saltMap,bayMap;\n'+s.fragmentShader
  s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   vec2 pane=vNormalMapUv;
   vec2 rim=min(pane,1.-pane);
   float shade=smoothstep(.018,.28,min(rim.x,rim.y));
   float deposit=texture2D(normalMap,pane*vec2(2.2,.17)).g;
   diffuseColor.rgb*=mix(.54,1.05,shade)*(.85+.32*deposit);
   vec3 flecks=texture2D(saltMap,pane*vec2(2.49,.341)).rgb;
   float mist=smoothstep(.54,.99,flecks.g+.093*deposit);
   roughnessFactor=.13+.14*deposit+.12*(1.-shade)+.071*mist;`)
   .replace('#include <opaque_fragment>',`
    // Project the reflected ray onto the blind wall, soffit or opening
    // of the bay. This is intentionally local to the two windows of 152.
    vec3 at=cameraPosition-vViewPosition*mat3(viewMatrix);
    vec3 eyeRay=normalize(at-cameraPosition);
    vec2 direction=vec2(.145,-.98943);
    vec3 reflected=reflect(eyeRay,vec3(direction.x,0.,direction.y));
    vec2 transverse=vec2(direction.y,-direction.x);
    float t0=dot(at.xz-vec2(11.90,2.65),transverse);
    float dt=dot(reflected.xz,transverse);
    float sideHit=(dt>0.?7.58-t0:t0-1.93)/max(.001,abs(dt));
    float turnHit=(reflected.y>0.?3.728-at.y:at.y-.32)/max(.001,abs(reflected.y));
    float rayLength=min(sideHit,turnHit);
    vec3 point=at+min(6.7,rayLength)*reflected;
    // At normal incidence both distances grow unbounded. Fade into the
    // distant bay before choosing a face, avoiding a cross on the pane.
    float wallWeight=1.-smoothstep(4.3,6.7,rayLength);
    float topWeight=smoothstep(-.48,.48,sideHit-turnHit);
    vec2 wallUv=vec2(dot(point.xz,direction)+.05,mix(point.y,dot(point.xz,transverse),topWeight));
    float grout=1.-smoothstep(.001,.011,abs(fract(wallUv.y*4.63)-.5));
    float wash=texture2D(bayMap,wallUv*.45+.004*flecks.rg).r;
    float outside=smoothstep(.16,.56,-dt)*(1.-topWeight);
    vec3 echo=vec3(.12,.139,.15)*(.27+3.37*wash)*(1.-grout*.29);
    vec3 aperture=mix(vec3(.083,.17,.208),vec3(.29,.35,.37),smoothstep(-.11,.03,reflected.y));
    echo=mix(vec3(.092,.108,.114),mix(echo,aperture,outside),wallWeight);
    float fresnel=pow(1.-clamp(abs(dot(eyeRay.xz,direction)),0.,1.),3.);
    outgoingLight=outgoingLight*.43+echo*(.36+.62*fresnel)+vec3(.014,.015,.013)*mist;
    outgoingLight*=.47+.53*shade;
    diffuseColor.a=.52+.11*mist+.19*fresnel;
    #include <opaque_fragment>`)
 }
 const batches=new Map<T.Material,T.BufferGeometry[]>()
 const store=(m:T.Material,g:T.BufferGeometry)=>{
  if(!batches.has(m))batches.set(m,[])
  const part=g.index?g.toNonIndexed():g;batches.get(m)!.push(part);if(part!==g)g.dispose()
 }
 function box(s:number,y:number,t:number,l:number,h:number,w:number,m:T.Material){
  const g=new T.BoxGeometry(l,h,w)
  // Metre-scale UVs avoid stretching one square of exposed aggregate over 15 m.
  if(m===walkway||m===form||m===render||m===ballast||m===chalk||m===trim||m===mortar){
   const {position,normal,uv}=g.attributes
   for(let i=0;i<position.count;i++){
    const u=Math.abs(normal.getX(i))>.5?t+position.getZ(i):s+position.getX(i)
    const v=Math.abs(normal.getY(i))>.5?t-position.getZ(i):y+position.getY(i)
    uv.setXY(i,u/2.81+v*.14,v/2.81-u*.14)
   }
  }
  store(m,g.applyMatrix4(rotation).translate(...pos(s,y,t).toArray()))
 }
 function quad(a:T.Vector3,b:T.Vector3,c:T.Vector3,d:T.Vector3,m:T.Material,uv=[0,0,1,1]){
  const g=new T.BufferGeometry(),[u0,v0,u1,v1]=uv
  g.setAttribute('position',new T.Float32BufferAttribute([a,b,c,a,c,d].flatMap(v=>v.toArray()),3))
  g.setAttribute('uv',new T.Float32BufferAttribute([u0,v0,u1,v0,u1,v1,u0,v0,u1,v1,u0,v1],2));g.computeVertexNormals();store(m,g)
 }
 const bottom=-.26,top=3.74,sn=4.60,ss=13.80,t0=2.02,t1=7.50
 const face=(u:number,v:number)=>pos(sn,bottom+(top-bottom)*v,t1-(t1-t0)*u)
 // A wall of actual thickness around both windows. The photographed writing is registered to this plane.
 const x=[0,.11,.25,.568,.794,1],y=[0,.43,.714,1]
 for(let j=0;j<y.length-1;j++)for(let i=0;i<x.length-1;i++){
  if(j===1&&(i===1||i===3))continue
  quad(face(x[i],y[j]),face(x[i+1],y[j]),face(x[i+1],y[j+1]),face(x[i],y[j+1]),north,[x[i],y[j],x[i+1],y[j+1]])
 }
 // In the rectified 152 study the main opening spans 680..953 by 237..475
 // on a 1200 x 830 wall. The side reveal occludes about 160 pixels of glass.
 // The narrower window is only partly visible. Both share a recessed sash.
 for(const [l,r] of [[x[1],x[2]],[x[3],x[4]]]){
  const mid=t1-(l+r)*.5*(t1-t0),w=(r-l)*(t1-t0),low=bottom+(top-bottom)*y[1],high=bottom+(top-bottom)*y[2]
  const cy=(low+high)/2,d=.388
  for(const sign of [-1,1]){
   const t=mid+sign*w/2,h=cy+sign*(high-low)/2
   box(sn+.19,cy,t+sign*.03,.406,high-low+.18,.098,chalk)
   box(sn+.19,h+sign*.034,mid,.406,.10,w+.13,chalk)
   box(sn+d-.045,cy,t-sign*.045,.055,high-low-.032,.050,aluminium)
   box(sn+d-.048,h-sign*.045,mid,.056,.050,w-.036,aluminium)
   box(sn+d-.016,cy,t-sign*.074,.033,high-low-.13,.017,dark)
   box(sn+d-.016,h-sign*.074,mid,.033,.017,w-.13,dark)
  }
  box(sn+.137,low+.016,mid,.417,.027,w+.074,chalk)
  box(sn-.061,low-.002,mid,.014,.018,w+.044,aluminium)
  // Deep backing with a fixed high vent, hinged inner sash, physical
  // sill flashing and recessed drainage slots in the exposed lower rail.
  box(sn+d+.294,cy,mid,.049,high-low,w,dark)
  for(const sign of [-1,1]){
   box(sn+d+.142,cy,mid+sign*(w*.5-.044),.30,high-low,.084,dark)
   box(sn+d+.142,cy+sign*(high-low-.066)/2,mid,.30,.066,w,dark)
   for(const level of [low+.21,high-.17])
    box(sn+d-.074,level,mid+sign*(w*.5-.054),.030,.092,.032,steel)
   box(sn+d-.081,low+.041,mid+sign*w*.271,.013,.012,.085,dark)
  }
  box(sn+d-.044,high-.245,mid,.065,.034,w-.12,aluminium)
  for(let j=0;j<(w>1?9:15);j++){
   const blade=new T.BoxGeometry(.078,.012,w-.136).rotateZ(.43)
   store(aluminium,blade.applyMatrix4(rotation).translate(...pos(sn+d+.115,high-.105-j*.056,mid).toArray()))
  }
  box(sn-.069,low-.018,mid,.018,.049,w+.058,trim)
  box(sn-.058,low-.046,mid,.021,.009,w+.057,dark)
  box(sn+d,cy,mid,.018,high-low-.14,w-.14,glass)
 }
 // Use the registered field photograph on the eroded substrate. Only the
 // real-time display mesh needs the tiny fractures. The collision surface
 // stays on the sound concrete, continuous through the spalled regions.
 const damaged=relief.scene.getObjectByName('TidalReturn') as T.Mesh
 const bars=relief.scene.getObjectByName('SaltIron') as T.Mesh
 sea.vertexColors=true
 damaged.material=sea
 damaged.userData.walkPlane=[pos(sn,bottom,t0),pos(ss,bottom,t0),pos(ss,top,t0),pos(sn,top,t0)]
 const rebar=new T.MeshStandardMaterial({vertexColors:true,metalness:.42,roughness:.72,normalMap:normal,normalScale:new T.Vector2(.32,.32)})
 rebar.name='Passage / oxidized reinforcing rod'
 bars.material=rebar;bars.userData.interiorOnly=true
 for(const mesh of [damaged,bars])mesh.castShadow=mesh.receiveShadow=true
 quad(pos(ss,bottom,t0),pos(ss,bottom,t1),pos(ss,top,t1),pos(ss,top,t0),form,[0,0,2,1])
 quad(pos(ss,bottom,t1),pos(sn,bottom,t1),pos(sn,top,t1),pos(ss,top,t1),form,[0,0,3,1])
 // Raised, wet curb returns around the corner of the enclosed bay.
 box(6.90,.12,1.19,15.05,.40,1.72,walkway)
 box(sn-.825,.12,4.815,1.65,.40,5.53,walkway)
 // Small returns of broken mortar along the seaward arris. The inner
 // side and the walking height are continuous. The uneven strip stays
 // outside the foot support radius and adds only four faces per interval.
 const edge=(i:number)=>{
  const s=-.623+i*14.92/68
  const loss=.5+.5*Math.sin(i*5.18+.72*Math.cos(i*1.1))
  const t=.299+.028*loss,y=.308-.035*loss*loss
  return [pos(s,.12,t),pos(s,y,t),pos(s,.3206,.338)]
 }
 for(let i=0;i<68;i++){
  const a=edge(i),b=edge(i+1)
  for(const j of [0,1])quad(a[j],b[j],b[j+1],a[j+1],trim,[i*.096,j*.046,(i+1)*.096,(j+1)*.046])
 }
 for(let s=1.20;s<14;s+=2.9)box(s,.323,1.19,.012,.009,1.72,dark)
 // Cross beam and short pier at the far end frame daylight beyond the passage.
 box(13.68,3.005,1.03,.78,1.46,2.56,render)
 box(13.25,3.61,1.08,.21,.242,2.34,trim)
 box(13.86,.09,.25,1.18,.51,1.19,wetPost)
 box(13.86,2.61,.25,1.09,6.18,1.11,wetPost)
 const apron=marineApron(pos,ballast)
 // The lintel sits on a recessed panel between the pier and the outside
 // edge of the slot in 149 / 157. Keep clear headroom along the dry path.
 box(14.02,1.27,.335,1.11,2.0,.95,render)
 box(14.06,2.55,1.36,1.45,.59,2.28,render)
 box(14.08,3.30,1.49,1.48,.933,2.16,render)
 box(16.51,1.59,2.34,5.46,3.84,.59,render)
 box(16.53,3.55,1.42,5.46,.31,2.37,render)
 box(16.58,3.77,.318,5.47,.85,.20,trim)
 for(let k=0;k<8;k++)box(14.79+k*.57,3.392,1.4,.013,.012,2.29,mortar)
 box(19.12,3.32,1.36,.24,.23,2.29,trim)
 box(14.67,1.24,.775,.21,2.06,.14,render)
 box(15.04,2.42,1.38,.54,.354,1.46,render)
 for(let y=.48;y<3.39;y+=.71)box(16.52,y,2.041,5.41,.010,.011,mortar)
 for(let s=14.8;s<19;s+=1.25)box(s,1.84,2.038,.012,3.09,.012,mortar)
 // Slanted concrete chutes and protected vents at the south exit.
 for(const s of [15.95,18.22]){
  box(s,1.90,2.025,.85,1.21,.066,dark)
  for(const z of [-.39,0,.39])box(s+z,1.96,1.972,.036,1.12,.054,aluminium)
  for(let j=0;j<6;j++)box(s,2.021+j*.077,1.97,.81,.029,.054,steel)
  const shell=new T.BoxGeometry(.91,.087,.61).rotateX(-.67)
  store(render,shell.applyMatrix4(rotation).translate(...pos(s,1.34,1.818).toArray()))
  for(const side of [-.43,.43]){
   const section=new T.Shape()
   section.moveTo(2.06,1.08);section.lineTo(1.56,1.50);section.lineTo(2.06,1.91);section.closePath()
   const cheek=new T.ExtrudeGeometry(section,{depth:.06,bevelEnabled:false}).rotateY(Math.PI/2)
   store(render,cheek.applyMatrix4(rotation).translate(...pos(s+side-.03,0,0).toArray()))
  }
 }

 // Follow the underside of the original, skewed slab, including the plan hinge.
 for(const [xa,xb] of [[-6.45,4.6],[4.6,22.44]]){
  const q=(xx:number,zz:number)=>surveyedPoint(new T.Vector3(xx,3.728,zz))
  quad(q(xa,8.06),q(xb,8.06),q(xb,-8.06),q(xa,-8.06),soffit,[xa/5.7,0,xb/5.7,2.7])
 }
 // 152 looks back towards a low blind block abutting the window wall.
 // Its pipework and vent details are interpreted from 149 and 157. Keep the
 // service range closed and clear of the observation path.
 function pipe(curve:number[][],r:number,m:T.Material){
  const path=new T.CatmullRomCurve3(curve.map(([s,y,t])=>pos(s,y,t)))
  store(m,new T.TubeGeometry(path,curve.length*3,r,7,false))
 }
 box(-.57,1.46,8.78,10.39,3.61,2.32,render)
 box(-.57,3.33,8.77,10.69,.14,2.62,form)
 box(-.57,3.37,7.425,10.73,.081,.073,steel)
 box(2.93,1.79,7.65,3.39,3.90,.14,render)
 box(.18,3.49,7.89,8.84,.31,.64,form)
 // Limewashed blockwork with occasional patches of darker exposed mortar.
 for(let i=0;i<12;i++){
  const h=.57+.216*i
  box(-2.24,h,7.617,6.77,.011,.011,mortar)
  for(let k=0;k<12;k++){
   const s=-5.50+.55*k+(i%2)*.275
   box(s,h+.108,7.617,.009,.205,.011,mortar)
  }
 }
 for(const s of [1.46,2.16,2.86,3.56,4.26]){
  box(s,1.96,7.577,.011,3.43,.012,mortar)
  for(const y of [.87,2.02,3.09])box(s+.061,y,7.576,.028,.028,.013,steel)
 }
 box(2.93,2.01,7.574,3.33,.014,.012,mortar)
 box(-2.23,.196,7.61,6.96,.54,.127,trim)
 pipe([[-5.53,3.26,7.43],[-3.15,3.24,7.43],[-1.41,3.19,7.43],[.85,3.25,7.43],[1.38,3.18,7.43],[1.47,3.04,7.43],[1.47,2.86,7.43]],.041,aluminium)
 for(let i=0;i<8;i++)box(-5.31+.89*i,3.225,7.48,.035,.151,.20,steel)

 // Shadows beneath formwork joints and the thin lip of the cantilever.
 // The lower slab follows the wall. A transverse beam closes the pier.
 box(8.34,3.81,1.064,10.24,.21,2.16,render)
 box(8.34,3.80,.018,10.27,.252,.142,render)
 for(let k=0;k<15;k++)box(3.47+k*.697,3.703,1.089,.014,.011,1.984,mortar)
 for(const s of [4.86,7.65,10.44]){
  const base=new T.CylinderGeometry(.107,.094,.035,16)
  store(aluminium,base.translate(...pos(s,3.68,1.02).toArray()))
  store(chalk,new T.CylinderGeometry(.084,.072,.014,16).translate(...pos(s,3.66,1.02).toArray()))
 }
 // Pipe clips and short pendant connectors visible beside the pier.
 pipe([[1.45,3.17,7.28],[1.46,3.51,7.27],[1.62,3.56,7.24],[3.46,3.56,7.24],[3.83,3.56,7.05],[3.91,3.54,6.54],[3.91,3.54,2.51],[3.83,3.58,2.19],[3.69,3.60,2.13]],.048,aluminium)
 for(const t of [2.74,4.51,6.31])box(3.91,3.61,t,.127,.23,.044,steel)
 // A wet apron and scattered limestone fragments terminate the walk at
 // the return. Keep the submerged apron below the 16 cm walking threshold.
 let seed=152
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
 // The hard corners of the keep-out zone are independent from the soft
 // boundary of the eroded shoal below the visitor.
 const bank=new T.PlaneGeometry(8.9,6.19,39,25).rotateX(-Math.PI/2)
 const bankPos=bank.getAttribute('position'),bankUV=bank.getAttribute('uv')
 for(let i=0;i<bankPos.count;i++){
  const s=bankPos.getX(i)-1.33,t=4.85-bankPos.getZ(i)
  const d=Math.min((s+5.79)*.93,t-1.82+.19*Math.sin(2.17*s))
  const h=.107-.24*(1.-T.MathUtils.smoothstep(d,0,2.23))+.092*(random()-.50)
  bankPos.setXYZ(i,...pos(s,h,t).toArray());bankUV.setXY(i,s*1.42+t*.27,t*1.42-s*.27)
 }
 bank.computeVertexNormals();store(ballast,bank)
 for(let k=0;k<204;k++){
  const s=-5.50+random()*8.36,t=2.14+5.45*random(),r=.019+.25*Math.pow(random(),3)
  const h=Math.min(.111,.09*(t-3),.12*(s+5.11))
  const stone=new T.IcosahedronGeometry(r,0).scale(1,.51,.73).rotateY(random()*6.28)
  store(k%6?ballast:form,stone.translate(...pos(s,h-r*.30,t).toArray()))
 }
 // Exposed patch repairs and chipped arrises. Broken edges follow the
 // photographed plinth. Geometry stays in the footprint of the wall itself.
 function spall(s:number,y:number,t:number,r:number,h:number,alongWall:boolean,m:T.Material){
  const shape=new T.Shape()
  for(let j=0;j<11;j++){
   const a=Math.PI*2*j/11,k=.46+.54*random()
   const x=r*k*Math.cos(a),v=h*k*Math.sin(a)
   if(!j)shape.moveTo(x,v);else shape.lineTo(x,v)
  }
  shape.closePath()
  const chip=new T.ShapeGeometry(shape)
  if(!alongWall)chip.rotateY(-Math.PI/2)
  store(m,chip.applyMatrix4(rotation).translate(...pos(s,y,t).toArray()))
 }
 for(let k=0;k<71;k++){
  const s=-5.49+6.25*random(),y=.54+2.53*random()
  spall(s,y,7.605,.036+.31*random(),.031+.18*random(),true,k%3?trim:chalk)
 }
 for(let k=0;k<45;k++){
  const t=2.15+5.11*random(),y=.35+.056*random()
  spall(sn-.008,y,t,.023+.15*random(),.017+.13*random(),false,k%3?trim:form)
 }
 for(let k=0;k<44;k++){
  const s=4.64+8.47*random(),y=.36+.093*random()
  spall(s,y,t0-.006,.052+.14*random(),.028+.15*random(),true,k%3?form:trim)
 }
 // Surveyed daylight piers. Thin wraps retain the registered square stem
 // and stepped footing of the original mesh. Joint offsets follow formwork.
 for(const [x,z] of [[4,7.70],[12.188,.448]]){
  for(const [w,d,y,h] of [[1.135,1.353,3.45,4.71],[1.265,1.492,.423,1.42]]){
   const post=new T.BoxGeometry(w,h,d),uv=post.attributes.uv
   for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*.87+.06,.07+uv.getY(i)*(y>1?.92:.32))
   store(wetPost,post.translate(x,y,z))
   for(const sign of [-1,1]){
    store(trim,new T.BoxGeometry(.068,h,.039).translate(x+sign*(w*.5-.064),y,z+d*.5))
    store(trim,new T.BoxGeometry(.032,h,.044).translate(x+w*.50,y,z+sign*(d*.5-.062)))
   }
  }
  // Laminated bearing and flared capital close the pier-to-soffit joint.
  for(const [height,w,h,d,m] of [[5.588,1.236,.146,1.454,trim],[5.68,1.25,.042,1.47,dark],
    [5.758,1.384,.131,1.59,wetPost],[1.143,1.202,.042,1.408,trim]] as const)
   store(m,new T.BoxGeometry(w,h,d).translate(x,height,z))
  for(const height of [1.134,2.40,3.71,4.98]){
   store(form,new T.BoxGeometry(1.145,.011,1.367).translate(x,height,z))
  }
 }
 const group=new T.Group();group.add(relief.scene,apron,southService(weather,pores));group.name='Seaward passage and recessed windows — field study 152'
 for(const [m,parts] of batches){
  const merged=mergeGeometries(parts);const mesh=new T.Mesh(merged,m);mesh.castShadow=m!==glass;mesh.receiveShadow=true;group.add(mesh)
  parts.forEach(g=>g.dispose())
 }
 return group
}
