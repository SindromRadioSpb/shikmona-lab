import * as T from 'three'
import {skyRange,skyTop,sunReach} from './sunShadow'

/** One light model for every material of the outdoor world: the phone that
 * draws straight to the screen and the desktop that develops a linear frame
 * use exactly the same shader text. It is installed into the three.js chunks,
 * so new geometry needs nothing but ordinary lit materials with
 * castShadow/receiveShadow set. See docs/PHOTOREAL-LIGHT-RU.md. */

/** Fog densities double as the weather signal that older materials read. */
export const weatherFog={day:.00030,evening:.00042,rain:.00118}
export const sunRays={day:new T.Vector3(35,78,-53),evening:new T.Vector3(78.655,6.67,-61.752),rain:new T.Vector3(-18,70,-78)}
const glsl=(v:T.Vector3)=>{const n=v.clone().normalize();return `vec3(${n.x.toFixed(5)},${n.y.toFixed(5)},${n.z.toFixed(5)})`}
const f=(v:number)=>v.toFixed(4)

const shadowStruct=(s:string)=>s.replace(/(struct DirectionalLightShadow \{[^}]*)vec2 shadowMapSize;/,'$1mat4 shadowMapSize;')

/** windows[0|1]: scale, offset and half-width of the near and middle sun
 * windows relative to the far one. windows[2]: sky window centre, 1/size and
 * the far half-width. windows[3]: ground level under the visitor, ground
 * bounce gain, sun elevation, sky response. */
const visibility=(compact:boolean)=>`
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
 #define COAST_LIGHT
 uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
 // ANGLE turns textureLod of a shadow map into SampleCmp, which takes
 // derivatives and forces Direct3D to flatten every branch and unroll every
 // loop around it. Zero gradients give SampleCmpLevelZero. Lengths of loops
 // are only known at run time for the same reason: each tap is written once.
 float coastTap(sampler2DShadow map,vec3 at){return textureGrad(map,at,vec2(0.),vec2(0.));}
 float coastBox(sampler2DShadow map,vec2 uv,vec2 tile,float z,float spread){
  float texel=1./float(textureSize(map,0).x);
  uv=clamp(uv,vec2(spread*texel*4.),vec2(1.-spread*texel*4.))*.5+tile;
  float sum=0.;
  int taps=texel>0.?${compact?4:16}:0;
  for(int i=0;i<taps;i++){
   vec2 o=${compact?'vec2(float(i&1),float(i>>1))-.5':'vec2(float(i&3),float(i>>2))-1.5'};
   sum+=coastTap(map,vec3(uv+texel*spread*o,z));
  }
  return sum*${compact?'.25':'.0625'};
 }
 // Height of the caster without reading depth: a receiver lifted towards the
 // sun by d metres is still dark when its caster is further off than that.
 // The solar disc spreads an edge by 9 mm per metre, which is the width of
 // the same 4x4 kernel in the next coarser window. Spacing the taps wider
 // than one texel instead would print the grid into the penumbra.
 float coastWide(sampler2DShadow map,vec2 c,float z){
  ${compact?'return 0.;':`
  float texel=1./float(textureSize(map,0).x);
  vec2 uv=clamp((c+.5)*.5,vec2(.002),vec2(.498));
  // Three heights, two taps each, a quarter turn apart.
  vec3 lift=vec3(1.5,5.,14.)/${f(2*sunReach)};
  float away=0.;
  int taps=texel>0.?6:0;
  for(int i=0;i<taps;i++){
   vec2 o=i<2?vec2(2.2,.8):i<4?vec2(-.8,2.2):vec2(.8,2.2);
   away+=1.-coastTap(map,vec3(uv+o*(float(i&1)*2.-1.)*texel,z-(i<2?lift.x:i<4?lift.y:lift.z)));
  }
  away*=.5;
  return away/3.;`}
 }
 float getShadow(sampler2DShadow map,mat4 windows,float shadowIntensity,float shadowBias,float shadowRadius,vec4 coord){
  vec2 c=coord.xy-.5;
  float lit=0.,left=1.;
  int count=windows[0].x>0.?3:0;
  // One call site for the three windows: near, middle, far.
  for(int i=0;i<count;i++){
   vec2 q=i==0?c*windows[0].x+windows[0].yz:i==1?c*windows[1].x+windows[1].yz:c;
   float e=max(abs(q.x),abs(q.y));
   // Dissolve each window into the next over its outer tenth.
   float take=i==2?1.:1.-smoothstep(i==0?.43:.44,.49,e);
   if(take<=0.)continue;
   float z=coord.z-(i==2?windows[2].w*.000006:windows[i].w*${compact?'.0000062':'.0000031'});
   if(i==0)take*=1.-coastWide(map,q,z);
   lit+=left*take*(i==2&&e>=.495?1.:coastBox(map,q+.5,vec2(i==1?.5:0.,i==2?.5:0.),z,${compact?'i==2?1.:1.3':'1.'}));
   left*=1.-take;
   if(left<=.01)break;
  }
  return mix(1.,lit+left,shadowIntensity);
 }
 // A single filtered tap of the sun at any world position.
 float coastSunAt(mat4 windows,vec3 world){
  vec3 q=(directionalShadowMatrix[0]*vec4(world,1.)).xyz;
  if(max(abs(q.x-.5),abs(q.y-.5))>.49)return 1.;
  return coastTap(directionalShadowMap[0],vec3(q.xy*.5+vec2(0.,.5),q.z-.0003));
 }
 // Is the sky open above a point r metres aside and h metres higher?
 float coastSky(vec3 at,vec2 centre,float scale){
  vec2 uv=clamp(.5-(at.xz-centre)*scale,vec2(.003),vec2(.997))*.5+.5;
  return coastTap(directionalShadowMap[0],vec3(uv,(${f(skyTop)}-at.y)/${f(skyRange)}));
 }
 /** x: visible share of the sky, y: near-ground contact, zero to one. */
 float coastOpen(mat4 windows,vec3 world,vec3 n){
  vec2 centre=windows[2].xy;float scale=windows[2].z;
  vec2 e=abs(world.xz-centre)*scale;
  float inside=1.-smoothstep(.40,.49,max(e.x,e.y));
  if(inside<=0.||world.y>${f(skyTop-2)})return 1.;
  vec3 p=world+n*.03;
  float sum=0.,total=0.;
  // Rings of ${compact?'three at .34 and 2.2':'four at .42, 1.5 and 5.2'} metres, and one look straight up: a slab, a
  // canopy or a crown right overhead.
  int count=scale>0.?${compact?7:13}:0;
  vec2 d=vec2(.94,.34);
  for(int i=0;i<count;i++){
   vec3 aside;float w;
   if(i==count-1){aside=vec3(0.,.35,0.);w=max(0.,n.y+.15)*${compact?'1.6':'2.6'};}
   else{
    ${compact?`if(i==3)d=vec2(.5,.87);
    aside=i<3?vec3(d.x*.34,.30,d.y*.34):vec3(d.x*2.2,1.9,d.y*2.2);
    d=mat2(-.5,.866,-.866,-.5)*d;`:`if(i==4)d=vec2(.71);
    if(i==8)d=vec2(.98,-.17);
    aside=i<4?vec3(d.x*.42,.33,d.y*.42):i<8?vec3(d.x*1.5,1.25,d.y*1.5):vec3(d.x*5.2,4.,d.y*5.2);
    d=vec2(-d.y,d.x);`}
    w=max(0.,dot(normalize(aside),n)+.08);
   }
   if(w<=0.)continue;
   sum+=w*coastSky(p+aside,centre,scale);total+=w;
  }
  return mix(1.,total>0.?sum/total:.5,inside);
 }
 /** Sunlight returned by the ground in front of and below a surface. */
 float coastGroundLit(mat4 windows,vec3 world,vec3 n){
  float level=min(windows[3].x,world.y-.06);
  float h=clamp(world.y-level,.35,11.);
  vec3 foot=vec3(world.x,level+.05,world.z);
  foot.xz+=n.xz*(.25+.62*h);
  float r=(.35+.55*h);
  float turn=1.0472*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  vec2 d=vec2(cos(turn),sin(turn));
  float lit=0.;
  ${compact?`
  lit+=coastSunAt(windows,foot+vec3(d.x,0.,d.y)*r*.6)+coastSunAt(windows,foot-vec3(d.x,0.,d.y)*r*.6);
  return lit*.5;`:`
  int count=r>0.?6:0;
  for(int i=0;i<count;i++){
   float k=r*(.35+.17*float(i));
   lit+=coastSunAt(windows,foot+vec3(d.x*k,0.,d.y*k));
   d=mat2(-.737369,.67549,-.67549,-.737369)*d;
  }
  return lit/6.;`}
 }
#endif`

/** Sky and ground for diffuse light. Hemisphere colours carry the sky fill
 * and the albedo of the coast; the sun colour is the live key light. */
const ambientModel=`
	float coastVisible = 1.;
	float coastDusk = 0.;
	vec3 coastBounce = vec3( 0. );
	#ifdef COAST_LIGHT
	{
		vec3 coastN = normalize( geometryNormal * mat3( viewMatrix ) );
		vec3 coastP = cameraPosition + geometryPosition * mat3( viewMatrix );
		mat4 coastWindows = directionalLightShadows[ 0 ].shadowMapSize;
		coastDusk = 1. - smoothstep( .10, .30, coastWindows[ 3 ].z );
		// COAST_OWN_SKY: the part brings baked sky visibility, sampling it again would count it twice.
		#ifndef COAST_OWN_SKY
		coastVisible = coastOpen( coastWindows, coastP, coastN );
		#endif
		float below = .5 - .5 * coastN.y;
		if ( below > .04 && coastWindows[ 3 ].y > 0. ) {
			vec3 soil = vec3( .40, .335, .25 );
			#ifdef COAST_OWN_SKY
			// The institute stands on concrete and, seaward, over dark water. Its bake holds the sky share of the bounce.
			soil = mix( vec3( .30, .285, .25 ), vec3( .05, .07, .08 ), smoothstep( 5., 15., coastP.x + coastN.x * 4. ) );
			#endif
			// A quarter of the view of a wall is open coast beyond its own shadow.
			float lit = receiveShadow ? mix( coastGroundLit( coastWindows, coastP, coastN ), 1., .24 * ( 1. - abs( coastN.y ) ) ) : .8;
			coastBounce = soil * below * directionalLights[ 0 ].color * coastWindows[ 3 ].z * lit * coastWindows[ 3 ].y;
		}
		// A low sun strikes the side of every pebble and blade. Flat ground would
		// take a fifteenth of it; in 125 and 183 the beach is as golden as the wall.
		if ( coastDusk > 0. ) reflectedLight.directDiffuse += BRDF_Lambert( material.diffuseColor ) * directLight.color * .15 * coastDusk * smoothstep( .25, .9, coastN.y ) * smoothstep( .35, .8, coastVisible );
		coastVisible = mix( 1., coastVisible, coastWindows[ 3 ].w );
	}
	#endif`

/** Single-scattering air. Clean sea air extinguishes blue first, salt haze
 * is neutral and glows towards the sun. Both thin out with height. */
export const aerialGLSL=`
 vec3 coastalHorizon(vec3 ray,float day,float gold){
  float mu=dot(ray,mix(mix(${glsl(sunRays.rain)},${glsl(sunRays.day)},day),${glsl(sunRays.evening)},gold));
  float forward=pow(max(0.,mu),8.);
  vec3 air=mix(vec3(.455,.475,.49),vec3(.43,.525,.645),day);
  air=mix(air,mix(vec3(.25,.265,.345),vec3(.98,.47,.215),pow(max(0.,mu),2.3)),gold);
  return air+forward*mix(vec3(.05),mix(vec3(.17,.145,.10),vec3(.30,.10,.02),gold),max(day,gold));
 }
 vec3 coastalAir(vec3 colour,vec3 offset,float eye,float density){
  float metres=length(offset);
  float rain=smoothstep(.0007,.0011,density),gold=smoothstep(.00034,.0004,density)*(1.-rain),day=1.-rain;
  float slope=offset.y/900.;
  float column=exp(-max(0.,eye)/900.)*(abs(slope)<.01?1.-.5*slope:(1.-exp(-clamp(slope,-2.,20.)))/slope);
  vec3 extinction=vec3(6.6e-6,1.47e-5,3.3e-5)*(1.-.35*gold)+mix(mix(vec3(3.1e-5),vec3(4.4e-5,4.9e-5,5.6e-5),gold),vec3(1.9e-4),rain);
  vec3 through=exp(-extinction*max(0.,metres-25.)*column);
  return colour*through+coastalHorizon(offset/max(.001,metres),day,gold)*(1.-through);
 }`

/** Display transform shared by the direct path and the developed frame.
 * Exposure arrives through toneMappingExposure. Per-channel film curve with
 * a toe that keeps blacks and a long shoulder for clouds, then a little of
 * the lost chroma is returned so that blue sky does not turn cyan. */
export const filmGLSL=`
 vec3 coastalCurve(vec3 x){
  // Hable's form fitted to a straight 1.1 mid slope, white at 7.
  const float A=.30,B=.36,C=.12,D=.27,E=.012,F=.30;
  return ((x*(A*x+C*B)+D*E)/(x*(A*x+B)+D*F))-E/F;
 }
 vec3 coastalFilm(vec3 colour){
  colour=max(vec3(0.),colour);
  // A sensor loses colour before it loses light: the last stops are nearly grey.
  float deep=dot(colour,vec3(.2126,.7152,.0722));
  colour=mix(vec3(deep),colour,.30+.70*smoothstep(.0,.055,deep));
  // Cameras on this coast print a full stop more contrast below sunlit
  // concrete than above it. Measured on the building in 026, 046, 031, 205.
  colour*=pow(min(vec3(1.),colour/.8+1e-4),vec3(.17));
  float y=dot(colour,vec3(.2126,.7152,.0722));
  vec3 mapped=coastalCurve(colour*2.05)/coastalCurve(vec3(7.)).x;
  float ly=coastalCurve(vec3(y*2.05)).x/coastalCurve(vec3(7.)).x;
  vec3 kept=colour*(ly/max(1e-4,y));
  float peak=max(kept.r,max(kept.g,kept.b));
  kept=mix(vec3(ly),kept,min(1.,(1.-ly)/max(1e-4,peak-ly)));
  return clamp(mix(mapped,kept,.42),0.,1.);
 }`

const chunk=T.ShaderChunk as Record<string,string>
/** Install for one outdoor view. Returns the function that restores the
 * library text for the bench and the lessons. */
export function installCoastalLight(compact:boolean){
 const names=['shadowmap_pars_fragment','shadowmap_pars_vertex','lights_fragment_begin','lights_fragment_maps','opaque_fragment','fog_pars_vertex','fog_vertex','fog_pars_fragment','fog_fragment','tonemapping_pars_fragment'] as const
 const before=Object.fromEntries(names.map(n=>[n,chunk[n]]))
 const edit=(name:typeof names[number],from:string|RegExp,to:string)=>{
  const next=chunk[name].replace(from,()=>to)
  if(next===chunk[name])throw Error('Light model does not fit three.js: '+name)
  chunk[name]=next
 }
 for(const n of ['shadowmap_pars_fragment','shadowmap_pars_vertex'] as const)chunk[n]=shadowStruct(chunk[n])
 chunk.shadowmap_pars_fragment+=visibility(compact)
 edit('lights_fragment_begin','irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );','irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal ) * coastVisible;')
 edit('lights_fragment_begin','vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );',`${ambientModel}
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor ) + coastBounce;`)
 edit('lights_fragment_maps','irradiance += getIBLIrradiance( geometryNormal );',`// A camera balances the blue of an evening sky: shade keeps a quarter of it.
		vec3 coastSkylight = getIBLIrradiance( geometryNormal );
		irradiance += mix( coastSkylight, vec3( dot( coastSkylight, vec3( .2126, .7152, .0722 ) ) ) * vec3( 1.06, 1., .93 ), .74 * coastDusk ) * coastVisible;`)
 edit('lights_fragment_maps','radiance += iblRadiance;','radiance += iblRadiance * mix( 1., coastVisible, .55 * material.roughness + .35 );')
 // Opaque lit surfaces store how much of their light arrived directly.
 // The desktop pass applies contact shade to the remainder only.
 edit('opaque_fragment','diffuseColor.a = 1.0;',`diffuseColor.a = 1.0;
#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )
	{
		const vec3 coastLuma = vec3( .2126, .7152, .0722 );
		vec3 coastDirect = reflectedLight.directDiffuse + reflectedLight.directSpecular;
		vec3 coastRest = reflectedLight.indirectDiffuse + reflectedLight.indirectSpecular;
		float coastKey = max( 0., dot( coastDirect, coastLuma ) );
		diffuseColor.a = .96 * clamp( coastKey / max( 1e-4, coastKey + max( 0., dot( coastRest, coastLuma ) ) ), 0., 1. );
	}
#endif`)
 edit('fog_pars_vertex','varying float vFogDepth;','varying float vFogDepth;\nvarying vec3 vAirView;')
 edit('fog_vertex','vFogDepth = - mvPosition.z;','vFogDepth = - mvPosition.z;\n	vAirView = mvPosition.xyz;')
 edit('fog_pars_fragment','varying float vFogDepth;','varying float vFogDepth;\n	varying vec3 vAirView;')
 edit('fog_pars_fragment','uniform float fogDensity;','uniform float fogDensity;'+aerialGLSL)
 chunk.fog_fragment=`
#ifdef USE_FOG
	#ifdef FOG_EXP2
		gl_FragColor.rgb = coastalAir( gl_FragColor.rgb, vAirView * mat3( viewMatrix ), cameraPosition.y, fogDensity );
	#else
		gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, smoothstep( fogNear, fogFar, vFogDepth ) );
	#endif
#endif`
 edit('tonemapping_pars_fragment','vec3 CustomToneMapping( vec3 color ) { return color; }',filmGLSL+'\nvec3 CustomToneMapping( vec3 color ) { return coastalFilm( color * toneMappingExposure ); }')
 return ()=>{for(const n of names)chunk[n]=before[n]}
}
