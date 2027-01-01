import * as T from 'three'
import {seedWindow} from './fieldView'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import modelUrl from './coast-field.glb?url'
import cardsUrl from './coast-cards.webp'
import colourUrl from './coast-ground.webp'
import asphaltUrl from './aerial_asphalt_01_diff_1k.jpg'
import reliefUrl from './coast-ground-relief.webp'
import colourSmall from './coast-ground-small.webp'
import reliefSmall from './coast-ground-relief-small.webp'
import {boulevard} from './distantTerrain'
import {insideFence,tell} from './telCut'
import {isPromenade} from './telPath'
import {rails} from './railProfile'
import type {WalkSurface} from './navigation'

/** The open coast between the storm berm and the foot of Carmel.
 *
 * One procedural cover function decides, per square metre, where turf, straw,
 * loam and limestone lie. The ground shader, the grass that travels with the
 * eye and the planted shrubs all read it, so nothing floats on a foreign soil.
 * World metres of the walking frame are used throughout. */
export const field={minX:-230,maxX:70,minZ:-190,maxZ:110}
export const inField=(x:number,z:number)=>x>field.minX+4&&x<field.maxX&&z>field.minZ+4&&z<field.maxZ
const SPAN=field.maxX-field.minX

const fract=(v:number)=>v-Math.floor(v)
function hash(x:number,y:number){
 let a=fract(x*.1031),b=fract(y*.1031),c=a
 const d=a*(b+33.33)+b*(c+33.33)+c*(a+33.33);a+=d;b+=d;c+=d
 return fract((a+b)*c)
}
function noise(x:number,y:number){
 const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,s=u*u*(3-2*u),t=v*v*(3-2*v)
 return T.MathUtils.lerp(T.MathUtils.lerp(hash(i,j),hash(i+1,j),s),T.MathUtils.lerp(hash(i,j+1),hash(i+1,j+1),s),t)
}
const step=T.MathUtils.smoothstep
/** CPU twin of coastCover in the shader below. Keep the two in step. */
export function coastCover(x:number,z:number,brush:number,path:number,setback:number){
 const broad=.6*noise(x*.043+40,z*.043+40)+.4*noise(x*.107+79,z*.107+79)
 const fine=.55*noise(x*.41+90,z*.41+90)+.45*noise(x*1.13+200,z*1.13+200)
 const open=step(setback+7*(broad-.5),9,20)
 // Photograph 155: a pale vehicle track follows the berm. A second, narrower
 // one crosses the meadow of photograph 116 from the yard towards Carmel.
 const shore=Math.abs(setback-25-9*(noise(z*.021+5,x*.013+5)-.5)),cross=Math.abs(z+47+7*Math.sin(x*.047)+3*Math.sin(x*.113+1)+40*step(-x,122,190))
 const track=Math.max((1-step(shore+1.1*(fine-.5),1.25,2.5))*step(-z,24,34),(1-step(cross+.9*(fine-.5),.95,1.9))*step(-x,0,14))
 return {track,turf:open*step(broad+.36*(fine-.5)+.28*brush-.50*path-.7*track,.22,.44),dry:step(noise(x*.061+71,z*.061+71)+.25*(fine-.5),.24,.66),
  stone:step(noise(x*.083+97,z*.083+97),.55,.82),broad,fine,open}
}
const coverLibrary=`
 float fieldHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float fieldNoise(vec2 p){
  vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);
  return mix(mix(fieldHash(i),fieldHash(i+vec2(1.,0.)),f.x),mix(fieldHash(i+vec2(0.,1.)),fieldHash(i+vec2(1.,1.)),f.x),f.y);
 }
 struct Cover{float turf,dry,stone,broad,fine,open,track;};
 Cover coastCover(vec2 p,float brush,float path,float setback){
  Cover c;
  c.broad=.6*fieldNoise(p*.043+40.)+.4*fieldNoise(p*.107+79.);
  c.fine=.55*fieldNoise(p*.41+90.)+.45*fieldNoise(p*1.13+200.);
  c.open=smoothstep(9.,20.,setback+7.*(c.broad-.5));
  float shore=abs(setback-25.-9.*(fieldNoise(p.yx*vec2(.021,.013)+5.)-.5));
  float crossing=abs(p.y+47.+7.*sin(p.x*.047)+3.*sin(p.x*.113+1.)+40.*smoothstep(122.,190.,-p.x));
  c.track=max((1.-smoothstep(1.25,2.5,shore+1.1*(c.fine-.5)))*smoothstep(24.,34.,-p.y),(1.-smoothstep(.95,1.9,crossing+.9*(c.fine-.5)))*smoothstep(0.,14.,-p.x));
  c.turf=c.open*smoothstep(.22,.44,c.broad+.36*(c.fine-.5)+.28*brush-.50*path-.7*c.track);
  c.dry=smoothstep(.24,.66,fieldNoise(p*.061+71.)+.25*(c.fine-.5));
  c.stone=smoothstep(.55,.82,fieldNoise(p*.083+97.));
  return c;
 }`

const small=()=>matchMedia('(pointer: coarse)').matches||innerWidth<650
/** Colour layers first, then relief layers. One sampler instead of two keeps
 * the ground shader inside the 16 units that WebGL 2 guarantees. */
async function layers(urls:string[],anisotropy:number){
 const [asphalt,...images]=await Promise.all([asphaltUrl,...urls].map(url=>new T.ImageLoader().loadAsync(url))),n=images[0].width
 const height=images[0].height,data=new Uint8Array(n*height*4*images.length)
 images.forEach((image,i)=>{
  const canvas=document.createElement('canvas');canvas.width=n;canvas.height=height
  const context=canvas.getContext('2d',{willReadFrequently:true})!;context.drawImage(image,0,0)
  data.set(context.getImageData(0,0,n,height).data,i*n*height*4)
  if(!i){
   // RGB holds the soil as before. Only slice zero's unused alpha
   // carries the asphalt luminance, leaving the ground at 16 samplers.
   context.drawImage(asphalt,0,0,n,n)
   const rgba=context.getImageData(0,0,n,n).data
   for(let k=0;k<rgba.length;k+=4)data[k+3]=rgba[k+1]
  }
 })
 const texture=new T.DataArrayTexture(data,n,n,height/n*images.length)
 texture.format=T.RGBAFormat;texture.colorSpace=T.NoColorSpace
 texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter
 texture.generateMipmaps=true;texture.anisotropy=anisotropy;texture.needsUpdate=true
 return texture
}
export async function fieldAssets(){
 const compact=small()
 const [soils,model,cards]=await Promise.all([layers(compact?[colourSmall,reliefSmall]:[colourUrl,reliefUrl],compact?2:8),
  new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(modelUrl),new T.TextureLoader().loadAsync(cardsUrl)])
 cards.colorSpace=T.SRGBColorSpace;cards.anisotropy=4
 return {soils,model:model.scene,cards}
}
type Assets=Awaited<ReturnType<typeof fieldAssets>>

/** Scanned soils over the whole landward terrain, replacing its photo blur. */
export function installFieldGround(mat:T.MeshStandardMaterial,assets:Pick<Assets,'soils'>,rain:{value:number}){
 const previous=mat.onBeforeCompile,program=mat.customProgramCacheKey()
 mat.userData.fieldSoils=assets.soils
 mat.customProgramCacheKey=()=>program+'/coast-field'
 mat.onBeforeCompile=function(shader,renderer){
  previous.call(this,shader,renderer)
  shader.uniforms.fieldSoils={value:assets.soils};shader.uniforms.fieldRain=rain
  const marker=' // Contact with the slip boulders has its own mapped footprint.'
  if(!shader.fragmentShader.includes(marker))throw new Error('Coast field: ground shader changed')
  shader.fragmentShader=`precision highp sampler2DArray;
   uniform sampler2DArray fieldSoils;uniform float fieldRain;`+shader.fragmentShader.replace('void main() {',`${coverLibrary}
   // Two unrelated scales of the same scan. The coarse one takes over with
   // distance, before the fine one could show its repeat.
   Aggregate soil(float layer,vec2 p,float metres,mat2 turn,float reach,vec2 dx,vec2 dy){
    mat2 wide=mat2(.6,-.8,.8,.6)*turn;
    vec2 uv=turn*p/metres,far=wide*p/(metres*4.7)+.37;
    vec3 a=textureGrad(fieldSoils,vec3(uv,layer),turn*dx/metres,turn*dy/metres).rgb;
    vec3 b=textureGrad(fieldSoils,vec3(far,layer),wide*dx/(metres*4.7),wide*dy/(metres*4.7)).rgb;
    vec3 r=textureGrad(fieldSoils,vec3(uv,layer+5.),turn*dx/metres,turn*dy/metres).rgb;
    return Aggregate(pow(mix(a,b,.30+.55*reach),vec3(2.2)),vec2(2.*r.r-1.,1.-2.*r.g)*turn,r.b);
   }
   void main() {`).replace(marker,`
   float fieldIn=smoothstep(6.5+shoreReach,14.+1.5*shoreReach,easting+3.4*(fieldNoise(ss*.31)-.5)+1.6*(fieldNoise(ss*1.7)-.5));
   // Asphalt, yards and the surveyed Carmel slopes keep their own material.
   fieldIn*=(1.-settlement)*(1.-planted)*(1.-.78*smoothstep(205.,350.,length(land)));
   if(fieldIn>.002){
    Cover cover=coastCover(ss,belt.x,belt.y,easting);
    float reach=smoothstep(7.,46.,cameraRange),grain=.5*fieldNoise(ss*2.9)+.5*fieldNoise(ss*7.3);
    float steep=1.-smoothstep(.80,.965,abs((normalize(vNormal)*mat3(viewMatrix)).y));
    Aggregate bed=soil(0.,ss,2.1,mat2(.8,.6,-.6,.8),reach,gradX,gradY);
   float loam=clamp(smoothstep(.30,.66,cover.broad*.55+cover.fine*.45)+.35*belt.y-.55*cover.track,0.,1.);
    bed=grade(bed,soil(1.,ss,2.7,mat2(.96,-.28,.28,.96),reach,gradX,gradY),loam);
    float rubble=clamp(cover.stone*(.55+.6*cover.fine)+steep,0.,1.)*(1.-.7*max(belt.y,cover.track));
    if(rubble>.01)bed=grade(bed,soil(4.,ss,3.9,mat2(.28,.96,-.96,.28),reach,gradX,gradY),rubble);
    // Straw litter reaches past the living turf and frays along its rim.
    float litter=clamp(smoothstep(.02,.62,cover.turf+.42*(grain-.42)),0.,1.);
    if(litter>.01)bed=grade(bed,soil(2.,ss,1.9,mat2(.6,.8,-.8,.6),reach,gradX,gradY),litter*.94);
    float green=cover.turf*(1.-cover.dry)*smoothstep(.25,.6,cover.fine+.3*(grain-.4));
    if(green>.01)bed=grade(bed,soil(3.,ss,1.6,mat2(.92,-.39,.39,.92),reach,gradX,gradY),green*.85);
    float photo=clamp(dot(diffuseColor.rgb,vec3(.3,.59,.11))/.19,.62,1.32);
    vec3 earth=bed.tint*mix(vec3(.80,.76,.70),vec3(1.05,1.03,1.),cover.broad)*(.70+.42*bed.height)*mix(1.,photo,.34);
    earth*=mix(1.,.80+.36*grain,1.-reach);
    earth*=1.+.16*cover.track;
    // Light that the stems keep from the soil.
    earth*=1.-.44*cover.turf*(1.-smoothstep(60.,140.,cameraRange));
    // Beyond the last grass blade the ground itself carries the colour of the stand.
    float stand=smoothstep(34.,110.,cameraRange);
    vec3 sward=mix(vec3(.150,.140,.070),vec3(.300,.236,.158),cover.dry)*(.72+.62*cover.fine);
    earth=mix(earth,sward,stand*cover.turf*.72);
    // Evergreen maquis on the slopes that nobody walks: dark crowns with
    // straw and limestone between them, resolved down to two metres.
    float slopes=smoothstep(150.,240.,-land.x)+smoothstep(-185.,-235.,ss.y);
    float crowns=fieldNoise(ss*.052+13.)*.42+fieldNoise(ss*.17+7.)*.33+fieldNoise(ss*.47)*.25;
    float maquis=smoothstep(.45,.56,crowns)*clamp(slopes,0.,1.);
    // From the observation heights the shrubs stand too far off to be drawn
    // one by one, so their crowns and the denser straw are carried by the soil.
    float aloft=smoothstep(11.,30.,cameraPosition.y)*smoothstep(45.,120.,cameraRange);
    earth=mix(earth,sward*vec3(.62,.66,.58),aloft*cover.turf*.62);
    maquis=max(maquis,aloft*smoothstep(.37,.52,crowns+.10*(cover.fine-.5))*cover.turf*.88);
    earth=mix(earth,mix(vec3(.030,.040,.018),vec3(.085,.098,.045),fieldNoise(ss*.83+3.)*.6+.4*cover.fine),maquis*.90);
    // Gravel and bare soil inside the preserved sectors. Reuse the
    // scanned field layers: no seventeenth fragment sampler.
    vec2 pitDelta=ss-vec2(${tell.x.toFixed(3)},${tell.z.toFixed(3)});
    vec2 pitUV=mat2(.982,-.189,.189,.982)*pitDelta;
    vec2 rim=abs(pitUV)-vec2(${tell.w.toFixed(3)},${tell.h.toFixed(3)});
    float archaeology=1.-smoothstep(-1.63,.15,max(rim.x,rim.y)+.52*(cover.fine-.5));
    if(archaeology>.002){
     Aggregate chips=soil(4.,ss,1.88,mat2(.6,.8,-.8,.6),reach,gradX,gradY);
     float debris=clamp(1.16*steep+.79*cover.fine+.6*chips.height-.36,.0,.93);
     vec3 sediment=mix(bed.tint*vec3(.91,.7,.56),chips.tint*vec3(1.37,1.06,.83),debris);
     sediment*=.74+.74*chips.height+.28*cover.fine;
     earth=mix(earth,sediment,archaeology);
     bed.slope=mix(bed.slope,1.35*chips.slope,debris*archaeology);
    }
    earth*=mix(vec3(.80),vec3(.46,.47,.48),fieldRain);
    float hold=1.-.45*smoothstep(260.,900.,cameraRange);
    diffuseColor.rgb=mix(diffuseColor.rgb,earth,fieldIn*hold);
    roughnessFactor=mix(roughnessFactor,mix(.97,.66+.2*bed.height,fieldRain),fieldIn);
    wetSlope=mix(wetSlope,bed.slope*1.15*(1.-smoothstep(20.,85.,cameraRange)),fieldIn);
   }
${marker}`)
 }
 mat.needsUpdate=true
}

/** Height and habitat of the finished terrain seen from straight above, with
 * walls, paving and roads cut out. Rendered once, then read by the grass. */
function survey(gl:T.WebGLRenderer,ground:T.Mesh,solids:T.Object3D[],size:number){
 const map=new T.WebGLRenderTarget(size,size,{type:T.HalfFloatType,format:T.RGBAFormat,minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false})
 const cam=new T.OrthographicCamera(-SPAN/2,SPAN/2,SPAN/2,-SPAN/2,1,320)
 cam.position.set((field.minX+field.maxX)/2,300,(field.minZ+field.maxZ)/2);cam.up.set(0,0,-1);cam.lookAt(cam.position.x,0,cam.position.z);cam.updateMatrixWorld();cam.layers.enableAll()
 const shade=(vertex:string,attributes:string,out:string)=>new T.ShaderMaterial({side:T.DoubleSide,
  vertexShader:attributes+'varying vec4 site;varying float top;void main(){vec3 transformed=position;vec4 w=vec4(position,1.);\n#ifdef USE_INSTANCING\nw=instanceMatrix*w;\n#endif\nw=modelMatrix*w;top=w.y;'+vertex+'gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader:'varying vec4 site;varying float top;void main(){gl_FragColor='+out+';}'})
 const soil=shade('site=vec4(living.x,living.y,bank.x,0.);','attribute vec4 living;attribute vec2 bank;','vec4(top,site.x,site.y,site.z)')
 // The filtered occupancy channel must reject even a small fraction
 // of a railing or an exclusion mask. Otherwise interpolation drags
 // nearby grass up to the height of a roof or a temporary mask.
 const built=shade('site=vec4(0.);','','vec4(0.,0.,4096.,0.)')
 const target=gl.getRenderTarget(),auto=gl.autoClear,shadow=gl.shadowMap.needsUpdate,scene=new T.Scene();scene.matrixWorldAutoUpdate=false
 const clear=gl.getClearColor(new T.Color()),alpha=gl.getClearAlpha()
 gl.setRenderTarget(map);gl.setClearColor(0,0);gl.clear();gl.autoClear=false;gl.shadowMap.needsUpdate=false
 // Borrow the objects for one draw. Their real parents are untouched.
 const draw=(objects:T.Object3D[],material:T.Material)=>{scene.children=objects;scene.overrideMaterial=material;gl.render(scene,cam)}
 // The boulevard is painted on the terrain. Mask its carriageways and
 // the space between the rails in this one overhead pass, before seeding.
 const corridor:number[]=[]
 for(let d=-570;d<70;d+=4){
  for(const [t,side] of [[d,-1],[d,1],[d+4,-1],[d+4,-1],[d,1],[d+4,1]]){
   const [x,z]=boulevard(t,side*8.82)
   corridor.push(x,49,z)
  }
  for(const [t,side] of [[d,-1],[d,1],[d+4,-1],[d+4,-1],[d,1],[d+4,1]]){
   const p=rails[side<0?0:1].sample(t,undefined,-side*3.55)
   corridor.push(p.x,49,p.z)
  }
 }
 const mask=new T.Mesh(new T.BufferGeometry(),built)
 mask.geometry.setAttribute('position',new T.Float32BufferAttribute(corridor,3))
 mask.matrixWorld.copy(ground.matrixWorld)
 const pit=new T.Mesh(new T.PlaneGeometry(2*tell.w-1,2*tell.h-1),built)
 pit.position.set(tell.x,42,tell.z);pit.rotation.set(-Math.PI/2,-tell.angle,0,'YXZ')
 pit.updateMatrixWorld(true)
 draw([ground],soil);draw([...solids,mask,pit],built)
 mask.geometry.dispose();pit.geometry.dispose()
 scene.children=[];gl.setRenderTarget(target);gl.setClearColor(clear,alpha);gl.autoClear=auto;gl.shadowMap.needsUpdate=shadow;soil.dispose();built.dispose()
 return map
}

const placement=`
 attribute vec3 fieldSeed;
 uniform sampler2D siteMap;uniform vec2 fieldCentre;uniform vec3 fieldEye;uniform float fieldSpan,fieldGust;
 varying vec3 fieldTint;varying float fieldRise;
 ${coverLibrary}
 vec4 siteAt(vec2 p){return texture2D(siteMap,vec2((p.x-(${field.minX.toFixed(1)}))/${SPAN.toFixed(1)},1.-(p.y-(${field.minZ.toFixed(1)}))/${SPAN.toFixed(1)}));}
 mat2 fieldTurn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
`
type Ring={mesh:T.Mesh,span:number,ahead:number,centre:{value:T.Vector2},select?:ReturnType<typeof seedWindow>}
type Shared={siteMap:{value:T.Texture},fieldEye:{value:T.Vector3},fieldGust:{value:number}}
/** Instances sit on a fixed world lattice. Only the window onto it moves. */
function ring(source:T.BufferGeometry,material:T.Material,shared:Shared,span:number,count:number,ahead:number,seed:number,vertex:string,fragment='',growth?:number|'stone'):Ring{
 const g=new T.InstancedBufferGeometry()
 g.index=source.index;for(const name of ['position','normal','uv'])if(source.attributes[name])g.setAttribute(name,source.attributes[name])
 const n=Math.floor(Math.sqrt(count)),seeds=new Float32Array(n*n*3)
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){const k=j*n+i;seeds.set([(i+hash(k+seed,3))/n,(j+hash(k+seed,7))/n,hash(k+seed,13)],3*k)}
 // A shuffled order lets a lower density draw a prefix without stripes.
 for(let k=n*n-1;k>0;k--){const m=Math.floor(hash(k,seed+91)*(k+1));for(let c=0;c<3;c++){const v=seeds[3*k+c];seeds[3*k+c]=seeds[3*m+c];seeds[3*m+c]=v}}
 g.setAttribute('fieldSeed',new T.InstancedBufferAttribute(seeds,3));g.instanceCount=n*n
 const centre={value:new T.Vector2()}
 const m=material.clone();m.customProgramCacheKey=()=>'coast-ring/'+seed
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,shared,{fieldCentre:centre,fieldSpan:{value:span}})
  s.vertexShader=placement+s.vertexShader
   .replace('#include <beginnormal_vertex>',`vec2 home=fieldSeed.xy*fieldSpan;home+=fieldSpan*floor((fieldCentre-home)/fieldSpan+.5);
    float lot=fieldHash(home*7.31+fieldSeed.z*19.),turnLot=fieldHash(home*3.17+11.);
    vec4 site=siteAt(home);Cover cover=coastCover(home,site.y,min(1.,site.z),site.w);
    float built=step(1.02,site.z);
    vec2 edge=abs(home-fieldCentre)/(.5*fieldSpan);float fade=1.-smoothstep(.80,.98,max(edge.x,edge.y));
    // Never extend the final row of the overhead depth map beyond
    // the sampled field. The real coast falls away below that row.
    vec2 margin=min(home-vec2(${field.minX.toFixed(1)},${field.minZ.toFixed(1)}),
      vec2(${field.maxX.toFixed(1)},${field.maxZ.toFixed(1)})-home);
    fade*=smoothstep(.34,2.35,min(margin.x,margin.y));
    float eyeRange=distance(home,fieldEye.xz);mat2 turn=fieldTurn(turnLot*6.2832);
    vec3 objectNormal=vec3(0.,1.,0.);fieldTint=vec3(1.);fieldRise=0.;`)
   .replace('#include <begin_vertex>','vec3 transformed=position;\n'+vertex)
  s.fragmentShader='varying vec3 fieldTint;varying float fieldRise;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+fragment)
  if(fragment)s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
 }
 const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.layers.set(3);mesh.matrixAutoUpdate=false
 return {mesh,span,ahead,centre,select:growth?seedWindow(g,span,growth):undefined}
}

// Dry-season colour of the stand, shared by blades, cards and the far ground.
const bladeTint='vec3 straw=vec3(1.52,1.34,1.22),olive=vec3(1.02,1.06,.70);fieldTint=mix(olive,straw,clamp(cover.dry+.5*(lot-.5),0.,1.))*(.74+.52*fieldHash(home*5.3+2.));'
const bladeMotion=`
  float lift=transformed.y,wave=sin(.37*home.x-.53*home.y+1.9*fieldGust)+.4*sin(1.3*home.x+.9*home.y+3.7*fieldGust+6.*lot);
  transformed.xz+=lift*lift*(.34*wave+.18)*vec2(-.96,-.28);
  // The visitor's legs part the stems for a moment.
  vec2 away=home-fieldEye.xz;float press=(1.-smoothstep(.12,.62,length(away)))*step(fieldEye.y-site.x,2.3);
  transformed.xz+=normalize(away+vec2(.001))*press*lift*1.1;transformed.y*=1.-.62*press;`
const bladeFragment='diffuseColor.rgb*=fieldTint*(.34+.86*smoothstep(0.,.62,fieldRise));'

function merged(root:T.Object3D,name:string){
 const mesh=root.getObjectByName(name) as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>|undefined
 if(!mesh?.isMesh)throw new Error('Coast field: missing '+name)
 mesh.updateWorldMatrix(true,false);const geometry=mesh.geometry.clone().applyMatrix4(mesh.matrixWorld)
 return {geometry,material:mesh.material}
}
/** Crossed photographs. Tiles count from the lower left of the 4 × 4 sheet. */
function cardGeometry(tiles:number[],size:number,sink=0){
 const p:number[]=[],n:number[]=[],uv:number[]=[],index:number[]=[]
 tiles.forEach((tile,i)=>{
  const a=i*Math.PI/2,c=Math.cos(a)*size/2,s=Math.sin(a)*size/2,u=tile%4/4,v=Math.floor(tile/4)/4,k=p.length/3
  for(const [side,top] of [[-1,0],[1,0],[1,1],[-1,1]]){
   p.push(side*c,top*size-sink,side*s);n.push(side*.55*Math.cos(a),.45+.55*top,side*.55*Math.sin(a));uv.push(u+(side*.496+.5)/4,v+(.003+.994*top)/4)
  }
  index.push(k,k+1,k+2,k,k+2,k+3)
 })
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index);return g
}

type Habitat=(x:number,z:number)=>{brush:number,path:number,setback:number,blocked:boolean}
type Shade={plant(x:number,z:number,w:number,v:number,weight:number):void}
const kinds=[ // model, card edge length and share of the trunk below ground
 {name:'lentisk_a',tile:0,size:2.516,sink:.72,h:[1.0,2.15],hue:[.37,.50,.31]},
 {name:'lentisk_b',tile:1,size:1.963,sink:.54,h:[.85,1.65],hue:[.46,.57,.32]},
 {name:'scrub_a',tile:2,size:3.807,sink:.70,h:[.70,1.4],hue:[.80,.84,.64]},
 {name:'broom_a',tile:3,size:.921,sink:.12,h:[.45,.85],hue:[1.20,1.14,.84]}
] as const

export function coastField(gl:T.WebGLRenderer,assets:Assets,ground:T.Mesh,solids:T.Object3D[],nav:WalkSurface,floor:(x:number,z:number)=>number,habitat:Habitat,trees:readonly (readonly [number,number,number])[],shade:Shade,gust:{value:number}){
 const compact=small(),group=new T.Group();group.name='Open coast'
 const site=survey(gl,ground,solids,compact?1024:2048)
 const shared:Shared={siteMap:{value:site.texture},fieldEye:{value:new T.Vector3()},fieldGust:gust}
 const model=assets.model;model.updateMatrixWorld(true)
 const leaf=(map:T.Texture|null)=>new T.MeshLambertMaterial({map,alphaTest:.34,alphaToCoverage:!compact,side:T.DoubleSide})
 const rings:Ring[]=[],add=(r:Ring)=>{rings.push(r);group.add(r.mesh)}

 // 1. Modelled tufts at the visitor's feet, photographs of them beyond.
 const nearSpan=compact?8:12
 const tufts=[['tuft_a',.20,1.9],['tuft_b',.16,2.5],['tuft_c',.38,2.5],['tuft_d',.26,3.0]] as const
 tufts.forEach(([name,share,grow],i)=>{
  const {geometry,material}=merged(model,name)
  add(ring(geometry,leaf(material.map),shared,nearSpan,(compact?420:3400)*share,.22,101+i,`
   float keep=step(lot,cover.turf*.93+.05*cover.open)*(1.-built)*step(.6,site.x);
   float size=${grow.toFixed(2)}*(.52+.68*turnLot)*(.70+.5*cover.turf)*fade*keep;
   fieldRise=clamp(position.y/.2,0.,1.);transformed.xz=turn*transformed.xz;transformed*=size;${bladeMotion}${bladeTint}
   transformed+=vec3(home.x,site.x-.012,home.y);`,bladeFragment,grow))
 })
 const tuftCards=[[8,12,.239],[9,13,.235],[10,14,.365],[11,15,.161]]
 const spans=compact?[[34,3400,2.9,.30]]:[[40,21000,2.7,.30],[136,24000,4.6,.34]]
 spans.forEach(([span,count,grow,ahead],level)=>tuftCards.forEach(([a,b,size],i)=>{
  const inner=level?spans[level-1][0]:nearSpan
  add(ring(cardGeometry([a,b],size),leaf(assets.cards),shared,span,count*[.20,.16,.38,.26][i],ahead,201+level*10+i,`
   float keep=step(lot,cover.turf*${level?'.95':'.98'}+.04*cover.open)*(1.-built)*step(.6,site.x);
   float arrive=smoothstep(${(inner*.26).toFixed(1)},${(inner*.46).toFixed(1)},eyeRange);
   float size=${(grow*(i===3?1.45:1)).toFixed(2)}*(.52+.68*turnLot)*(.70+.5*cover.turf)*fade*keep*arrive;
   fieldRise=clamp(position.y/${(size*.7).toFixed(3)},0.,1.);transformed.xz=turn*transformed.xz;transformed*=size;${bladeMotion}${bladeTint}
   transformed+=vec3(home.x,site.x-.02,home.y);`,bladeFragment))
 }))

 // 2. Loose limestone, from grit to fist size.
 const pale=(m:T.MeshStandardMaterial)=>{
  const out=m.clone();out.roughness=.95;out.metalness=0;out.envMapIntensity=.5
  out.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nfloat stoneLight=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=mix(vec3(stoneLight),diffuseColor.rgb,.12)*vec3(1.44,1.30,1.08)+vec3(.060,.052,.038);')}
  return out
 }
 ;(['stone_a','stone_b','stone_c'] as const).forEach((name,i)=>{
  const {geometry,material}=merged(model,name),m=pale(material),base=m.onBeforeCompile
  const r=ring(geometry,m,shared,compact?10:19,(compact?160:900),.24,301+i,`
   float keep=step(lot,.13+.62*cover.stone+.16*cover.open*(1.-cover.turf))*(1.-built)*step(5.,site.w)*step(.5,site.x);
   float size=(.16+.52*turnLot*turnLot+1.75*pow(fieldSeed.z,7.))*fade*keep;
   transformed.xz=turn*transformed.xz;transformed*=size;transformed+=vec3(home.x,site.x-.011*size,home.y);`,'','stone')
  const own=r.mesh.material as T.Material,place=own.onBeforeCompile
  own.onBeforeCompile=function(s,g){place.call(this,s,g);base.call(this,s,g);s.vertexShader=s.vertexShader.replace('vec3 objectNormal=vec3(0.,1.,0.);','vec3 objectNormal=normal;objectNormal.xz=turn*objectNormal.xz;')}
  add(r)
 })

 // 3. Shrubs and boulders keep fixed places, chosen by the same cover.
 let state=90121;const rand=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296
 const free=(x:number,z:number,y:number)=>x> -167&&x<41&&z> -149&&z<39?nav.clear(x,z,y,.05)&&!nav.paved(x,z,(nav.floorBelow(x,z,y+.3)??y)):true
 type Plant={x:number,y:number,z:number,matrix:T.Matrix4,tint:T.Color,reach:number}
 const stands:Plant[][]=kinds.map(()=>[]),q=new T.Quaternion(),up=new T.Vector3(0,1,0),tilt=new T.Quaternion(),axis=new T.Vector3()
 const turned=(a:number,lean:number)=>q.setFromAxisAngle(up,a).premultiply(tilt.setFromAxisAngle(axis.set(rand()-.5,0,rand()-.5).normalize(),lean*rand()))
 const target=compact?1500:3300
 for(let tries=0,planted=0;tries<26000&&planted<target;tries++){
  const x=field.minX+6+rand()*(SPAN-14),z=field.minZ+6+rand()*(SPAN-12),h=habitat(x,z)
  if(h.setback<13||h.path>.25||h.blocked)continue
  const c=coastCover(x,z,h.brush,h.path,h.setback),grove=noise(x*.071+300,z*.071+300)
  // Dry scrub crowds the shoulders of the track, evergreens stand in groves.
  const verge=c.track<.2&&h.setback>17&&h.setback<34&&z<-30?.85:0
  if(c.track>.12||rand()>Math.max(verge,.06+.9*step(grove,.50,.74))*(.25+.75*c.turf))continue
  const y=floor(x,z);if(y<1||!free(x,z,y))continue
  // Tall evergreens inland, wind-pruned scrub towards the sea.
  const shelter=step(h.setback,20,85),roll=rand(),k=verge?(roll<.06?1:roll<.55?2:3):roll<.26+.14*shelter?0:roll<.50+.10*shelter?1:roll<.76?2:3,kind=kinds[k]
  // Several crowns close into one mound, tallest in the middle.
  for(let m=0,crowns=verge?2+Math.floor(rand()*3):1+Math.floor(rand()*4),cx=x,cz=z;m<crowns;m++){
  const x=m?cx+(rand()-.5)*2.1*kind.h[1]:cx,z=m?cz+(rand()-.5)*2.1*kind.h[1]:cz,y=floor(x,z)
  if(m&&(y<1||isPromenade(x,z,1.12)||insideFence(x,z,.82)||habitat(x,z).path>.3||!free(x,z,y)))continue
  const tall=T.MathUtils.lerp(kind.h[0],kind.h[1],rand()**1.5)*(.62+.38*shelter)*(m?.62+.3*rand():1),grow=tall/(kind.size*.9-kind.sink)*(k===2?1.25:1)
  const wide=grow*(1.05+.35*rand()),reach=kind.size*.36*wide
  const v=.80+.42*rand(),tint=new T.Color(kind.hue[0]*v*(1+.22*c.dry),kind.hue[1]*v,kind.hue[2]*v)
  stands[k].push({x,y,z,reach,tint,matrix:new T.Matrix4().compose(new T.Vector3(x,y-kind.sink*grow,z),turned(rand()*6.28,.16),new T.Vector3(wide,grow,wide))})
  shade.plant(x,z,reach*1.25,reach*1.15,.62);planted++
  // Foliage parts for the visitor. One slim stem per mound stays solid, so
  // neighbouring crowns can never close into a pocket.
  if(!m&&tall>1.3)post(nav,x,z,y,.14,tall*.62)
  }
 }
 // Surveyed trees: multi-stemmed crowns of the same evergreen, not sunk.
 for(const [x,z,h] of trees){
  const y=floor(x,z);if(y<1||!free(x,z,y))continue
  const tall=T.MathUtils.clamp(h*.72,2.5,4.6)
  for(let m=0;m<2;m++){
   const kind=kinds[2],grow=tall*(m?.72:1)/(kind.size*.68),wide=grow*(1.02+.3*rand()),xx=x+m*(rand()-.5)*tall*.5,zz=z+m*(rand()-.5)*tall*.5,v=.66+.22*rand()
   stands[2].unshift({x:xx,y:floor(xx,zz),z:zz,reach:kind.size*.4*wide,tint:new T.Color(kind.hue[0]*v,kind.hue[1]*v,kind.hue[2]*v),matrix:new T.Matrix4().compose(new T.Vector3(xx,floor(xx,zz)-.06*grow,zz),turned(rand()*6.28,.1),new T.Vector3(wide,grow,wide))})
   shade.plant(xx,zz,tall*.42,tall*.38,.60)
  }
  post(nav,x,z,y,T.MathUtils.clamp(tall*.15,.35,.65),2.2)
 }
 const bend=(m:T.Material,h:number)=>{
  m.onBeforeCompile=s=>{
   s.uniforms.fieldGust=gust
   s.vertexShader='uniform float fieldGust;varying float fieldRise;\n'+s.vertexShader
    .replace('#include <beginnormal_vertex>',`vec3 objectNormal=normalize(mix(normal,vec3(position.x,position.y*.7+.15,position.z)/${h.toFixed(2)},.72));`)
    .replace('#include <begin_vertex>',`vec3 transformed=position;fieldRise=clamp(position.y/${h.toFixed(2)},0.,1.);
     #ifdef USE_INSTANCING
      vec2 rootAt=instanceMatrix[3].xz;float sway=sin(.31*rootAt.x-.44*rootAt.y+1.5*fieldGust)+.35*sin(5.*position.x+4.3*fieldGust+rootAt.y);
      transformed.xz+=fieldRise*fieldRise*sway*.016*${h.toFixed(2)};
     #endif`)
   s.fragmentShader='varying float fieldRise;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nif(length(vViewPosition)<.70+.95*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))))discard; // leaves pressed against the lens\ndiffuseColor.rgb*=1.42*(.24+.92*smoothstep(.02,.80,fieldRise));').replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
  }
  m.customProgramCacheKey=()=>'coast-shrub/'+h.toFixed(2);return m
 }
 const crowds=kinds.map((kind,k)=>{
  const plants=stands[k],{geometry,material}=merged(model,kind.name),card=cardGeometry([kind.tile,kind.tile+4],kind.size),h=kind.size*.86
  const limit=Math.min(plants.length,compact?10:40)
  const near=new T.InstancedMesh(geometry,bend(leaf(material.map),h),Math.max(1,limit)),far=new T.InstancedMesh(card,bend(leaf(assets.cards),h),Math.max(1,plants.length))
  const cast=new T.InstancedMesh(card,new T.MeshBasicMaterial({map:assets.cards,alphaTest:.3,side:T.DoubleSide,colorWrite:false,depthWrite:false}),Math.max(1,plants.length))
  plants.forEach((p,i)=>cast.setMatrixAt(i,p.matrix));cast.count=plants.length;cast.castShadow=true
  for(const mesh of [near,far]){mesh.receiveShadow=true;mesh.setColorAt(0,new T.Color());mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.instanceColor!.setUsage(T.DynamicDrawUsage)}
  for(const mesh of [near,far,cast]){mesh.frustumCulled=false;mesh.layers.set(3);group.add(mesh)}
  return {plants,near,far,limit}
 })
 const rockNames=['a','b','c','d'],rocks:T.Matrix4[][]=rockNames.map(()=>[]),hulls=rockNames.map(n=>merged(model,'hull_'+n).geometry)
 for(let tries=0,set=0;tries<4000&&set<(compact?26:44);tries++){
  const x=-160+rand()*190,z=-144+rand()*176,h=habitat(x,z),c=coastCover(x,z,h.brush,h.path,h.setback)
  if(h.setback<11||h.path>.2||c.track>.05||h.blocked||rand()>.18+.8*c.stone)continue
  set++
  for(let i=0,n=2+Math.floor(rand()*5);i<n;i++){
   const a=rand()*6.28,r=i?.5+rand()*1.7:0,xx=x+r*Math.cos(a),zz=z+r*Math.sin(a),y=floor(xx,zz)
   if(y<.9||isPromenade(xx,zz,1.1)||insideFence(xx,zz,.32)||!free(xx,zz,y))continue
   const k=Math.floor(rand()*4),s=(i?1.2+2.6*rand():3.1+3.3*rand()),m=new T.Matrix4().compose(new T.Vector3(xx,y-.028*s,zz),turned(rand()*6.28,.35),new T.Vector3(s*(1+.35*rand()),s*(.8+.4*rand()),s))
   rocks[k].push(m);shade.plant(xx,zz,.19*s,.18*s,.8)
   if(s>1.9){
    const g=hulls[k],pos=g.getAttribute('position'),ix=g.index!,v=Array.from({length:pos.count},(_,j)=>new T.Vector3().fromBufferAttribute(pos,j).applyMatrix4(m))
    for(let j=0;j<ix.count;j+=3)nav.add(v[ix.getX(j)],v[ix.getX(j+1)],v[ix.getX(j+2)])
   }
  }
 }
 rockNames.forEach((n,k)=>{
  const {geometry,material}=merged(model,'rock_'+n),mesh=new T.InstancedMesh(geometry,pale(material),Math.max(1,rocks[k].length))
  rocks[k].forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.count=rocks[k].length;mesh.castShadow=mesh.receiveShadow=true;mesh.computeBoundingSphere();group.add(mesh)
 })
 hulls.forEach(g=>g.dispose())

 const frustum=new T.Frustum(),clip=new T.Matrix4()
 const last=new T.Vector3(Infinity,0,0),view=new T.Vector3(),range=compact?7:15
 return {group,counts:{shrubs:stands.map(s=>s.length),rocks:rocks.map(r=>r.length)},
  update(camera:T.Camera){
   const eye=shared.fieldEye.value.setFromMatrixPosition(camera.matrixWorld)
   const close=eye.y<30&&eye.z>field.minZ&&eye.z<field.maxZ&&eye.x>field.minX+4&&eye.x<field.maxX
   camera.getWorldDirection(view);const flat=Math.hypot(view.x,view.z)||1
   if(close)frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   for(const r of rings){
    r.mesh.visible=close
    if(!close)continue
    const k=r.span*r.ahead/flat
    r.centre.value.set(eye.x+view.x*k,eye.z+view.z*k)
    r.select?.(frustum,clip,r.centre.value,eye)
   }
   if(last.distanceToSquared(eye)<1.2)return
   last.copy(eye)
   for(const {plants,near,far,limit} of crowds){
    near.count=far.count=0
    for(const p of plants){
     const mesh=near.count<limit&&Math.hypot(p.x-eye.x,p.z-eye.z,p.y-eye.y)<range?near:far
     mesh.setMatrixAt(mesh.count,p.matrix);mesh.setColorAt(mesh.count++,p.tint)
    }
    for(const mesh of [near,far]){mesh.visible=mesh.count>0;mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor!.needsUpdate=true}
   }
  },
  dispose(){site.dispose();assets.soils.dispose();assets.cards.dispose()}
 }
}
/** A slim upright prism keeps the visitor out of the woody heart of a bush. */
function post(nav:WalkSurface,x:number,z:number,y:number,r:number,h:number){
 for(let i=0;i<5;i++){
  const a=i*Math.PI*.4,b=(i+1)*Math.PI*.4,p={x:x+r*Math.cos(a),y:y-.1,z:z+r*Math.sin(a)},s={x:x+r*Math.cos(b),y:y-.1,z:z+r*Math.sin(b)}
  nav.add(p,s,{...s,y:y+h});nav.add(p,{...s,y:y+h},{...p,y:y+h})
 }
}
