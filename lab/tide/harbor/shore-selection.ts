import * as T from 'three'
import {groundHeight} from './landscape'
import shoreTrace from './landscapeShoreline.json'
import stoneUrl from './shore-selection-kurkar.jpg'
import poresUrl from './shore-selection-kurkar-normal.jpg'
import shingleUrl from './shore-selection-shingle.jpg'
import bedUrl from './shore-selection-bed.jpg'
import rippleUrl from './shore-selection-ripple.png'
import bankUrl from './shore-selection-bank.png'
import rockFaceUrl from './shore-selection-rock-face.png'

export const boulderRegion={x:25,z:-79,width:30,depth:29}

export async function selectedCoastMaps(loader:T.TextureLoader){
 const [rockSurface,rockNormal,beachGrains,gravelBed,fieldRipple,rockBank,face022]=await Promise.all(
  [stoneUrl,poresUrl,shingleUrl,bedUrl,rippleUrl,bankUrl,rockFaceUrl].map(url=>loader.loadAsync(url)))
 face022.flipY=false;face022.anisotropy=8
 for(const tex of [rockSurface,beachGrains,gravelBed,face022])tex.colorSpace=T.SRGBColorSpace
 for(const tex of [rockSurface,rockNormal,beachGrains,gravelBed,fieldRipple]){
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=8
 }
 rockBank.flipY=false
 return {rockSurface,rockNormal,beachGrains,gravelBed,fieldRipple,rockBank,face022}
}

type CoastMaps=Awaited<ReturnType<typeof selectedCoastMaps>>

/** The DEM is in map metres; the shore and the wave field live in scene metres. */
export function installStrandSurface(terrain:T.Group,maps:CoastMaps&{apron:T.DataTexture},time:{value:number}){
 terrain.traverse(node=>{
  if(!(node instanceof T.Mesh)||!node.geometry.getAttribute('bank'))return
  const mat=node.material as T.MeshStandardMaterial
  const previous=mat.onBeforeCompile,program=mat.customProgramCacheKey()
  mat.customProgramCacheKey=()=>program+'/native-shell-strand'
  mat.onBeforeCompile=function(shader,renderer){
   previous.call(this,shader,renderer)
   shader.uniforms.strandSand={value:maps.beachGrains}
   shader.uniforms.strandTime=time
   shader.uniforms.rockTide={value:maps.apron}
   shader.vertexShader='varying vec3 surveyedStrand;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    surveyedStrand=(modelMatrix*vec4(position,1.)).xyz;`)
   shader.fragmentShader='varying vec3 surveyedStrand;uniform sampler2D strandSand,rockTide;uniform float strandTime;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    vec2 ss=surveyedStrand.xz;
    float variation=texture2D(strandSand,ss*.052).r;
    float width=beachEdge.y*(1.-smoothstep(7.,18.,beachEdge.x))*
      smoothstep(-2.5,-.23,beachEdge.x)*(1.-smoothstep(1.0,1.77,surveyedStrand.y));
    vec3 nativeSand=texture2D(strandSand,ss*mat2(.91,-.414,.414,.91)*.65+vec2(.24,.39)).rgb;
    vec3 otherGrains=texture2D(strandSand,ss.yx*.34+vec2(.57,.11)).rgb;
    float waterMark=.13+variation*.17+.037*sin(ss.y*.81+sin(ss.x*.44))+
      .026*sin(strandTime*.82+ss.y*.33);
    float damp=1.-smoothstep(waterMark-.08,waterMark+.22,surveyedStrand.y);
    vec3 beachColor=mix(nativeSand,otherGrains,.22)*(.88+.29*variation);
    beachColor*=mix(vec3(.97,.95,.92),vec3(.54,.57,.57),damp);
    diffuseColor.rgb=mix(diffuseColor.rgb,beachColor,width*.86);
    roughnessFactor=mix(roughnessFactor,mix(.91,.43,damp),width);
    // Drift line of oxidised shell, wrack and sand. The same vertex field
    // raises the beach crest, changes the substrate and places loose stones.
    float looseEdge=1.-smoothstep(16.,28.,beachEdge.x);
    float coastBand=looseEdge*smoothstep(23.,42.,-ss.y);
    vec2 shellUV=mat2(.78,.626,-.626,.78)*ss;
    vec3 coarse=texture2D(groundGrain,shellUV*vec2(.24,.51)+nativeSand.rg*.04).rgb;
    float line=clamp(belt.z*(.73+coarse.r*1.7)+.54*(variation-.34),0.,1.);
    float runnel=smoothstep(.28,.76,line+.20*(coarse.g-.13));
    vec3 sandLayer=mix(nativeSand*.63,otherGrains*.63,.25);
    vec3 ironSand=mix(vec3(.19,.13,.085),vec3(.39,.31,.20),coarse.r)*(.54+nativeSand.g);
    vec3 shellTone=mix(sandLayer,ironSand,.76*runnel);
    float seaweed=smoothstep(.54,.88,line)*smoothstep(.095,.31,coarse.g)*smoothstep(.12,.22,coarse.r);
    shellTone=mix(shellTone,coarse*vec3(.66,.59,.45),seaweed);
    shellTone*=mix(vec3(1.),vec3(.39,.42,.42),damp);
    diffuseColor.rgb=mix(diffuseColor.rgb,shellTone,coastBand*(.46+.45*runnel));
    // Small shell fragments, viewed obliquely in 162. Vary the scale
    // across deposits and retain the sharp side of the photographed grain.
    vec3 calcium=texture2D(strandSand,shellUV*.31+coarse.rg*.081).rgb;
    float flecked=clamp((calcium.g-.33)*2.94+.95,.16,1.86);
    float brokenShell=clamp((nativeSand.g-.37)*1.7+.98,.43,1.73);
    float dryRun=coastBand*(.19+.31*runnel)+smoothstep(22.,39.,-ss.y)*(1.-turfWeight)*.14;
    diffuseColor.rgb*=mix(1.,flecked*brokenShell,min(.62,dryRun));
    diffuseColor.rgb*=1.-.33*damp*coastBand;
    // The slip has its own crescent of gravel offset from the southern
    // shoreline. Wetting remains tied to height there, including at low tide.
    float northApron=(1.-smoothstep(26.,31.,ss.y))*smoothstep(12.,17.,ss.y)
      *smoothstep(-67.,-57.,ss.x)*(1.-smoothstep(-3.,2.,ss.x));
    float sprayTop=.31+.19*variation+.047*sin(ss.x*3.18+ss.y*1.72);
    float dampSkirt=northApron*(1.-smoothstep(.02,sprayTop,surveyedStrand.y));
    vec2 rootUV=(ss+vec2(72.,32.))/vec2(102.4,64.);
    vec2 footprint=texture2D(rockTide,rootUV).rg;
    float shade=footprint.g*smoothstep(-.33,.34,1.5*footprint.r-.55-surveyedStrand.y);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.46,.49,.45),dampSkirt)*(1.-.53*shade);
    roughnessFactor=mix(roughnessFactor,.42,dampSkirt);`)
  }
  mat.needsUpdate=true
 })
 terrain.add(strandFragments(maps))
}

function strandFragments(maps:CoastMaps){
 const root=new T.Group()
 let state=70021
 const rand=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296
 const positions:T.Matrix4[]=[],shades:T.Color[]=[]
 const angle=T.MathUtils.degToRad(38),cs=Math.cos(angle),sn=Math.sin(angle)
 for(let site=0;site<1420;site++){
  const z=-131+rand()*207,idx=(z+132)*2,k=Math.floor(idx)
  const edge=T.MathUtils.lerp(shoreTrace[k],shoreTrace[k+1],idx-k)
  const x=edge-.32-rand()**1.55*13
  // Loose shingle gathered in patches beyond the beach, along the yard fence.
  const apron=site>=770
  const cx=apron?-29+rand()*45:x,cz=apron?-28-rand()**1.4*24:z
  if(Math.hypot(cx,cz)<28)continue
  const pale=rand(),count=1+Math.floor(rand()**2*11)
  for(let i=0;i<count;i++){
   const xx=cx+(rand()-.5)*1.13,zz=cz+(rand()-.5)*.76,X=xx*cs-zz*sn+9,Z=xx*sn+zz*cs+6
   const floor=groundHeight(X,Z)
   if(floor<.025||floor>1.56)continue
   const size=.015+(apron?.063:.075)*rand()**2.2
   const q=new T.Quaternion().setFromEuler(new T.Euler(rand()*.57-.31,rand()*6.283,rand()*.52-.26))
   positions.push(new T.Matrix4().compose(new T.Vector3(X,floor+(apron?-.003:.005),Z),q,
    new T.Vector3(size,size*(.23+.29*rand()),size*(.40+.43*rand()))))
   shades.push(new T.Color(0x948b75).lerp(new T.Color(0xe0d3b1),.17+.77*(.55*pale+.45*rand())).multiplyScalar(floor<.26?.64:apron?.53:.91))
  }
 }
 // Low, irregular deposits in photographs 010, 070, 140 and 162. The
 // largest cobbles sit below ankle height, outside the service path.
 for(let i=0;i<116;i++){
  const z=-39-rand()*94,k=(z+132)*2|0,edge=shoreTrace[k]
  const run=rand()<.69?2.1+rand()*5.8:rand()**2*1.5
  const length=.4+rand()**2*3.9,cluster=rand()
  for(let j=0;j<7+cluster*17;j++){
   const zz=z+(rand()-.5)*length,xx=edge-run+(rand()-.5)*1.41
   const X=9+xx*cs-zz*sn,Z=6+xx*sn+zz*cs,floor=groundHeight(X,Z)
   if(floor<-.03||floor>1.21)continue
   const size=.021+.22*rand()**4
   const rot=new T.Quaternion().setFromEuler(new T.Euler(rand()*.48-.24,rand()*6.28,rand()*.44-.22))
   positions.push(new T.Matrix4().compose(new T.Vector3(X,floor-size*.024,Z),rot,new T.Vector3(size,size*(.21+.23*rand()),size*(.47+.42*rand()))))
   shades.push(new T.Color(0x675a49).lerp(new T.Color(0xcfc3ac),rand()**1.6).multiplyScalar(floor<.22?.55:.86))
  }
 }
 const geom=new T.IcosahedronGeometry(1,1),p=geom.getAttribute('position')
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  p.setXYZ(i,x+.16*z*z,y+.26*z*z-.14*x,z*(1.+.13*x))
 }
 geom.computeVertexNormals()
 // Softened fracture normals and stone grain carry down to the nearest
 // shell. Sample scales remain in metres across all instance sizes.
 const normals=geom.getAttribute('normal'),v=new T.Vector3(),radial=new T.Vector3()
 for(let i=0;i<p.count;i++){
  v.fromBufferAttribute(normals,i).lerp(radial.fromBufferAttribute(p,i).normalize(),.72).normalize()
  normals.setXYZ(i,v.x,v.y,v.z)
 }
 const mat=new T.MeshStandardMaterial({roughness:.82,map:maps.rockSurface})
 mat.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 shellPos;varying float contactLight;\n'+s.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
   shellPos=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
   contactLight=smoothstep(-.34,.64,position.y);
   vMapUv=shellPos.xz*4.12+shellPos.y*vec2(1.4,2.1);`)
  s.fragmentShader='varying vec3 shellPos;varying float contactLight;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   diffuseColor.rgb*=vec3(1.79,1.95,2.16)*(.52+.62*contactLight);`)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=mix(.42,.83,smoothstep(.0,.25,shellPos.y));`)
 }
 const bed=new T.InstancedMesh(geom,mat,positions.length)
 positions.forEach((m,i)=>{bed.setMatrixAt(i,m);bed.setColorAt(i,shades[i])})
 bed.receiveShadow=true;root.add(bed);return root
}
