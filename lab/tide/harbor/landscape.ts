import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import data from './geography.json'
import plants from './landscapePlants.json'
import {carmelGroves} from './landscapeCarmel'
import {beachRelief,habitat,coastalBelt} from './landscapeHabitat'
import {fieldProjection} from './landscapeProjection'
import {neighborhoods} from './landscapeHomes'
import gritImage from './coast_sand_rocks_02-diff.jpg'
import terrainImage from './landscapeGround.jpg'
import courtImage from './landscapeCourt.png'
import understoryImage from './landscapeUnderstory.jpg'
import soilNormalImage from './coast_sand_rocks_02-nor_gl.jpg'
import strandImage from './landscapeStrand.png'
import shoreTrace from './landscapeShoreline.json'
import northCoast from './yardSurveyShore.json'
import northCoastImage from './yardSurveyShore.png'
import plantImage from './landscapeCanopies.png'
import coastalTreeUrl from './coastalTree.glb?url'
import specimenUrl from './landscapeTree.glb?url'

const mix=T.MathUtils.lerp
const rotation=T.MathUtils.degToRad(-38),cs=Math.cos(rotation),sn=Math.sin(rotation)
function strand(x:number,z:number){
 const px=(x-9)*cs-(z-6)*sn,pz=(x-9)*sn+(z-6)*cs
 const index=T.MathUtils.clamp((pz+132)*2,0,shoreTrace.length-1.001),i=Math.floor(index)
 const measured=mix(shoreTrace[i],shoreTrace[i+1],index-i)
 const confidence=T.MathUtils.smoothstep(pz,-148,-125)*(1-T.MathUtils.smoothstep(pz,83,103))
 const prior=mix(-11,13-.49*pz,T.MathUtils.smoothstep(-pz,19,53))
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
 ground+=beachRelief(edge,x,z)
 const pool=Math.max(67-px,px-88,-130-pz,pz+103)
 const piles=Math.max(-5-px,px-29,-15-pz,pz-16)
 ground=excavation(pool,ground,-2.6)
 return excavation(piles,ground,-2.8)
}
export {elevation as groundHeight}
// Include extra samples at the coast; the source elevation raster has a 20 m spacing.
function axis(start:number,end:number){
 const coords:number[]=[]
 for(let v=start;v<=end;v+=Math.abs(v)<230?5:20)coords.push(v)
 if(coords[coords.length-1]!==end)coords.push(end)
 return coords
}
const courtUv='vec2((196.-land.x)/368.,(land.y+205.)/308.)'
async function topography(){
 const loader=new T.TextureLoader()
 const [landCover,court,groundGrain,understory,soilNormal,strandPhoto,northPhoto]=await Promise.all([terrainImage,courtImage,gritImage,understoryImage,soilNormalImage,strandImage,northCoastImage].map(url=>loader.loadAsync(url)))
 for(const tex of [landCover,court,strandPhoto,northPhoto]){tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=12}
 for(const tex of [groundGrain,understory,soilNormal]){tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=12}
 understory.colorSpace=T.SRGBColorSpace;groundGrain.colorSpace=T.SRGBColorSpace
 const xs=axis(data.x0,data.x0+(data.width-1)*data.step),zs=axis(data.z0,data.z0+(data.depth-1)*data.step)
 const pos:number[]=[],indices:number[]=[],uv:number[]=[]
 const bank:number[]=[],living:number[]=[]
 // Weld common vertices before deriving normals. A 5 m patch can have
 // three subdivisions in its interior and eight along a breaker edge.
 const stitched=new Map<number,number>()
 const vertex=(x:number,z:number)=>{
  const key=Math.round(x*48)*240000+Math.round(z*48)
  const existing=stitched.get(key)
  if(existing!==undefined)return existing
  const k=pos.length/3,edge=strand(x,z)
  stitched.set(key,k)
  const place=habitat(x,z,edge)
  living.push(place.brush,place.path,place.shell,place.margin)
  pos.push(x,elevation(x,z),z);uv.push((800-x)/3200,(z+2000)/4000);bank.push(edge.setback,edge.confidence)
  return k
 }
 const cols=xs.length-1,rows=zs.length-1,refined=new Uint8Array(cols*rows)
 for(const z of zs)for(const x of xs)vertex(x,z)
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
  const x=(xs[i]+xs[i+1])*.5,z=(zs[j]+zs[j+1])*.5,edge=strand(x,z)
  if(edge.confidence>.02&&Math.abs(edge.setback)<17&&Math.abs(x)<230&&Math.abs(z)<230)refined[j*cols+i]=8
  else if(edge.pz< -31&&edge.pz> -185&&edge.px> -127&&edge.setback>0)refined[j*cols+i]=3
 }
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
  const k=j*xs.length+i,cell=j*cols+i,w=xs[i+1]-xs[i],h=zs[j+1]-zs[j]
  const at=(u:number,v:number)=>vertex(xs[i]+w*u,zs[j]+h*v)
  const side=[i>0?refined[cell-1]:0,j+1<rows?refined[cell+cols]:0,i+1<cols?refined[cell+1]:0,j>0?refined[cell-cols]:0]
  if(refined[cell]&&!side.some(n=>n>refined[cell])){
   // 0.625 m local triangulation, confined to the observed breaker ribbon.
   let last:number[]=[]
   const n=refined[cell]
   for(let v=0;v<=n;v++){
    const next:number[]=[]
    for(let u=0;u<=n;u++)next.push(at(u/n,v/n))
    if(v)for(let u=0;u<n;u++)indices.push(last[u],next[u],last[u+1],next[u],next[u+1],last[u+1])
    last=next
   }
  }else{
   // A transition cell has the same subdivision as each finer neighbour.
   if(!side.some(Boolean)){indices.push(k,k+xs.length,k+1,k+xs.length,k+xs.length+1,k+1);continue}
   // Identical edge samples join the coarse cells to their fine neighbours.
   const ring:number[]=[]
   for(let n=0;n<4;n++){
    const count=Math.max(1,refined[cell],side[n])
    for(let t=0;t<count;t++){
     const f=t/count
     ring.push(at(n===0?0:n===1?f:n===2?1:1-f,n===0?f:n===1?1:n===2?1-f:0))
    }
   }
   const mid=at(.5,.5)
   ring.forEach((v,n)=>indices.push(mid,v,ring[(n+1)%ring.length]))
  }
 }
 const boundary:number[]=[]
 for(let i=0;i<xs.length;i++)boundary.push(i)
 for(let j=1;j<zs.length;j++)boundary.push(j*xs.length+xs.length-1)
 for(let i=xs.length-2;i>=0;i--)boundary.push((zs.length-1)*xs.length+i)
 for(let j=zs.length-2;j>0;j--)boundary.push(j*xs.length)
 for(let i=0;i<boundary.length;i++){
  const a=boundary[i],b=boundary[(i+1)%boundary.length],k=pos.length/3
  for(const j of [a,b]){pos.push(pos[j*3],-7,pos[j*3+2]);uv.push(uv[j*2],uv[j*2+1]);bank.push(bank[j*2],bank[j*2+1]);living.push(0,0,0,0)}
  indices.push(a,k,b,b,k,k+1)
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geometry.setAttribute('living',new T.Float32BufferAttribute(living,4))
 geometry.setAttribute('bank',new T.Float32BufferAttribute(bank,2));geometry.setIndex(indices);geometry.computeVertexNormals()
 const earth=new T.MeshStandardMaterial({map:landCover,roughness:.97,color:0xd1d2c6,envMapIntensity:.30})
 earth.userData.grain=groundGrain;earth.userData.surveyPhoto=court;earth.userData.understory=understory;earth.userData.soilNormal=soilNormal;earth.userData.strandPhoto=strandPhoto;earth.userData.northPhoto=northPhoto
 earth.onBeforeCompile=s=>{
  s.uniforms.groundGrain={value:groundGrain};s.uniforms.localCourt={value:court};s.uniforms.understory={value:understory};s.uniforms.soilNormal={value:soilNormal};s.uniforms.strandPhoto={value:strandPhoto};s.uniforms.northPhoto={value:northPhoto}
  s.vertexShader='attribute vec4 living;varying vec4 belt;attribute vec2 bank;varying vec2 beachEdge;varying vec2 land;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nland=position.xz;beachEdge=bank;belt=living;')
  s.fragmentShader='varying vec4 belt;uniform sampler2D localCourt,groundGrain,understory,soilNormal,strandPhoto,northPhoto;varying vec2 beachEdge;varying vec2 land;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 localUv=${courtUv};
    vec4 court=texture2D(localCourt,localUv);
    float inside=step(0.,min(localUv.x,localUv.y))*step(max(localUv.x,localUv.y),1.);
    vec2 rel=land-vec2(9.,6.);
    vec2 local=vec2(.78801075*rel.x+.61566148*rel.y,-.61566148*rel.x+.78801075*rel.y);
    float coast=mix(-11.,13.-.49*local.y,smoothstep(19.,53.,-local.y));
    float beach=(1.-smoothstep(13.,42.,coast-local.x))*(1.-smoothstep(158.,197.,-local.y))*(1.-smoothstep(36.,74.,local.y));
    vec3 shingle=texture2D(groundGrain,land*mat2(.88,-.41,.41,.88)*.124).rgb;
    vec3 grass=texture2D(understory,land*.016).rgb;
    float groundPatch=texture2D(understory,land*mat2(.72,-.69,.69,.72)*.052).g;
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
    vec4 shorelinePhoto=texture2D(strandPhoto,vec2((72.-local.x)/197.,(local.y+139.)/237.));
    diffuseColor.rgb=mix(diffuseColor.rgb,shorelinePhoto.rgb,shorelinePhoto.a*.87);
    vec2 northUv=vec2((-64.-local.x)/145.,(local.y-45.)/265.);
    if(min(northUv.x,northUv.y)>0.&&max(northUv.x,northUv.y)<1.){
     vec4 coastNorth=texture2D(northPhoto,northUv);
     diffuseColor.rgb=mix(diffuseColor.rgb,coastNorth.rgb,coastNorth.a*.91);
    }
    float wet=beachEdge.y*(1.-smoothstep(.35,4.8,beachEdge.x+groundPatch*.87));
    diffuseColor.rgb*=mix(vec3(1.),vec3(.48,.54,.53),wet*.83);
    float grit=texture2D(soilNormal,land*.52).g;
    diffuseColor.rgb*=.73+.48*grit+.22*texture2D(groundGrain,land*.329).r;
    diffuseColor.rgb*=.80+.23*min(1.2,grass.g*8.+.2);
    // Below the resolution of the orthophoto, retain the gravel apron.
    float apron=smoothstep(3.,12.,beachEdge.x)*(1.-smoothstep(75.,127.,length(local)));
    float sandCourt=apron*smoothstep(22.,30.,-local.y);
    float hillside=smoothstep(150.,340.,-land.x);
    vec3 pebbles=texture2D(groundGrain,land*.79+grass.rg*.013).rgb;
    float loose=texture2D(understory,land*.11).r;
    vec3 gravel=vec3(.110,.098,.079)+vec3(.66,.58,.49)*pebbles;
    gravel*=.66+.37*grit+.41*loose+.36*groundPatch;
    diffuseColor.rgb=mix(diffuseColor.rgb,gravel,sandCourt*.76);
    diffuseColor.rgb*=1.+apron*(.45*(grit-.5)+.48*(pebbles.r-.32));
    // Above the winter berm coarse limestone gives way to the dry hummocks
    // in photographs 041, 081 and 155. Keep the darker paths clear of growth.
    vec2 anis=mat2(.91,-.42,.42,.91)*land;
    vec3 leaves=texture2D(understory,anis*.071+grass.rg*.37).rgb;
    float grove=smoothstep(.025,.16,leaves.g*.65+grass.g*.35);
    vec3 meadow=mix(vec3(.038,.062,.025),vec3(.163,.136,.057),grove);
    meadow*=.54+.82*grit+1.21*leaves.g;
    float turfWeight=clamp(.31*belt.w+1.18*belt.x+.75*(groundPatch-.095),0.,1.);
    vec3 litter=texture2D(groundGrain,anis*.38+grass.gr*.33).rgb;
    meadow*=.49+3.44*litter+.43*pebbles.r;
    diffuseColor.rgb=mix(diffuseColor.rgb,meadow,turfWeight);
    vec3 trail=mix(gravel,shingle,.36)*vec3(1.,.93,.83);
    diffuseColor.rgb=mix(diffuseColor.rgb,trail,.83*belt.y*belt.w);
    diffuseColor.rgb*=mix(vec3(1.),clamp(litter*2.7+.64,.61,1.46),.77*belt.w);
    vec3 bits=texture2D(groundGrain,land*.84+grass.rg*.27).rgb;
    float bronze=clamp(.38+bits.r*4.5,.33,1.9);
    diffuseColor.rgb*=mix(1.,bronze,.69*belt.w);
    // Interrupt the uniform blocks between apartment terraces with cooler
    // green hollows and exposed patches of buff limestone.
    vec3 patches=texture2D(understory,anis*.009+leaves.rg*.14).rgb;
    float shades=smoothstep(.047,.16,patches.r+.25*grass.g);
    vec3 scrub=mix(vec3(.037,.061,.038),vec3(.148,.130,.087),shades);
    scrub*=.42+3.6*leaves.g+1.3*patches.r+.48*grit;
    diffuseColor.rgb=mix(diffuseColor.rgb,scrub,.91*hillside);`)
 }
 earth.bumpMap=soilNormal;earth.bumpScale=.023
 soilNormal.repeat.set(2140,2700)
 const ground=new T.Mesh(geometry,earth);ground.receiveShadow=true
 return {ground,court}
}
function streets(court:T.Texture){
 const pos:number[]=[],colors:number[]=[],uv:number[]=[],widths:number[]=[]
 for(const row of data.roads){
  const pts=row[1] as number[][],width=row[0] as number
  const color=new T.Color(width<3?0x91836e:width<5?0x706f67:0x565b5a)
  let travel=0
  for(let i=1;i<pts.length;i++){
   const a=pts[i-1],b=pts[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)
   if(len<.01)continue
   const sx=.5*width*dz/len,sz=-.5*width*dx/len
   const pieces=Math.ceil(len/7)
   for(let j=0;j<pieces;j++){
    const t=j/pieces,u=(j+1)/pieces,xx=a[0]+dx*(t+u)*.5,zz=a[1]+dz*(t+u)*.5
    if(elevation(xx,zz)<0||Math.hypot(xx,zz)<27)continue
    for(const [at,side] of [[t,-1],[t,1],[u,1],[t,-1],[u,1],[u,-1]]){
     const x=a[0]+at*dx+sx*side,z=a[1]+at*dz+sz*side
     pos.push(x,elevation(x,z)+.08,z);colors.push(color.r,color.g,color.b)
     uv.push(travel+at*len,side);widths.push(width)
    }
   }
   travel+=len
  }
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setAttribute('roadWidth',new T.Float32BufferAttribute(widths,1));geo.computeVertexNormals()
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.92,side:T.DoubleSide,envMapIntensity:.32})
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
    if(width<3.&&foot.y< -32.&&foot.y> -179.&&foot.x> -123.)discard;
    float grain=fract(sin(dot(floor(land*4.),vec2(39.3,79.2)))*18729.);
    if(abs(road.y)>.965+.04*grain)discard;
    diffuseColor.rgb*=.79+.28*grain;
    float center=(1.-smoothstep(.012,.026,abs(road.y)))*step(.56,fract(road.x*.107))*step(8.,width);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.53,.52,.445),center*.65);`)
 }
 return new T.Mesh(geo,mat)
}
async function vegetation(){
 const group=new T.Group()
 const [atlas,tree,coastalTree]=await Promise.all([new T.TextureLoader().loadAsync(plantImage),new GLTFLoader().loadAsync(specimenUrl),new GLTFLoader().loadAsync(coastalTreeUrl)])
 atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=8
 group.add(coastalBelt(elevation,strand,atlas))
 const shadePos:number[]=[],shadeUv:number[]=[]
 const yard:T.Matrix4[]=[],crowns:T.Matrix4[]=[],tints:T.Color[]=[],tiles:number[]=[],flips:number[]=[]
 let state=41
 const random=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296
 const matrix=new T.Matrix4(),eye=new T.Vector3(),scale=new T.Vector3(),q=new T.Quaternion(),axis=new T.Vector3(0,1,0)
 function contact(x:number,z:number,radius:number){
  if(radius<.25||Math.hypot(x,z)>320)return
  for(const [u,v] of [[-1,-1],[-1,1],[1,1],[-1,-1],[1,1],[1,-1]]){
   const xx=x+radius*(u+.15*v),zz=z+radius*.69*v
   shadePos.push(xx,elevation(xx,zz)+.055,zz);shadeUv.push(u,v)
  }
 }
 // New ground views resolve where the plant line ends at the wall: old oblique treetops
 // had projected onto the sand and occasionally through the sheet-metal sheds.
 function openApron(x:number,z:number){
  if(Math.hypot(x,z)>150)return false
  const px=(x-9)*cs-(z-6)*sn,pz=(x-9)*sn+(z-6)*cs
  if(pz<-28&&pz>-102&&px> -27-.40*(-pz-28)&&px<67)return true
  if(px>-64&&px<4&&pz< -17.4&&pz> -32)return true
  return px>-78&&px<-20&&pz>-.5&&pz<16
 }
 function specimen(x:number,z:number,h:number){
  const ground=elevation(x,z);if(ground<.12||openApron(x,z))return
  eye.set(x,ground-.06,z);q.setFromAxisAngle(axis,random()*Math.PI*2);scale.setScalar(h/4.53)
  scale.x*=.82+.35*random();scale.z*=.84+.30*random()
  yard.push(matrix.compose(eye,q,scale).clone());contact(x,z,h*.58)
 }
 for(const [x,z,h] of plants.yard)specimen(x,z,h)
 for(const [x,z,h,tile] of plants.crowns){
  const ground=elevation(x,z)
  if(ground<.12||openApron(x,z))continue
  if(tile<2&&Math.hypot(x,z)<180&&yard.length<42){specimen(x,z,h);continue}
  crowns.push(new T.Matrix4().makeScale(h*(tile<2?.83+random()*.37:1.12+random()*.67),h,1).setPosition(x,ground-.12,z))
  contact(x,z,h*(tile<2?.55:.76));tiles.push(tile);flips.push(random()<.5?1:0)
  tints.push(new T.Color(.91+random()*.20,.99+random()*.17,.88+random()*.13))
 }
 // Illustrative clumps below Carmel and along the landward verge.
 function clump(x:number,z:number,h:number){
  const y=elevation(x,z)
  if(y<.62)return
  crowns.push(new T.Matrix4().makeScale(h*(1.36+random()),h,1).setPosition(x,y-.14*h,z))
  tiles.push(random()<.45?2:3);flips.push(random()<.5?1:0)
  tints.push(new T.Color(.65+.35*random(),.69+.23*random(),.46+.25*random()))
  if(h>.42)contact(x,z,h*.84)
 }
 carmelGroves(elevation,(x,z,y,h,tile,tone)=>{
  const w=tile<2?.95+random()*.56:1.32+random()*.78
  crowns.push(new T.Matrix4().makeScale(w*h,h,1).setPosition(x,y,z))
  tiles.push(tile);flips.push(random()<.5?1:0)
  tints.push(new T.Color(.78*tone,.91*tone,.70*tone))
 })
 for(const [px,pz,len,dx,dz] of [[-45,-33,26,-1,-.10],[-42,-19.8,19,-1,-.02],[-65,-18.7,13,-1,-.31],[-36,16.8,28,-1,-.107],[-8,-25.6,23,-1,-.10]]){
  for(let i=0;i<len*6;i++){
   const u=random()*len,x=px+u*dx,z=pz+u*dz-random()**2*1.3
   clump(9+x*cs+z*sn,6-x*sn+z*cs,(.24+.79*random())*(px===-8?.45:1))
  }
 }
 // Vegetated bank in front of the access yard seen from inland (026, 031).
 for(let i=0;i<95;i++){
  const x=-79-random()*9,z=-28+random()*9
  clump(9+x*cs+z*sn,6-x*sn+z*cs,1.3+random()*2.8)
 }
 // Alternate two independently scanned crown/branch architectures among the surveyed trees.
 const leaning=(i:number)=>(i*7+3)%11<5
 for(const [model,coastal] of [[tree,false],[coastalTree,true]] as const){
 const placements=yard.filter((_,i)=>leaning(i)===coastal)
 model.scene.traverse(o=>{
  if(!(o instanceof T.Mesh))return
  const mat=o.material as T.MeshStandardMaterial
  mat.envMapIntensity=.46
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
 const sprites=new T.PlaneGeometry(1,1);sprites.translate(0,.5,0)
 sprites.setAttribute('tile',new T.InstancedBufferAttribute(new Float32Array(tiles),1))
 sprites.setAttribute('mirrorLeaf',new T.InstancedBufferAttribute(new Float32Array(flips),1))
 const canopy=new T.MeshBasicMaterial({map:atlas,alphaTest:.22,side:T.DoubleSide})
 canopy.onBeforeCompile=s=>{
  s.vertexShader='attribute float tile,mirrorLeaf;\n'+s.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
    vMapUv=(vec2(mix(uv.x,1.-uv.x,mirrorLeaf),uv.y)+vec2(mod(tile,2.),1.-floor(tile*.5)))*.5;`)
  s.vertexShader=s.vertexShader.replace('#include <project_vertex>',`
   vec3 origin=(modelMatrix*instanceMatrix[3]).xyz;
   vec3 d=normalize(vec3(cameraPosition.x-origin.x,0.,cameraPosition.z-origin.z));
   vec3 world=origin+vec3(d.z,0.,-d.x)*position.x*instanceMatrix[0].x+vec3(0.,position.y*instanceMatrix[1].y,0.);
   vec4 mvPosition=viewMatrix*vec4(world,1.);gl_Position=projectionMatrix*mvPosition;`)
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    // Atlas was rendered under overcast light. Lift the deep greens to the haze
    // level of the terrain, retaining holes between leaves at the silhouette.
    float distanceBand=smoothstep(110.,330.,1./gl_FragCoord.w);
    diffuseColor.rgb=diffuseColor.rgb*1.24+vec3(.018,.024,.019);
    diffuseColor.rgb+=distanceBand*vec3(.013,.018,.009);`)
 }
 const shadeGeo=new T.BufferGeometry()
 shadeGeo.setAttribute('position',new T.Float32BufferAttribute(shadePos,3));shadeGeo.setAttribute('uv',new T.Float32BufferAttribute(shadeUv,2))
 const shadeMat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,
  vertexShader:'varying vec2 disk;void main(){disk=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 disk;void main(){float a=1.-smoothstep(.02,1.,dot(disk,disk));gl_FragColor=vec4(.12,.115,.093,a*.30);}'})
 group.add(new T.Mesh(shadeGeo,shadeMat))
 const trees=new T.InstancedMesh(sprites,canopy,crowns.length)
 crowns.forEach((m,i)=>{trees.setMatrixAt(i,m);trees.setColorAt(i,tints[i])});group.add(trees)
 return group
}
export async function inland(){
 const group=new T.Group()
 const [{ground,court},trees,applyReference]=await Promise.all([topography(),vegetation(),fieldProjection()])
 group.add(ground,streets(court),neighborhoods(elevation),trees)
 applyReference(group)
 return group
}

export function jetty(cabin:T.Group){
 const wood=new T.MeshStandardMaterial({color:0x514742,roughness:.67}),foot=new T.MeshStandardMaterial({color:0x444b49,roughness:.81})
 for(const x of [-2.4,0,2.5]){
  const m=new T.Mesh(new T.BoxGeometry(.13,.19,5.6),wood);m.position.set(x,-1.22,.0);cabin.add(m)
  for(const z of [-2.35,-.25,2.18]){const col=new T.Mesh(new T.CylinderGeometry(.14,.17,2.4,16),foot);col.position.set(x,-2.45,z);cabin.add(col)}
 }
}
