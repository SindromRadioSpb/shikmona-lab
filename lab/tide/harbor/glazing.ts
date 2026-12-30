import * as T from 'three'
import large from './glazing-probes.webp'
import small from './glazing-probes-small.webp'
import skinUrl from './glazing-skin.webp'
import layout from './glazingLayout.json'

type Clock={value:number}
export type GlazingMaps={probe:T.Texture;skin:T.Texture}
type Pane={windowRain:Clock;windowTime:Clock;windowProbe:{value:T.Texture|null};windowSkin:{value:T.Texture|null}}
const windows=new WeakMap<T.Material,Pane>()

// The entrance owns the two maps. Loading it in parallel with the shell
// avoids duplicate atlas uploads. Both maps are freed by scene disposal.
export async function glazingMaps(){
 const loader=new T.TextureLoader()
 const touch=typeof matchMedia==='function'&&(matchMedia('(pointer: coarse)').matches||innerWidth<650)
 const [probe,skin]=await Promise.all([loader.loadAsync(touch?small:large),loader.loadAsync(skinUrl)])
 skin.wrapS=skin.wrapT=T.RepeatWrapping
 skin.anisotropy=touch?2:4
 return {probe,skin}
}
export function glazingState(material:T.Material,maps?:GlazingMaps){
 const pane:Pane={windowRain:{value:0},windowTime:{value:0},windowProbe:{value:null},windowSkin:{value:null}}
 windows.set(material,pane)
 if(maps){
  material.userData.glazingProbe=maps.probe
  material.userData.glazingSkin=maps.skin
 }
 return pane
}

/** Bind before compilation. Reduced motion freezes the same clock used by
 * the foliage and sea. The two weather rows remain selectable independently. */
export function bindGlazing(campus:T.Object3D,rain:Clock,time:Clock){
 let source:GlazingMaps|undefined
 const panes=new Set<Pane>()
 campus.traverse(mesh=>{
  if(!(mesh instanceof T.Mesh))return
  for(const material of ([] as T.Material[]).concat(mesh.material)){
   const pane=windows.get(material)
   if(pane)panes.add(pane)
   const {glazingProbe,glazingSkin}=material.userData
   if(glazingProbe&&glazingSkin)source={probe:glazingProbe,skin:glazingSkin}
  }
 })
 if(!source)return
 for(const pane of panes){
  pane.windowRain=rain;pane.windowTime=time
  pane.windowProbe.value=source.probe;pane.windowSkin.value=source.skin
 }
}

const triplet=(a:number[])=>'vec3('+a.map(v=>v.toFixed(4)).join(',')+')'
const calibration=layout.filter(tile=>!tile.steel).map(({name,point,tile},i)=>
 `if(zone==${i}){eye=${triplet(point)};tile=${triplet(tile)};} // ${name}`).join('\n')

/** Radiance from six outward hemispheres. Layout units are 1024 px in
 * the large atlas. Both maps use the same UVs. Shader input and output are
 * in scene-linear light, never the colour-graded visitor image. */
export const probeUniforms=`
 uniform sampler2D windowProbe,windowSkin;
 uniform float windowRain,windowTime;
`
export const probeShader=probeUniforms+`
 int probeRegion(vec3 p){
  if(p.z>3.)return 4;
  if(p.y>5.65)return 3;
  if(p.z>-6.74)return 2;
  return p.z<-10.11?1:0;
 }
 vec3 reflectedCourt(vec3 p,vec3 ray,int zone,float blur){
  vec3 eye=vec3(0.),tile=vec3(0.,0.,1.);
  ${calibration}
  // Work in a local frame with -X pointing out of the glazing. The
  // southern balcony turns 90 degrees. The exterior ramp, laboratory
  // and storage return have distinct floor levels and overhang depths.
  vec3 origin=p;
  if(zone==5){origin=origin.zyx*vec3(1.,1.,-1.);eye=eye.zyx*vec3(1.,1.,-1.);ray=ray.zyx*vec3(1.,1.,-1.);}
  float west=max(.026,-ray.x);
  float grade=zone==0?2.66:zone==5?10.22:1.67;
  float floorHit=max(.04,origin.y-grade)/max(.001,-ray.y);
  if(zone==0)floorHit+=.93*smoothstep(10.9,13.,floorHit*west)/max(.001,-ray.y);
  float farHit=min(floorHit,(zone==5?74.:34.)/west);
  float top=zone==0?5.218:zone==1?4.35:zone==2?4.76:zone==3?8.04:zone==4?8.395:14.83;
  float lip=zone==0?-29.61:zone==1?-27.89:zone==2?-33.74:zone==3?-28.56:zone==4?-24.94:-15.83;
  float ceiling=max(.025,top-origin.y)/max(.001,ray.y);
  float canopy=smoothstep(-.31,.31,origin.x-ceiling*west-lip);
  float travel=mix(farHit,min(ceiling,farHit),canopy*step(origin.y,top));
  if(zone==0){
   // The entrance hardware projects into an asymmetric corridor. Trace
   // the high service wall, low parapet and planted strip separately.
   float side=(ray.z>0.?-6.19-origin.z:origin.z+10.04)/max(.001,abs(ray.z));
   float level=origin.y+side*ray.y;
   float nearBay=1.-smoothstep(4.81,5.59,side*west);
   float height=ray.z>0.?mix(3.649,5.06,nearBay):3.48;
   float sideMask=(1.-smoothstep(height-.18,height+.18,level))*(1.-smoothstep(10.6,12.7,side*west));
   travel=mix(travel,min(travel,max(.25,side)),sideMask);
  }
  if(zone==1){
   // In front of the workbench the first line of sight hits the palm
   // and the planter, about three metres out from the pane.
   float trunk=(origin.x+29.60)/west;
   float strip=1.-smoothstep(.28,1.95,abs(origin.z+trunk*ray.z+12.60));
   float hedge=max(.24,(-10.96-origin.z)/max(.001,ray.z));
   float low=1.-smoothstep(2.86,3.41,origin.y+hedge*ray.y);
   travel=mix(travel,min(travel,hedge),low*step(.001,ray.z));
   travel=mix(travel,min(travel,trunk),.64+.36*strip);
  }
  float maxShift=zone==0?2.31:zone==1?2.58:4.7;
  vec3 shift=origin-eye;
  shift*=min(1.,maxShift/max(length(shift),.001));
  vec3 localRay=normalize(ray*max(.20,travel)+shift);
  vec2 uv=.5+vec2(atan(localRay.z,max(.0001,-localRay.x)),asin(clamp(localRay.y,-1.,1.)))*.318309886;
  float fullWidth=float(textureSize(windowProbe,0).x);
  float lod=clamp(blur+log2(fullWidth/3072.),0.,3.35);
  float pad=min(.128,5.*exp2(lod)/(fullWidth*tile.z));
  uv=clamp(uv,vec2(pad),vec2(1.-pad));
  vec2 packedUV=vec2((tile.x+tile.z*uv.x)/3.,1.-(windowRain+tile.y+tile.z*(1.-uv.y))/2.25);
  vec3 radiance=textureLod(windowProbe,packedUV,lod).rgb;
  radiance*=radiance;
  return min(vec3(4.7),radiance/max(vec3(.035),1.-radiance));
 }
`

/** The bottom strip of the capture is reserved for the full sphere.
 * Steel can reflect interior surfaces even while the glass faces west. */
export const steelLobe=`
 vec3 reflectedSteel(vec3 p,vec3 direction,float roughness){
  float i=p.z<-10.10?2.:(p.x<-29.75?1.:0.);
  vec3 center=i>1.5?${triplet(layout[8].point)}:i>.5?${triplet(layout[7].point)}:${triplet(layout[6].point)};
  float base=i>1.5?1.68:2.66;
  float hit=min(9.,max(.21,p.y-base)/max(.01,-direction.y));
  vec3 shift=p-center;
  vec3 ray=normalize(direction+shift*min(1.,1.36/max(.001,length(shift)))/max(.45,hit));
  float fullWidth=float(textureSize(windowProbe,0).x);
  float blur=clamp(1.7+3.6*roughness+log2(fullWidth/3072.),0.,3.5);
  float pad=6.8*exp2(blur)/fullWidth;
  vec2 uv=vec2(.5+atan(ray.z,-ray.x+.0000002)*.15915494,.5+asin(clamp(ray.y,-1.,1.))*.31830989);
  vec2 gutter=vec2(pad,2.*pad);
  uv=clamp(uv,gutter,1.-gutter);
  vec3 c=textureLod(windowProbe,vec2((i+uv.x+3.*windowRain)/6.,uv.y/9.),blur).rgb;
  return min(vec3(2.45),c*c/max(vec3(.04),1.-c*c));
 }
`

// The measured unit is metres, so the same drop size survives a lens
// change. A normal map supplies small stationary drops, with a few longer
// travelling drops per pane. Both fade out cleanly below pixel resolution.
export const filmShader=`
 float beadHash(vec2 p){
  vec3 h=fract(p.xyx*vec3(.1647,.1831,.1511));
  h+=dot(h,h.yzx+24.29);
  return fract((h.x+h.y)*h.z);
 }
 vec3 paneFilm(vec2 p,float exposure){
  vec2 uv=(p+vec2(.018*sin(p.y*3.87),.013*cos(p.x*4.1)))/.78;
  vec3 skin=texture2D(windowSkin,uv).rgb;
  vec2 drop=(skin.rg-vec2(.50196))*1.47;
  float strength=windowRain*exposure;
  float pixel=max(fwidth(p.x),fwidth(p.y));
  float visible=1.-smoothstep(.002,.012,pixel);
  if(strength>.01&&visible>.001){
   vec2 cell=vec2(6.,1.23)*p;
   float t=windowTime*(.098+.071*beadHash(vec2(floor(cell.x),.75)));
   cell.y+=t;
   vec2 local=fract(cell)-.5;
   float phase=beadHash(floor(cell));
   vec2 d=vec2(local.x-.67*(phase-.5)+.013*sin(23.*p.y+phase*8.),local.y);
   vec2 bead=d/vec2(.024,.009);
   float radius=length(bead);
   float run=1.-smoothstep(.29,1.,radius);
   float trail=(1.-smoothstep(.002,.014,abs(d.x)))*smoothstep(.0,.042,d.y)*(1.-smoothstep(.05,.39,d.y));
   drop+=smoothstep(.29,.67,phase)*(bead*run+vec2(d.x*14.,.04)*trail);
  }
  return vec3(drop*strength*visible,skin.b);
 }
`
