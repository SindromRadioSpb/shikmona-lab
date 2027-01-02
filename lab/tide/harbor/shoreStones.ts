import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import shoreline from './landscapeShoreline.json'
import type {Terrain} from './landscapeHabitat'
import {gardenRandom} from './gardenSprigs'
import type {WalkSurface} from './navigation'
import modelURL from './shore-stones.glb?url'
import colourURL from './shore-stones-colour.webp'
import reliefURL from './shore-stones-relief.webp'
import smallColourURL from './shore-stones-colour-small.webp'
import smallReliefURL from './shore-stones-relief-small.webp'

const SHAPES=8,LEVELS=['low','mid','far'] as const
const CS=Math.cos(38*Math.PI/180),SN=Math.sin(38*Math.PI/180)
export const waterEdge=(z:number)=>{
 const u=T.MathUtils.clamp((z+132)*2,0,shoreline.length-1.001),i=Math.floor(u)
 return T.MathUtils.lerp(shoreline[i],shoreline[i+1],u-i)
}

/** Eight layers stacked in one image become one array: two units for all stones. */
async function layers(url:string,colour:boolean){
 const image=await new T.ImageLoader().loadAsync(url),n=image.width
 const canvas=document.createElement('canvas');canvas.width=n;canvas.height=n*SHAPES
 const ctx=canvas.getContext('2d',{willReadFrequently:true})!;ctx.drawImage(image,0,0)
 const map=new T.DataArrayTexture(new Uint8Array(ctx.getImageData(0,0,n,n*SHAPES).data.buffer),n,n,SHAPES)
 map.format=T.RGBAFormat;map.colorSpace=colour?T.SRGBColorSpace:T.NoColorSpace
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true
 return map
}
export async function loadShoreStones(){
 live.clear()
 const compact=matchMedia('(pointer: coarse)').matches||innerWidth<650
 const [model,colour,relief]=await Promise.all([new GLTFLoader().loadAsync(modelURL),layers(compact?smallColourURL:colourURL,true),layers(compact?smallReliefURL:reliefURL,false)])
 model.scene.updateMatrixWorld(true)
 const shapes=Array.from({length:SHAPES},(_,k)=>LEVELS.map(level=>{
  const node=model.scene.getObjectByName(level+k)
  if(!(node instanceof T.Mesh))throw Error('Missing shore stone '+level+k)
  const source=node.geometry as T.BufferGeometry,p=source.getAttribute('position'),n=source.getAttribute('normal'),uv=source.getAttribute('uv')
  // Plain floats: the node scale is applied once, and the walk surface reads the same numbers.
  const g=new T.BufferGeometry(),xyz=new Float32Array(p.count*3),dir=new Float32Array(p.count*3),st=new Float32Array(p.count*2)
  const s=node.matrixWorld.getMaxScaleOnAxis()
  for(let i=0;i<p.count;i++){
   xyz.set([p.getX(i)*s,p.getY(i)*s,p.getZ(i)*s],i*3);dir.set([n.getX(i),n.getY(i),n.getZ(i)],i*3);st.set([uv.getX(i),uv.getY(i)],i*2)
  }
  g.setAttribute('position',new T.BufferAttribute(xyz,3));g.setAttribute('normal',new T.BufferAttribute(dir,3));g.setAttribute('uv',new T.BufferAttribute(st,2))
  g.setIndex(source.index);g.computeBoundingBox();g.computeBoundingSphere();return g
 }))
 return {shapes,colour,relief,compact}
}
export type StoneModels=Awaited<ReturnType<typeof loadShoreStones>>

/** One stone on the ground. Positions are in the map frame of the terrain. */
export type Stone={matrix:T.Matrix4,at:T.Vector3,radius:number,top:number,shape:number,tint:T.Color,seat:T.Vector4}

// Linear albedo, read by eye from photographs 010, 120, 154, 162, 196 and 204.
const PALE=[[.52,.46,.36],[.47,.42,.34],[.56,.51,.42],[.42,.39,.33]],OCHRE=[[.46,.31,.17],[.40,.28,.16],[.50,.37,.22]]
const GREY=[[.30,.29,.26],[.24,.235,.215],[.36,.345,.31]],DARK=[[.115,.10,.082],[.16,.135,.105],[.09,.085,.075]]
export function stoneTone(pick:number,shade:number,index:number,target:T.Color){
 const set=pick<.44?PALE:pick<.72?OCHRE:pick<.90?GREY:DARK,c=set[Math.floor(index*set.length)%set.length],k=.82+.34*shade
 return target.setRGB(c[0]*k,c[1]*k,c[2]*k)
}

const euler=new T.Euler(),spin=new T.Quaternion(),size=new T.Vector3()
/** The older sculpted rocks keep their shapes. Give them the pitted, pale grey
 * to ochre surface of the same kurkar: relief from the scan already bound as
 * map, hollows dark, skin desaturated. point is their world-position varying. */
export function weatherRock(shader:{fragmentShader:string},point:string,tone=.50){
 shader.fragmentShader=shader.fragmentShader.replace('#include <lights_physical_fragment>',`
  {
   vec3 kN=abs(normalize(vNormal*mat3(viewMatrix)+1e-5));kN*=kN*kN;kN/=kN.x+kN.y+kN.z;
   vec3 kA=${point}*.93,kB=${point}*3.1+.37;
   float kBig=dot(kN,vec3(texture2D(map,kA.zy).g,texture2D(map,kA.xz).g,texture2D(map,kA.xy).g));
   float kFine=dot(kN,vec3(texture2D(map,kB.zy).g,texture2D(map,kB.xz).g,texture2D(map,kB.xy).g));
   float kPatch=.5+.5*sin(${point}.x*1.3+2.1*sin(${point}.z*.9+${point}.y*1.7));
   float kHeight=.62*kBig+.38*kFine,kFar=1.-smoothstep(14.,45.,length(vViewPosition));
   float kLuma=dot(diffuseColor.rgb,vec3(.3,.59,.11));
   diffuseColor.rgb=mix(vec3(kLuma),diffuseColor.rgb,${tone.toFixed(2)}+.18*kPatch)*vec3(1.04,1.01,.95);
   diffuseColor.rgb*=mix(1.,clamp(.28+4.6*kHeight,.38,1.5),.75);
   vec3 kx=dFdx(-vViewPosition),ky=dFdy(-vViewPosition),kU=cross(ky,normal),kV=cross(normal,kx);
   float kd=dot(kx,kU);vec2 kS=vec2(dFdx(kHeight),dFdy(kHeight))*.16;
   vec3 kBump=sign(kd)*(kU*kS.x+kV*kS.y)/max(abs(kd),1e-9);
   normal=normalize(normal-kFar*clamp(kBump,-.75,.75));
   if(!(dot(normal,normal)>.5))normal=vec3(0.,0.,1.);
  }
  #include <lights_physical_fragment>`)
}

/** Put a stone on the terrain triangles: sunk by a share of its height below the lowest ground under it. */
export function setStone(models:StoneModels,floor:Terrain,X:number,Z:number,r:number,shape:number,flat:number,aspect:number,yaw:number,tilt:[number,number],bury:number,tint:T.Color):Stone{
 const box=models.shapes[shape][0].boundingBox!
 size.set(r,r*flat,r*aspect);spin.setFromEuler(euler.set(tilt[0],yaw,tilt[1],'YXZ'))
 // Vertical extent of the tilted box.
 const matrix=new T.Matrix4().compose(new T.Vector3(),spin,size),e=matrix.elements
 const half=.84*(Math.abs(e[1])*Math.max(-box.min.x,box.max.x)+Math.abs(e[5])*Math.max(-box.min.y,box.max.y)+Math.abs(e[9])*Math.max(-box.min.z,box.max.z))
 const d=Math.max(.03,r*.6),y0=floor(X,Z),gx=(floor(X+d,Z)-floor(X-d,Z))/(2*d),gz=(floor(X,Z+d)-floor(X,Z-d))/(2*d)
 const low=Math.min(y0,y0-.45*d*Math.hypot(gx,gz)),at=new T.Vector3(X,low+half*(1-2*bury),Z)
 matrix.setPosition(at)
 return {matrix,at,radius:r,top:at.y+half,shape,tint,seat:new T.Vector4(y0-gx*X-gz*Z,gx,gz,r)}
}

/** Boulders, cobbles and pebbles of the strand, in the order the sea sorts them:
 * clusters at the waterline around a few large blocks, an older storm row
 * higher up, and single stones between. Sizes follow a power law. */
export function strandStones(models:StoneModels,floor:Terrain){
 const rand=gardenRandom(1620204),normal=()=>(rand()+rand()+rand()-1.5)*1.15
 const out:Stone[]=[],cells=new Map<number,[number,number,number][]>()
 // Walking starts, the visitor's photographs, birds, lily and crab stay clear. x, z, radius in the walking frame.
 const clear=[[25.7,-64,1.5],[27.25,-62,1.3],[28.4,-56.6,2.6,.035],[37.8,-97.8,1.6],[35.5,-86.3,1.7],[27,-60,1.5],[24,-58,1.5],[14,-73,1.5],[13,-60,1.5]]
 function put(d:number,z:number,r:number,bury:number,crowd=.60){
  const x=waterEdge(z)-d
  if(clear.some(([a,b,c,least=.11])=>r>least&&Math.hypot(a-x,b-z)<c+r))return false
  const i=Math.floor(x/2),j=Math.floor(z/2)
  for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const [u,v,w] of cells.get((i+a)*1000+j+b)??[])if(Math.hypot(u-x,v-z)<crowd*(r+w))return false
  const X=9+x*CS-z*SN,Z=6+x*SN+z*CS,y=floor(X,Z)
  if(y<-.75||y>2.2)return false
  const shape=Math.floor(rand()*SHAPES),flat=.78+.42*rand(),aspect=.78+.28*rand(),steep=r>.2?.34:.6
  const tint=stoneTone(rand(),rand(),rand(),new T.Color())
  out.push(setStone(models,floor,X,Z,r,shape,flat,aspect,rand()*6.283,[normal()*steep,normal()*steep],bury,tint))
  const k=i*1000+j;if(!cells.has(k))cells.set(k,[]);cells.get(k)!.push([x,z,r]);return true
 }
 const power=(min:number,max:number,a:number)=>{const q=1-a,u=rand();return (min**q+u*(max**q-min**q))**(1/q)}
 // Half lengths: 0.6 m means a block of 1.2 m.
 const reach=(z:number)=>T.MathUtils.smoothstep(-z,27,36)*(1-T.MathUtils.smoothstep(-z,120,131))
 // Block fields of photographs 010, 120, 154 and 204: seven to fifteen large
 // pieces shoulder to shoulder, cobbles packed between them, open gravel around.
 const fields:[number,number,number][]=[[-35.5,3.2,.52],[-41.5,3.6,.60],[-49.5,3.0,.56],[-69.5,1.7,.40],[-79.5,4.0,.60],[-92,3.0,.50],[-102.5,4.6,.58],[-114,4.0,.55],[-123,3.2,.50]]
 for(const [z0,long,largest] of fields){
  for(let i=0;i<9+long*3.4;i++){
   const d=-.35+normal()*1.05+(rand()<.2?1.6*rand():0),z=z0+normal()*long
   put(d,z,power(largest*.34,largest,1.25),.14+.24*rand(),.56)
  }
  for(let i=0;i<46*long;i++)put(-.1+normal()*1.25,z0+normal()*long*1.1,power(.045,.19,1.9),.14+.26*rand(),.62)
  for(let i=0;i<70*long;i++)put(.35+normal()*1.5,z0+normal()*long*1.25,power(.016,.055,2),.12+.25*rand(),.7)
 }
 for(let c=0;c<58;c++){
  const z=-30-rand()*100;if(rand()>reach(z))continue
  const high=rand()<.34,d=high?3.4+rand()*5.6:.15+normal()*1.1,main=power(.12,high?.46:.50,1.5),long=.6+2.6*main+rand()*1.1,wide=.28+1.1*main
  put(d,z,main,.24+.22*rand())
  if(rand()<.6)put(d+normal()*.8,z+main*1.3+rand()*.4,main*(.45+.45*rand()),.22+.2*rand())
  const n=12+Math.floor(40*rand()*(.5+main))
  for(let i=0;i<n;i++)put(d+normal()*wide,z+normal()*long,power(.035,Math.max(.10,main*.62),2.05),.16+.28*rand())
  for(let i=0;i<n*1.6;i++)put(d+normal()*wide*1.5,z+normal()*long*1.25,power(.016,.05,2.2),.12+.25*rand(),.7)
 }
 // Cobble ribbons between the clusters, and strays across the dry beach.
 for(let i=0;i<1500;i++){
  const z=-30-rand()*100;if(rand()>reach(z)*(.35+.65*Math.sin(z*.43+1.7*Math.sin(z*.17))**2))continue
  put(.5+normal()*.85+.35*Math.sin(z*.31),z,power(.02,.16,2.3),.16+.25*rand(),.7)
 }
 for(let i=0;i<620;i++){const z=-30-rand()*100;if(rand()<reach(z))put(2.5+rand()**1.6*15,z,power(.018,.17,2.5),.2+.3*rand(),.8)}
 return out
}

/** The blocks along the lane and under the institute: same places and sizes as
 * the boxes of the registered apron, now broken stones instead of smooth humps.
 * Long boxes become a row of overlapping blocks. Walking frame. */
export function apronStones(models:StoneModels,boxes:Iterable<T.Box3>,ground:(x:number,z:number)=>number){
 const rand=gardenRandom(4601983),out:Stone[]=[],centre=new T.Vector3(),half=new T.Vector3()
 const turn=10*Math.PI/180,c=Math.cos(turn),s=Math.sin(turn)
 // Distance to the surveyed north pier of the institute (scripts/institute.py), which stands in the water.
 const gap=(x:number,z:number)=>{
  const dx=x+14.33,dz=z-13.52,a=dx*c+dz*s,b=dz*c-dx*s
  return Math.hypot(Math.max(0,Math.abs(a)-1.25),Math.max(0,Math.abs(b)-.50))
 }
 const plane=(x:number,z:number,r:number)=>{
  const d=Math.max(.05,r*.6),y=ground(x,z),gx=(ground(x+d,z)-ground(x-d,z))/(2*d),gz=(ground(x,z+d)-ground(x,z-d))/(2*d)
  return new T.Vector4(y-gx*x-gz*z,gx,gz,r)
 }
 // The registered boxes of the first model also lay under its building and car
 // park. Only the shore keeps its blocks; the court and the yard are paved.
 const inland=(x:number,z:number)=>x<3.5&&z>-27&&z<11.6||x<-4.3&&z<(x<-17?15.4:14.4)&&z>-27
 for(const box of boxes){
  box.getCenter(centre);box.getSize(half).multiplyScalar(.5)
  // Blocks of one to two metres: a scan stretched over a longer box turns soft.
  const nx=Math.max(1,Math.round(half.x/.95)),nz=Math.max(1,Math.round(half.z/.95)),many=nx*nz>1
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
   if(many&&nx*nz>3&&rand()<.16)continue
   const lx=half.x/nx*(1.04+.34*rand()),lz=half.z/nz*(1.04+.34*rand()),x=centre.x+((i+.5)/nx*2-1)*half.x+(many?(rand()-.5)*.5*half.x/nx:0),z=centre.z+((j+.5)/nz*2-1)*half.z+(many?(rand()-.5)*.5*half.z/nz:0)
   const reach=Math.max(lx,lz);if(gap(x,z)<reach*1.05||inland(x,z))continue
   const shape=Math.floor(rand()*SHAPES),b=models.shapes[shape][0].boundingBox!,hx=(b.max.x-b.min.x)/2,hy=(b.max.y-b.min.y)/2,hz=(b.max.z-b.min.z)/2
   // Lay the longer side of the model along the longer side of the block.
   const swap=(hx>hz)!==(lx>lz),h=Math.min(half.y*(.72+.34*rand()),reach*.95)
   size.set((swap?lz:lx)/hx,h/hy,(swap?lx:lz)/hz)
   spin.setFromEuler(euler.set((rand()-.5)*.34,(swap?Math.PI/2:0)+(rand()<.5?Math.PI:0)+(rand()-.5)*.6,(rand()-.5)*.34,'YXZ'))
   // Where the sand lies above the registered box, the crown still clears it.
   const at=new T.Vector3(x,Math.max(box.min.y+h,ground(x,z)-h*.12),z)
   out.push({matrix:new T.Matrix4().compose(at,spin,size),at,radius:reach,top:at.y+h,shape,tint:stoneTone(.30+.70*rand(),rand(),rand(),new T.Color()).multiplyScalar(.74),seat:plane(x,z,reach)})
  }
  for(let i=0;i<8+8*rand();i++){
   const a=rand()*6.283,r=.05+.24*rand()**2.2,x=centre.x+Math.cos(a)*(half.x+r*.6+rand()*.35),z=centre.z+Math.sin(a)*(half.z+r*.6+rand()*.35),y=ground(x,z)
   if(y<-.55||y>1.3||gap(x,z)<r||inland(x,z))continue
   out.push(setStone(models,ground,x,z,r,Math.floor(rand()*SHAPES),.8+.4*rand(),.78+.28*rand(),rand()*6.283,[(rand()-.5)*.7,(rand()-.5)*.7],.16+.26*rand(),stoneTone(.2+.8*rand(),rand(),rand(),new T.Color())))
  }
 }
 return out
}

function stoneMaterial(models:StoneModels,grain:T.Texture,clear:{value:number}){
 const mat=new T.MeshStandardMaterial({roughness:.9,envMapIntensity:.9});mat.name='Shore stones'
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{stoneColour:{value:models.colour},stoneRelief:{value:models.relief},stoneGrain:{value:grain},stoneSun:clear})
  s.vertexShader='attribute vec4 seat;attribute float layer;varying vec3 stoneAt;varying vec3 stoneUV;varying float stoneLift;varying vec2 stoneSize;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   vec4 stoneMap=instanceMatrix*vec4(position,1.);
   stoneAt=(modelMatrix*stoneMap).xyz;stoneUV=vec3(uv,layer);
   stoneLift=stoneMap.y-seat.x-dot(seat.yz,stoneMap.xz);stoneSize=vec2(seat.w,fract(instanceMatrix[3].x*7.31+instanceMatrix[3].z*3.17));`)
  s.fragmentShader=`precision highp sampler2DArray;uniform sampler2DArray stoneColour,stoneRelief;uniform sampler2D stoneGrain;uniform float stoneSun;
   varying vec3 stoneAt;varying vec3 stoneUV;varying float stoneLift;varying vec2 stoneSize;vec3 stoneSlope;float stoneWet;\n`+s.fragmentShader
  .replace('#include <map_fragment>',`
   vec3 stoneRel=texture(stoneRelief,stoneUV).rgb,stoneTone=texture(stoneColour,stoneUV).rgb/.35;
   vec3 stoneW=abs(normalize(vNormal*mat3(viewMatrix)));stoneW=stoneW*stoneW*stoneW;stoneW/=stoneW.x+stoneW.y+stoneW.z;
   vec3 stoneP=stoneAt*2.7+stoneSize.y*13.;
   float fine=dot(stoneW,vec3(texture2D(stoneGrain,stoneP.zy).g,texture2D(stoneGrain,stoneP.xz).g,texture2D(stoneGrain,stoneP.xy).g))/.16;
   diffuseColor.rgb*=mix(vec3(1.),stoneTone,.95)*mix(1.,clamp(fine,.35,1.9),.42);
   // Kurkar holds ochre in its hollows; exposed faces bleach.
   diffuseColor.rgb*=mix(vec3(.80,.66,.48),vec3(1.04,1.03,1.02),smoothstep(.35,.95,stoneRel.b));
   // Splash zone: pores stay full, weed and dark film in the hollows.
   float stoneLine=.17+.10*stoneSize.y+.05*(fine-1.)+.03*sin(stoneAt.x*2.1+stoneAt.z*3.3);
   stoneWet=max(1.-smoothstep(stoneLine-.05,stoneLine+.09,stoneAt.y),.85*(1.-stoneSun));
   float growth=(1.-smoothstep(.03,.20+.05*fine,stoneAt.y))*smoothstep(1.35,.55,stoneRel.b+.35*fine);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.060,.062,.030)*(.6+.5*fine),.80*growth);
   float stoneGreyness=dot(diffuseColor.rgb,vec3(.25,.62,.13));
   diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(stoneGreyness),diffuseColor.rgb,1.25)*.47,stoneWet);
   // The lowest centimetres are dusted with the gravel they sit in.
   float dust=(1.-smoothstep(.0,.012+.05*stoneSize.x+.02*fine,stoneLift))*(1.-.7*stoneWet);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.285,.22)*(.55+.4*fine),.55*dust);`)
  .replace('#include <roughnessmap_fragment>',`float roughnessFactor=mix(.93,.24+.20*clamp(fine,.5,1.6),stoneWet);`)
  .replace('#include <normal_fragment_maps>',`
   {
    vec2 nxy=(stoneRel.rg*2.-1.)*vec2(1.25,-1.25);
    vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition);vec2 st0=dFdx(stoneUV.xy),st1=dFdy(stoneUV.xy);
    vec3 q1p=cross(q1,normal),q0p=cross(normal,q0);
    vec3 tang=q1p*st0.x+q0p*st1.x,bita=q1p*st0.y+q0p*st1.y;
    float det=max(dot(tang,tang),dot(bita,bita)),sc=det==0.?0.:inversesqrt(det);
    normal=normalize(tang*sc*nxy.x+bita*sc*nxy.y+normal*max(.25,sqrt(max(0.,1.-dot(nxy,nxy)))));
   }`)
  .replace('#include <aomap_fragment>',`#include <aomap_fragment>
   {
    float rest=1.-smoothstep(0.,.05+.55*stoneSize.x,stoneLift);
    float shelter=mix(1.,stoneRel.b,.85)*(1.-.62*rest*rest);
    reflectedLight.indirectDiffuse*=shelter;reflectedLight.indirectSpecular*=shelter*shelter;reflectedLight.directDiffuse*=mix(1.,shelter,.38);
   }`)
 }
 return mat
}

// The fields of the current scene. A new scene starts with an empty set.
const live=new Set<StoneField>()
/** Choose the levels before the sun windows are drawn, or their first pass finds no stones. */
export function prepareStones(camera:T.Camera){for(const field of live)field.update(camera)}
export function indexStones(nav:WalkSurface){for(const field of live)field.index(nav)}

/** All stones of the strand in at most 24 draws. The visible set and its
 * levels are refilled when the walker has moved, by apparent size. */
export class StoneField extends T.LOD{
 private readonly meshes:T.InstancedMesh[][]
 private readonly last=new T.Vector3(1e9,0,0)
 private readonly eye=new T.Vector3()
 constructor(private readonly stones:Stone[],private readonly models:StoneModels,grain:T.Texture,clear:{value:number}){
  super();this.name='Shore stones';live.add(this)
  const mat=stoneMaterial(models,grain,clear),count=new Array(SHAPES).fill(0);for(const s of stones)count[s.shape]++
  this.meshes=models.shapes.map((levels,k)=>levels.map((g,level)=>{
   const geometry=new T.InstancedBufferGeometry();geometry.index=g.index
   for(const name of ['position','normal','uv'])geometry.setAttribute(name,g.getAttribute(name))
   geometry.boundingSphere=new T.Sphere(new T.Vector3(),1e5)
   geometry.setAttribute('layer',new T.BufferAttribute(new Float32Array(g.getAttribute('position').count).fill(k),1))
   const n=Math.max(1,count[k]);geometry.setAttribute('seat',new T.InstancedBufferAttribute(new Float32Array(n*4),4).setUsage(T.DynamicDrawUsage))
   const mesh=new T.InstancedMesh(geometry,mat,n);mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(n*3),3)
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.instanceColor.setUsage(T.DynamicDrawUsage)
   mesh.frustumCulled=false;mesh.count=0;mesh.visible=false;mesh.receiveShadow=true;mesh.castShadow=level<2||!models.compact;mesh.name='Shore stone '+LEVELS[level]+k
   this.add(mesh);return mesh
  }))
 }
 override update(camera:T.Camera){
  // Mirror cameras stand below the sea; shadow passes render through a bare camera.
  const e=camera.matrixWorld.elements;if(e[13]<0||!(camera instanceof T.PerspectiveCamera))return
  this.eye.set(e[12],e[13],e[14]);this.worldToLocal(this.eye)
  if(this.eye.distanceToSquared(this.last)<.16)return
  this.last.copy(this.eye)
  const lens=camera.projectionMatrix.elements[5],small=this.models.compact,fill=this.meshes.map(l=>l.map(()=>0))
  const near=small?.16:.085,mid=small?.050:.026,drop=small?.0052:.0026
  for(const s of this.stones){
   const view=s.radius*lens/Math.max(.3,s.at.distanceTo(this.eye));if(view<drop)continue
   const level=view>near?0:view>mid?1:2,mesh=this.meshes[s.shape][level],i=fill[s.shape][level]++
   s.matrix.toArray(mesh.instanceMatrix.array,i*16);s.tint.toArray(mesh.instanceColor!.array,i*3);s.seat.toArray(mesh.geometry.getAttribute('seat').array as Float32Array,i*4)
  }
  this.meshes.forEach((levels,k)=>levels.forEach((mesh,level)=>{
   const n=mesh.count=fill[k][level];mesh.visible=n>0;if(!n)return
   for(const a of [mesh.instanceMatrix,mesh.instanceColor!,mesh.geometry.getAttribute('seat') as T.InstancedBufferAttribute]){a.clearUpdateRanges();a.addUpdateRange(0,n*a.itemSize);a.needsUpdate=true}
  }))
 }
 /** Blocks above knee height stop the walker; lower ones are stepped over. */
 index(nav:WalkSurface){
  this.updateWorldMatrix(true,false)
  const v=(g:T.BufferAttribute|T.InterleavedBufferAttribute,i:number,m:T.Matrix4)=>new T.Vector3().fromBufferAttribute(g,i).applyMatrix4(m)
  let solid=0
  for(const s of this.stones){
   const ground=s.seat.x+s.seat.y*s.at.x+s.seat.z*s.at.z
   if(s.top-ground<.34||s.top<.3)continue
   const g=this.models.shapes[s.shape][2],p=g.getAttribute('position'),m=new T.Matrix4().multiplyMatrices(this.matrixWorld,s.matrix),all=Array.from({length:p.count},(_,i)=>v(p,i,m)),ix=g.index!
   for(let i=0;i<ix.count;i+=3)nav.add(all[ix.getX(i)],all[ix.getX(i+1)],all[ix.getX(i+2)])
   solid++
  }
  return solid
 }
}
