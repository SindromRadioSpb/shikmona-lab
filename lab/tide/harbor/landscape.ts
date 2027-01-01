import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import data from './geography.json'
import plants from './landscapePlants.json'
import {insideFence} from './telCut'
import {telGrade,isPromenade} from './telPath'
import {rails,railCut,nearRail} from './railProfile'
import {cycleGrade,cycleStreetOverlap,nearCycle} from './cycleProfile'
import {carmelHeight} from './carmelHeight'
import {RidgeContact} from './ridgeContact'
import {RidgePlants} from './ridgePlants'
import {carmelGroves,exclusion,escarpments,ledgeRock} from './landscapeCarmel'
import {inField} from './coastField'
import {beachRelief,habitat,coastalBelt,wheelLine} from './landscapeHabitat'
import {tileFaces,triangleSurface} from './beachMesh'
import {groveStudies,districtGroves} from './distantGroves'
import {districtMaterial,districtRaster,roadGrade,roadCells} from './distantTerrain'
import {fieldProjection} from './landscapeProjection'
import {neighborhoods,loadHomeFinish} from './landscapeHomes'
import gritImage from './coast_sand_rocks_02-diff.jpg'
import terrainImage from './landscapeGround.jpg'
import courtImage from './landscapeCourt.webp'
import understoryImage from './landscapeUnderstory.jpg'

import strandImage from './landscapeStrand.webp'
import shoreTrace from './landscapeShoreline.json'
import northCoast from './yardSurveyShore.json'
import northCoastImage from './yardSurveyShore.webp'
import plantImage from './ridgeFoliage.png'
import coastalTreeUrl from './coastalTree.glb?url'
import specimenUrl from './landscapeTree.glb?url'

const mix=T.MathUtils.lerp
const rotation=T.MathUtils.degToRad(-38),cs=Math.cos(rotation),sn=Math.sin(rotation)
function strand(x:number,z:number){
 const px=(x-9)*cs-(z-6)*sn,pz=(x-9)*sn+(z-6)*cs
 const index=T.MathUtils.clamp((pz+132)*2,0,shoreTrace.length-1.001),i=Math.floor(index)
 const measured=mix(shoreTrace[i],shoreTrace[i+1],index-i)
 const confidence=T.MathUtils.smoothstep(pz,-148,-125)*(1-T.MathUtils.smoothstep(pz,83,103))
 // The trace stops at -132 m. Continuing the old linear fallback
 // behind it formed a 33 m spur opposite the aerial observation point.
 // Join the final sample tangentially to the lower-resolution map.
 const along=-pz-132
 const reach=58.35+.89*Math.sin(along*.54)+1.93*Math.sin(along*.155)
   +2.25*Math.sin(along*.089)-21*T.MathUtils.smoothstep(along,18,138)
 const prior=mix(mix(-11,13-.49*pz,T.MathUtils.smoothstep(-pz,19,53)),reach,T.MathUtils.smoothstep(-pz,124,132))
 const shore=mix(prior,measured,confidence)
 // In 065/085 a narrow crescent of gravel supports the wall in front of the slip.
 // Give that apron its own shoreline, so the outer wall meets beach rather than open water.
 // Both the terrain mesh and the water depth use this same local signed distance.
 let setback=shore-px
 if(px>-78&&px<1&&pz>-22&&pz<36){
  const lip=15.75+8.3*T.MathUtils.smoothstep(-px,9,60)
    +1.05*Math.sin(px*.19)+.43*Math.sin(px*.60)
  const bank=Math.min((px+78)*.85,(-4.1-px)*1.28,pz+22,lip-pz)
  setback=Math.max(setback,bank)
 }
 const north=T.MathUtils.smoothstep(pz,60,86)*(1-T.MathUtils.smoothstep(pz,277,330))
 if(north>0){
  const index=T.MathUtils.clamp(pz-46,0,northCoast.length-1.00001),i=Math.floor(index)
  const edge=mix(northCoast[i],northCoast[i+1],index-i)
  setback=mix(setback,edge-px,north)
 }
 return {px,pz,setback,confidence:Math.max(confidence,north),north}
}
function excavation(distance:number,height:number,depth:number){
 return mix(depth,height,T.MathUtils.smoothstep(distance,0,9))
}
function elevation(x:number,z:number){
 const X=T.MathUtils.clamp((x-data.x0)/data.step,0,data.width-1.001),Z=T.MathUtils.clamp((z-data.z0)/data.step,0,data.depth-1.001)
 const i=Math.floor(X),j=Math.floor(Z),k=i+j*data.width
 const meters=.1*mix(mix(data.terrain[k],data.terrain[k+1],X-i),mix(data.terrain[k+data.width],data.terrain[k+data.width+1],X-i),Z-j)
 const coast=mix(data.coast[j],data.coast[j+1],Z-j)
 const shore=coast-x
 let ground=shore<0?Math.max(-5,.06+shore*.45):mix(.15,Math.max(.32,meters),T.MathUtils.smoothstep(shore,0,72))
 // The relief is registered to the map. The measured reef and raised institute
 // are in the separate model frame and should be seen through the shallow water.
 const edge=strand(x,z),{px,pz,setback,confidence,north}=edge
 // A 20 m DEM contains the roofs in these cells (up to eight metres).
 // The ground visible below the rear cladding is a low sand terrace.
 const distance=Math.abs(setback)
 const gravel=(.045*Math.sin(px*1.37+pz*2.14)+.029*Math.sin(px*3.25-pz*.73)+.06*Math.sin(px*.61+pz*.43))*confidence*(1-T.MathUtils.smoothstep(distance,2,12))
 const terrace=(setback<0?Math.max(-4.6,setback*.24):1.52*(1-Math.exp(-setback/10.6)))+gravel
 const transition=Math.max(-133-px,px-108,-158-pz,pz-97)
 ground=mix(ground,terrace,Math.max(1-T.MathUtils.smoothstep(transition,0,39),north*(1-T.MathUtils.smoothstep(setback,45,95))))
 // Maintain a low, broken lip before easing back into the DEM.
 // This is outside the calibrated rock pool and the walking envelope.
 if(pz< -132&&pz> -276&&px>1){
  const join=T.MathUtils.smoothstep(-pz,132,162)*(1-T.MathUtils.smoothstep(-pz,229,276))
  const weight=join*T.MathUtils.smoothstep(px,1,38)
  const beach=setback<0?Math.max(-4.6,.28*setback):1.86*(1-Math.exp(-setback/11.7))
  const ribs=.083*Math.cos(.67*pz+.21*px)+.068*Math.sin(px*.31+.42*pz)
  ground=mix(ground,beach+ribs,weight)
 }
 ground+=beachRelief(edge,x,z)
 const pool=Math.max(67-px,px-88,-130-pz,pz+103)
 const piles=Math.max(-5-px,px-29,-15-pz,pz-16)
 ground=excavation(pool,ground,-2.6)
 ground=excavation(piles,ground,-2.8)
 // The blanket footing cut left a channel through the sand visible in
 // 125 and 152. Rebuild only the sheltered south return. The taper passes
 // below the existing sill and joins the surveyed beach outside the piles.
 if(px> -14&&px<24&&pz< -5&&pz> -31){
  const width=T.MathUtils.smoothstep(px,8,12)
  const cut=T.MathUtils.smoothstep(-pz,5.15+4.55*width,7.84+4.31*width)
  const inland=T.MathUtils.smoothstep(px,-14,-5)
  const shoreX=14.8+T.MathUtils.smoothstep(-pz,16,26)*8.2+.28*Math.sin(1.72*pz)+.18*Math.sin(px*1.9+pz*.74)
  const shelf=Math.min(1.23,.22+.117*Math.max(0,-pz-16)+.036*Math.max(0,8-px))
  const wear=.018*Math.sin(px*2.62+pz*1.97)+.014*Math.sin(px*6.1-pz*2.6)+.036*Math.sin(px*.73+pz*1.2)
  const apron=shelf+wear*(.25+.75*T.MathUtils.smoothstep(-pz,16,21))
  const depth=Math.min(apron,(shoreX-px)*.39)
  const merge=inland*cut*(1-T.MathUtils.smoothstep(-pz,24,30))*(1-T.MathUtils.smoothstep(px,21,24))
  ground=mix(ground,Math.max(ground,depth),merge)
 }
 return cycleGrade(x,z,telGrade(px,pz,setback,roadGrade(x,z,railCut(x,z,carmelHeight(x,z,ground)))))
}
let sampleTriangles:ReturnType<typeof triangleSurface>|undefined
// The water can load before the geometry is built, so keep the calibrated
// continuous profile as the fallback during that first loading stage.
export function meshFloor(x:number,z:number){
 return sampleTriangles?.(x,z)??elevation(x,z)
}
export {meshFloor as groundHeight}
// Everything inside the walkable coast is planted by coastField.ts.
const managed=(x:number,z:number)=>inField((x-9)*cs-(z-6)*sn,(x-9)*sn+(z-6)*cs)
/** Surveyed trees inside the walkable coast: x, z and height in world metres. */
export const treeSites:[number,number,number][]=[]
/** Growth, wear and distance to the water at a point of the walking frame. */
export function coastHabitat(){
 const blocked=exclusion()
 return (px:number,pz:number)=>{
  const x=9+px*cs+pz*sn,z=6-px*sn+pz*cs,edge=strand(x,z),place=habitat(x,z,edge)
  return {brush:place.brush,path:place.path,setback:edge.setback,blocked:!!blocked(x,z)||isPromenade(px,pz,1.46)||insideFence(px,pz,.91)}
 }
}
/** What a footstep lands on, in map coordinates. */
export function groundCover(x:number,z:number):'grass'|'wet'|'sand'|'gravel'{
 const edge=strand(x,z)
 if(edge.setback<3.2)return 'wet'
 const place=habitat(x,z,edge)
 return place.brush>.34?'grass':place.path>.4||edge.setback>24?'gravel':'sand'
}
// Include extra samples at the coast; the source elevation raster has a 20 m spacing.
function axis(start:number,end:number){
 const coords:number[]=[]
 for(let v=start;v<=end;v+=Math.abs(v)<230?5:20)coords.push(v)
 if(coords[coords.length-1]!==end)coords.push(end)
 return coords
}
/** Both shore photographs share one sampler: south in the lower half of the
 * sheet, north in the upper half. Their borders are transparent. */
function shoreSheet(south:T.Texture,north:T.Texture){
 const a=south.image as HTMLImageElement,b=north.image as HTMLImageElement
 const w=Math.max(a.width,b.width),h=Math.max(a.height,b.height),canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=2*h
 const g=canvas.getContext('2d')!;g.drawImage(b,0,0,w,h);g.drawImage(a,0,h,w,h)
 south.dispose();north.dispose()
 return new T.CanvasTexture(canvas)
}
// Two equally sized, repeating colour maps share one WebGL 2 binding.
// A second shadow sampler is active indoors (the bench task light).
// Flip each source before upload: unlike an HTML image, a DataArrayTexture
// is addressed from the first byte, including on Apple GPUs.
function groundLayers(stone:T.Texture,leaf:T.Texture){
 const {width,height}=stone.image as HTMLImageElement
 const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height
 const ctx=canvas.getContext('2d',{willReadFrequently:true})!
 ctx.translate(0,height);ctx.scale(1,-1)
 const pixels=new Uint8Array(8*width*height)
 for(const [index,source] of [stone,leaf].entries()){
  const image=source.image as HTMLImageElement
  if(image.width!==width||image.height!==height)throw Error('Mismatched landscape grain dimensions')
  ctx.drawImage(image,0,0)
  pixels.set(ctx.getImageData(0,0,width,height).data,index*width*height*4)
  source.dispose()
 }
 canvas.width=canvas.height=1
 const map=new T.DataArrayTexture(pixels,width,height,2)
 map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;map.anisotropy=12
 map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.generateMipmaps=true;map.needsUpdate=true
 return map
}
const courtUv='vec2((196.-land.x)/368.,(land.y+205.)/308.)'
async function topography(signal:AbortSignal){
 const loader=new T.TextureLoader()
 const [landCover,court,groundGrain,understory,southPhoto,northPhoto,district]=await Promise.all([terrainImage,courtImage,gritImage,understoryImage,strandImage,northCoastImage,districtRaster()].map(url=>loader.loadAsync(url)))
 if(signal.aborted){
  for(const texture of [landCover,court,groundGrain,understory,southPhoto,northPhoto,district])texture.dispose()
  throw new DOMException('Site closed','AbortError')
 }
 const shorePhotos=shoreSheet(southPhoto,northPhoto)
 for(const tex of [landCover,court,shorePhotos]){tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=12}
 const grainSheet=groundLayers(groundGrain,understory)
 const xs=axis(data.x0,data.x0+(data.width-1)*data.step),zs=axis(data.z0,data.z0+(data.depth-1)*data.step)
 const pos:number[]=[],indices:number[]=[],uv:number[]=[]
 const bank:number[]=[],living:number[]=[],storm:number[]=[]
 // Weld common vertices before deriving normals. A 5 m patch can have
 // four subdivisions in its interior and sixteen along a breaker edge.
 const stitched=new Map<number,number>()
 const vertex=(x:number,z:number)=>{
  const key=Math.round(x*48)*240000+Math.round(z*48)
  const existing=stitched.get(key)
  if(existing!==undefined)return existing
  const k=pos.length/3,edge=strand(x,z)
  stitched.set(key,k)
  const place=habitat(x,z,edge)
  living.push(place.brush,place.path,place.shell,place.margin)
  storm.push(place.wash,place.oldBed,place.channels)
  pos.push(x,elevation(x,z),z);uv.push((800-x)/3200,(z+2000)/4000);bank.push(edge.setback,edge.confidence)
  return k
 }
 const cols=xs.length-1,rows=zs.length-1,refined=new Uint8Array(cols*rows)
 const offsets=new Uint32Array(cols*rows+1)
 for(const z of zs)for(const x of xs)vertex(x,z)
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
  const x=(xs[i]+xs[i+1])*.5,z=(zs[j]+zs[j+1])*.5,edge=strand(x,z)
  const south=edge.pz< -24&&edge.pz> -134&&edge.px> -53
  const track=south&&edge.pz> -89&&Math.abs(edge.px-wheelLine(edge.pz))<4.2
  const southReturn=edge.px> -11&&edge.px<24&&edge.pz< -9&&edge.pz> -28
  const outerLip=edge.pz< -132&&edge.pz> -267&&edge.setback> -13&&edge.setback<16
  if(insideFence(edge.px,edge.pz,4)||southReturn||track||south&&edge.setback> -4&&edge.setback<10)refined[j*cols+i]=16
  else if(edge.pz< -63&&edge.pz> -195&&edge.px> -52&&edge.px<62&&isPromenade(edge.px,edge.pz,4.7))refined[j*cols+i]=8
  else if(outerLip)refined[j*cols+i]=4
  else if(edge.pz< -65&&edge.pz> -200&&edge.px> -57&&edge.px<62)refined[j*cols+i]=4
  else if(edge.confidence>.02&&Math.abs(edge.setback)<16&&Math.abs(x)<230&&Math.abs(z)<230)refined[j*cols+i]=8
  else if(south&&edge.pz> -107&&edge.setback>0&&edge.setback<41)refined[j*cols+i]=8
  else if(south&&edge.setback>0&&edge.setback<45)refined[j*cols+i]=4
  else if(edge.pz< -31&&edge.pz> -185&&edge.px> -127&&edge.setback>0)refined[j*cols+i]=2
  else if(nearRail(x,z)||roadCells(x,z)||nearCycle(x,z,21))refined[j*cols+i]=xs[i+1]-xs[i]>10||zs[j+1]-zs[j]>10?8:2
  else if(x< -180&&x> -1150&&z> -1200&&z<800&&xs[i+1]-xs[i]>10)refined[j*cols+i]=2
 }
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
  const k=j*xs.length+i,cell=j*cols+i,w=xs[i+1]-xs[i],h=zs[j+1]-zs[j]
  const at=(u:number,v:number)=>vertex(xs[i]+w*u,zs[j]+h*v)
  const side=[i>0?refined[cell-1]:0,j+1<rows?refined[cell+cols]:0,i+1<cols?refined[cell+1]:0,j>0?refined[cell-cols]:0]
  offsets[cell]=indices.length
  if(!refined[cell]&&!side.some(Boolean)){
   indices.push(k,k+xs.length,k+1,k+xs.length,k+xs.length+1,k+1)
   continue
  }
  tileFaces(indices,refined[cell]||1,side,at)
 }
 offsets[rows*cols]=indices.length
 const boundary:number[]=[]
 for(let i=0;i<xs.length;i++)boundary.push(i)
 for(let j=1;j<zs.length;j++)boundary.push(j*xs.length+xs.length-1)
 for(let i=xs.length-2;i>=0;i--)boundary.push((zs.length-1)*xs.length+i)
 for(let j=zs.length-2;j>0;j--)boundary.push(j*xs.length)
 for(let i=0;i<boundary.length;i++){
  const a=boundary[i],b=boundary[(i+1)%boundary.length],k=pos.length/3
  for(const j of [a,b]){pos.push(pos[j*3],-7,pos[j*3+2]);uv.push(uv[j*2],uv[j*2+1]);bank.push(bank[j*2],bank[j*2+1]);living.push(0,0,0,0);storm.push(0,0,.5)}
  indices.push(a,k,b,b,k,k+1)
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geometry.setAttribute('living',new T.Uint8BufferAttribute(
  Uint8Array.from(living,u=>Math.round(255*T.MathUtils.clamp(u,0,1))),4,true))
 geometry.setAttribute('storm',new T.Uint8BufferAttribute(
  Uint8Array.from(storm,u=>Math.round(255*T.MathUtils.clamp(u,0,1))),3,true))
 geometry.setAttribute('bank',new T.Float32BufferAttribute(bank,2));geometry.setIndex(indices);geometry.computeVertexNormals()
 // The terrain shader closes over this scope. Keep its typed attributes
 // and collision offsets, release the temporary welded mesh builder.
 stitched.clear()
 for(const a of [pos,indices,uv,bank,living,storm,boundary])a.length=0
 const current=triangleSurface(geometry,xs,zs,offsets)
 sampleTriangles=current
 const detach=()=>{if(sampleTriangles===current)sampleTriangles=undefined}
 signal.addEventListener('abort',detach,{once:true})
 geometry.addEventListener('dispose',()=>{signal.removeEventListener('abort',detach);detach()})
 const earth=new T.MeshStandardMaterial({map:landCover,roughness:.97,color:0xd1d2c6,envMapIntensity:.30})
 earth.userData.grain=grainSheet;earth.userData.surveyPhoto=court;earth.userData.shorePhotos=shorePhotos
 earth.onBeforeCompile=s=>{
  s.uniforms.grainSheet={value:grainSheet};s.uniforms.localCourt={value:court};s.uniforms.shorePhotos={value:shorePhotos}
  s.vertexShader='attribute vec4 living;varying vec4 belt;attribute vec2 bank;varying vec2 beachEdge;varying vec2 land;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nland=position.xz;beachEdge=bank;belt=living;')
  s.fragmentShader='varying vec4 belt;uniform highp sampler2DArray grainSheet;uniform sampler2D localCourt,shorePhotos;varying vec2 beachEdge;varying vec2 land;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 localUv=${courtUv};
    vec4 court=texture2D(localCourt,localUv);
    float inside=step(0.,min(localUv.x,localUv.y))*step(max(localUv.x,localUv.y),1.);
    vec2 rel=land-vec2(9.,6.);
    vec2 local=vec2(.78801075*rel.x+.61566148*rel.y,-.61566148*rel.x+.78801075*rel.y);
    float coast=mix(-11.,13.-.49*local.y,smoothstep(19.,53.,-local.y));
    float beach=(1.-smoothstep(13.,42.,coast-local.x))*(1.-smoothstep(158.,197.,-local.y))*(1.-smoothstep(36.,74.,local.y));
    vec3 shingle=texture(grainSheet,vec3(land*mat2(.88,-.41,.41,.88)*.124,0.)).rgb;
    vec3 grass=texture(grainSheet,vec3(land*.016,1.)).rgb;
    float groundPatch=texture(grainSheet,vec3(land*mat2(.72,-.69,.69,.72)*.052,1.)).g;
    float dark=1.-smoothstep(.01,.19,grass.g);
    float foreshore=(1.-smoothstep(120.,240.,length(local*vec2(1.,.56))));
    vec3 weeds=grass*(.55+.85*groundPatch)+shingle*.07;
    diffuseColor.rgb=mix(diffuseColor.rgb,weeds,foreshore*.78);
    float photoDistance=smoothstep(32.,138.,length(cameraPosition-vec3(local.x,0.,local.y)));
    float imageStrength=mix(.13,.90,photoDistance);
    diffuseColor.rgb=mix(diffuseColor.rgb,court.rgb*.90,court.a*inside*imageStrength);
    vec3 sand=vec3(.145,.132,.105)+shingle*vec3(.83,.74,.57);
    beach=max(beach,beachEdge.y*(1.-smoothstep(8.,24.,beachEdge.x)));
    diffuseColor.rgb=mix(diffuseColor.rgb,sand,beach*(.86+.08*dark));
    vec2 southUv=clamp(vec2((72.-local.x)/197.,(local.y+139.)/237.),.001,.999);
    vec4 shorelinePhoto=texture2D(shorePhotos,southUv*vec2(1.,.5));
    diffuseColor.rgb=mix(diffuseColor.rgb,shorelinePhoto.rgb,shorelinePhoto.a*.87);
    vec2 northUv=vec2((-64.-local.x)/145.,(local.y-45.)/265.);
    if(min(northUv.x,northUv.y)>0.&&max(northUv.x,northUv.y)<1.){
     vec4 coastNorth=texture2D(shorePhotos,northUv*vec2(1.,.5)+vec2(0.,.5));
     diffuseColor.rgb=mix(diffuseColor.rgb,coastNorth.rgb,coastNorth.a*.91);
    }
    float wet=beachEdge.y*(1.-smoothstep(.35,4.8,beachEdge.x+groundPatch*.87));
    diffuseColor.rgb*=mix(vec3(1.),vec3(.48,.54,.53),wet*.83);
    float grit=.42+.74*texture(grainSheet,vec3(land*.52,0.)).g;
    diffuseColor.rgb*=.73+.48*grit+.22*texture(grainSheet,vec3(land*.329,0.)).r;
    diffuseColor.rgb*=.80+.23*min(1.2,grass.g*8.+.2);
    // Below the resolution of the orthophoto, retain the gravel apron.
    float apron=smoothstep(3.,12.,beachEdge.x)*(1.-smoothstep(75.,127.,length(local)));
    float sandCourt=apron*smoothstep(22.,30.,-local.y);
    float hillside=smoothstep(150.,340.,-land.x);
    vec3 pebbles=texture(grainSheet,vec3(land*.79+grass.rg*.013,0.)).rgb;
    float loose=texture(grainSheet,vec3(land*.11,1.)).r;
    vec3 gravel=vec3(.110,.098,.079)+vec3(.66,.58,.49)*pebbles;
    gravel*=.66+.37*grit+.41*loose+.36*groundPatch;
    diffuseColor.rgb=mix(diffuseColor.rgb,gravel,sandCourt*.76);
    diffuseColor.rgb*=1.+apron*(.45*(grit-.5)+.48*(pebbles.r-.32));
    // Above the winter berm coarse limestone gives way to the dry hummocks
    // in photographs 041, 081 and 155. Keep the darker paths clear of growth.
    vec2 anis=mat2(.91,-.42,.42,.91)*land;
    vec3 leaves=texture(grainSheet,vec3(anis*.071+grass.rg*.37,1.)).rgb;
    float grove=smoothstep(.025,.16,leaves.g*.65+grass.g*.35);
    vec3 meadow=mix(vec3(.038,.062,.025),vec3(.163,.136,.057),grove);
    meadow*=.54+.82*grit+1.21*leaves.g;
    float turfWeight=clamp(.31*belt.w+1.18*belt.x+.75*(groundPatch-.095),0.,1.);
    vec3 litter=texture(grainSheet,vec3(anis*.38+grass.gr*.33,0.)).rgb;
    meadow*=.49+3.44*litter+.43*pebbles.r;
    diffuseColor.rgb=mix(diffuseColor.rgb,meadow,turfWeight);
    vec3 trail=mix(gravel,shingle,.36)*vec3(1.,.93,.83);
    diffuseColor.rgb=mix(diffuseColor.rgb,trail,.83*belt.y*belt.w);
    diffuseColor.rgb*=mix(vec3(1.),clamp(litter*2.7+.64,.61,1.46),.77*belt.w);
    vec3 bits=texture(grainSheet,vec3(land*.84+grass.rg*.27,0.)).rgb;
    float bronze=clamp(.38+bits.r*4.5,.33,1.9);
    diffuseColor.rgb*=mix(1.,bronze,.69*belt.w);
    // Interrupt the uniform blocks between apartment terraces with cooler
    // green hollows and exposed patches of buff limestone.
    vec3 patches=texture(grainSheet,vec3(anis*.009+leaves.rg*.14,1.)).rgb;
    float shades=smoothstep(.047,.16,patches.r+.25*grass.g);
    vec3 scrub=mix(vec3(.037,.061,.038),vec3(.148,.130,.087),shades);
    scrub*=.42+3.6*leaves.g+1.3*patches.r+.48*grit;
    diffuseColor.rgb=mix(diffuseColor.rgb,scrub,.91*hillside);`)
 }
 districtMaterial(earth,district)
 earth.name='Shikmona coastal terraces'
 const ground=new T.Mesh(geometry,earth);ground.name='Shikmona land';ground.receiveShadow=true
 return {ground,court}
}
function streets(court:T.Texture){
 const pos:number[]=[],colors:number[]=[],uv:number[]=[],widths:number[]=[]
 for(const row of data.roads){
  if(row===data.roads[746])continue // Rebuilt in the visitor frame.
  const pts=row[1] as number[][],width=row[0] as number
  const color=new T.Color(width<3?0x625c4c:width<5?0x56554f:0x45464a)
  let travel=0
  for(let i=1;i<pts.length;i++){
   const a=pts[i-1],b=pts[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)
   if(len<.01)continue
   const sx=.5*width*dz/len,sz=-.5*width*dx/len
   const pieces=Math.ceil(len/(Math.hypot(a[0],a[1])<510?3.8:7.2))
   for(let j=0;j<pieces;j++){
    const t=j/pieces,u=(j+1)/pieces,xx=a[0]+dx*(t+u)*.5,zz=a[1]+dz*(t+u)*.5
    if(row===data.roads[63]&&cycleStreetOverlap(xx,zz))continue
    if(meshFloor(xx,zz)<0||Math.hypot(xx,zz)<27)continue
    for(const [at,side] of [[t,-1],[t,1],[u,1],[t,-1],[u,1],[u,-1]]){
     const x=a[0]+at*dx+sx*side,z=a[1]+at*dz+sz*side
     pos.push(x,meshFloor(x,z)+.036,z);colors.push(color.r,color.g,color.b)
     uv.push(travel+at*len,side);widths.push(width)
    }
   }
   travel+=len
  }
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setAttribute('roadWidth',new T.Float32BufferAttribute(widths,1));geo.computeVertexNormals()
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.92,side:T.DoubleSide,envMapIntensity:.32,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
 mat.userData.surveyPhoto=court
 mat.onBeforeCompile=s=>{
  s.uniforms.localCourt={value:court}
  s.vertexShader='attribute float roadWidth;varying vec2 land,road;varying float width;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nland=position.xz;road=uv;width=roadWidth;')
  s.fragmentShader='uniform sampler2D localCourt;varying vec2 land,road;varying float width;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 localUv=${courtUv};
    if(min(localUv.x,localUv.y)>0.&&max(localUv.x,localUv.y)<1.&&texture2D(localCourt,localUv).a>.45)discard;
    // In the southern swale the mapped footpaths are worn into the ground.
    // Avoid sections of a second, flat road cutting through a raised berm.
    vec2 shoreDelta=land-vec2(9.,6.);
    vec2 foot=vec2(.78801075*shoreDelta.x+.61566148*shoreDelta.y,-.61566148*shoreDelta.x+.78801075*shoreDelta.y);
    if(width<3.&&foot.y< -32.&&foot.y> -202.&&foot.x> -123.)discard;
    // Suppress subpixel bleached footway fragments on steep talus.
    if(width<3.&&length(land)>199.)discard;
    // Hide segments that would otherwise climb a near-vertical rock cut.
    float slope=abs((normalize(vNormal)*mat3(viewMatrix)).y);
    if(slope<.89&&length(land)>180.)discard;
    float grain=fract(sin(dot(floor(land*4.),vec2(39.3,79.2)))*18729.);
    if(abs(road.y)>.965+.04*grain)discard;
    float shoulder=smoothstep(.62,.98,abs(road.y));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.105,.092,.068),shoulder*.68);
    diffuseColor.rgb*=.78+.32*grain;
    float dust=1.-smoothstep(.02,.075,abs(abs(road.y)-.54));
    diffuseColor.rgb*=1.-dust*.12;
    float center=(1.-smoothstep(.012,.026,abs(road.y)))*step(.56,fract(road.x*.107))*step(8.,width);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.53,.52,.445),center*.46);`)
 }
 return new T.Mesh(geo,mat)
}
async function vegetation(gust:{value:number},leaf:T.MeshStandardMaterial){
 const [atlas,tree,coastalTree,rock,groves]=await Promise.all([new T.TextureLoader().loadAsync(plantImage),new GLTFLoader().loadAsync(specimenUrl),new GLTFLoader().loadAsync(coastalTreeUrl),ledgeRock(),groveStudies()])
 atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=4
 // Wait for the final terrain triangles before planting.
 return (shade:RidgeContact,leafTexture:T.Texture)=>{
 treeSites.length=0
 const group=new T.Group(),blocked=exclusion()
 group.add(districtGroves(groves,meshFloor,blocked,shade,leafTexture,atlas,gust))
 group.add(coastalBelt(meshFloor,strand,atlas,shade,blocked,gust,leaf),escarpments(meshFloor,blocked,rock,shade))
 const crowns=new RidgePlants(shade),fringe=new RidgePlants(shade)
 const yard:T.Matrix4[]=[]
 let state=41
 const random=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296
 const matrix=new T.Matrix4(),eye=new T.Vector3(),scale=new T.Vector3(),q=new T.Quaternion(),axis=new T.Vector3(0,1,0)
 function openApron(x:number,z:number){
  if(Math.hypot(x,z)>154)return false
  const {px,pz}=strand(x,z)
  if(pz<-28&&pz>-102&&px> -27-.40*(-pz-28)&&px<67)return true
  if(px>-85&&px<4&&pz< -17.4&&pz> -32)return true
  return px>-105&&px<8&&pz>-19&&pz<23
 }
 const tone=new T.Color()
 function grove(x:number,z:number,y:number,h:number,tile:number,light:number){
  if(y<.52||h<.36)return
  // The dry maintenance strip by the coastal railway carries knee-high
  // scrub. Avoid full-size forest crowns on the narrow side of the cut.
  if(nearRail(x,z)&&y<9&&h>1.25&&Math.hypot(x,z)<415){h=.74+.35*light;tile=3}
  const narrow=tile===4,shrub=tile>=2&&!narrow
  if(managed(x,z)&&(shrub||h<2.6))return
  // Low scrub on the exposed crest in 085/138.
  h*=1.-.78*T.MathUtils.smoothstep(y,82,117)
  const width=h*(narrow?.5:shrub?1.54+random()*.74:1.03+random()*.46)
  const t=narrow?0:shrub?4+Math.floor(random()*4):Math.floor(random()*4)
  if(shrub)tone.setRGB(.91+random()*.53,1.41+random()*.31,.97)
  else tone.setRGB(.76+random()*.29,.94+random()*.36,.91+random()*.31)
  crowns.add(x,z,y,narrow?h*1.51:h,width,t,random()*6.28,tone.multiplyScalar(light),shrub?.21:.115)
  if(!shrub&&Math.hypot(x,z)<1320){
   const hh=h*(.29+.26*random())
   fringe.add(x,z,y,hh,.81*width,4+Math.floor(random()*4),random()*6.28,tone.multiplyScalar(1.17),.14)
  }
 }
 function specimen(x:number,z:number,h:number){
  const ground=meshFloor(x,z)
  if(ground<.53||openApron(x,z)||blocked(x,z))return
  if(managed(x,z)){treeSites.push([(x-9)*cs-(z-6)*sn,(x-9)*sn+(z-6)*cs,h]);return}
  eye.set(x,ground-Math.max(.16,h*.055),z)
  q.setFromAxisAngle(axis,random()*Math.PI*2);scale.setScalar(h/4.53)
  scale.x*=.82+.35*random();scale.z*=.84+.30*random()
  yard.push(matrix.compose(eye,q,scale).clone())
  shade.plant(x,z,h*.68,h*.59,.74)
  shade.plant(x,z,h*.19,h*.19,.91)
  for(let j=0;j<6;j++){
   const a=random()*6.28,r=.11+h*.13*random(),xx=x+r*Math.cos(a),zz=z+r*Math.sin(a)
   if(blocked(xx,zz)||managed(xx,zz))continue
   const height=.32+random()*.67
   fringe.add(xx,zz,meshFloor(xx,zz),height,1.65*height,4+j%4,a,tone.setRGB(1.02,1.22,.91),.16)
  }
 }
 for(const [x,z,h] of plants.yard)specimen(x,z,h)
 for(const [x,z,h,tile] of plants.crowns){
  if(openApron(x,z)||blocked(x,z))continue
  const d=Math.hypot(x,z)
  if(tile<2&&d<184&&(managed(x,z)?treeSites.length<60:yard.length<36)){specimen(x,z,h);continue}
  const y=meshFloor(x,z)
  if(d<173&&tile<2)continue
  grove(x,z,y,h,tile,.81+.56*random())
 }
 carmelGroves(meshFloor,blocked,grove)
 for(const [px,pz,len,dx,dz] of [[-45,-33,26,-1,-.10],[-42,-19.8,19,-1,-.02],[-65,-18.7,13,-1,-.31],[-36,16.8,28,-1,-.107],[-8,-25.6,23,-1,-.10]]){
  for(let i=0;i<len*6;i++){
   const u=random()*len,X=px+u*dx,Z=pz+u*dz-random()**2*1.3
   const x=9+X*cs+Z*sn,z=6-X*sn+Z*cs,y=meshFloor(x,z)
   if(y<.75||managed(x,z)||blocked(x,z))continue
   const h=(.24+.79*random())*(px===-8?.45:1)
   fringe.add(x,z,y,h,h*1.47,4+Math.floor(random()*4),random()*6.28,tone.setRGB(1.4,1.28,.98))
  }
 }
 // Dense understory between the dry banks and the first houses.
 for(let j=0;j<1510;j++){
  const px=-297+random()*310,pz=-431+random()*509
  const x=9+px*cs+pz*sn,z=6-px*sn+pz*cs
  if(px> -96&&pz> -75||managed(x,z)||Math.hypot(x,z)>457||blocked(x,z))continue
  const y=meshFloor(x,z)
  if(y<1.)continue
  const canopyBand=.37+.61*Math.sin(x*.043+Math.cos(z*.071))*Math.cos(z*.067+x*.037)
  const radius=3.+random()*12
  const level=random()
  for(let k=0;k<22;k++){
   const xx=x+(random()-.5)*2*radius,zz=z+(random()-.5)*radius
   if(blocked(xx,zz))continue
   const floor=meshFloor(xx,zz)
   if(floor<1.05||strand(xx,zz).setback<14)continue
   const tall=k===1&&level>.84&&floor>3.
   const sh=level+canopyBand>.86
   const h=tall?3.6+random()*4.2:sh?.52+random()**.71*1.4:.31+random()*.49
   if(tall)grove(xx,zz,floor,h,random()<.3?1:2,1.06)
   else{
    const dry=sh?4:12
    const w=h*(1.38+random()*1.71)
    crowns.add(xx,zz,floor,h,w,dry+Math.floor(random()*4),random()*6.28,tone.setRGB(sh?1.01:2.3,sh?1.48:1.94,sh?1.05:1.45),.164)
   }
  }
 }
 // Interrupted bands of summer growth on the bare cut beside the line.
 // Inside the walkable patch the scanned field already covers this verge.
 for(const [line,route] of rails.entries()){
  for(let d=-628;d<485;d+=1.7+random()*9){
   const spread=5.7+random()*8,green=random()>.64
   for(let k=0;k<14;k++){
    const {x,z}=route.sample(d+random()*9,undefined,(line?-1:1)*(spread+random()*3.7))
    if(managed(x,z)||blocked(x,z))continue
    const y=meshFloor(x,z),h=(green?.46:.26)+random()**2*(green?1.15:.56)
    if(y<1.1)continue
    const tile=(green?4:12)+Math.floor(random()*4)
    fringe.add(x,z,y-.04,h,1.77*h,tile,random()*6.28,green?tone.setRGB(1.01,1.32,.91):tone.setRGB(2.05,1.79,1.23),.15)
   }
  }
 }
 group.add(crowns.mesh(atlas,2,'Carmel scrub and crowns'),fringe.mesh(atlas,3,'Shrub fringe'))
 // Alternate two independently scanned crown/branch architectures among the surveyed trees.
 const leaning=(i:number)=>(i*7+3)%11<5
 for(const [model,coastal] of [[tree,false],[coastalTree,true]] as const){
 const placements=yard.filter((_,i)=>leaning(i)===coastal)
 model.scene.traverse(o=>{
  if(!(o instanceof T.Mesh))return
  const mat=o.material as T.MeshStandardMaterial
  mat.envMapIntensity=.56
  if(mat.map){mat.map.anisotropy=4;mat.alphaTest=.255;mat.alphaToCoverage=true}
  mat.color.multiplyScalar(mat.map?.84:1.15)
  const instances=new T.InstancedMesh(o.geometry,mat,placements.length)
  const trait=new Float32Array(placements.length*3)
  placements.forEach((m,i)=>{
   const n=Math.sin(i*17.37+.4),a=Math.cos(i*4.163-.6)
   trait.set([n,a,Math.sin(i*8.63)],i*3)
   instances.setColorAt(i,new T.Color(.84+.13*n,.89+.085*a,.76+.11*n))
  })
  o.geometry.setAttribute('crownTrait',new T.InstancedBufferAttribute(trait,3))
  mat.onBeforeCompile=shader=>{
   shader.vertexShader='attribute vec3 crownTrait;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    float crown=smoothstep(.18,3.8,position.y);
    float wing=smoothstep(-.4,.7,position.x*crownTrait.z+.6*position.z*crownTrait.x);
    transformed.x*=1.+crown*crownTrait.x*.35;
    transformed.z*=1.+crown*crownTrait.y*.32;
    transformed.y*=1.+crown*(wing-.4)*crownTrait.z*.31;
    transformed.xz+=crown*crown*vec2(crownTrait.y,crownTrait.x)*.55;`)
  }
  instances.castShadow=true
  placements.forEach((m,i)=>instances.setMatrixAt(i,coastal?m.clone().scale(new T.Vector3(1.29,1.33,1.29)):m));instances.receiveShadow=true
  group.add(instances)
 })
 }
 return group
 }
}
export async function inland(gust:{value:number},gardens:T.Group,signal:AbortSignal){
 const group=new T.Group()
 const leaf=gardens.getObjectByName('Myrtle hedge') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
 const terrain=topography(signal)
 const [,trees,applyReference,homeFinish]=await Promise.all([terrain,vegetation(gust,leaf.material),fieldProjection(),loadHomeFinish()]).catch(async error=>{
  // A sibling loader may fail after the walk surface becomes available.
  const layer=await terrain.catch(()=>undefined)
  layer?.ground.geometry.dispose()
  throw error
 })
 const {ground,court}=await terrain
 if(signal.aborted){ground.geometry.dispose();throw new DOMException('Site closed','AbortError')}
 const shade=new RidgeContact()
 const growth=trees(shade,ground.material.userData.grain),homes=neighborhoods(meshFloor,shade,homeFinish,gust,growth)
 shade.attach(ground)
 ground.userData.shade=shade
 group.add(ground,streets(court),homes)
 applyReference(group)
 group.add(growth)
 return group
}

export function jetty(cabin:T.Group){
 const wood=new T.MeshStandardMaterial({color:0x514742,roughness:.67}),foot=new T.MeshStandardMaterial({color:0x444b49,roughness:.81})
 for(const x of [-2.4,0,2.5]){
  const m=new T.Mesh(new T.BoxGeometry(.13,.19,5.6),wood);m.position.set(x,-1.22,.0);cabin.add(m)
  for(const z of [-2.35,-.25,2.18]){const col=new T.Mesh(new T.CylinderGeometry(.14,.17,2.4,16),foot);col.position.set(x,-2.45,z);cabin.add(col)}
 }
}
