import * as T from 'three'
import scanUrl from './paving-scans.jpg'
import depthUrl from './paving-depth.jpg'
import soilUrl from './paving-loam.jpg'
import fieldUrl from './paving-catchment.jpg'

// Absolute site coordinates are shared with the drainage bake and Blender.
// Alpha, depth and colour deliberately use different units. The scan packing
// is documented in scripts/world-paving.py.
export async function pavementMaps(){
 const [scans,relief,soil,field]=await Promise.all([scanUrl,depthUrl,soilUrl,fieldUrl].map(u=>new T.TextureLoader().loadAsync(u)))
 for(const map of [scans,relief,soil]){
  map.anisotropy=6;map.wrapS=map.wrapT=T.RepeatWrapping
 }
 const compact=matchMedia('(pointer: coarse)').matches||innerWidth<650
 if(compact){
  for(const tex of [scans,relief,soil,field]){
   const canvas=document.createElement('canvas')
   canvas.width=tex.image.width*.625;canvas.height=tex.image.height*.625
   const ctx=canvas.getContext('2d')
   if(!ctx)continue
   ctx.imageSmoothingQuality='high';ctx.drawImage(tex.image,0,0,canvas.width,canvas.height)
   ;(tex as T.Texture).image=canvas;tex.anisotropy=3
  }
 }
 field.flipY=false;field.anisotropy=4
 soil.colorSpace=T.SRGBColorSpace
 return {scans,relief,soil,field}
}
export type GroundScans=Awaited<ReturnType<typeof pavementMaps>>
const fieldUV=`vec2 drainageUV(vec2 p){return (p+vec2(84.,20.))*vec2(24./1536.,24./1024.);}`

export function finishPaving(material:T.MeshStandardMaterial,label:string,maps:GroundScans){
 const kind=/Washed aggregate/.test(label)?'step':/IOLR \/ yard/.test(label)?'deck':
  /Yard · asphalt/.test(label)?'parking':/Yard · paving/.test(label)?'service':
  /Root bed|Yard · soil/.test(label)?'soil':/Terracotta inlay/.test(label)?'inlay':null
 if(!kind)return
 const prev=material.onBeforeCompile,key=material.customProgramCacheKey()
 const asphalt=kind==='parking'||kind==='service'
 const soil=kind==='soil'
 const deck=kind==='deck',step=kind==='step'
 material.customProgramCacheKey=()=>key+'/yard-aggregate-'+kind
 Object.assign(material.userData,{soilFilm:maps.soil,voids:maps.relief,stones:maps.scans,runoff:maps.field})
 material.onBeforeCompile=function(s,r){
  prev.call(this,s,r)
  Object.assign(s.uniforms,{yardField:{value:maps.field},soilFilm:{value:maps.soil},surfaceRelief:{value:maps.relief},aggregateScan:{value:maps.scans}})
  s.fragmentShader=`uniform sampler2D yardField,soilFilm,surfaceRelief,aggregateScan;
   ${fieldUV}

  `+s.fragmentShader.replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   {
    vec3 pGround=cameraPosition-vViewPosition*mat3(viewMatrix);
    vec3 nGround=normalize(cross(dFdx(pGround),dFdy(pGround)));
    vec2 U=abs(nGround.y)>.62?pGround.xz:vec2(abs(nGround.x)>.58?pGround.z:pGround.x,pGround.y);
    vec2 coordYard=drainageUV(pGround.xz);
    vec3 field=texture2D(yardField,coordYard).rgb;
    float soilCarry=field.b;
    vec3 loam=texture2D(soilFilm,U/1.31).rgb;
    vec2 A=U*mat2(.958,.286,-.286,.958)/${asphalt?'3.95':'2.03'};
    vec2 B=U*mat2(.576,-.817,.817,.576)/${asphalt?'2.83':'1.37'}+vec2(.23,.56);
    vec3 a=texture2D(aggregateScan,A).rgb,b=texture2D(aggregateScan,B).rgb;
    vec3 heights=texture2D(surfaceRelief,A).rgb;
    float blendAggregate=smoothstep(.25,.72,texture2D(aggregateScan,U*.079).r*.52+field.g*.48);
    float hh=0.;

    float fineGrain=1.-smoothstep(.035,.21,length(fwidth(U)));
    float blemish=clamp(field.r*1.63,.34,1.29);
    float wetLayer=rainFilm*smoothstep(.26,.77,field.g+heights.b*.34-.17);
    ${soil?`
    vec3 grains=texture2D(soilFilm,U.yx*.31+vec2(.19,.37)).rgb;
    diffuseColor.rgb=mix(loam,grains,.16)*(.47+.37*field.g);
    roughnessFactor=.88-.27*wetLayer;
    hh=loam.r*.026;
    `:asphalt?`
    // The blue channel is the fractured aggregate, formerly used only
    // as a binary crack stencil. Two offsets separate the chip from the
    // wider pattern of compressed wheel tracks.
    vec3 materialA=texture2D(aggregateScan,mat2(.91,.414,-.414,.91)*U*.642+field.rg*.018).rgb;
    vec3 materialB=texture2D(aggregateScan,mat2(.645,.764,-.764,.645)*U*1.18+vec2(.31,.64)).rgb;
    float grit=mix(materialA.b,materialB.b,.23+.39*blendAggregate);
    float fissure=1.-smoothstep(.026,.284,b.b+.06*(grit-.5));
    float filled=smoothstep(.23,.65,.55*field.g+.36*field.b+.33*blendAggregate);
    float scars=fissure*filled;
    float coarse=mix(a.g,b.g,blendAggregate);
    float surface=mix(.5,grit,fineGrain);
    float stone=smoothstep(.55,.77,surface+.19*(heights.b-.50));
    float scuff=smoothstep(.64,.91,a.r+.14*materialB.g);
    float binder=.64+coarse*.73+.35*(heights.b-.5);
    ${kind==='parking'?`
     vec2 lip=vec2(min(abs(U.x+54.20),abs(U.x+71.50)),abs(U.y+11.18))-vec2(.376,.254);
     float dx=max(lip.x,lip.y);
     if(nGround.y>.89&&dx<.0)discard;
     float seat=1.-smoothstep(.0,.022,dx+.034*(heights.r-.51));
     binder*=1.-.67*seat;
    `:''}
    vec3 road=vec3(${kind==='parking'?'.169,.153,.134':'.121,.114,.109'})*binder;
    road*=max(.27,1.+(surface-.5)*2.12-.68*scars);
    road+=stone*vec3(.075,.066,.056)+scuff*vec3(.035,.034,.03);
    road*=blemish*(.89+.22*field.g);
    road=mix(road,loam*1.48,clamp(soilCarry*(.66+.48*materialA.g),0.,.81));
    diffuseColor.rgb=road*mix(1.,.60,wetLayer);
    roughnessFactor=clamp(.82+.21*(heights.b-.5)+.13*(coarse-.5)-rainFilm*.24-wetLayer*.36-.095*stone,.126,.99);
    hh=.0056*(heights.g-.46)+.0037*(surface-.50)-.0038*scars;
    `:deck?`
    vec2 deckEdge=abs(fract(U/vec2(3.5,3.1)+.17)-.5);
    float jointDistance=.5-max(deckEdge.x,deckEdge.y);
    float mortar=1.-smoothstep(.0008,.0047+min(.013,fwidth(jointDistance)),jointDistance);
    float salt=smoothstep(.45,.91,field.g+.28*(a.r-.5));
    float spill=clamp(.89*soilCarry+.26*salt,0.,.91);
    vec3 cement=vec3(.267,.241,.216)*max(.31,.85+.16*blendAggregate+1.28*(a.r-.5)+.56*(b.g-.5));
    cement*=blemish*(1.-.43*mortar);
    cement=mix(cement,loam*1.05,spill);
    float pit=1.-smoothstep(.59,.93,length(U-vec2(-29.6,-12.6)));
    diffuseColor.rgb=mix(cement,diffuseColor.rgb,pit)*mix(1.,.73,wetLayer);
    roughnessFactor=clamp(.81+.22*(heights.r-.5)-rainFilm*.23-wetLayer*.41,.11,.92);
    hh=.007*heights.r+.0024*b.r-.004*mortar;
    `:`
    float grit=mix(a.r,b.r,.18+.32*blendAggregate);
    float tails=smoothstep(.09,.29,soilCarry)*smoothstep(.32,.68,b.b);
    vec3 grainTint=mix(vec3(.86,.82,.75),vec3(1.16,1.18,1.18),grit);
    diffuseColor.rgb*=grainTint*max(.15,1.+(grit-.5)*${step?'1.49':'.88'})*(.42+.64*blemish);
    diffuseColor.rgb=mix(diffuseColor.rgb,loam*.84,clamp(.36*soilCarry+.17*tails,0.,.54));
    diffuseColor.rgb*=1.-.24*wetLayer;
    roughnessFactor=clamp(.82+.24*(heights.r-.5)-rainFilm*.19-wetLayer*.42,.14,.97);
    hh=.0064*heights.r+.0022*b.r;
    `}
    // Metric surface-gradient perturbation. The antialiasing footprint
    // controls distant shimmer and also covers the planar mirror.
    vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);
    vec3 rx=cross(sy,normal),ry=cross(normal,sx);
    float detYard=dot(sx,rx);
    vec3 grad=sign(detYard)*(dFdx(hh)*rx+dFdy(hh)*ry);
    normal=normalize(max(abs(detYard),1e-8)*normal-grad*fineGrain*(1.-.59*wetLayer));
   }`)
 }
}
