import * as T from 'three'
import castUrl from './campus-cast.jpg'
import mineralUrl from './campus-mineral.jpg'
import {glazingState,probeShader,steelLobe,filmShader} from './glazing'

type FabricMaps={cast:T.Texture;mineral:T.Texture}
let loading:Promise<FabricMaps>|undefined

// GLB surfaces and the surveyed additions start loading together. Share the
// decoded scans during this load only. Each scene owns and disposes its maps.
export function fabricMaps(){
 if(!loading){
  const loader=new T.TextureLoader()
  loading=Promise.all([castUrl,mineralUrl].map(url=>loader.loadAsync(url))).then(([cast,mineral])=>{
   for(const map of [cast,mineral]){
    map.colorSpace=T.SRGBColorSpace
    map.wrapS=T.RepeatWrapping
    map.wrapT=T.RepeatWrapping
    map.anisotropy=4
   }
   return {cast,mineral}
  }).finally(()=>{loading=undefined})
 }
 return loading
}

const projection=`
 vec3 archP=cameraPosition-vViewPosition*mat3(viewMatrix);
 vec3 archN=normalize(cross(dFdx(archP),dFdy(archP)));
 bool archSide=abs(archN.x)>abs(archN.z);
 float archLong=archSide?archP.z:archP.x;
 float archFace=archSide?archP.x:archP.z;
 vec2 archUV=abs(archN.y)>.65?archP.xz:vec2(archLong,archP.y);
`

const resources=`
 uniform sampler2D castSample;
 uniform sampler2D mineralSample;
 float archHash(vec2 v){
  vec3 q=fract(v.xyx*vec3(.1031,.11369,.13787));
  q+=dot(q,q.yzx+19.19);
  return fract((q.x+q.y)*q.z);
 }
`

type Layer='precast'|'original'|'canopy'|'pane'|'screen'|'aluminium'
/** Location-dependent weathering on the outside of the building. The original
 * photographic panels still contribute their registered colours and features.
 * Scans are sampled in metric coordinates after the seaward transformation. */
export function marineFinish(material:T.MeshStandardMaterial,maps:FabricMaps,layer:Layer){
 const {cast,mineral}=maps
 const old=material.onBeforeCompile,oldKey=material.customProgramCacheKey()
 const glass=layer==='pane'||layer==='screen'
 const marinePane=layer==='pane'&&!!material.userData.marineAtlas
 material.userData.castSample=cast
 material.userData.mineralSample=mineral
 const windows=glass||layer==='aluminium'?glazingState(material):undefined
 material.customProgramCacheKey=()=>oldKey+'/marine/'+layer
 material.onBeforeCompile=function(shader,renderer){
  old.call(this,shader,renderer)
  shader.uniforms.castSample={value:cast}
  shader.uniforms.mineralSample={value:mineral}
  if(windows)Object.assign(shader.uniforms,windows)
  shader.fragmentShader=resources+(glass?probeShader:layer==='aluminium'?probeShader+steelLobe:'')+
   (marinePane?filmShader:'')+shader.fragmentShader
  const wall=`
   // Slightly different offsets at construction breaks keep the texture
   // anchored even where two faces of a deep return are simultaneously visible.
   vec2 course=vec2(2.82,1.04);
   vec2 datum=archUV+vec2(1.11,.18)+vec2(floor(archFace+.47)*.41,0.);
   vec2 tile=floor(datum/course);
   vec2 inPanel=fract(datum/course)*course;
   vec2 toEdge=min(inPanel,course-inPanel);
   float variation=archHash(tile);
   float upper=course.y-inPanel.y;
   float vertical=1.-smoothstep(.06,.47,abs(archN.y));
   vec2 castUV=archUV*vec2(.376,.413)+vec2(variation,.31*variation);
   vec3 raw=texture2D(castSample,castUV).rgb;
   float castTone=clamp((raw.g-.23)*4.3,-.42,.37);
   // Two frequencies from an actual chipped plaster scan. Short-run
   // corrosion is concentrated just below the joint and along the arris.
   vec2 saltUV=archUV*vec2(.19,.244)+vec2(.101*archFace,.26)+vec2(.49,-.29)*variation;
   float deposit=texture2D(mineralSample,saltUV).g;
   float run=texture2D(mineralSample,archUV*vec2(1.32,.119)+vec2(.023*castTone,variation*.08)).g;
   float pitting=texture2D(castSample,archUV*1.26+deposit*.05).g;
   float chalk=smoothstep(.22,.64,deposit+.47*castTone+.24*(pitting-.23));
   float scale=1.-smoothstep(.20,.29,deposit+.30*castTone);
   float drip=(1.-smoothstep(.16,.54,run))*(.29+.71*(1.-smoothstep(0.,.84,upper)));
   float corner=1.-smoothstep(.006,.13,toEdge.x+.028*castTone);
   float rusty=vertical*smoothstep(.24,.74,drip+.50*corner-.093*variation)*(.25+.66*scale+.22*corner);
   // Mineral runs beneath metal fixings and the two leaders in 026.
   float leader=min(abs(archP.z+14.19),abs(archP.z+12.62));
   float oxide=vertical*(1.-smoothstep(.01,.28,leader+.11*castTone))*smoothstep(10.4,11.2,archP.y)*(1.-smoothstep(.2,.9,abs(archP.x+24.05)));
   float edgeDrain=(1.-smoothstep(.012,.18,toEdge.x+.061*castTone))*(1.-smoothstep(.01,.86,upper+.11*castTone));
   float signedEdge=min(toEdge.x,toEdge.y);
   float aa=clamp(fwidth(archUV.x)+fwidth(archUV.y),.001,.112);
   float seam=vertical*(1.-smoothstep(.003,.014+aa*.49,signedEdge))*(1.-smoothstep(.04,.13,aa));
   float lip=vertical*(1.-smoothstep(.002,.017+aa*.21,abs(upper-.023)))*(1.-smoothstep(.025,.08,aa));
   float neck=1.-smoothstep(.012,.11,upper);
   float crust=smoothstep(.12,.29,castTone+.13*scale+.061*neck);
   float worn=1.-smoothstep(.31,1.66,archP.y+.18*castTone+.32*run);
   vec3 lime=vec3(.394,.399,.368)*(.90+.17*variation+castTone);
   lime=mix(lime,vec3(.51,.515,.49),.33*chalk);
   lime=mix(lime,vec3(.57,.555,.51),crust*.6);
   float bloom=smoothstep(.11,.186,.39*castTone+.19*(pitting-.23)+.103*chalk+.081*drip);
   lime=mix(lime,vec3(.73,.71,.64),.61*bloom);
   lime*=1.-.22*scale-.15*drip-.16*corner*drip;
   lime*=1.-.22*edgeDrain*vertical;
   lime=mix(lime,vec3(.184,.085,.037),min(.78,rusty*.62+oxide*.5));
   lime*=mix(vec3(1.),vec3(.49,.52,.44),worn);
   ${layer==='precast'?'diffuseColor.rgb=lime;':`
    float measured=step(11.,archP.x)+step(5.,archP.z);
    float blend=mix(.66,.28,clamp(measured,0.,1.)*smoothstep(5.,6.,archP.y));
    float value=clamp(dot(diffuseColor.rgb,vec3(.24,.65,.11))/.23,.44,1.42);
    diffuseColor.rgb=mix(diffuseColor.rgb,lime*mix(.82,value,.43),blend);
   `}
   diffuseColor.rgb*=1.-seam*(.26+.26*run)+.13*lip;
   roughnessFactor=mix(roughnessFactor,clamp(.79+.19*(run-.5)+.12*crust-.30*worn,.38,.96),vertical);
   // Fine relief on a continuous cast face. Use derivatives for integrated
   // recess shading without vertex subdivision or screen-space post effects.
   float relief=.0018*castTone+.001*crust-.003*seam+.0032*(pitting-.23);
   vec3 sX=dFdx(-vViewPosition),sY=dFdy(-vViewPosition);
   vec3 rx=cross(sY,normal),ry=cross(normal,sX);
   float det=dot(sX,rx);
   vec3 grad=sign(det)*(dFdx(relief)*rx+dFdy(relief)*ry);
   normal=normalize(max(abs(det),1e-9)*normal-grad);
  `
  const enamel=`
   float paint=texture2D(mineralSample,archUV*vec2(.39,1.4)+vec2(.086*archFace,.13)).g;
   float enamelPits=texture2D(castSample,archUV*1.2).g;
   float chip=1.-smoothstep(.084,.20,paint+enamelPits*.2);
   diffuseColor.rgb=mix(diffuseColor.rgb*(.73+.44*paint),vec3(.17,.086,.044),.74*chip);
   roughnessFactor=.51+.29*chip;
  `
  const aluminium=`
   float weather=texture2D(mineralSample,archUV*.39).g;
   float oxide=texture2D(castSample,archUV*2.1).g;
   float corrosion=1.-smoothstep(.064,.184,weather+.63*(oxide-.23));
   diffuseColor.rgb*=.71+.46*weather+.39*oxide;
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.146,.088,.047),.44*corrosion);
   roughnessFactor=.44+.32*corrosion;
   metalnessFactor*=1.-.36*corrosion;
  `
  const glazing=`
   vec2 archBay=floor(archUV/vec2(1.45,2.6));
   if(abs(archP.x+23.64)<.03)archBay=vec2(floor((archP.z+8.54)/1.094),floor((archP.y-.71)/4.997));
   float archSeed=archHash(archBay);
   vec3 reflected=normalize(reflect(normalize(archP-cameraPosition),archN));
   reflected.xz+=vec2(.004,-.011)*(archSeed-.5);
   vec2 archStreak=texture2D(mineralSample,archUV*vec2(1.04,.22)).rg;
   float archDust=1.-smoothstep(.08,.47,archStreak.y);
   roughnessFactor=clamp(.125+.17*archDust+.066*archSeed,.105,.37);
   diffuseColor.rgb*=mix(vec3(.62,.69,.69),vec3(1.08,1.04,.97),archSeed);
   ${marinePane?`
    float facingBay=step(-7.65,studyP.x)*max(step(20.,studyP.x),step(6.51,studyP.z));
    float central=step(10.84,studyP.y)*(1.-step(12.49,studyP.y));
    vec3 droplets=paneFilm(archUV,facingBay*(.43+.38*central));
    vec3 tilt=mat3(viewMatrix)*vec3(archN.z*droplets.x,droplets.y,-archN.x*droplets.x);
    normal=normalize(normal+tilt*.42-normal*dot(normal,tilt*.42));
    roughnessFactor=mix(roughnessFactor,.093+.16*archDust,windowRain*facingBay);
   `:''}
  `
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',
   '#include <normal_fragment_maps>\n'+projection+(glass?glazing:'{'+(layer==='canopy'?enamel:layer==='aluminium'?aluminium:wall)+'}'))
  if(layer==='aluminium')shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    float inspectRim=(1.-smoothstep(4.,11.,length(cameraPosition-archP)))*step(archP.x,-22.);
    if(inspectRim>.01){
     vec3 dust=texture2D(windowSkin,archUV*vec2(.59,2.86)).rgb;
     vec3 ray=reflect(normalize(archP-cameraPosition),normalize(normal*mat3(viewMatrix)));
     vec3 local=reflectedSteel(archP,ray,roughnessFactor);
     float bright=1.-smoothstep(.17,.39,dust.b);
     outgoingLight*=.826+.14*dust.b;
     outgoingLight+=inspectRim*(.212+.093*windowRain+.18*bright)*local;
    }
    #include <opaque_fragment>`)
  if(glass)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   float graz=pow(1.-clamp(abs(dot(archN,normalize(cameraPosition-archP))),0.,1.),3.);
   float west=smoothstep(.69,.965,-archN.x)*(1.-smoothstep(-20.,-17.,archP.x));
   float south=smoothstep(.77,.97,-archN.z)*smoothstep(-16.6,-16.18,archP.x)*(1.-smoothstep(-6.51,-6.33,archP.x));
   south*=1.-smoothstep(.039,.34,abs(archP.z+11.53));
   float localWeight=max(west,south);
   float hoodShadow=1.-smoothstep(.03,.68,min(abs(archP.y-7.66),abs(archP.y-8.47)));
   float headerShade=1.-smoothstep(.0,1.94,min(abs(archP.y-15.43),abs(archP.y-10.69)));
   outgoingLight*=mix(.75,.99,archSeed)*(1.-.38*hoodShadow-.19*headerShade);
   if(localWeight>.01){
    float gloss=1.08+.61*archDust+1.21*smoothstep(10.,93.,length(cameraPosition-archP));
    vec3 localReflection=reflectedCourt(archP,reflected,south>.5?5:probeRegion(archP),gloss);
    outgoingLight=mix(outgoingLight,localReflection*vec3(.68,.78,.82),
     localWeight*(.183+.26*graz-.05*archDust)*(.80+.28*archSeed));
   }
   outgoingLight+=vec3(.008,.008,.006)*archDust;
   ${marinePane?`
    // A level reflection horizon passes through the actual bent ribbon.
    // Use the scene's prefiltered sky above it and a desaturated sea
    // return below, retaining contrast from individual measured panes.
    if(facingBay>.5){
     vec3 ray=reflect(normalize(archP-cameraPosition),normalize(normal*mat3(viewMatrix)));
     float horizon=smoothstep(-.082,.12,ray.y);
     float awning=1.-smoothstep(.025,.34,abs(archP.y-15.49));
     vec3 water=mix(vec3(.041,.107,.127),vec3(.066,.083,.089),windowRain);
     vec3 bounce=water;
     #if defined(USE_ENVMAP) && defined(RE_IndirectSpecular)
      bounce=mix(water,clamp(iblRadiance,vec3(.035),vec3(.71)),horizon);
     #endif
     float transmission=(.058+.023*central+.108*graz)*(1.-.51*awning-.16*archDust);
     transmission*=.38+.62*smoothstep(4.4,7.15,archP.y);
     outgoingLight+=bounce*transmission*vec3(.73,.83,.93);
     outgoingLight+=diffuseColor.rgb*(.126+.176*central)*(1.-.43*awning);
    }
   `:''}
   ${layer==='screen'?`
    outgoingLight*=vec3(.37,.48,.51)*(.81+.31*archSeed);
    outgoingLight+=vec3(.003,.006,.008);
   `:''}
   ${layer==='screen'?'diffuseColor.a=clamp(.43+.12*archSeed+.19*graz+.125*archDust,.36,.79);':''}
   #include <opaque_fragment>`)
 }
}
