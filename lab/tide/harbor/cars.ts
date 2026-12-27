import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import fleetUrl from './cars.glb?url'

// Adapted from Edinburgh Through the Lens by w1379, CC BY 4.0.
// Full attribution and changes are in the GLB asset and docs/WORLD-VEHICLES-RU.md.
const models={
 Saloon:{length:4.766,width:1.851,axles:[-1.354,1.439],tracks:[1.580,1.576],radius:.324},
 Estate:{length:4.766,width:1.851,axles:[-1.354,1.439],tracks:[1.580,1.576],radius:.324},
 Hatchback:{length:4.181,width:1.787,axles:[-1.3445,1.2435],tracks:[1.537,1.532],radius:.313}
}
type Model=keyof typeof models
const positions:[Model,number,number,number,number][]=[
 ['Estate',-36,10.03,.020,0xd1cec6],
 ['Saloon',-44.63,-13.68,-1.52,0x28415c],
 ['Hatchback',-47.82,-13.50,-1.57,0xd8d6ce],
 ['Estate',-57.40,-13.45,-1.59,0x979b9d],
 ['Saloon',-60.61,-13.64,1.61,0x343636],
 ['Hatchback',-70.08,-13.58,-1.54,0xbcc1c4]
]

function finish(material:T.MeshStandardMaterial,kind:string){
 if(kind==='Glazing'){
  material.transparent=true;material.opacity=.55;material.depthWrite=false;material.forceSinglePass=true
  material.color.set(0x223538);material.roughness=.102;material.envMapIntensity=1.19
  material.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 vehiclePane;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvehiclePane=position;')
   s.fragmentShader='varying vec3 vehiclePane;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    #ifdef FOG_EXP2
     // Fine stationary beads on exposed, parked glass. Reduce them on the wiper sweep.
     vec2 cell=vec2(vehiclePane.x+vehiclePane.z,vehiclePane.y)*vec2(72.,57.);
     vec2 beadId=floor(cell);
     float salt=fract(sin(dot(beadId,vec2(39.43,83.21)))*7462.27);
     vec2 offset=fract(cell)-.5+.31*(vec2(salt,fract(salt*39.))-0.5);
     float wipe=1.-smoothstep(.32,.49,length(vec2(abs(vehiclePane.z)-.34,vehiclePane.y-.91)));
     float strength=smoothstep(.00068,.0015,fogDensity)*(1.-.89*wipe*step(.48,vehiclePane.x));
     float bead=(1.-smoothstep(.08,.17,length(offset)))*step(.50,salt)*strength;
     normal=normalize(normal+vec3(offset*bead*.9,0.));
     diffuseColor.a+=bead*.17;
    #endif`).replace('#include <opaque_fragment>',`
    float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.);
    diffuseColor.a+=.42*edge;
    vec3 eyeNormal=reflect(-normalize(vViewPosition),normal)*mat3(viewMatrix);
    float sky=smoothstep(-.12,.71,eyeNormal.y);
    outgoingLight+=vec3(.021,.035,.044)*(.14+edge+sky);
    #include <opaque_fragment>`)
  }
 }else if(kind==='Trim'&&material.name.includes('Wheel')){
  material.roughness=.81
  material.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 tyre;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntyre=position;')
   s.fragmentShader='varying vec3 tyre;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float radiusT=length(tyre.xy);
    float bearing=atan(tyre.y,tyre.x);
    float shoulderT=abs(tyre.z);
    float tread=fract(18.3*bearing+abs(tyre.z)*3.65);
    float groove=1.-smoothstep(.06,.15+fwidth(tread),abs(tread-.5));
    float wear=smoothstep(.294,.317,radiusT)*(1.-smoothstep(.087,.114,shoulderT));
    float stamp=step(.63,sin(145.*bearing))*smoothstep(.238,.251,radiusT)*(1.-smoothstep(.259,.266,radiusT));
    diffuseColor.rgb*=.78+.10*stamp+wear*(.49-.75*groove);
    diffuseColor.rgb*=.49+.51*smoothstep(-.325,-.22,tyre.y);`)
  }
 }else if(kind==='Metal'){
  material.envMapIntensity=1.3
  material.roughness=.213
 }else if(kind==='Paint'){
  material.envMapIntensity=.98;material.roughness=.292
  material.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 enamelPoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nenamelPoint=position;')
   s.fragmentShader='varying vec3 enamelPoint;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    vec2 panelP=vec2(enamelPoint.x+enamelPoint.z,enamelPoint.y);
    float trace=sin(9.1*panelP.x+sin(32.*panelP.y)+.37*sin(151.4*panelP.x));
    float dust=(1.-smoothstep(.15,.54,panelP.y+.042*trace))*.14;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.113,.097,.078),dust);
    roughnessFactor+=.89*dust;
    #ifdef FOG_EXP2
     roughnessFactor-=.061*smoothstep(.00068,.0015,fogDensity);
    #endif`)
  }
 }
}

/** Body, glass, trim, wheels and cabin parts share geometry across cars.
 * A separate hull is registered by WalkSurface instead of indexing every
 * triangle of the detailed meshes. Its material is invisible to both renderers. */
export async function parkedCars(deck:number,lane:number){
 const source=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(fleetUrl)
 const group=new T.Group()
 group.name='Shikmona parking'
 const collision=new T.MeshBasicMaterial({visible:false})
 const records=new Map<string,{pose:T.Matrix4,paint:number}[]>()
 function place(key:string,pose:T.Matrix4,paint=0xffffff){
  if(!records.has(key))records.set(key,[])
  records.get(key)!.push({pose,paint})
 }
 const contacts:T.Matrix4[]=[],hubs:number[]=[]
 for(const [type,x,z,yaw,paint] of positions){
  const model=models[type],floor=z>0?lane:deck
  const transform=new T.Matrix4().makeRotationY(yaw).setPosition(x,floor,z)
  place(type,transform,paint)
  for(const side of [-1,1])for(const [i,axle] of model.axles.entries()){
   const hub=new T.Matrix4().makeRotationY(side<0?0:Math.PI)
   hub.setPosition(axle,model.radius,side*model.tracks[i]*.5)
   place(type==='Hatchback'?'CompactWheel':'Wheel',hub.premultiply(transform))
  }
  const hull=new T.BoxGeometry(model.length-.06,1.13,model.width-.05)
  hull.translate(0,.69,0).applyMatrix4(transform)
  group.add(new T.Mesh(hull,collision))
  const shadowPose=new T.Matrix4().makeScale(model.length*.61,1,1.48).setPosition(0,.013,0)
  contacts.push(shadowPose.premultiply(transform))
  hubs.push(model.length*.61,...model.axles)
 }
 source.scene.traverse(o=>{
  if(!(o instanceof T.Mesh))return
  const [key,kind]=o.name.split('_')
  const list=records.get(key)
  if(!list)throw new Error('Unknown vehicle mesh '+o.name)
  const m=o.material as T.MeshStandardMaterial
  finish(m,kind)
  const instances=new T.InstancedMesh(o.geometry,m,list.length)
  instances.name='Parking · '+o.name
  instances.castShadow=kind!=='Glazing'
  instances.receiveShadow=true
  list.forEach(({pose,paint},i)=>{
   instances.setMatrixAt(i,pose)
   if(kind==='Paint')instances.setColorAt(i,new T.Color(paint))
  })
  group.add(instances)
 })
 // Decal geometry must not raise the visitor's feet or occlude a lamp.
 const contact=new T.PlaneGeometry(2,2).rotateX(-Math.PI/2)
 contact.setAttribute('hubPosition',new T.InstancedBufferAttribute(new Float32Array(hubs),3))
 const groundShadow=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:`attribute vec3 hubPosition;varying vec4 wheel;varying vec2 footprint;
   void main(){
    footprint=position.xz;
    wheel=vec4(footprint*vec2(hubPosition.x,1.48),hubPosition.yz);
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
   }`,
  fragmentShader:`varying vec2 footprint;varying vec4 wheel;
   void main(){
    vec2 p=abs(footprint);
    float falloff=1.-smoothstep(.19,.95,pow(p.x,3.)+pow(p.y,3.));
    vec2 axleD=abs(wheel.zw-wheel.xx);
    float contactD=length(vec2(min(axleD.x,axleD.y),abs(wheel.y)-.787));
    float shadow=.70*falloff+.29*(1.-smoothstep(.065,.32,contactD));
    gl_FragColor=vec4(.005,.004,.003,shadow);
   }`})
 groundShadow.forceSinglePass=true
 const contactMesh=new T.InstancedMesh(contact,groundShadow,contacts.length)
 contacts.forEach((pose,i)=>contactMesh.setMatrixAt(i,pose))
 contactMesh.name='Vehicle contact only';group.add(contactMesh,markings(deck,lane))
 return group
}
/** Small embossed yard identifiers. The SH series is fictitious and never
 * transcribes a registration from the photographs. One batch per fleet. */
function markings(deck:number,lane:number){
 const pos:number[]=[],colors:number[]=[],ix:number[]=[]
 const ink=new T.Color(0x212322),stripe=new T.Color(0x24477a)
 const paths:Record<string,number[][]>={
  S:[[.88,1,.66,1,.26,1,.04,.89,0,.73,.11,.60,.37,.54,.69,.47,.9,.35,.94,.22,.77,.06,.54,0,.15,.02,0,.09]],
  H:[[0,1,0,0],[1,1,1,0],[0,.5,1,.5]],
  '1':[[.12,.78,.58,1,.58,0]],
  '2':[[0,.8,.11,.93,.3,1,.68,1,.89,.9,.94,.72,.82,.56,.03,.05,.04,0,1,0]],
  '3':[[.02,.94,.29,1,.67,.99,.87,.92,.94,.75,.79,.57,.48,.51,.31,.51],[.48,.51,.77,.46,.93,.32,.91,.18,.77,.06,.52,0,.17,.02,.02,.08]],
  '4':[[.82,0,.82,1,.68,1,0,.35,0,.31,1,.31]],
  '5':[[1,1,.14,1,.08,.58,.53,.61,.77,.55,.94,.39,.94,.21,.77,.06,.54,0,.15,.02,0,.09]],
  '6':[[.86,.96,.56,1,.31,.94,.1,.78,.03,.53,.05,.22,.25,.04,.53,0,.77,.06,.93,.22,.91,.43,.7,.56,.38,.57,.06,.46]],
  '7':[[0,.83,0,1,1,1,.24,0]],
  '8':[[.51,.51,.2,.6,.07,.73,.1,.89,.33,1,.69,1,.9,.88,.93,.73,.76,.59,.51,.51,.19,.44,.04,.28,.09,.1,.31,.01,.66,0,.9,.1,.96,.28,.8,.43,.51,.51]],
  '9':[[.07,.05,.39,0,.71,.08,.91,.32,.93,.72,.79,.91,.6,1,.26,.97,.06,.81,.09,.58,.28,.48,.59,.46,.88,.57]],
  '-':[[.19,.49,.77,.49]]
 }
 positions.forEach(([type,x,z,yaw],i)=>{
  const pose=new T.Matrix4().makeRotationY(yaw).setPosition(x,z>0?lane:deck,z)
  for(const sign of [1,-1]){
   const X=sign*(models[type].length*.5+(sign===1?.031:-.018))
   const Y=sign===1?.426:.643
   function vertex(u:number,v:number,c:T.Color){
    const p=new T.Vector3(X,Y+v,-sign*u).applyMatrix4(pose)
    pos.push(...p.toArray());colors.push(c.r,c.g,c.b)
   }
   function stroke(u:number,v:number,x:number,y:number,w:number,c:T.Color){
    const n=pos.length/3,k=.5*w/Math.hypot(x-u,y-v),a=k*(y-v),b=k*(u-x)
    vertex(u+a,v+b,c);vertex(x+a,y+b,c);vertex(x-a,y-b,c);vertex(u-a,v-b,c)
    ix.push(n,n+1,n+2,n,n+2,n+3)
   }
   stroke(-.244,-.053,-.244,.053,.042,stripe)
   const id=['SH-742-6','SH-461-8','SH-327-5','SH-649-1','SH-258-7','SH-817-3'][i]
   for(const [j,glyph] of [...id].entries()){
    const left=-.201+j*.056
    for(const points of paths[glyph])for(let t=2;t<points.length;t+=2){
     stroke(left+points[t-2]*.037,(points[t-1]-.5)*.068,left+points[t]*.037,(points[t+1]-.5)*.068,.0098,ink)
    }
   }
  }
 })
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.setIndex(ix);geo.computeVertexNormals()
 const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.48})
 const labels=new T.Mesh(geo,mat)
 labels.name='Yard fleet IDs';labels.receiveShadow=true
 return labels
}
