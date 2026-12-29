import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {laneAt,laneLevel,vergeRise,hedgePatches,rosettes} from './serviceLane'
import bushModel from './shrub_02.glb?url'
import shootModel from './shrub_03.glb?url'
import bushCut from './shrub_02-cut.png'
import shootCut from './shrub_03-cut.png'
import bushMap from './shrub_02.jpg'
import shootMap from './shrub_03.jpg'
import leafMap from './garden-leaf.jpg'
import loamUrl from './paving-loam.jpg'
import normalUrl from './garden-leaf-normal.jpg'
import leafCut from './garden-leaf-cut.png'
import {agave,gardenRandom,shrub,tussock,windbreak} from './gardenSprigs'

const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const tau=Math.PI*2
type Layer={material:T.MeshStandardMaterial,parts:T.BufferGeometry[]}

async function foliage(loader:T.TextureLoader,wind:{value:number},name:string,img:string,mask:string){
 const [map,cut]=await Promise.all([loader.loadAsync(img),loader.loadAsync(mask)])
 for(const tex of [map,cut]){tex.flipY=false;tex.anisotropy=4}
 map.colorSpace=T.SRGBColorSpace
 const m=new T.MeshStandardMaterial({map,alphaMap:cut,alphaTest:.35,alphaToCoverage:true,name,
  roughness:.81,vertexColors:true,side:T.DoubleSide,envMapIntensity:.67})
 m.onBeforeCompile=s=>{
  s.uniforms.breeze=wind
  s.vertexShader='uniform float breeze;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   float branchHeight=max(0.,position.y);
   float pulse=sin(breeze*1.43+instanceMatrix[3].x*1.47+position.z*1.96);
   transformed.z+=.011*pulse*branchHeight;
   transformed.x+=.007*sin(pulse*1.91+breeze*1.27)*branchHeight;`)
  // A little light passes through the cut leaves. Retain dark stems under the crown.
  s.fragmentShader=s.fragmentShader.replace('#include <alphamap_fragment>',`
   // Preserve the silhouette of thin leaves when a pixel spans many atlas texels.
   float footprintLeaf=max(length(dFdx(vAlphaMapUv)),length(dFdy(vAlphaMapUv)));
   float leafMask=texture2D(alphaMap,vAlphaMapUv,-.32).g;
   diffuseColor.a*=min(1.,leafMask*(1.+.86*smoothstep(.006,.082,footprintLeaf)));`)
  .replace('#include <opaque_fragment>',`
   float leafBack=1.-abs(dot(normal,normalize(vViewPosition)));
   float foliageLight=.034+.073*leafBack;
   outgoingLight+=diffuseColor.rgb*vec3(.86,1.,.64)*foliageLight;
   #include <opaque_fragment>`)
 }
 return m
}

async function specimen(name:string,url:string,img:string,mask:string,loader:T.TextureLoader,wind:{value:number}):Promise<Layer>{
 const [asset,material]=await Promise.all([new GLTFLoader().loadAsync(url),foliage(loader,wind,name,img,mask)])
 const parts:T.BufferGeometry[]=[]
 asset.scene.traverse(o=>{
  if(!(o instanceof T.Mesh))return
  const g=o.geometry as T.BufferGeometry
  g.applyQuaternion(o.quaternion)
  // Some scans have an offset pivot. Use the first rooted stem instead of
  // putting a translated branch or an atlas plane in the middle of a kerb.
  const p=g.getAttribute('position')
  let root=0
  for(let k=1;k<p.count;k++)if(p.getY(k)<p.getY(root))root=k
  g.translate(-p.getX(root),-p.getY(root),-p.getZ(root));g.computeBoundingBox()
  const h=g.boundingBox!.max.y,ao=new Float32Array(p.count*3)
  for(let k=0;k<p.count;k++){
   const lum=.25+.81*Math.sqrt(Math.min(1,p.getY(k)/h))
   ao.set([lum,lum*.96,lum*.93],k*3)
  }
  g.setAttribute('color',new T.BufferAttribute(ao,3))
  parts.push(g);o.material.dispose()
 })
 return {parts,material}
}

/** Planting uses the fitted soil levels in approach.ts and yardSurvey.ts.
 * Positions are representative. No vegetation occupies the walking surface. */
export async function beds(wind:{value:number}){
 const root=new T.Group();root.name='Entrance gardens'
 const rand=gardenRandom(4419),loader=new T.TextureLoader()
 const [hedge,spray,shoot,normal,loam]=await Promise.all([
  foliage(loader,wind,'Myrtle hedge',leafMap,leafCut),
  specimen('Hedge · lanceolate',bushModel,bushMap,bushCut,loader,wind),
  specimen('Hedge · new growth',shootModel,shootMap,shootCut,loader,wind),
  loader.loadAsync(normalUrl),loader.loadAsync(loamUrl)
 ])
 normal.flipY=false;normal.anisotropy=4
 hedge.normalMap=normal;hedge.normalScale.set(.69,.69)
 hedge.roughness=.61;hedge.envMapIntensity=.58
 function layer(parts:T.BufferGeometry[],name:string):Layer{
  return {parts,material:new T.MeshStandardMaterial({name,vertexColors:true,roughness:.81,side:T.DoubleSide,envMapIntensity:.62})}
 }
 const compact=matchMedia('(pointer: coarse)').matches||innerWidth<650
 const salt=layer([507,861,617].map(n=>windbreak(n,compact)),'Salt hedge')
 salt.material.onBeforeCompile=s=>{
  s.uniforms.saltWind=wind
  s.vertexShader='uniform float saltWind;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   float wave=sin(instanceMatrix[3].x*1.15+position.z+saltWind*1.44);
   transformed.z+=.014*wave*position.y*position.y;
   transformed.x+=.009*sin(wave+1.7*saltWind)*position.y;`)
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
   outgoingLight+=diffuseColor.rgb*vec3(.18,.19,.12);
   #include <opaque_fragment>`)
 }
 const layers:Layer[]=[
  {parts:[345,391,659,720,895].map(shrub),material:hedge},
  spray,shoot,layer([151,163,201].map(agave),'Coastal rosettes'),
  layer([61,62,63].map(tussock),'Coastal grass'),salt
 ]
 for(const {parts} of layers)for(const part of parts)part.computeBoundingBox()
 const shades:T.Matrix4[]=[]
 const transforms=layers.map(l=>l.parts.map(()=>[] as T.Matrix4[]))
 function place(index:number,x:number,y:number,z:number,h:number,w:number,depth=w){
  const choices=layers[index].parts
  const k=Math.floor(rand()*choices.length),bb=choices[k].boundingBox!
  const yaw=rand()*tau,tilt=(rand()-.5)*.13
  const q=new T.Quaternion().setFromEuler(new T.Euler(tilt,yaw,.08*(rand()-.5),'YXZ'))
  const span=Math.max(Math.abs(bb.min.x),Math.abs(bb.min.z),bb.max.x,bb.max.z)*2
  // Width and depth follow the planter axes even after randomising the specimen.
  const shape=new T.Matrix4().makeScale(w/span,h/bb.max.y,depth/span)
  shape.multiply(new T.Matrix4().makeRotationFromQuaternion(q))
  shape.setPosition(x,y-Math.min(.021,h*.047),z)
  transforms[index][k].push(shape)
  if(index===0||index===3||index===5){
   const rx=Math.min(.72,w*.43),rz=Math.min(depth*.42,z< -10&&z> -11?.32:.67)
   if(x> -58&&z>=-17.06&&(index!==5||y<1.8))shades.push(new T.Matrix4().makeScale(rx,1,rz).setPosition(x,y+.009,z))
  }
 }
 function fray(x:number,y:number,z:number,spread:number,count:number){
  for(let k=0;k<count;k++){
   const r=.103+.222*rand()**1.48
   place(4,x+(rand()-.5)*spread,y,z+(rand()-.5)*.083,r,r*(1.03+.77*rand()))
  }
 }
 // Stepped south bed. Each of the 19 separate concrete troughs has one
 // datum, even where its two ends are beside different stair treads.
 for(let i=0;i<15;i++){
  const x=-41.05+i*.89,z=-10.50
  const y=1.775+.155*T.MathUtils.clamp(Math.floor((x+41.5)/.36)+1,0,6)
  const h=.87+.106*Math.sin(1.47*x)+.14*rand()
  for(const side of [-1,1])place(0,x+side*.207,y,z+.138*(rand()-.5),h*(.92+.17*rand()),1.37,1.06)
  if(i%3!==1)place(1,x+.23*(rand()-.5),y,z-.048,h*(1.03+.23*rand()),.89,.74)
  if(i%2===0)place(2,x-.19,y,z+.23,.29+.16*rand(),.27,.24)
  fray(x,y,z+.273,.67,3)
 }
 // Opposite low bed. Leave gaps for gravel, grasses and the large rosettes.
 for(let i=0;i<23;i++){
  const x=-57.33+.536*i,z=-6.19+.17*(rand()-.5),y=x< -49.4?1.64:1.664
  const h=.55+.245*rand()+.105*Math.sin(x*1.47)
  if(i%4!==1)place(0,x,y,z+.10,h,1.19,.97)
  if(i%3===1)place(1,x,y,z+.15,.62+.26*rand(),.87,.88)
  if(i%2===0)place(2,x,y,z-.26,.29+.18*rand(),.36,.31)
  fray(x,y,-6.613,.44,4)
 }
 for(const [x,h] of [[-56.8,.51],[-54.25,.44],[-52.7,.59],[-48.85,.42],[-46.15,.47]]){
  place(3,x,x< -49.4?1.646:1.676,-6.32,h,.94,.84)
 }
 // Windbreak under the fan palms, including low growth on the visitor's side.
 for(let i=0;i<21;i++){
  const x=-52.45+i*.823,z=4.12+(rand()-.5)*.66
  const h=1.87+.37*Math.sin(x*.69)+.87*rand()+.46*Math.exp(-((x+49)**2)/12)
  place(0,x,1.78,z,h,2.58,2.16)
  if(i%3!==0)place(1,x+.08,1.78,z-.43,h+.19,1.96,1.53)
  if(i%3!==2)place(0,x-.21,1.78,2.89+.3*rand(),.68+.52*rand(),1.98,1.61)
  if(i%2===0)place(2,x,1.78,2.44,.38+.13*rand(),.36,.28)
  fray(x,1.78,2.14,.67,5)
  fray(x,1.78,5.086,.67,3)
 }
 for(const [x,z,h] of [[-51.85,2.54,.64],[-49.9,2.71,.52],[-45.64,2.47,.71],[-41.2,2.65,.82],[-39.82,2.52,.53],[-37.1,2.68,.67]]){
  place(3,x,1.78,z,h,1.5,1.27)
 }
 // Existing low concrete beds by the offices and underneath the feather palms.
 for(const [cx,cz,length,width,y,turned] of [
  [-34.57,-17.02,9.19,1.08,1.788,false],
  [-30.13,-14.69,3.49,1.17,1.808,true],
  [-34.16,-3.15,5.61,.89,1.808,true],
  [-45.53,-.29,4.41,1.38,1.65,false]
 ] as const){
  const count=Math.max(3,Math.round(length/.67))
  for(let i=0;i<count;i++){
   const f=((i+.5)/count-.5)*(length-.23)
   const x=cx+(turned?0:f),z=cz+(turned?f:0)
   const h=.68+.46*rand()
   place(0,x,y,z,h,turned?width-.16:1.12,turned?1.08:width-.13)
   if(i%3===1)place(1,x,y,z,h*1.26,turned?width-.19:1,turned?.95:width-.15)
   fray(x-(turned?.213:0),y,z+(turned?0:.24),turned?.095:.44,3)
  }
 }
 // Hedges behind the parking stops and on the access verge. The break
 // at the blue gate is deliberate. Avoid the tarmac, store and service road.
 for(let k=0;k<26;k++){
  const x=-75.25+1.247*k,z=-17.79-.49*rand()
  const y=x< -61?1.49:x> -49.4?1.6:1.518
  const h=.93+.46*rand()+.32*Math.cos(x*.66)
  place(0,x,y,z,h,2.46,1.73)
  if(k%3===0)place(1,x+.36,y,z,1.15*h,1.8,1.6)
  fray(x,y,-17.28,.89,2)
 }
 for(let i=0;i<7;i++)place(0,-72.28+i*1.07,1.51,-19.49,2.34+.57*rand(),2.77,2.67)
 for(let i=0;i<6;i++)place(0,-75.86+i*.92,1.46,-.53,.87+.59*rand(),1.67,.91)
 // Continue along the return beside the glazed lobby, stopping at its jamb.
 for(const x of [-28.19,-27.64,-27.08]){
  place(0,x,2.705,-10.50,.67+.22*rand(),1.12,.92)
  fray(x,2.705,-10.21,.29,4)
 }
 // Salt-tolerant offsets under the rosettes, with gaps rather than a strip
 // of grass through paving joints. Keep their roots inside the actual bed.
 for(const [x,z,y] of [[-57.12,-6.34,1.64],[-54.74,-6.44,1.64],[-53.25,-6.36,1.64],
  [-46.74,-6.29,1.665],[-50.57,2.28,1.78],[-46.52,2.39,1.78],[-40.66,2.49,1.78],[-36.53,2.45,1.78]]){
  place(3,x,y,z,.19+.13*rand(),.51,.42)
  for(let j=0;j<2;j++)fray(x+.26*(rand()-.5),y,z-.095,.11,3)
 }
 for(const x of [-52.2,-48.37,-45.61,-43.87,-39.47]){
  place(0,x,1.78,4.82,1.31+.71*rand(),1.78,1.06)
  place(2,x,1.78,2.21,.41,.32,.24)
 }
 // The rounded crown in 106 rises behind the retaining wall. Its roots
 // are in the low strip between the parking kerb and the lane, below both.
 loam.colorSpace=T.SRGBColorSpace;loam.wrapS=loam.wrapT=T.RepeatWrapping
 const trench=new T.BoxGeometry(1,1,1,18,1,5)
 const p=trench.getAttribute('position'),uv=trench.getAttribute('uv')
 for(let i=0;i<p.count;i++){
  const t=p.getX(i)+.5,u=p.getZ(i)+.5,x=-62.16+t*9.11,z=2.604+u*(1.96+1.41*t)
  p.setXYZ(i,x,p.getY(i)>0?1.65-.024*u:.84,z)
  uv.setXY(i,x*.47,z*.47)
 }
 trench.computeVertexNormals()
 const verge=new T.Mesh(trench,new T.MeshStandardMaterial({name:'Service verge',map:loam,roughness:.98,color:0xa1977e}))
 verge.receiveShadow=true;root.add(verge)
 for(let i=0;i<7;i++){
  const x=-61.1+i*1.08,z=3.26+i*.19
  const h=1.92+1.03*Math.sin(i*.53)+rand()*.38
  place(0,x,1.629,z,h,2.67,1.64)
  if(i%2===1)place(1,x+.29,1.629,z-.106,h+.21,2.29,1.75)
 }
 for(let i=0;i<18;i++)fray(-61.85+i*.487,1.65,2.83+.11*rand(),.33,4)
 // The rounded overhanging mass in 106 has much finer leaves than
 // the garden specimen scaled up to the full height of the hedge. Stack
 // small crowns above the existing wooden scaffold on the bed side.
 for(let i=0;i<38;i++){
  const x=-61.05+rand()*8.31
  const belt=Math.exp(-((x+57.45)**2)/9.03)
  const left=3.035+.14*(x+61.05)
  const z=left+rand()*1.05
  const size=.74+.51*rand()
  const elevation=1.628+1.14+1.37*belt-.49*Math.abs(z-left-.51)
  place(5,x,elevation-size*.59,z,size,size*1.46,size*1.28)
 }
 for(let i=0;i<29;i++){
  const x=-52.03+.57*i,z=4.68+.22*rand()
  const size=.77+rand()*.63
  place(5,x,1.919+rand()*.44,z,size*1.17,size*1.79,size*1.37)
 }
 for(let i=0;i<15;i++){
  const x=-57.42+.84*i
  const size=.33+.22*rand()
  place(5,x,x< -49.4?1.64:1.664,-6.14+.11*rand(),size,.87,.67)
 }
 // Gaps at the hose saddle, drain and gate are intentional. The old
 // wall shrubbery is kept above this lower, wind-pruned road margin.
 for(const [a,b] of hedgePatches){
  const n=Math.ceil((b-a)/.53)
  for(let i=0;i<n;i++){
   const x=a+(b-a)*(i+.5)/n,z=laneAt(x,-2.513)
   const h=.36+.54*rand()+.14*Math.sin(x*1.31)
   const y=laneLevel((a+b)*.5)+.142
   place(0,x,y,z,h,.89+.11*rand(),.69)
   if(i%2===0)place(5,x+.08,y+.052,z,h*.93,.78,.65)
   if(i%3===1)place(2,x-.047,y,z+.06,h*.81,.41,.52)
   fray(x,y,z+.126,.28,2)
  }
 }
 for(const [x,h] of rosettes){
  place(3,x,laneLevel(x)+vergeRise+.118,laneAt(x,3.92),h,1.17*h,1.11*h)
 }
 // The camera sees leaf tops, shaded undersides and irregular openings
 // independently in both reflection passes. Keep a single draw per cultivar.
 for(const [index,{parts,material}] of layers.entries()){
  parts.forEach((g,k)=>{
   const rows=transforms[index][k]
   if(!rows.length){g.dispose();return}
   const mesh=new T.InstancedMesh(g,material,rows.length)
   mesh.name=material.name;mesh.castShadow=index!==4;mesh.receiveShadow=true
   rows.forEach((matrix,i)=>{
    mesh.setMatrixAt(i,matrix)
    const tint=new T.Color(.56+rand()*.26,.83+rand()*.25,.74+rand()*.29)
    mesh.setColorAt(i,tint.multiplyScalar(index===2?.61:.67+.39*rand()))
   })
   root.add(mesh)
  })
 }
 const contact=new T.InstancedMesh(new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),
  new T.ShaderMaterial({transparent:true,depthWrite:false,
   vertexShader:`varying vec2 localPatch;
    void main(){localPatch=position.xz;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 localPatch;
    void main(){float r=dot(localPatch,localPatch);if(r>1.)discard;
    gl_FragColor=vec4(.052,.042,.029,.49*(1.-smoothstep(.013,.98,r)));}`}),shades.length)
 contact.name='Leaf litter shadows'
 shades.forEach((m,i)=>contact.setMatrixAt(i,m));root.add(contact)
 return root
}
