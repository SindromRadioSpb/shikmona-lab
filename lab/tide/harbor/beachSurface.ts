import * as T from 'three'
import {contactCoordinates} from './beachSwash'
import albedoURL from './beach-colour.webp'
import reliefURL from './beach-relief.jpg'
import compactAlbedoURL from './beach-colour-small.webp'
import compactReliefURL from './beach-relief-small.jpg'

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
type Maps=Awaited<ReturnType<typeof beachScans>>&{apron:T.DataTexture}

// All coordinates are metric, fixed to the shore frame. textureGrad receives
// the continuous derivatives, not the jump from fract at a repeat boundary.
const library=`
 ${contactCoordinates}
 varying vec3 surveyedStrand;varying vec3 driftProfile;
 uniform sampler2D shellColour,shellRelief,rockTide;
 uniform float strandTime,shadeLimit;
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
 float strandWidth=max(beachEdge.y,campSwash)*(1.-smoothstep(9.,20.,easting))*smoothstep(-3.,-.18,easting);
 float leeBeach=smoothstep(10.,13.,-ss.y)*(1.-smoothstep(22.,30.,-ss.y))*smoothstep(-10.,-4.,ss.x);
 float shoreZone=max(max(southern,northApron),max(leeBeach,strandWidth));
 float detailAlpha=shoreZone*(1.-smoothstep(41.,123.,cameraRange));
 vec2 wetSlope=vec2(0.);
 vec2 gradX=dFdx(ss),gradY=dFdy(ss);
 if(detailAlpha>.001){
  float vein=clamp(groundPatch*3.32+shingle.g*1.74,.04,.96);
  float mineral=clamp(driftProfile.z+.73*(vein-.52)+.38*(leaves.g-.11),0.,1.);
  float gravelArm=clamp(driftProfile.y+1.3*(shingle.r-.11)+.71*(pebbles.r-.14),0.,1.);
  float shellRidge=max(belt.z,gravelArm*.86);
  float wrack=smoothstep(.13,.84,driftProfile.x+.86*(leaves.r-.12)+.47*(vein-.40));
  // The saturated gravel trails the water front for part of a cycle.
  float swash=swashPhase(ss,strandTime,-easting);
  float washMemory=swashPack(ss,strandTime)*shorePulse(swash-1.12);
  float moistureCut=.217+.091*vein+.065*washMemory;
  // The southern strand is lower and wider. Let the preceding swash
  // leave wet scallops below the wrack line, then drain into the gravel.
  float receding=campSwash*shorePulse(swash-.86)*swashPack(ss,strandTime);
  moistureCut+=campSwash*(.056+.067*(mineral-.41))+.062*receding;
  float damp=1.-smoothstep(moistureCut-.069,moistureCut+.20,shoreZ+.23*(leaves.g-.14));
  float wetSand=(1.-smoothstep(.22,.78,shoreZ+.23*vein))*max(strandWidth,northApron);
  float coarseMask=smoothstep(.13,.74,shellRidge+.67*(vein-.45)+.51*(pebbles.r-.12));
  float shellBed=(1.-smoothstep(7.,24.,easting+4.*vein-4.*mineral))*max(strandWidth,northApron);
  // The loose upper bench in 162 is a broken ribbon, above the damp
  // strip. Its pale crown and its darker, seaward trough have different
  // widths. Edge distance comes from the traced strand, not world X.
  float alongBerm=ss.y+60.;
  float crestAt=5.14+.58*sin(alongBerm*.22-.5)+.21*sin(alongBerm*.66+1.);
  float halfWidth=1.86+.28*sin(alongBerm*.44+.31)+.19*sin(alongBerm*.15+2.);
  float transverse=(easting-crestAt)/halfWidth;
  float ragged=.35*(vein-.49)+.84*(pebbles.r-.11)+.65*(shingle.g-.11);
  float reach=smoothstep(26.,45.,-ss.y)*(1.-smoothstep(97.,128.,-ss.y));
  float bank162=reach*(1.-smoothstep(.61,1.17,abs(transverse)+ragged));
  reach=max(reach,campSwash);
  float track=belt.y*belt.w;
  float crust=smoothstep(.07,.88,shellBed+.37*vein-.52*track+.08);
  // Independent scans for limestone dust, mixed shell, coarse storm deposits
  // and compact damp sand. Height-aware blending keeps individual edges sharp.
  Aggregate dust=sediment(ss,vec2(1.,0.),mat2(.8,.6,-.6,.8),2.43,gradX,gradY);
  Aggregate grit=sediment(ss+vec2(1.2,.3),vec2(0.,1.),mat2(.96,-.28,.28,.96),2.83,gradX,gradY);
  Aggregate groundLayer=grade(dust,grit,clamp(crust*.79+.18+coarseMask*.08,0.,1.));
  if(coarseMask>.003){
   Aggregate chips=sediment(ss,vec2(1.,1.),mat2(.28,.96,-.96,.28),2.14,gradX,gradY);
   groundLayer=grade(groundLayer,chips,coarseMask*.89);
  }
  float stains=clamp(wetSand*.92+.18*vein+.17*track+.43*wrack+.21*(1.-mineral),0.,1.);
  Aggregate wash=sediment(ss,vec2(0.,0.),mat2(.6,-.8,.8,.6),3.73,gradX,gradY);
  groundLayer=grade(groundLayer,wash,stains);
  // Fine shingle in the swash zone (143). Dark sand shows through in
  // scallops below the shell bank. Keep this band tied to the surveyed
  // coast, independent of the material animation and camera position.
  float drift=easting+.26*sin(ss.y*1.27+1.9*mineral)+.37*ragged;
  float lower=reach*smoothstep(-.6,.30,drift)*(1.-smoothstep(1.85,3.67,drift));
  float scatter=smoothstep(.05,.78,.38*mineral+.54*vein+.73*ragged+.11*sin(drift*6.4));
  float shingle143=lower*(.29+.66*scatter);
  float southernPockets=campSwash*smoothstep(.29,.69,scatter+.25*ragged)*
   smoothstep(.13,.36,shoreZ)*(1.-smoothstep(.58,.94,shoreZ));
  shingle143=max(shingle143,.76*southernPockets);
  float cover=max(bank162,shingle143);
  if(cover>.002){
   // Crossing two non-aligned scales of the same measured clasts avoids
   // regular repeats. Height selects whole stones instead of colour ghosts.
   Aggregate mixed=sediment(ss,vec2(1.,1.),mat2(.8,-.6,.6,.8),2.67,gradX,gradY);
   Aggregate broken=sediment(ss+vec2(.17,.32),vec2(1.,1.),mat2(.60,.8,-.8,.60),1.77,gradX,gradY);
   float patchiness=smoothstep(.16,.82,mineral+.52*(vein-.35));
   Aggregate bank=grade(mixed,broken,smoothstep(.21,.76,patchiness+.82*(broken.height-mixed.height)));
   float chips=clamp(cover+(bank.height-.56)*2.4*cover*(1.-cover),0.,1.);
   // A few pale shells sit on dark grit even in the lee of the drift.
   groundLayer=grade(groundLayer,bank,chips);
  }
  float groundShade=clamp(.58+.38*mineral+.43*vein+1.13*(grass.g-.11)+.72*(shingle.g-.12),.45,1.33);
  // Worn hollows collect darker, iron-stained grit. The high lip of
  // each deposit is bleached and porous under the same sun.
  float gritShelter=clamp(.88+.67*(groundLayer.height-.42),.44,1.25);
  vec3 gravelTint=groundLayer.tint*groundShade*gritShelter;
  gravelTint*=mix(vec3(1.),vec3(1.42,1.39,1.26),coarseMask*(1.-.84*bank162));
  float leeEdge=(1.-smoothstep(.12,.59,abs(transverse+.56+.38*ragged)))*bank162;
  float gritPocket=clamp(.34+.90*groundLayer.height+.36*(vein-.39),.18,1.14);
  gravelTint*=mix(vec3(1.),vec3(.87,.78,.69)*gritPocket,bank162);
  gravelTint*=1.-leeEdge*.42;
  gravelTint*=mix(vec3(1.),vec3(.37,.27,.21),wrack);
  gravelTint*=mix(vec3(.78,.69,.60),vec3(1.08,1.09,1.11),mineral);
  // Dark capillary seams between the grains, with wet highlights on
  // their exposed shoulders. Backwash drains out of the hollows last.
  float recess=1.-smoothstep(.21,.65,groundLayer.height+.15*ragged);
  float film=lower*smoothstep(.07,.75,damp+.24*recess)*(.55+.45*washMemory);
  gravelTint*=mix(vec3(1.),vec3(.32,.36,.36),damp);
  gravelTint*=mix(vec3(1.),vec3(1.27,1.29,1.34)*(.97-.48*recess),shingle143);
  gravelTint*=1.-.37*film*recess;
  float draining=receding*(1.-smoothstep(.14,.34,shoreZ+.056*ragged));
  gravelTint*=1.-draining*(.24+.30*recess);
  if(cameraRange<shadeLimit&&easting<11.){
   vec2 grainUV=(ss-vec2(16.,-112.))/vec2(32.,80.);
   vec2 inside=min(grainUV,1.-grainUV);
   float screen=smoothstep(.0,.01,min(inside.x,inside.y))*(1.-smoothstep(.51*shadeLimit,shadeLimit,cameraRange));
   vec2 imprints=textureLod(rockTide,vec2(fract(2.*grainUV.y),grainUV.x),0.).ba;
   gravelTint*=1.-.66*mix(imprints.x,imprints.y,step(.5,grainUV.y))*screen;
  }
  gravelTint*=mix(vec3(1.),vec3(1.39,1.29,1.17),track*.73);
  // Pressure has scoured off the loose upper grains in the two shallow
  // ruts. Long wind ribs survive along the drier shoulders in 153.
  float wheelX=ss.x-(17.-.31*(ss.y+63.)+1.86*sin(.081*ss.y+.82));
  float wheelMask=smoothstep(31.,45.,-ss.y)*(1.-smoothstep(77.,92.,-ss.y));
  float groove=abs(abs(wheelX+.17*(vein-.42)+.083*(pebbles.g-.11))-.82);
  float pressure=wheelMask*(1.-smoothstep(.069,.28,groove));
  float polished=wheelMask*(1.-smoothstep(1.03,1.95,abs(wheelX+.37*(mineral-.55))));
  float scour=ss.y+.24*ss.x+.32*sin(.76*ss.x+ss.y*.16);
  float crossRibs=sin(41.*scour+2.*vein)*(1.-smoothstep(.015,.11,fwidth(scour)));
  gravelTint*=1.+polished*(.20+.43*(mineral-.5))-pressure*(.32+.16*crossRibs+.37*(vein-.43));
  // Contact of the twin doors, conduit and footings on the south bench.
  vec2 pad=max(vec2(0.),abs(ss-vec2(2.42,-17.26))-vec2(2.19,1.43));
  float seat=length(pad);
  float duct=length(max(vec2(0.),abs(ss-vec2(3.775,-12.99))-vec2(.16,2.85)));
  float foundation=exp(-seat*4.9)*.48+exp(-seat*18.)*.28+.32*exp(-duct*6.);
  gravelTint*=1.-min(.79,foundation);
  float mulch=clamp(turfWeight-.16*track,0.,1.)*(1.-polished);
  vec3 understoryTint=diffuseColor.rgb*clamp(.61+1.47*groundLayer.tint,.62,1.69);
  vec3 leafMould=mix(vec3(.057,.063,.025),vec3(.163,.139,.070),mineral);
  leafMould*=clamp(.39+3.86*pebbles.r+1.5*leaves.g,.42,1.59);
  // A jagged edge of dry litter and small stones under the low foliage.
  // The worn centre is retained. Use wind-swept shingle at a smaller
  // scale here, preserving the distinct wet profile below the bank.
  float sheltered=smoothstep(8.,18.,easting)*(1.-smoothstep(22.,53.,cameraRange));
  float brokenEdge=clamp(mulch+.59*(shingle.r-.13)+.76*(pebbles.g-.16),0.,1.);
  float rooting=mix(mulch,smoothstep(.11,.86,brokenEdge),sheltered*.74);
  float seedDust=clamp(3.35*pebbles.r+1.28*shingle.g+.21*mineral,.0,1.);
  vec3 warmBed=mix(vec3(.047,.056,.019),vec3(.24,.176,.095),seedDust);
  leafMould=mix(leafMould,warmBed,sheltered*.63);
  gravelTint=mix(gravelTint,mix(understoryTint,leafMould,.68),rooting*.96);
  float cobbleEdge=1.-smoothstep(.18,.72,abs(track-.51));
  float pockets=smoothstep(.62,.92,seedDust+.18*groundLayer.height);
  gravelTint=mix(gravelTint,grit.tint*vec3(.73,.63,.49),sheltered*cobbleEdge*pockets*.44);
  gravelTint*=mix(1.,clamp(.63+1.71*pebbles.g+.66*grit.height,.53,1.49),sheltered*.81);
  // At a bird's eye height a single texel of the 3.7 m swash scan
  // covers several millimetres. Resolve individual grains with two
  // finer cuts from the same atlas. Both have zero-mean modulation so
  // the existing wet/dry colour and slope transition remain continuous.
  float closeSand=reach*(1.-smoothstep(2.2,4.7,easting))*(1.-smoothstep(2.,5.4,cameraRange));
  float pixelArea=abs(gradX.x*gradY.y-gradX.y*gradY.x);
  closeSand*=1.-smoothstep(.000004,.000080,pixelArea);
  if(closeSand>.002){
   vec2 cut=ss+.014*vec2(mineral-.5,vein-.5);
   Aggregate sand=sediment(cut,vec2(0.,1.),mat2(.6,.8,-.8,.6),.81,gradX,gradY);
   Aggregate fines=sediment(ss,vec2(1.,0.),mat2(.96,-.28,.28,.96),.292,gradX,gradY);
   float pits=.7*(sand.height-.495)+.3*(fines.height-.5);
   vec3 flecks=2.05*(sand.tint-vec3(.385,.315,.241))+1.68*(fines.tint-vec3(.396,.315,.223));
   gravelTint*=1.+closeSand*clamp(flecks+1.18*pits,vec3(-.58),vec3(1.16));
   groundLayer.slope=mix(groundLayer.slope,.68*groundLayer.slope+.87*sand.slope+.56*fines.slope,closeSand);
   groundLayer.height=clamp(groundLayer.height+.24*closeSand*pits,0.,1.);
  }
  diffuseColor.rgb=mix(diffuseColor.rgb,gravelTint,detailAlpha*.97);
  float puddle=smoothstep(.3,.73,damp)*(.70+.30*(1.-groundLayer.height));
  float sheen=(1.-smoothstep(.17,.42,shoreZ))*(.32+.68*washMemory);
  float gloss=mix(.94,.44,puddle)-.14*pressure+.06*(groundLayer.height-.5)-.115*sheen;
  gloss=mix(gloss,.23+.17*(1.-recess),film);
  gloss=mix(gloss,.22+.12*(1.-recess),draining);
  roughnessFactor=mix(roughnessFactor,min(roughnessFactor,gloss),detailAlpha);
  wetSlope=groundLayer.slope*detailAlpha*mix(1.37+.28*bank162,.68+.43*shingle143,damp)*(1.-.25*mulch-.31*pressure);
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
  shader.uniforms.strandTime=time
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
