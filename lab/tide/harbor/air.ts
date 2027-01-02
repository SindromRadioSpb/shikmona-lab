import * as T from 'three'
import {aerialGLSL} from './coastalLight'
import summer from './air-day.webp'
import winter from './air-rain.webp'
import summerTouch from './air-day-touch.webp'
import golden from './air-evening.webp'
import goldenTouch from './air-evening-touch.webp'
import winterTouch from './air-rain-touch.webp'

// Unlike PMREM, this preserves the high-frequency radiance of the upper
// hemisphere. The full-screen triangle sees the current camera, including
// a reflected / off-axis camera. It never writes depth or occludes the sea.
export async function coastalAir(compact:boolean,clock:{value:number}){
 const loader=new T.TextureLoader()
 const sky=await Promise.all([summer,winter,golden].map((url,i)=>loader.loadAsync(compact?[summerTouch,winterTouch,goldenTouch][i]:url)))
 for(const t of sky){
  t.flipY=false;t.wrapS=T.RepeatWrapping;t.wrapT=T.ClampToEdgeWrapping
  t.anisotropy=compact?2:4
 }
 const uniforms={
  hemisphere:{value:sky[0]},clearSky:{value:1},lowSun:{value:0},skyYaw:{value:1.58},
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
   ${aerialGLSL}
   varying vec3 look;
   uniform sampler2D hemisphere;
   uniform float skyYaw,clearSky,skyTime,scale,lowSun;
   uniform vec3 sunAxis;
   // Eight bits of a log scale step by two per cent and WebP prints its blocks
   // into the clear sky. Where the surroundings differ by no more than such a
   // step there is nothing but a gradient: take their mean. Cloud stays exact.
   vec3 smoothSky(vec2 st,vec2 dx,vec2 dy){
    vec3 here=textureGrad(hemisphere,st,dx,dy).rgb,sum=here,low=here,high=here;
    float turn=6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    vec2 o=vec2(cos(turn),sin(turn)),texel=1./vec2(textureSize(hemisphere,0));
    for(int i=0;i<4;i++){
     vec3 c=textureGrad(hemisphere,st+o*texel*(i<2?7.:17.),dx,dy).rgb;
     sum+=c;low=min(low,c);high=max(high,c);
     o=i==1?vec2(-o.y,o.x):-o;
    }
    vec3 spread=high-low;
    return mix(sum*.2,here,smoothstep(.014,.030,max(spread.r,max(spread.g,spread.b))));
   }
   void main(){
    vec3 d=normalize(look);
    float mu=max(0.,dot(d,sunAxis));
    float azimuth=atan(d.z,d.x);
    float elevation=asin(clamp(d.y,-1.,1.));
    // Align the original solar centre with the key light. Keep the horizon
    // and the zenith fixed and the specular environment in the same azimuth.
    float zenith=1.-smoothstep(.86,1.,d.y);
    float solar=clearSky*smoothstep(.58,.995,mu)*zenith;
    // The sunset source has its solar peak at +2.24 degrees. Leave
    // the base of the sky tied to the horizon and raise the core gently.
    elevation-=solar*mix(.051,.0274*smoothstep(-.012,.059,elevation),lowSun);
    azimuth+=solar*.0055*(1.-lowSun);
    float cloudTime=skyTime*.0032;
    float shear=smoothstep(.004,.37,d.y)*(1.-solar)*zenith;
    elevation+=shear*(.027*sin(cloudTime*1.74+azimuth)-.027*sin(azimuth));
    azimuth+=shear*.184*sin(cloudTime*1.1);
    vec2 st=vec2(.5+.1591549431*(azimuth+skyYaw),(.5-elevation*.3183098862)*1.8823529412);
    // Wrapped derivatives protect the panorama seam at a grazing angle.
    vec2 dx=dFdx(st),dy=dFdy(st);
    dx.x-=round(dx.x);dy.x-=round(dy.x);
    vec3 source=(exp2(8.*smoothSky(st,dx,dy))-1.)/12.,radiance=source;
    // The sea and Carmel fade into exactly this colour at the horizon.
    vec3 haze=coastalHorizon(normalize(vec3(d.x,max(d.y,0.),d.z)),clearSky,lowSun);
    float horizon=1.-smoothstep(-.02,.085,d.y);
    float air=pow(1.-max(.0,d.y),6.);
    // Very small blue loss through moist air near the sun.
    radiance+=clearSky*vec3(.11,.086,.056)*pow(mu,10.);
    // Summer sky over this coast photographs towards cyan. Shift the clear
    // blue only; clouds stay neutral.
    float blue=smoothstep(.12,.55,(radiance.b-radiance.r)/max(.001,radiance.b));
    // Close to the sun the panorama is white haze. Keep its own hue there.
    blue*=1.-smoothstep(.45,.9,mu);
    radiance*=mix(vec3(.87,.99,1.085),mix(vec3(1.07,1.10,1.11),vec3(1.43,1.66,1.49),blue),clearSky)*scale;
    // Sunlit cloud tops reach twenty times the blue. Fold them under the
    // white point of the film so that they keep their relief.
    float crest=max(radiance.r,max(radiance.g,radiance.b));
    radiance*=crest>.8?(.8+1.5*(1.-exp(-(crest-.8)/1.5)))/crest:1.;
    radiance=mix(radiance,haze,horizon*.72+.06*air);
    if(lowSun>.5){
     // The warm horizon is balanced independently of the cool zenith.
     float gold=pow(mu,9.);
     float broad=pow(mu,2.3);
     float glow=exp(-max(0.,1.-mu)*681.);
     vec3 twilight=mix(vec3(.69,.67,.76),vec3(1.11,.75,.49),gold);
     twilight*=mix(vec3(1.42,1.20,1.02),vec3(1.20,.80,.63),air);
     radiance=mix(source*twilight*scale,haze,horizon*.62);
     radiance+=(glow*vec3(1.92,.54,.077)+gold*vec3(.15,.045,.01))*scale;
    }
    gl_FragColor=vec4(radiance,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <dithering_fragment>
   }`,dithering:true})
 const mesh=new T.Mesh(g,mat)
 mesh.name='Sky / upper hemisphere';mesh.frustumCulled=false;mesh.renderOrder=9000
 const fill=sky.map(()=>new T.Color(0x9bb1c3))
 return {mesh,select(scene:T.Scene,outside:boolean,day:boolean,sun:T.Vector3,evening=false){
  mesh.visible=outside
  if(!outside)return
  const i=evening?2:day?0:1
  uniforms.lowSun.value=evening?1:0
  scene.background=fill[i]
  uniforms.hemisphere.value=sky[i]
  uniforms.clearSky.value=day?1:0
  uniforms.skyYaw.value=scene.backgroundRotation.y
  uniforms.scale.value=scene.backgroundIntensity
  uniforms.sunAxis.value.copy(sun).normalize()
 },dispose(){for(const t of sky)t.dispose()}}
}
