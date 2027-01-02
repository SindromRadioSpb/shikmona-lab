import * as T from 'three'
import {contactCoordinates} from './beachSwash'
import albedoURL from './beach-colour.webp'
import reliefURL from './beach-relief.webp'
import compactAlbedoURL from './beach-colour-small.webp'
import compactReliefURL from './beach-relief-small.webp'

export async function beachScans(loader:T.TextureLoader){
 // Choose before fetching or decoding. No full-sized source or temporary
 // canvas is needed on a touch device.
 const compact=matchMedia('(pointer: coarse)').matches||innerWidth<650
 const pair=compact?[compactAlbedoURL,compactReliefURL]:[albedoURL,reliefURL]
 const [shellColour,shellRelief]=await Promise.all(pair.map(url=>loader.loadAsync(url)))
 shellColour.colorSpace=T.SRGBColorSpace
 shellColour.anisotropy=compact?4:8;shellRelief.anisotropy=compact?2:4
 return {shellColour,shellRelief,compact}
}
type Maps=Awaited<ReturnType<typeof beachScans>>&{apron:T.DataTexture,shoreDay?:{value:number}}

// Coordinates are metric and fixed to the shore frame. textureGrad receives
// the continuous derivatives, not the jump from fract at a repeat boundary.
const library=`
 ${contactCoordinates}
 varying vec3 surveyedStrand;varying vec3 driftProfile;
 uniform sampler2D shellColour,shellRelief,rockTide;
 uniform float strandTime,shadeLimit,strandSun;
 struct Aggregate{vec3 tint;vec2 slope;float height;};
 Aggregate sediment(vec2 coord,vec2 tile,mat2 turn,float metres,vec2 dx,vec2 dy){
  vec2 uv=turn*coord/metres;
  vec2 localTile=tile*.5+vec2(.015625)+.46875*fract(uv);
  vec2 du=turn*dx*(.46875/metres),dv=turn*dy*(.46875/metres);
  vec3 albedo=textureGrad(shellColour,localTile,du,dv).rgb;
  vec3 relief=textureGrad(shellRelief,localTile,du,dv).rgb;
  // Normal slopes use the inverse of each tile's UV rotation.
  return Aggregate(albedo,(2.*relief.rg-1.)*turn,relief.b);
 }
 Aggregate grade(Aggregate a,Aggregate b,float weight){
  float f=clamp(weight+(b.height-a.height)*2.6*weight*(1.-weight),0.,1.);
  return Aggregate(mix(a.tint,b.tint,f),mix(a.slope,b.slope,f),mix(a.height,b.height,f));
 }
 float strandHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 // Value noise with its analytic gradient, for relief that the mesh is too coarse to carry.
 vec3 strandWave(vec2 p){
  vec2 i=floor(p),f=p-i,u=f*f*(3.-2.*f),du=6.*f*(1.-f);
  float a=strandHash(i),b=strandHash(i+vec2(1.,0.)),c=strandHash(i+vec2(0.,1.)),d=strandHash(i+1.);
  return vec3(a+(b-a)*u.x+(c-a)*u.y+(a-b-c+d)*u.x*u.y,du*(vec2(b-a,c-a)+(a-b-c+d)*u.yx));
 }
 // Two cuts of one tile, exchanged in broad patches, so a 1.5 m tile never shows its period.
 Aggregate strandBed(vec2 tile,vec2 p,float metres,mat2 turn,float patches,vec2 dx,vec2 dy){
  Aggregate a=sediment(p,tile,turn,metres,dx,dy);
  float f=smoothstep(.34,.66,patches);
  if(f<.01)return a;
  Aggregate b=sediment(p+vec2(.37,.71)*metres,tile,mat2(-.28,.96,-.96,-.28)*turn,metres*1.13,dx,dy);
  return grade(a,b,f);
 }
`

const surface=`
 #include <roughnessmap_fragment>
 vec2 ss=surveyedStrand.xz;
 float easting=beachEdge.x;
 float shoreZ=surveyedStrand.y;
 float cameraRange=length(cameraPosition-surveyedStrand);
 float campSwash=southernWash(ss);
 float southern=max(campSwash,smoothstep(16.,32.,-ss.y)*(1.-smoothstep(142.,177.,-ss.y))*smoothstep(-139.,-92.,ss.x));
 float northApron=(1.-smoothstep(26.,31.,ss.y))*smoothstep(12.,17.,ss.y)
   *smoothstep(-67.,-57.,ss.x)*(1.-smoothstep(-3.,2.,ss.x));
 float strandWidth=max(beachEdge.y,campSwash)*(1.-smoothstep(16.,30.,easting))*smoothstep(-9.,-4.,easting);
 float leeBeach=smoothstep(10.,13.,-ss.y)*(1.-smoothstep(22.,30.,-ss.y))*smoothstep(-10.,-4.,ss.x);
 float shoreZone=max(max(southern,northApron),max(leeBeach,strandWidth));
 float detailAlpha=shoreZone*(1.-smoothstep(150.,420.,cameraRange));
 // The gravel of photograph 162 reaches the yard fence. coastField.ts starts its soils behind it.
 float shoreReach=10.*southern*(1.-smoothstep(112.,140.,-ss.y));
 vec2 wetSlope=vec2(0.);
 vec2 gradX=dFdx(ss),gradY=dFdy(ss);
 if(detailAlpha>.001){
  float pixel=max(length(gradX),length(gradY));
  vec3 broad=strandWave(ss*.17+11.),mid=strandWave(ss*.61+vec2(3.,27.)),near=strandWave(ss*2.3+vec2(41.,7.));
  float ragged=mid.x-.5+.55*(near.x-.5);
  // Everything below hangs on the distance inland from the traced waterline.
  float inland=easting+.55*ragged;
  float swash=swashPhase(ss,strandTime,-easting);
  float pack=swashPack(ss,strandTime);
  float washMemory=pack*shorePulse(swash-1.12);
  float receding=pack*shorePulse(swash-.86);

  // 1. Cover, seaward to landward: scoured grit, the pebble drift at the last
  // high water, a bank of pale shell gravel, then a trodden mixture.
  float tiling=broad.x+.25*(mid.x-.5);
  float driftAt=2.75+1.25*(broad.y*.5)+.9*(broad.x-.5)+.5*sin(ss.y*.71+2.*broad.x);
  float drift=1.-smoothstep(.45,1.25,abs(inland-driftAt)-.55*mid.x);
  float lowDrift=(1.-smoothstep(.10,.62,abs(inland-driftAt+1.9)-.30*near.x))*smoothstep(.42,.64,strandWave(ss*.38+61.).x);
  float bankFront=smoothstep(driftAt-.2,driftAt+1.1,inland);
  float shellBank=bankFront*mix(1.,smoothstep(.30,.56,broad.x*.55+mid.x*.45),smoothstep(6.,13.,easting));
  float pockets=smoothstep(.50,.72,strandWave(ss*.43+vec2(83.,5.)).x+.22*(near.x-.5));
  shellBank*=1.-.90*pockets*smoothstep(driftAt+.7,driftAt+2.,inland);
  Aggregate bed=strandBed(vec2(0.,0.),ss,.80,mat2(.96,-.28,.28,.96),tiling,gradX,gradY);
  float mixed=smoothstep(.10,.85,.55*smoothstep(.7,2.6,inland)+.75*(mid.x-.35)+.35*smoothstep(7.,15.,easting));
  if(mixed>.01)bed=grade(bed,strandBed(vec2(1.,0.),ss,1.5,mat2(.8,.6,-.6,.8),1.-tiling,gradX,gradY),mixed);
  if(shellBank>.01)bed=grade(bed,strandBed(vec2(0.,1.),ss,1.2,mat2(.6,-.8,.8,.6),tiling,gradX,gradY),shellBank);
  float stones=clamp(max(.88*drift,.92*lowDrift),0.,1.);
  if(stones>.01)bed=grade(bed,strandBed(vec2(1.,1.),ss,1.5,mat2(.28,.96,-.96,.28),1.-tiling,gradX,gradY),stones);

  // 2. Dry wrack in two broken lines, the lower still dark and damp.
  float line=ss.y*.55+2.2*broad.x;
  float weedLow=(1.-smoothstep(.06,.30,abs(inland-driftAt-.75-.45*sin(line)-.35*(near.x-.5))-.20*mid.x))*smoothstep(.45,.62,strandWave(vec2(ss.y*.31,7.)).x);
  float weedHigh=(1.-smoothstep(.05,.34,abs(inland-driftAt-4.6-.9*sin(line*.7+1.))-.28*mid.x))*smoothstep(.50,.66,strandWave(vec2(ss.y*.19,31.)).x);
  float weed=clamp(max(weedLow,.85*weedHigh)*smoothstep(.16,.62,near.x+.9*(bed.height-.2)),0.,1.)*southern;

  // 3. Trampled, wind-worn hummocks of photographs 010 and 120.
  float soft=smoothstep(1.8,4.,easting)*(1.-.45*shellBank)*(1.-.5*stones);
  vec3 dent=strandWave(ss*1.55+.35*mid.yz+vec2(17.,53.)),dent2=strandWave(mat2(.8,.6,-.6,.8)*ss*3.3+9.);
  vec2 hummock=.060*1.55*dent.yz+.016*3.3*(dent2.yz*mat2(.8,.6,-.6,.8));
  float hollow=(1.-dent.x)*.7+(1.-dent2.x)*.3;
  hummock*=soft*(1.-smoothstep(.05,.30,pixel));

  // 4. Water. The line between dry and damp follows the last run-up.
  float capillary=.17+.07*(broad.x-.5)+.05*ragged+.07*washMemory*(1.+campSwash);
  float level=shoreZ+.03*(bed.height-.4);
  float damp=1.-smoothstep(capillary,capillary+.17,level);
  float soaked=1.-smoothstep(capillary-.11,capillary+.03,level);
  float film=receding*(1.-smoothstep(.10,.27,level));
  vec3 strand=bed.tint;
  strand*=(.50+.34*broad.x+.24*mid.x+.14*near.x)*mix(1.,.86,smoothstep(5.,14.,easting));
  strand*=1.-soft*.26*smoothstep(.42,.86,hollow)*(1.-smoothstep(.10,.5,pixel));
  // Salt-white at the wash, browner with soil towards the yard.
  strand*=mix(vec3(.90,.84,.75),vec3(.80,.705,.585),smoothstep(3.,13.,easting+2.*ragged));
  strand=mix(strand,vec3(.060,.043,.022)*(.45+1.5*bed.height+.5*near.x),weed*.93);
  // Water fills the pores: darker, and richer because light crosses the grains twice.
  float luma=dot(strand,vec3(.25,.62,.13));
  vec3 moist=mix(vec3(luma),strand,1.30)*mix(.62,.43,soaked)*vec3(1.05,1.,.88);
  float rained=1.-strandSun;
  float wetness=max(damp,.80*rained);
  strand=mix(strand,moist,wetness);
  if(cameraRange<shadeLimit&&easting<11.){
   vec2 grainUV=(ss-vec2(16.,-112.))/vec2(32.,80.);
   vec2 inside=min(grainUV,1.-grainUV);
   float screen=smoothstep(.0,.01,min(inside.x,inside.y))*(1.-smoothstep(.51*shadeLimit,shadeLimit,cameraRange));
   vec2 imprints=textureLod(rockTide,vec2(fract(2.*grainUV.y),grainUV.x),0.).ba;
   strand*=1.-.60*mix(imprints.x,imprints.y,step(.5,grainUV.y))*screen;
  }
  // The two worn wheel ruts of 153 stay pressed, pale and free of loose shell.
  float wheelX=ss.x-(17.-.31*(ss.y+63.)+1.86*sin(.081*ss.y+.82));
  float wheelMask=smoothstep(31.,45.,-ss.y)*(1.-smoothstep(77.,92.,-ss.y));
  float groove=abs(abs(wheelX+.3*ragged)-.82);
  float pressure=wheelMask*(1.-smoothstep(.09,.34,groove));
  strand*=1.-.13*pressure;
  // Contact of the twin doors, conduit and footings on the south bench.
  vec2 pad=max(vec2(0.),abs(ss-vec2(2.42,-17.26))-vec2(2.19,1.43));
  float seat=length(pad);
  float duct=length(max(vec2(0.),abs(ss-vec2(3.775,-12.99))-vec2(.16,2.85)));
  float foundation=exp(-seat*4.9)*.48+exp(-seat*18.)*.28+.32*exp(-duct*6.);
  strand*=1.-min(.79,foundation);
  // Dry leaf mould and trapped shell under the low foliage.
  float rooting=smoothstep(.15,.85,clamp(turfWeight-.16*belt.y*belt.w,0.,1.)+.5*(near.x-.5)+.4*(bed.height-.4))*(1.-southern*.35);
  vec3 mould=mix(vec3(.085,.072,.042),vec3(.235,.196,.128),mid.x)*(.45+1.3*bed.height);
  strand=mix(strand,mould,rooting*.80*smoothstep(7.,13.,easting));
  diffuseColor.rgb=mix(diffuseColor.rgb,strand,detailAlpha);
  float gloss=mix(.95,.52,damp);
  gloss=mix(gloss,.27+.14*bed.height,soaked);
  gloss=mix(gloss,.11+.12*smoothstep(.45,.9,bed.height),film);
  gloss=mix(gloss,min(gloss,.50+.2*bed.height),rained);
  roughnessFactor=mix(roughnessFactor,mix(gloss,.9,weed*(1.-soaked)),detailAlpha);
  // A standing film smooths the grains it covers.
  wetSlope=(bed.slope*mix(1.18,.62,soaked)*(1.-.62*film)+hummock*1.5)*detailAlpha*(1.-.45*pressure);
 }
 // Contact with the slip boulders has its own mapped footprint.
 vec2 rootUV=(ss+vec2(72.,32.))/vec2(102.4,64.);
 vec2 footprint=texture2D(rockTide,rootUV).rg;
 float shade=footprint.g*smoothstep(-.33,.34,1.5*footprint.r-.55-shoreZ);
 diffuseColor.rgb*=1.-.53*shade;
 // ridge-contact
`

export function installBeachMaterial(mat:T.MeshStandardMaterial,maps:Maps,time:{value:number},contact:T.DataTexture){
 const previous=mat.onBeforeCompile,program=mat.customProgramCacheKey()
 mat.userData.grainShade=contact
 mat.customProgramCacheKey=()=>program+'/coastal-aggregate'
 mat.onBeforeCompile=function(shader,renderer){
  previous.call(this,shader,renderer)
  shader.uniforms.shellColour={value:maps.shellColour}
  shader.uniforms.shellRelief={value:maps.shellRelief}
  shader.uniforms.shadeLimit={value:maps.compact?8:14}
  shader.uniforms.strandTime=time;shader.uniforms.strandSun=maps.shoreDay??{value:1}
  // The last pile and passage imprints are added after this material is
  // installed. Snapshot the finished RG map just before the first draw.
  const source=maps.apron.image.data as Uint8Array,packed=contact.image.data as Uint8Array
  for(let i=0;i<source.length;i+=2){packed[2*i]=source[i];packed[2*i+1]=source[i+1]}
  shader.uniforms.rockTide={value:contact}
  shader.vertexShader='varying vec3 surveyedStrand,driftProfile;attribute vec3 storm;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   surveyedStrand=(modelMatrix*vec4(position,1.)).xyz;driftProfile=storm;`)
  shader.fragmentShader=library+shader.fragmentShader
   .replace('#include <roughnessmap_fragment>',surface)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    vec3 shoreTilt=mat3(viewMatrix)*vec3(wetSlope.x,0.,wetSlope.y);
    normal=normalize(normal+shoreTilt-normal*dot(normal,shoreTilt));`)
 }
 mat.needsUpdate=true
}
