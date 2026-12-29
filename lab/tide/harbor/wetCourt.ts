import * as T from 'three'
import {pavementMaps,finishPaving} from './pavement'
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

// One small mirror, following the plane nearest the visitor. The buffer is
// disconnected for its own draw and when the sea renders its reflection.
export async function wetCourt(scene:T.Scene,campus:T.Group,yard:T.Group,terrain:T.Group,sea:T.Mesh,mobile:boolean){
 const [exposure,scans]=await Promise.all([new T.TextureLoader().loadAsync(exposureUrl),pavementMaps()])
 const noise=scans.relief
 exposure.flipY=false;noise.wrapS=noise.wrapT=T.RepeatWrapping
 const mirror=new Reflector(new T.PlaneGeometry(1,1),{textureWidth:mobile?288:608,textureHeight:mobile?176:360,multisample:0,clipBias:.001})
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
   Object.assign(s.uniforms,{fieldMask:{value:scans.field},rainMirror:mirrorMap,rainProjection:matrix,rainDatum:plane,rainStrength:wet,courtBaked:{value:exposure},runoff:{value:noise}})
   s.fragmentShader=`uniform mat4 rainProjection;
    uniform float rainDatum,rainStrength;
    uniform sampler2D rainMirror,courtBaked,runoff,fieldMask;
   `+s.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 worldCourt=cameraPosition-vViewPosition*mat3(viewMatrix);
    vec2 ppRain=worldCourt.xz;
    vec3 faceCourt=normalize(cross(dFdx(worldCourt),dFdy(worldCourt)));
    if(faceCourt.y>.7&&worldCourt.y<3.1&&worldCourt.y>.1){
     vec2 uvCourt=(ppRain+vec2(78.,36.))/vec2(100.,60.);
     vec3 baked=texture2D(courtBaked,uvCourt).rgb;
     float valid=step(.001,min(min(uvCourt.x,uvCourt.y),min(1.-uvCourt.x,1.-uvCourt.y)))*
      (1.-smoothstep(.09,.28,abs(worldCourt.y+.295-baked.b*255./72.)));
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
      float spread=basin+.26*(grainRain-.51)+.27*(windWash-.50)-.15*drainage.b;
      float waterFilm=rainStrength*(.085+.915*smoothstep(.425,.585,spread))*exposed;
      waterFilm=mix(waterFilm,rainStrength*(.24+.76*smoothstep(.42,.76,microBasin+.6*(grainRain-.46)))*(.41+.59*exposed),spray);
      vec4 mirrorPoint=rainProjection*vec4(worldCourt,1.);
      vec2 samples=mirrorPoint.xy/max(mirrorPoint.w,.001);
      float margin=min(min(samples.x,samples.y),min(1.-samples.x,1.-samples.y));
      vec3 dirRain=normalize(vViewPosition)*mat3(viewMatrix);
      float fresnel=.042+.94*pow(1.-clamp(dirRain.y,.0,1.),4.);
      vec3 pavementN=normal*mat3(viewMatrix);
      samples+=vec2(grainRain-.5,windWash-.5)*.012+clamp(pavementN.xz,vec2(-.24),vec2(.24))*.041;
      samples+=vec2(.0002,.0012)*(1.-waterFilm);
      vec2 blur=vec2(.002,.006)*(1.4-.75*waterFilm);
      vec3 reflected=texture2D(rainMirror,samples).rgb*.4+
        .30*(texture2D(rainMirror,samples+blur).rgb+texture2D(rainMirror,samples-blur).rgb);
      float blendRain=smoothstep(0.,.05,margin)*(1.-smoothstep(.07,.30,deltaHeight));
      float surfaceFilm=waterFilm*(.094+.83*fresnel);
      outgoingLight=mix(outgoingLight*(1.-.18*waterFilm*blendRain),min(reflected,vec3(2.4)),surfaceFilm*blendRain);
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
  if(/IOLR \/ yard|Washed aggregate|Terracotta inlay|spray tread|Root bed|Yard · (asphalt|paving|soil)/.test(label))apply(o.material,label)
 })
 const memo=new T.Matrix4(),projection=new T.Matrix4()
 let last=-Infinity,sky:T.Scene['background']
 function update(gl:T.WebGLRenderer,camera:T.PerspectiveCamera,rain:boolean){
  const {x,y,z}=camera.position
  const spray=x>3&&x<19&&Math.abs(z)<18
  wet.value=0
  if(y>6||x< -86||z< -32||z>18||(!rain&&!spray))return
  const level=spray?.32:x> -40.5&&x< -23&&z> -10.6&&z< -6.5?2.66:1.685
  camera.updateMatrixWorld()
  const now=performance.now()
  if(plane.value!==level||sky!==scene.background||now-last>220||!memo.equals(camera.matrixWorld)||!projection.equals(camera.projectionMatrix)){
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
 return {update,dispose(){mirror.dispose();mirror.geometry.dispose();exposure.dispose()}}
}
