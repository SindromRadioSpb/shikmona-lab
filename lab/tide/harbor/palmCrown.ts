import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import palmsUrl from './littoral-palms.glb?url'
import {coveredSamples} from './distantCentroid'
import {gardenRandom} from './gardenSprigs'

const tau=Math.PI*2
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
type Blade='Pinnate'|'Drooping'|'Folded'|'Splayed'|'Spathe'|'Heel'
type Instance={matrix:T.Matrix4,tint:T.Color}

// The axes of the Blender specimens are +X along the central rib, +Y up
// after glTF conversion. Keep the illustrated layout out of scene matrices.
export async function palmStudies(){
 const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(palmsUrl)
 const names:Blade[]=['Pinnate','Drooping','Folded','Splayed','Spathe','Heel']
 const rows=new Map<Blade,Instance[]>(names.map(n=>[n,[]]))
 const compact=matchMedia('(pointer: coarse)').matches||innerWidth<650

 function add(kind:Blade,p:T.Vector3,yaw:number,incline:number,twist:number,scale:T.Vector3,tint:T.Color){
  const rotation=new T.Quaternion().setFromEuler(new T.Euler(twist,-yaw,incline,'YZX'))
  rows.get(kind)!.push({matrix:new T.Matrix4().compose(p,rotation,scale),tint})
 }
 function crown(apex:T.Vector3,size:number,fan:boolean,seed:number){
  const random=gardenRandom(seed)
  const turn=tau*random(),storm=random(),vigor=random(),pruned=random()
  const alive=fan?Math.round(25+10*vigor):Math.round(38+16*vigor)
  const skirt=fan?Math.floor(10+pruned*14):3+Math.floor(4*pruned)
  const lean=3.52+.58*random()
  const sun=fan?new T.Color(1.02,.66,.50):new T.Color(.98,.72,.62),sage=fan?new T.Color(.74,.60,.66):new T.Color(.74,.68,.86)
  const baseTone=sage.lerp(sun,random()*.8)
  // Each leaf has an actual insertion point, a radial pitch and a
  // cross-wind roll. Lower ranks bend down into the old fibre skirt.
  for(let j=0;j<alive+skirt;j++){
   const old=j>=alive,t=Math.min(j/alive,1)
   const angle=turn+2.399963*j+(random()-.5)*.36
   const leeward=Math.cos(angle-lean)*storm
   const az=angle+.38*Math.sin(lean-angle)*storm*(.34+t)
   const k=j-alive
   const offset=old?.34+.37*k/skirt:(fan?.38:.23)*t
   const p=apex.clone().add(V(.094*Math.cos(az),.17-offset,.094*Math.sin(az)))
   const wear=old||t>.68+.21*random()
   const pitch=old?-(fan?.79+.47*random():.39+.28*random()):
    (fan?1.43-2.04*t:1.31-1.46*t)+(.31*random()-.15)-.19*leeward
   const length=(fan?size:size/2.5)*(old?.59+.32*random():.78+.28*random())*(1+.18*leeward)
   const width=(.79+.43*random())*(fan?size:.92)
   const scl=V(length,length*(.73+.58*random()),width*(old?.72:1))
   const tone=old?new T.Color(1.49,.66,.79).multiplyScalar(.32+.54*random()):
    baseTone.clone().multiplyScalar((.73+.53*random())*(1-.22*t))
   if(wear&&!old)tone.lerp(new T.Color(1.21,.81,.58),.26+.34*random())
   const species=fan?(wear?'Splayed':'Folded'):(wear?'Drooping':'Pinnate')
   const twist=(random()-.5)*(old?1.67:1.02)
   if(compact&&j%4===2)continue
   add(species,p,az,pitch,twist,scl,tone)
  }
  if(!fan){
   for(let i=0;i<6;i++){
    const angle=turn+i*2.40
    const p=apex.clone().addScaledVector(V(Math.cos(angle),-.68,Math.sin(angle)),.21)
    const s=.77+.46*random()
    add('Spathe',p,angle,-.08-random()*.34,random()*.47-.23,V(s,s,s),new T.Color(.83,.73,.71))
   }
  }
 }
 function heel(p:T.Vector3,a:number,h:number,w:number,depth:number,light:number,roll:number){
  add('Heel',p,a,0,roll,V(depth,h,w),new T.Color(.91,.93,1).multiplyScalar(light))
 }

 function build(wind:{value:number},fibre:T.Texture){
  const group=new T.Group()
  group.name='Palm crowns and petioles'
  const leaf=new T.MeshStandardMaterial({name:'Palm leaves',vertexColors:true,roughness:.63,side:T.DoubleSide,envMapIntensity:.66})
  leaf.onBeforeCompile=s=>{
   coveredSamples(s)
   s.uniforms.palmWind=wind
   s.vertexShader='uniform float palmWind; centroid varying float underside;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    vec3 origin=instanceMatrix[3].xyz;
    float blade=clamp(length(position)*.44,0.,1.);
    float exposure=clamp(1.6*instanceMatrix[0].y,.0,1.);
    float id=fract(dot(instanceMatrix[0].xyz,vec3(11.3,7.18,3.96)));
    float gust=sin(1.57*palmWind+origin.x*.44+origin.z*.67);
    float ripple=sin(3.39*palmWind+position.x*2.1+id*6.283);
    float hinge=blade*blade*(.79+.31*id);
    transformed.y+=hinge*(.16*(id-.51)+.082*gust+.022*ripple);
    transformed.z+=hinge*((id-.5)*.36+.035*ripple);
    transformed.xz+=hinge*(vec3(-.17-.097*gust,0.,-.074)*mat3(instanceMatrix)).xz;
    underside=.27+.54*blade+.21*exposure;`)
   s.fragmentShader='centroid varying float underside;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    float grazing=1.-abs(dot(normal,normalize(vViewPosition)));
    float backLight=(.08+.15*grazing)*underside;
    outgoingLight+=diffuseColor.rgb*vec3(.86,1.,.72)*backLight;
    #include <opaque_fragment>`)
  }
  const rind=new T.MeshStandardMaterial({name:'Palm scales',map:fibre,bumpMap:fibre,bumpScale:.014,
   vertexColors:true,side:T.DoubleSide,roughness:.86,color:0xfaeee1})
  rind.onBeforeCompile=s=>{
   coveredSamples(s)
   s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
    vec3 heelWorld=(instanceMatrix*vec4(position,1.)).xyz;
    vMapUv=vec2(position.z*2.6+.73*heelWorld.z,position.y*1.43+.77*heelWorld.y+.48*position.x);
    vBumpMapUv=vMapUv;`)
   s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    diffuseColor.rgb*=vec3(3.17,3.87,4.93);`)
  }
  for(const kind of names){
   const source=scene.getObjectByName(kind)
   if(!(source instanceof T.Mesh))throw Error('Missing palm study '+kind)
   const instances=rows.get(kind)!
   const mesh=new T.InstancedMesh(source.geometry,kind==='Heel'?rind:leaf,instances.length)
   mesh.name='Palm '+kind
   instances.forEach(({matrix,tint},i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,tint)})
   mesh.castShadow=kind!=='Spathe'
   mesh.receiveShadow=true
   mesh.computeBoundingSphere()
   if(kind!=='Heel')mesh.boundingSphere!.radius+=.72
   group.add(mesh)
  }
  rows.clear()
  return group
 }
 return {crown,heel,build}
}
