import * as T from 'three'
import {pavementMaps,finishPaving} from './pavement'
import {dropRings} from './dropRings'
import {Reflector} from 'three/addons/objects/Reflector.js'
import exposureUrl from './court-light.png'

// Water-facing concrete under the projecting wing receives a little
// indirect light from the sunlit sea. Reuse its clock, wind and sun.
function seaBounce(mat:T.MeshStandardMaterial,water:T.ShaderMaterial){
 const before=mat.onBeforeCompile,key=mat.customProgramCacheKey()
 mat.customProgramCacheKey=()=>key+'-sea-bounce'
 mat.onBeforeCompile=function(s,r){
  before.call(this,s,r)
  const source=water.uniforms
  Object.assign(s.uniforms,{
   causticTime:source.time,causticDay:source.clearDay,
   causticWind:source.normalSampler,causticSun:source.sunDirection
  })
  s.fragmentShader=`uniform sampler2D causticWind;
   uniform float causticTime,causticDay;
   uniform vec3 causticSun;
  `+s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 receiver=cameraPosition-vViewPosition*mat3(viewMatrix);
   vec3 incident=causticSun*vec3(1.,-1.,1.);
   vec2 source=receiver.xz+incident.xz*receiver.y/causticSun.y;
   float aperture=smoothstep(-1.92,.42,source.x+.145*source.y-11.75);
   float exposure=max(0.,dot(normal*mat3(viewMatrix),incident))*aperture;
   vec2 beam=mat2(.66,.75,-.75,.66)*source;
   vec3 wave=texture2D(causticWind,beam/16.2+vec2(.066,.003)*causticTime).rgb;
   vec3 crossSea=texture2D(causticWind,source/7.3+vec2(.098,-.009)*causticTime).rgb;
   float focus=.66*wave.b+.34*crossSea.b;
   float pulse=smoothstep(.48,.88,focus)*(.65+.35*wave.r);
   float envelope=causticDay*exposure*(1.-smoothstep(2.8,5.1,receiver.y));
   outgoingLight+=diffuseColor.rgb*vec3(.071,.094,.102)*envelope*(.17+1.85*pulse);
   #include <opaque_fragment>`)
 }
}

export function courtScans(){
 return Promise.all([new T.TextureLoader().loadAsync(exposureUrl),pavementMaps()] as const)
}

// One small mirror, following the plane nearest the visitor. The buffer is
// disconnected for its own draw and when the sea renders its reflection.
export async function wetCourt(scene:T.Scene,campus:T.Group,yard:T.Group,terrain:T.Group,sea:T.Mesh,mobile:boolean,tiles:Awaited<ReturnType<typeof courtScans>>){
 const [exposure,scans]=tiles
 const noise=scans.relief
 exposure.flipY=false;noise.wrapS=noise.wrapT=T.RepeatWrapping
 const mirror=new Reflector(new T.PlaneGeometry(1,1),{textureWidth:mobile?352:768,textureHeight:mobile?224:432,multisample:0,clipBias:.001})
 const surface=mirror.getRenderTarget()
 surface.texture.minFilter=T.LinearMipmapLinearFilter
 surface.texture.generateMipmaps=true
 const weather={value:0}
 const clock=sea.material instanceof T.ShaderMaterial?sea.material.uniforms.time:{value:0}
 mirror.rotation.x=-Math.PI/2
 const mirrorMap={value:null as T.Texture|null},matrix={value:new T.Matrix4()},plane={value:0},wet={value:0}
 const layers=new Set<T.MeshStandardMaterial>()
 function apply(mat:T.MeshStandardMaterial,label:string){
  if(layers.has(mat))return
  layers.add(mat)
  finishPaving(mat,label,scans)
  if(/Root bed|Yard · soil/.test(label))return
  const before=mat.onBeforeCompile,code=mat.customProgramCacheKey()
  mat.customProgramCacheKey=()=>code+'-rain-pools'
  mat.onBeforeCompile=function(s,r){
   before.call(this,s,r)
   Object.assign(s.uniforms,{wetClock:clock,wetWeather:weather,fieldMask:{value:scans.field},rainMirror:mirrorMap,rainProjection:matrix,rainDatum:plane,rainStrength:wet,courtBaked:{value:exposure},runoff:{value:noise}})
   s.fragmentShader=dropRings+`uniform mat4 rainProjection;
    uniform float rainDatum,rainStrength;
    uniform sampler2D rainMirror,courtBaked,runoff,fieldMask;
   `+s.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 worldCourt=cameraPosition-vViewPosition*mat3(viewMatrix);
    vec2 ppRain=worldCourt.xz;
    float pixelSpan=max(length(dFdx(ppRain)),length(dFdy(ppRain)));
    vec3 faceCourt=normalize(cross(dFdx(worldCourt),dFdy(worldCourt)));
    if(faceCourt.y>.7&&worldCourt.y<3.1&&worldCourt.y>.1){
     vec2 uvCourt=(ppRain+vec2(78.,36.))/vec2(100.,60.);
     vec3 baked=texture2D(courtBaked,uvCourt).rgb;
     float valid=step(.001,min(min(uvCourt.x,uvCourt.y),min(1.-uvCourt.x,1.-uvCourt.y)))*
      (1.-smoothstep(.09,.28,abs(worldCourt.y+.295-baked.b*255./72.)));
     ${label.includes('flagstone')?`
     // The vertical bake ray hits the cycle frame above the pavement.
     // Blend back to the contact of the tyres instead of cutting holes
     // in the paving's occlusion field around each spoke.
     vec2 cycle=ppRain-vec2(-35.17,14.31);
     float zone=1.-smoothstep(.86,1.31,length(cycle*vec2(.84,1.81)));
     vec2 tyre=vec2(abs(cycle.x)-.536,cycle.y-.014*cycle.x);
     float pressureTyre=exp(-dot(tyre*vec2(4.2,14.),tyre*vec2(4.2,14.)));
     float belowFrame=exp(-5.2*cycle.y*cycle.y);
     baked.r=mix(baked.r,.036+.144*belowFrame+.34*pressureTyre,zone);
     baked.g*=1.-zone;valid=mix(valid,1.,zone);
     `:''}
     outgoingLight*=1.-valid*min(.70,baked.r*1.36);
     vec2 underCanopy=ppRain-vec2(-29.,-8.46);
     outgoingLight+=rainStrength*diffuseColor.rgb*vec3(.34,.24,.135)*exp(-.42*dot(underCanopy,underCanopy));
     float deltaHeight=abs(worldCourt.y-rainDatum);
     if(rainStrength>0.&&deltaHeight<.31){
      float grainRain=texture2D(runoff,ppRain*.39).g;
      float microBasin=texture2D(runoff,ppRain*.122+vec2(.23,.17)).b;
      vec3 drainage=texture2D(fieldMask,(ppRain+vec2(84.,20.))*vec2(24./1536.,24./1024.)).rgb;
      float spray=step(.5,1.-rainDatum);
      float basin=mix(.85*drainage.g+.15*microBasin,microBasin,spray);
      float exposed=1.-valid*baked.g*.82;
      float windWash=texture2D(runoff,ppRain.yx*vec2(.27,.124)+.023*grainRain).r;
      // Drainage gives the basin, aggregate protrudes through its outer edge.
      float spread=basin+.16*(grainRain-.51)+.17*(windWash-.50)-.12*drainage.b;
      float pool=smoothstep(.423,.498+.016*windWash,spread);
      float waterFilm=rainStrength*(.045+.955*pool)*exposed;
      waterFilm=mix(waterFilm,rainStrength*(.19+.81*smoothstep(.39,.66,microBasin+.44*(grainRain-.46)))*(.49+.51*exposed),spray);
      // Use the actual reflected ray expressed in the mirror camera's basis.
      // One metre in the road frame always perturbs the same image feature as
      // the visitor turns. Forming the projective derivative also handles zoom.
      vec4 mirrorPoint=rainProjection*vec4(worldCourt,1.);
      vec2 samples=mirrorPoint.xy/max(mirrorPoint.w,.001);
      float margin=min(min(samples.x,samples.y),min(1.-samples.x,1.-samples.y));
      vec3 dirRain=normalize(vViewPosition)*mat3(viewMatrix);
      vec3 pavementN=normal*mat3(viewMatrix);
      vec2 waviness=clamp(pavementN.xz,vec2(-.24),vec2(.24))*mix(.21,.033,waterFilm);
      waviness+=vec2(grainRain-.5,windWash-.5)*mix(.047,.018,waterFilm);
      vec2 rings=smallWaves(ppRain,pixelSpan,waterFilm*exposed*(1.-.94*spray));
      vec3 filmNormal=normalize(vec3(waviness.x+rings.x,1.,waviness.y+rings.y));
      vec3 outgoing=reflect(-dirRain,filmNormal);
      vec3 flatRay=reflect(-dirRain,vec3(0.,1.,0.));
      vec4 offset=rainProjection*vec4(outgoing-flatRay,0.);
      samples+=clamp((offset.xy-samples*offset.w)*.58,vec2(-.047),vec2(.047));
      float fresnel=.0204+.9796*pow(1.-clamp(dot(dirRain,filmNormal),.0,1.),5.);
      float level=.18+2.13*(1.-waterFilm)+.88*roughnessFactor;
      vec3 reflected=textureLod(rainMirror,samples,level).rgb;
      float blendRain=smoothstep(0.,.035,margin)*(1.-smoothstep(.064,.31,deltaHeight));
      float surfaceFilm=waterFilm*(.074+.92*fresnel);
      float glint=length(rings)*smoothstep(.16,.86,waterFilm);
      vec3 darkened=outgoingLight*(1.-.29*waterFilm*blendRain);
      outgoingLight=mix(darkened,min(reflected,vec3(2.85)),surfaceFilm*blendRain)+glint*blendRain*vec3(.43,.49,.52);
     }
    }
    #include <opaque_fragment>`)
  }
 }
 for(const root of [campus,yard,terrain])root.traverseVisible(o=>{
  if(!(o instanceof T.Mesh)||!(o.material instanceof T.MeshStandardMaterial))return
  const label=o.name+' '+o.material.name
  if(!mobile&&sea.material instanceof T.ShaderMaterial&&!layers.has(o.material)&&
   /^Passage \/ (north|return|soffit|precast|wet pier|limewash|reveal|mortar|stone repairs)$/.test(o.material.name)){
   layers.add(o.material);seaBounce(o.material,sea.material)
  }
  if(/IOLR \/ yard|Washed aggregate|Terracotta inlay|spray tread|Root bed|Yard · (asphalt|paving|soil|flagstone)/.test(label))apply(o.material,label)
 })
 const memo=new T.Matrix4(),projection=new T.Matrix4()
 let last=-Infinity,sky:T.Scene['background']
 function update(gl:T.WebGLRenderer,camera:T.PerspectiveCamera,rain:boolean){
  const {x,y,z}=camera.position
  const spray=x>3&&x<19&&Math.abs(z)<18
  wet.value=0;weather.value=rain?1:0
  if(y>6||x< -86||z< -32||z>18||(!rain&&!spray))return
  // Avoid a second scene pass looking above the horizon. The nearest
  // wet surface is always below the visitor. Use the lower frustum ray.
  camera.updateMatrixWorld()
  const f=camera.matrixWorld.elements
  const above=-f[9]-Math.abs(f[5]/camera.projectionMatrix.elements[5])-Math.abs(f[1]/camera.projectionMatrix.elements[0])
  if(above>.035)return
  const ratio=camera.aspect
  const size=mobile?[352,224]:[768,432]
  const vertical=ratio<.90
  const width=vertical?size[1]:size[0],height=vertical?size[0]:size[1]
  if(surface.width!==width||surface.height!==height){surface.setSize(width,height);last=-Infinity}
  if(!gl.extensions.has('EXT_color_buffer_float')&&surface.texture.type!==T.UnsignedByteType)surface.texture.type=T.UnsignedByteType
  const level=spray?.32:x> -40.5&&x< -23&&z> -10.6&&z< -6.5?2.66:1.685
  const now=performance.now()
  const prev=memo.elements
  const changed=prev[8]!==f[8]||prev[9]!==f[9]||prev[10]!==f[10]||Math.abs(prev[13]-f[13])>.013
   ||Math.hypot(prev[12]-f[12],prev[14]-f[14])>.058
  if(plane.value!==level||sky!==scene.background||now-last>105||changed||!projection.equals(camera.projectionMatrix)){
   plane.value=level;mirror.position.y=level;mirror.updateMatrixWorld()
   const visible=sea.visible
   sea.visible=false;mirrorMap.value=null
   try{
    mirror.onBeforeRender(gl,scene,camera,mirror.geometry,mirror.material as T.Material,new T.Group())
    matrix.value.copy((mirror.material as T.ShaderMaterial).uniforms.textureMatrix.value)
    matrix.value.multiply(mirror.matrixWorld.clone().invert())
    memo.copy(camera.matrixWorld);projection.copy(camera.projectionMatrix);last=now;sky=scene.background
   }finally{sea.visible=visible}
  }
  mirrorMap.value=mirror.getRenderTarget().texture;wet.value=rain?1:.72
 }
 return {update,dispose(){mirror.dispose();mirror.geometry.dispose();exposure.dispose();for(const tex of Object.values(scans))tex.dispose()}}
}
