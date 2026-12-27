import * as T from 'three'
import {brushed,granite,labLighting,mapBox,ruby} from '../planes/finishes'
import {plate,points} from '../../app/model'
import {holes} from '../../app/workshop'
import {shopMaterials,type GaugeParts,type Paints} from './heightStudio'

// The plate turns through 90° on the height gauge. Keep its finish in part
// coordinates, but follow the actual probe in world coordinates on the CMM.
function machinedSteel(steel:T.MeshStandardMaterial,tip:T.Vector3,pin:T.Vector4){
 const active={value:false},grain={value:null as T.Texture|null}
 // Only the CMM uses the four workshop offsets. Use their two ends for
 // interpolating the wall normal instead of shading each polygon separately.
 const drills=points.map(([X,Y],i)=>{
  const [x,y,u=x,v=y]=holes[i]
  return new T.Vector4(X-plate.side/2+x/1000,Y-plate.side/2+y/1000,(u-x)/1000,(v-y)/1000)
 })
 const original=steel.onBeforeCompile
 steel.onBeforeCompile=(shader,renderer)=>{
  original.call(steel,shader,renderer)
  shader.uniforms.ball={value:tip}
  shader.uniforms.plugMM={value:pin}
  shader.uniforms.drill={value:drills}
  shader.uniforms.coat=active
  shader.uniforms.brushing=grain
  const varying='varying vec3 worldMM;\n'
  shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   worldMM=(modelMatrix*vec4(position,1.)).xyz;`)
  shader.fragmentShader=varying+'uniform vec3 ball; uniform vec4 plugMM,drill[4]; uniform bool coat; uniform sampler2D brushing;\n'+shader.fragmentShader
   .replace('#include <metalnessmap_fragment>',`
    #include <metalnessmap_fragment>
    float tool=0.;
    if(coat){
     vec2 work=mix(vec2(p.x+p.y,p.z),p.xy,n.z);
     float pass=texture2D(brushing,work/vec2(69.,12.)).r-.66;
     float fine=texture2D(brushing,work/vec2(-9.,4.)+.36).r-.66;
     float haze=texture2D(brushing,work/vec2(48.,18.)+vec2(.15,.41)).r-.66;
     tool=.79*pass+.53*fine+.34*haze;
     roughnessFactor=clamp(.315-.22*tool,.22,.48);
     diffuseColor.rgb=diffuse*occlusion*(1.+.52*tool);
    }`)
   .replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    if(coat && plugMM.w==0. && inner>.99 && n.z<.99){
     vec4 axis=drill[int(step(0.,p.x))+2*int(step(0.,p.y))];
     vec2 radial=normalize(axis.xy+axis.zw*depth-p.xy);
     float z=dot(axis.zw,radial)/${plate.depth.toFixed(3)};
     vec3 side=vec3(radial,z);
     float lip=clamp(1.-min(depth,1.-depth)*${(plate.depth/.19).toFixed(3)},0.,1.);
     vec3 taper=mix(side,vec3(0.,0.,sign(.5-depth)),lip);
     taper.z+=.084*tool;
     normal=normalize(mat3(viewMatrix)*taper);
    }`)
   .replace('#include <opaque_fragment>',`
    if(coat){
     // Overhead diffusers and the bank of windows on the front wall.
     // The grinding direction turns with the workpiece, the room does not.
     vec3 eye=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
     vec3 normalW=normalize((vec4(normal,0.)*viewMatrix).xyz);
     vec3 ray=reflect(-eye,normalW);
     vec3 q=worldMM+64.*ray;
     float strip=q.x-.34*worldMM.y+.28*worldMM.z+1.2*tool;
     float sky=exp(-pow2((strip+21.)/10.))+.45*exp(-pow2((strip-9.)/6.));
     float spill=exp(-pow2((q.y+q.z*.24-43.)/12.));
     float wall=inner*(1.-n.z);
     float mouth=exp(-abs(p.z)*1.1);
     float window=exp(-pow2((ray.x+.58)/.33))+.75*exp(-pow2((ray.y-.39)/.19));
     vec3 brite=vec3(.37,.41,.47)*(.64+.18*spill)+sky*vec3(.64,.63,.59);
     outgoingLight=mix(outgoingLight*.57,brite+.19*outgoingLight,.89*n.z);
     outgoingLight+=wall*vec3(.29,.32,.35)*window*(.27+.73*mouth);
     // Narrow rim reflection on the existing 0.19 mm edge break.
     outgoingLight+=vec3(.68,.74,.79)*4.*n.z*(1.-n.z)*(.32+sky);
     outgoingLight*=1.+.97*tool;
     if(plugMM.w>0.){
      // Actual cylindrical envelope of the pin, including insertion.
      vec2 d=vec2(length(worldMM.xz-plugMM.xz)-plugMM.w,abs(worldMM.y-plugMM.y)-14.);
      float gap=length(max(d,vec2(0.)));
      float under=exp(-max(0.,worldMM.z)*.26);
      outgoingLight*=(1.-.68*exp(-gap*.6))*(1.-.54*under);
      outgoingLight+=.044*vec3(.53,.62,.78)*exp(-pow2((worldMM.z-2.)/3.));
     }else{
      // Trace the reflected ray to the R0.72 ruby. Its reflection spreads
      // along a machined bore, and falls away on approach and withdrawal.
      vec3 toBall=ball-worldMM;
      float travel=max(0.,dot(toBall,ray));
      float miss=length(toBall-ray*travel);
      float spread=.12+.17*travel;
      float reflection=(1.-smoothstep(.72-spread,.72+spread,miss))/(1.+.45*travel*travel);
      float d2=max(.72*.72,dot(toBall,toBall));
      float contact=.72*.72*max(0.,dot(toBall,normalW))*pow(d2,-1.5);
      vec2 shade=toBall.xy+vec2(3.,4.);
      vec2 key=normalize(vec2(85.,95.));
      float reach=-dot(toBall.xy,key);
      float shaft=dot(toBall.xy,vec2(-key.y,key.x));
      float penumbra=exp(-pow2(shaft/(.63+.33*max(0.,reach))));
      float shading=.35*exp(-dot(shade,shade)/56.)+.26*exp(-d2/29.);
      shading+=.36*penumbra*smoothstep(-.8,1.,reach)*exp(-.22*max(0.,reach));
      outgoingLight*=1.-min(.81,shading);
      outgoingLight*=1.-.88*contact;
      vec3 red=mix(vec3(.13,.001,.012),vec3(1.1,.003,.096),smoothstep(.08,.67,toBall.z-ray.z*travel));
      outgoingLight=mix(outgoingLight,red,.88*reflection);
      outgoingLight+=vec3(.58,.002,.039)*exp(-1.86*(d2-.72*.72));
     }
    }
    #include <opaque_fragment>`)
 }
 return {active,grain}
}

// Distance from the granite to the part envelope, including the lift and
// rotation of the height gauge. The plate origin is on its upper face.
function bed(frame:T.Matrix4,pin:T.Vector4,tip:T.Vector3){
 const stone=new T.MeshStandardMaterial({map:granite(),color:0xc6cacf,metalness:.09,roughness:.45})
 stone.onBeforeCompile=shader=>{
  shader.uniforms.plateFrame={value:frame}
  shader.uniforms.plugMM={value:pin}
  shader.uniforms.ball={value:tip}
  shader.uniforms.halfSize={value:new T.Vector3(plate.side,plate.side,plate.depth).multiplyScalar(.5)}
  const varying='varying vec3 partMM; varying vec3 bedMM;\n'
  shader.vertexShader=varying+'uniform mat4 plateFrame;\n'+shader.vertexShader
   .replace('#include <begin_vertex>',`
    #include <begin_vertex>
    bedMM=(modelMatrix*vec4(position,1.)).xyz;
    partMM=(inverse(plateFrame)*vec4(bedMM,1.)).xyz;`)
  shader.fragmentShader=varying+'uniform mat4 plateFrame; uniform vec3 halfSize,ball; uniform vec4 plugMM;\n'+shader.fragmentShader
   .replace('#include <opaque_fragment>',`
    vec3 center=partMM+vec3(0.,0.,halfSize.z);
    float gap=length(max(abs(center)-halfSize,vec3(0.)));
    bool height=plugMM.w>0.;
    float heightZ=height?0.:-halfSize.z*2.;
    float top=smoothstep(-1.1,0.,bedMM.z-heightZ);
    vec3 eye=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
    vec2 ray=eye.xy/max(.21,eye.z);
    vec2 q=bedMM.xy-24.*ray+vec2(65.,-89.);
    float lamp=exp(-pow2((q.x+.29*q.y)/27.))+.55*exp(-pow2((q.x+.29*q.y-79.)/17.));
    float shade=.48*exp(-gap*.21)+.34*exp(-gap*1.5);
    float shine=.085*lamp;
    if(height){
     float base=length(max(abs(bedMM.xy-vec2(48.,-10.))-vec2(15.5,18.5),vec2(0.)));
     float pinGap=length(vec2(bedMM.x-plugMM.x,max(0.,abs(bedMM.y-plugMM.y)-14.)));
     shade+=.66*exp(-base*.3)+.66*exp(-pinGap*.49-max(0.,plugMM.z-plugMM.w)*.47);
     // The polished face carries a soft, short reflection of the standing plate.
     vec3 reflected=center+vec3(-3.*ray,3.)*mat3(plateFrame);
     vec3 outside=abs(reflected)-halfSize;
     float edge=max(outside.x,max(outside.y,outside.z));
     shine+=.094*(1.-smoothstep(-2.,6.,edge))*exp(-gap*.045);
    }else{
     vec2 edge=vec2(abs(abs(bedMM.x)-74.),abs(bedMM.y-ball.y));
     float foot=length(max(edge-vec2(11.5,24.5),vec2(0.)));
     shade+=.41*exp(-max(0.,edge.x-7.)*.3)+.44*exp(-foot*.15);
    }
    outgoingLight=(outgoingLight*(.66+.01*top)+shine*top*vec3(.82,.91,1.))*(1.-top*min(.92,shade));
    #include <opaque_fragment>`)
 }
 return stone
}

export function instrumentFinish(viewerScene:T.Scene,renderer:T.WebGLRenderer,body:T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>,
 cmm:T.Group,gauge:T.Group,parts:GaugeParts,source:Paints){
 const tip=new T.Vector3(),pin=new T.Vector4()
 const steel=machinedSteel(body.material,tip,pin)
 // One set of textures per viewer, created on the first instrument visit.
 // The iframe owns the viewer and its WebGL context for its full lifetime.
 function prepare(){
  const room=labLighting(renderer,true)
  steel.grain.value=brushed()
  const {materials,update}=shopMaterials(room.texture,steel.grain.value,tip,parts,source)
  materials.set(source.granite,bed(body.matrixWorld,pin,tip))
  materials.set(source.red,ruby())
  for(const material of materials.values()){
   material.envMap=room.texture
   material.envMapIntensity=.79
  }
  let ball:T.Mesh|undefined
  for(const root of [cmm,gauge])root.traverse(mesh=>{
   if(!(mesh instanceof T.Mesh)||!(mesh.material instanceof T.MeshStandardMaterial))return
   if(mesh instanceof T.InstancedMesh)return // original ruler and divisions
   if(mesh.material===source.red)ball=mesh
   if(mesh.material===source.granite)mapBox(mesh.geometry,48,48)
   if(materials.has(mesh.material))mesh.material=materials.get(mesh.material)!
  })
  return {room,ball,update,materials}
 }
 let studio:ReturnType<typeof prepare>|undefined
 return (rig?:string)=>{
  const enabled=rig==='cmm'||rig==='height'
  if(enabled){
   studio??=prepare()
   if(viewerScene.environment)for(const material of studio.materials.values()){
    if(material.envMap!==viewerScene.environment){material.envMap=viewerScene.environment;material.needsUpdate=true}
   }
   if(rig==='cmm'&&studio.ball){
    studio.ball.getWorldPosition(tip)
    pin.w=0
   }else{
    tip.setScalar(1e4)
    const {position:p,scale}=parts.plug
    pin.set(p.x,p.y,p.z,scale.x)
   }
   studio.update()
  }
  steel.active.value=enabled
 }
}
