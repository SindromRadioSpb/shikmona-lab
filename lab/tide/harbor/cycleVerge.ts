import * as T from 'three'
import {RoadMesh,ink,steel,sides,type Point} from './roadBody'
import {coveredSamples} from './distantCentroid'
import {cyclePoint} from './cycleProfile'
import type {Floor} from './cycleStreet'
import type {RidgeContact} from './ridgeContact'

const up=new T.Vector3(0,1,0)
const xAxis=new T.Vector3(),forward=new T.Vector3(),ground=new T.Vector3()
function placement(s:number,cross:number,rise:number,reverse=false){
 cyclePoint(s,cross,ground);ground.y+=rise
 forward.subVectors(cyclePoint(s+1,cross),ground).setY(0).normalize()
 if(reverse)forward.negate()
 xAxis.crossVectors(up,forward)
 return new T.Matrix4().makeBasis(xAxis,up,forward).setPosition(ground)
}

function sign(){
 const m=new RoadMesh()
 const blue=0x125395,aluminium=0xa7aaab,white=0xeeeeea
 m.rod([0,0,0],[0,1.965,0],.033,aluminium,10)
 m.rod([0,1.931,-.035],[0,2.44,-.058],.024,aluminium,8)
 m.rod([0,.014,0],[0,.134,0],.063,0x52595d,10)
 m.rod([0,2.26,-.029],[0,2.26,.022],.304,0x818485,48)
 m.disc([0,2.26,-.029],2,.304,aluminium,.5,48)
 m.disc([0,2.26,.023],2,.304,white,.46,48)
 m.disc([0,2.26,.028],2,.279,blue,.43,48)
 const line=(x:number,y:number,u:number,v:number)=>m.rod([x,y+2.26,.034],[u,v+2.26,.034],.0094,white,6)
 for(const s of sides){
  const p=(k:number)=>[.124*s+.078*Math.cos(k*Math.PI/11),-.047+.078*Math.sin(k*Math.PI/11)]
  for(let j=0;j<22;j++){
   const [a,b]=p(j),[c,d]=p(j+1);line(a,b,c,d)
  }
 }
 for(const [x,y,u,v] of [[-.124,-.047,-.058,.074],[-.124,-.047,-.011,-.047],[-.011,-.047,-.066,.099],[-.011,-.047,.063,.066],
  [.124,-.047,.049,.109],[.049,.109,.097,.109],[-.059,.064,.071,.064],[-.094,.098,-.034,.098]])line(x,y,u,v)
 for(const h of [2.181,2.36])m.box(0,h,-.041,.296,.034,.022,0x6a7176)
 return m.build()
}

function bench(){
 const m=new RoadMesh()
 const wood=[0xa97e50,0xa3774d,0x957352,0x866243]
 for(const s of sides){
  m.box(-.047,.251,s*.702,.291,.481,.096,0x485055)
  m.box(0,.418,s*.704,.566,.075,.107,ink)
  m.rod([-.258,.425,.705*s],[-.319,.905,.705*s],.031,ink)
  m.box(0,.039,s*.708,.419,.076,.202,0x878882)
 }
 for(let j=0;j<5;j++)m.box(-.213+.098*j,.476,0,.086,.043,1.932,wood[j%4])
 for(let j=0;j<4;j++)m.box(-.212-j*.014,.585+.095*j,0,.045,.081,1.942,wood[(j+2)%4])
 for(const s of sides)for(const x of [-.213,-.017,.179])m.disc([x,.499,s*.707],1,.0066,steel,.37,6)
 return m.build()
}

function pathLight(){
 const m=new RoadMesh()
 const base=0x5c686d,neck=0x919797
 m.box(0,.066,0,.342,.143,.342,0xa9a7a1)
 m.rod([0,.1,0],[0,.882,0],.088,base,10)
 m.rod([0,.87,0],[0,4.916,0],.058,neck,10)
 m.rod([0,4.879,0],[-.105,5.172,0],.052,neck,10)
 m.rod([-.105,5.172,0],[-.38,5.332,0],.047,neck,10)
 m.rod([-.38,5.332,0],[-1.023,5.412,0],.041,neck,10)
 m.oval(-1.08,5.416,0,.29,.064,.15,base)
 m.box(-1.144,5.373,0,.331,.037,.249,0xedeadb)
 m.box(0,.596,.087,.097,.236,.017,0x3b4144)
 return m.build()
}

// Feather a strip of windblown sand and old leaf litter outwards across
// the surveyed terrain. Both textures are already resident on the land.
function shoulder(root:T.Group,land:T.Mesh,height:Floor){
 const pos:number[]=[],uv:number[]=[],indices:number[]=[]
 const p=new T.Vector3()
 const steps=[-5.15,-5.75,-6.5,-7.5,-8.5,-9.5,-11,-13]
 const start=155,end=575
 for(let d=start;d<=end;d++)for(const [j,side] of steps.entries()){
  cyclePoint(d,side,p)
  p.y=height(p.x,p.z)+.033
  const n=pos.length/3,b=n-steps.length
  pos.push(p.x,p.y,p.z);uv.push(d,-side-5.15)
  if(j&&d>start)indices.push(b-1,n-1,n,b-1,n,b)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(indices);g.computeVertexNormals()
 const mat=new T.MeshStandardMaterial({name:'Humphrey / gravel shoulder',side:T.DoubleSide,roughness:.96,transparent:true,depthWrite:false})
 mat.forceSinglePass=true
 mat.onBeforeCompile=s=>{
  s.uniforms.coastSheet={value:(land.material as T.MeshStandardMaterial).userData.grain}
  s.vertexShader='varying vec2 saltUv;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsaltUv=uv;')
  s.fragmentShader='varying vec2 saltUv;uniform highp sampler2DArray coastSheet;\n'+s.fragmentShader
   .replace('#include <color_fragment>',`
    vec2 p=saltUv;
    vec3 grain=texture(coastSheet,vec3(p*.291,0.)).rgb;
    vec3 grit=texture(coastSheet,vec3(mat2(.7,-.714,.714,.7)*p*.658,0.)).rgb;
    vec3 shrub=texture(coastSheet,vec3(p*.053,1.)).rgb;
    vec3 ground=vec3(.106,.086,.06)+grain*vec3(.54,.486,.43)+.19*grit;
    diffuseColor.rgb=mix(ground,vec3(.076,.078,.037),smoothstep(.06,.203,shrub.g+grain.r*.28)*.635);
    diffuseColor.rgb*=.81+.34*grit.r+.2*smoothstep(.0,.51,p.y);
    diffuseColor.a=(1.-smoothstep(2.14,7.68,p.y+shrub.r*2.9))*smoothstep(155.,167.,p.x)*(1.-smoothstep(552.,575.,p.x));
   `)
 }
 const mesh=new T.Mesh(g,mat);mesh.name='Cycle / dune skirting';mesh.receiveShadow=true;root.add(mesh)
}

// A low coursed edge at the toe of the rail embankment. The coping
// follows the long longitudinal grade rather than individual DEM cells.
function retainingEdge(root:T.Group,land:T.Mesh){
 const pos:number[]=[],uv:number[]=[],ix:number[]=[],tint:number[]=[]
 const p=new T.Vector3()
 const crossSection=[[9.396,-.214,.69],[9.515,1.079,1],[9.471,1.093,.69],
  [9.471,1.192,1.12],[9.501,1.21,1.18],[9.994,1.209,1.24],[10.014,-.17,.8]]
 for(let d=188;d<=503;d++){
  const cut=T.MathUtils.smoothstep(d,188,209)*(1-T.MathUtils.smoothstep(d,471,503))
  for(let j=0;j<crossSection.length;j++){
   const [offset,rise,intensity]=crossSection[j]
   cyclePoint(d,offset,p)
   const h=rise-(1-cut)*1.285
   const n=pos.length/3,b=n-crossSection.length
   pos.push(p.x,p.y+h,p.z)
   uv.push(d,h+(offset>9.52?.78*(offset-9.52):0))
   tint.push(intensity,intensity*.967,intensity*.895)
   if(j&&d>188)ix.push(b-1,n-1,n,b-1,n,b)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setAttribute('color',new T.Float32BufferAttribute(tint,3));g.setIndex(ix);g.computeVertexNormals()
 const mat=new T.MeshStandardMaterial({name:'Cycle / kurkar facing',vertexColors:true,side:T.DoubleSide,roughness:.935})
 mat.onBeforeCompile=s=>{
  s.uniforms.bankGrain={value:(land.material as T.MeshStandardMaterial).userData.grain}
  s.vertexShader='varying vec2 strata;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nstrata=uv;')
  s.fragmentShader='varying vec2 strata;uniform highp sampler2DArray bankGrain;\n'+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 p=strata;
   vec3 chips=texture(bankGrain,vec3(.429*p,0.)).rgb;
   vec3 pores=texture(bankGrain,vec3(1.137*p,0.)).rgb;
   vec2 grid=(p+.017*chips.rg)*vec2(1.54,3.67);
   float phase=mod(floor(grid.y),2.)*.541;
   vec2 cell=grid+vec2(phase,0.);
   float tint=fract(sin(dot(floor(cell),vec2(12.361,77.218)))*31782.24);
   vec2 w=fwidth(grid);
   vec2 seam=(1.-smoothstep(vec2(.009),vec2(.026)+w,abs(fract(cell+.5)-.5)))*(1.-smoothstep(.07,.73,w));
   float mortar=max(seam.x,seam.y);
   float drain=length(vec2((fract(p.x*.23+.14)-.5)/.23,p.y-.44));
   float damp=texture(bankGrain,vec3(p*vec2(.72,.078),1.)).g;
   vec3 sunstone=vec3(.236,.197,.148)*(.45+.58*pores.g+.77*chips.g+.386*tint);
   sunstone*=1.-.43*mortar-.35*(1.-smoothstep(.078,.623,p.y+.35*damp));
   sunstone*=1.-.746*(1.-smoothstep(.028,.046,drain));
   diffuseColor.rgb*=sunstone;
  `)
 }
 const mesh=new T.Mesh(g,mat);mesh.name='Cycle / low stone retaining edge'
 mesh.castShadow=mesh.receiveShadow=true;root.add(mesh)
}

export function cycleVerge(terrain:T.Group,height:Floor,plants:T.Object3D|undefined){
 const material=new T.MeshStandardMaterial({name:'Humphrey / coastal furniture',roughness:.635,side:T.DoubleSide,vertexColors:true})
 material.onBeforeCompile=coveredSamples
 const root=new T.Group()
 root.name='Cycle / dry verge'
 terrain.add(root)
 function fittings(g:T.BufferGeometry,poses:T.Matrix4[],name:string){
  const mesh=new T.InstancedMesh(g,material,poses.length)
  mesh.name='Cycle / '+name;mesh.castShadow=mesh.receiveShadow=true
  poses.forEach((pose,i)=>mesh.setMatrixAt(i,pose))
  root.add(mesh)
 }
 const seats=[178,226,293,372,482,544,723,827]
 const poles=Array.from({length:20},(_,i)=>166+37*i)
 const signs=[214,310,454,548,721,814]
 fittings(bench(),seats.map(s=>placement(s,-4.604,.113)),'west-facing benches')
 fittings(pathLight(),poles.map(s=>placement(s,-4.972,.12)),'walk lamps')
 fittings(sign(),signs.map((s,i)=>placement(s,-1.611,.12,!!(i%2))),'blue cycle signs')

 if(!plants)return
 const land=terrain.getObjectByName('Shikmona land') as T.Mesh
 shoulder(root,land,height)
 retainingEdge(root,land)
 const contact=land.userData.shade as RidgeContact|undefined
 const compact=typeof matchMedia!=='undefined'&&(matchMedia('(pointer: coarse)').matches||innerWidth<650)
 const draws:{mesh:T.InstancedMesh,instances:{pose:T.Matrix4,tint:T.Color,p:T.Vector3}[],range:number}[]=[]
 const breeze={value:0}
 let seed=88384
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
 const p=new T.Vector3(),spin=new T.Quaternion(),size=new T.Vector3()
 // A few wider, arched sea-grass leaves break up the silhouettes of
 // the fine scanned seed heads. Each instance has its own size and yaw.
 function couchGrass(){
  const blades=new RoadMesh()
  for(let i=0;i<21;i++){
   const a=i*2.39,x=Math.cos(a),z=Math.sin(a),rise=.121+rand()*.192
   const bend=.066+rand()*.232,w=.009+.007*rand(),dry=rand()>.57
   const root=rand()*.101
   const tip=(t:number,s:number):Point=>[
    x*(root+bend*t*t)+s*z*w*(1-.98*t),
    t*rise+Math.sin(t*Math.PI)*rise*.316,
    z*(root+bend*t*t)-s*x*w*(1-.98*t)+.056*t*t]
   for(let k=0;k<4;k++){
    const t=k/4,u=(k+1)/4
    const greens=[0x4a4d24,0x76803f,0x949d59,0xc0b975,0xd8b878]
    const straw=[0x705833,0xa9894a,0xbaa671,0xd6c487,0xd8c88e]
    const ramp=dry?straw:greens
    blades.panel([tip(t,-1),tip(t,1),tip(u,1),tip(u,-1)],ramp[k],.87,0,ramp[k+1])
   }
  }
  return blades.build()
 }
 function scatter(name:string,n:number,range:number,low:number,high:number,leaf:boolean){
  const local=name==='couch grass'
  const item=plants!.getObjectByName(name) as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>|undefined
  if(!local&&!item)return
  item?.updateWorldMatrix(true,false)
  const g=local?couchGrass():item!.geometry.clone().applyMatrix4(item!.matrixWorld)
  const mat=new T.MeshLambertMaterial({name:'Haifa / '+name,map:item?.material.map??null,vertexColors:local,
   alphaTest:leaf?.38:0,alphaToCoverage:leaf&&!compact,side:T.DoubleSide})
  if(leaf){
   mat.onBeforeCompile=s=>{
    coveredSamples(s)
    s.uniforms.breeze=breeze
    s.vertexShader='uniform float breeze;centroid varying float liftStem;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
     float phase=dot(instanceMatrix[3].xz,vec2(.71,.54));
     liftStem=smoothstep(.014,.217,position.y);
     transformed.x+=position.y*.085*liftStem*(sin(breeze*1.68+phase)+.35*cos(breeze*3.16+phase*.71));
    `)
    s.fragmentShader='centroid varying float liftStem;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=.516+.467*liftStem;')
   }
  }
  if(!leaf)mat.onBeforeCompile=s=>{
   s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    float luminanceRock=dot(diffuseColor.rgb,vec3(.26,.6,.14));
    diffuseColor.rgb=mix(vec3(luminanceRock)*vec3(1.263,1.153,.949),diffuseColor.rgb,.18)+vec3(.041,.036,.028);`)
  }
  const mesh=new T.InstancedMesh(g,mat,n);mesh.name='Cycle / '+name
  mesh.frustumCulled=false;mesh.receiveShadow=true
  mesh.layers.set(3);mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const instances=[]
  for(let i=0;i<n;i++){
   let d=154+rand()*(i<n*.71?267:719)
   const sign=rand()<.794?-1:1
   if(local)d=Math.round(d/2.72)*2.72+rand()*.944
   const bank=name==='lentisk_b'||name==='rock_a'
   const offset=sign>0?10.29+rand()*4.85:-5.45-(bank?1.068:0)-Math.pow(rand(),1.79)*(local?3.76:8.7)
   cyclePoint(d,offset,p)
   const y=height(p.x,p.z)
   const stand=.49+.27*Math.sin(.101*d+.7*offset)+.28*Math.cos(.211*d-.451*offset)
   if(y<.28||leaf&&stand<rand()*.63)continue
   if(sign>0&&Math.abs(height(p.x+.28,p.z)-height(p.x-.28,p.z))>.209)continue
   const scale=low+rand()**1.33*(high-low)
   p.y=y-(bank?.065:leaf?.016:.013)*scale+(sign<0?.014:0)
   spin.setFromAxisAngle(up,rand()*2*Math.PI)
   size.set(scale*(.78+rand()*.49),name==='lentisk_b'?scale*.684:scale,scale)
   const tint=leaf?new T.Color(.85+rand()*.23,.83+rand()*.16,.62+rand()*.31):new T.Color(.983,.89,.745)
   tint.multiplyScalar(.674+rand()*.65)
   instances.push({pose:new T.Matrix4().compose(p,spin,size),tint,p:p.clone()})
   if(name==='broom_a'||bank)contact?.plant(p.x,p.z,1.04*scale,.88*scale,.61)
  }
  draws.push({mesh,instances,range:compact?range*.68:range})
  root.add(mesh)
 }
 scatter('stone_c',compact?477:1007,12,.29,1.84,false)
 scatter('tuft_b',compact?481:1074,14,1.1,2.71,true)
 scatter('tuft_c',compact?319:677,13,.83,2.24,true)
 scatter('broom_a',compact?26:59,18,.7,1.12,true)
 scatter('rock_a',compact?88:193,18,1.28,3.15,false)
 scatter('lentisk_b',compact?19:35,24,.45,.883,true)
 scatter('couch grass',compact?784:1480,17,.56,1.42,true)
 const camera=new T.Vector3(),previous=new T.Vector3(Infinity,0,0),inverse=new T.Matrix4()
 const volume=new T.Frustum(),matrix=new T.Matrix4(),sphere=new T.Sphere(new T.Vector3(),2.8)
 const last=new T.Quaternion()
 let fov=0
 return (time:number,cam:T.PerspectiveCamera)=>{
  breeze.value=time
  camera.copy(cam.position).applyMatrix4(inverse.copy(terrain.matrixWorld).invert())
  if(previous.distanceToSquared(camera)<.82&&Math.abs(cam.fov-fov)<.7&&Math.abs(last.dot(cam.quaternion))>.99994)return
  fov=cam.fov;previous.copy(camera);last.copy(cam.quaternion)
  volume.setFromProjectionMatrix(matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).multiply(terrain.matrixWorld))
  const angle=Math.max(.261,Math.tan(cam.fov*Math.PI/360))
  for(const {mesh,instances,range} of draws){
   mesh.count=0
   for(const {pose,tint,p} of instances){
    if(camera.distanceToSquared(p)*angle*angle>range*range)continue
    sphere.center.copy(p)
    if(!volume.intersectsSphere(sphere))continue
    mesh.setColorAt(mesh.count,tint)
    mesh.setMatrixAt(mesh.count++,pose)
   }
   mesh.visible=mesh.count>0
   mesh.instanceMatrix.needsUpdate=true
   if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
  }
 }
}
