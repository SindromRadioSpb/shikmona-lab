import * as T from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'
import exposureUrl from './court-light.png'
import noiseUrl from './concrete_wall_006-rough.jpg'

// One small mirror, following the plane nearest the visitor. The buffer is
// disconnected for its own draw and when the sea renders its reflection.
export async function wetCourt(scene:T.Scene,campus:T.Group,yard:T.Group,terrain:T.Group,sea:T.Mesh,mobile:boolean){
 const [exposure,noise]=await Promise.all([exposureUrl,noiseUrl].map(url=>new T.TextureLoader().loadAsync(url)))
 exposure.flipY=false;noise.wrapS=noise.wrapT=T.RepeatWrapping
 const mirror=new Reflector(new T.PlaneGeometry(1,1),{textureWidth:mobile?288:608,textureHeight:mobile?176:360,multisample:0,clipBias:.001})
 mirror.rotation.x=-Math.PI/2
 const mirrorMap={value:null as T.Texture|null},matrix={value:new T.Matrix4()},plane={value:0},wet={value:0}
 const layers=new Set<T.MeshStandardMaterial>()
 function apply(mat:T.MeshStandardMaterial){
  if(layers.has(mat))return
  layers.add(mat)
  const before=mat.onBeforeCompile,code=mat.customProgramCacheKey()
  mat.customProgramCacheKey=()=>code+'-rain-pools'
  mat.onBeforeCompile=function(s,r){
   before.call(this,s,r)
   Object.assign(s.uniforms,{rainMirror:mirrorMap,rainProjection:matrix,rainDatum:plane,rainStrength:wet,courtBaked:{value:exposure},runoff:{value:noise}})
   s.fragmentShader=`uniform mat4 rainProjection;
    uniform float rainDatum,rainStrength;
    uniform sampler2D rainMirror,courtBaked,runoff;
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
      float grainRain=texture2D(runoff,ppRain*.87).r;
      float basin=texture2D(runoff,ppRain*.122+vec2(.23,.17)).r;
      float exposed=1.-valid*baked.g*.82;
      float waterFilm=rainStrength*(.16+.84*smoothstep(.43,.77,basin+.98*(grainRain-.59)))*exposed;
      vec4 mirrorPoint=rainProjection*vec4(worldCourt,1.);
      vec2 samples=mirrorPoint.xy/max(mirrorPoint.w,.001);
      float margin=min(min(samples.x,samples.y),min(1.-samples.x,1.-samples.y));
      vec3 dirRain=normalize(vViewPosition)*mat3(viewMatrix);
      float fresnel=.042+.94*pow(1.-clamp(dirRain.y,.0,1.),4.);
      samples+=vec2(grainRain-.5,basin-.5)*.032;
      vec2 blur=vec2(.002,.006)*(1.4-.75*waterFilm);
      vec3 reflected=texture2D(rainMirror,samples).rgb*.4+
        .30*(texture2D(rainMirror,samples+blur).rgb+texture2D(rainMirror,samples-blur).rgb);
      float blendRain=smoothstep(0.,.05,margin)*(1.-smoothstep(.07,.30,deltaHeight));
      outgoingLight=mix(outgoingLight*(1.-.22*waterFilm*blendRain),min(reflected,vec3(3.)),waterFilm*fresnel*blendRain);
     }
    }
    #include <opaque_fragment>`)
  }
 }
 for(const root of [campus,yard,terrain])root.traverseVisible(o=>{
  if(!(o instanceof T.Mesh)||!(o.material instanceof T.MeshStandardMaterial))return
  if(/IOLR \/ yard|Washed aggregate|Terracotta inlay|spray tread|Yard · (asphalt|paving)/.test(o.name+' '+o.material.name))apply(o.material)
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
 return {update,dispose(){mirror.dispose();mirror.geometry.dispose();exposure.dispose();noise.dispose()}}
}
