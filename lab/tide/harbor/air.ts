import * as T from 'three'
import summer from './air-day.webp'
import winter from './air-rain.webp'
import summerTouch from './air-day-touch.webp'
import winterTouch from './air-rain-touch.webp'

// Unlike PMREM, this preserves the high-frequency radiance of the upper
// hemisphere. The full-screen triangle sees the current camera, including
// a reflected / off-axis camera. It never writes depth or occludes the sea.
export async function coastalAir(compact:boolean,clock:{value:number}){
 const loader=new T.TextureLoader()
 const sky=await Promise.all([summer,winter].map((url,i)=>loader.loadAsync(compact?[summerTouch,winterTouch][i]:url)))
 for(const t of sky){
  t.flipY=false;t.wrapS=T.RepeatWrapping;t.wrapT=T.ClampToEdgeWrapping
  t.anisotropy=compact?2:4
 }
 const uniforms={
  hemisphere:{value:sky[0]},clearSky:{value:1},skyYaw:{value:1.58},
  sunAxis:{value:new T.Vector3()},skyTime:clock,scale:{value:.83}
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
 const mat=new T.ShaderMaterial({uniforms,depthWrite:false,depthFunc:T.LessEqualDepth,
  vertexShader:`varying vec3 look;
   void main(){
    look=vec3((position.xy+projectionMatrix[2].xy)/vec2(projectionMatrix[0][0],projectionMatrix[1][1]),-1.)*mat3(viewMatrix);
    gl_Position=vec4(position.xy,1.,1.);
   }`,
  fragmentShader:`#include <common>
   #include <dithering_pars_fragment>
   varying vec3 look;
   uniform sampler2D hemisphere;
   uniform float skyYaw,clearSky,skyTime,scale;
   uniform vec3 sunAxis;
   void main(){
    vec3 d=normalize(look);
    float mu=max(0.,dot(d,sunAxis));
    float azimuth=atan(d.z,d.x);
    float elevation=asin(clamp(d.y,-1.,1.));
    // Align the original solar centre with the key light. Keep the horizon
    // and the zenith fixed and the specular environment in the same azimuth.
    float zenith=1.-smoothstep(.86,1.,d.y);
    float solar=clearSky*smoothstep(.58,.995,mu)*zenith;
    elevation-=solar*.051;
    azimuth+=solar*.0055;
    float cloudTime=skyTime*.0032;
    float shear=smoothstep(.004,.37,d.y)*(1.-solar)*zenith;
    elevation+=shear*(.027*sin(cloudTime*1.74+azimuth)-.027*sin(azimuth));
    azimuth+=shear*.184*sin(cloudTime*1.1);
    vec2 st=vec2(.5+.1591549431*(azimuth+skyYaw),(.5-elevation*.3183098862)*1.8823529412);
    // Wrapped derivatives protect the panorama seam at a grazing angle.
    vec2 dx=dFdx(st),dy=dFdy(st);
    dx.x-=round(dx.x);dy.x-=round(dy.x);
    vec3 radiance=(exp2(8.*textureGrad(hemisphere,st,dx,dy).rgb)-1.)/12.;
    vec3 haze=mix(vec3(.422,.448,.47),vec3(.45,.521,.606),clearSky);
    float horizon=1.-smoothstep(-.034,.079,d.y);
    float air=pow(1.-max(.0,d.y),6.);
    radiance=mix(radiance,haze,horizon*.62+.087*air);
    // Very small blue loss through moist air near the sun.
    radiance+=clearSky*vec3(.11,.086,.056)*pow(mu,10.);
    radiance*=mix(vec3(.94,.989,1.03),vec3(.96,1.,1.061),clearSky)*scale;
    gl_FragColor=vec4(radiance,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <dithering_fragment>
   }`,dithering:true})
 const mesh=new T.Mesh(g,mat)
 mesh.name='Sky / upper hemisphere';mesh.frustumCulled=false;mesh.renderOrder=9000
 const fill=sky.map(()=>new T.Color(0x9bb1c3))
 return {mesh,select(scene:T.Scene,outside:boolean,day:boolean,sun:T.Vector3){
  mesh.visible=outside
  if(!outside)return
  const i=day?0:1
  scene.background=fill[i]
  uniforms.hemisphere.value=sky[i]
  uniforms.clearSky.value=day?1:0
  uniforms.skyYaw.value=scene.backgroundRotation.y
  uniforms.scale.value=scene.backgroundIntensity
  uniforms.sunAxis.value.copy(sun).normalize()
 },dispose(){for(const t of sky)t.dispose()}}
}
