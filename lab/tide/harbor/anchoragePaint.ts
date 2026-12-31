import * as T from 'three'
import {marineFog} from './marineSeaOuter'
import {finish} from './anchorageModel'

const noise=`
 float fleck(vec2 p){
  vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));
  v+=dot(v,v.yxz+33.33);
  return fract((v.x+v.y)*v.z);
 }
 float patchAt(vec2 p){
  vec2 q=floor(p),u=fract(p);u=u*u*(3.-2.*u);
  return mix(mix(fleck(q),fleck(q+vec2(1,0)),u.x),mix(fleck(q+vec2(0,1)),fleck(q+1.),u.x),u.y);
 }`

export type ClockValue={value:number}
export function freighterPaint(day:ClockValue){
 const m=new T.MeshStandardMaterial({roughness:.73,metalness:.094,vertexColors:true,side:T.DoubleSide})
 m.name='Anchorage / hull, deck and freight'
 m.onBeforeCompile=shader=>{
  shader.uniforms.harbourDay=day
  const vary='varying vec3 plates; varying vec4 mark; varying float optical;\n'
  shader.vertexShader=vary+'attribute vec3 dockPoint; attribute vec2 coating;\n'+shader.vertexShader
   .replace('#include <begin_vertex>',`#include <begin_vertex>
    plates=dockPoint;mark=vec4(uv,coating);
    optical=smoothstep(21.,41.,projectionMatrix[1][1]);`)
  shader.fragmentShader=vary+noise+'uniform float harbourDay;\n'+shader.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>
    int kind=int(mark.z+.5);
    float age=mark.w;
    vec2 q=mark.xy;
    vec3 pos=plates;
    float microns=length(fwidth(pos));
    float fine=1.-smoothstep(.23,.8,microns);
    float gloss=.78;
    float exposure=(.93+.07*harbourDay)*(1.+.48*optical);
    if(kind==${finish.hull}||kind==${finish.primer}){
     // A steel side plate with vertical rain streaks, a worn boot-top
     // and ochre staining below the anchor pockets and scuppers.
     vec2 p=vec2(pos.x+.26*pos.z,pos.y);
     float stains=patchAt(p*vec2(2.4,.34));
     float rust=patchAt(p*vec2(.45,.13)+stains*.15);
     float grit=patchAt(p*9.16);
     float belt=1.-smoothstep(-.08,1.1,abs(pos.y-1.31)+.56*(grit-.6));
     float anchor=1.-smoothstep(.06,.99,abs(pos.x-56.91)+.37*grit);
     float scar=smoothstep(.56,.91,stains+.22*grit)*smoothstep(.50,.81,rust);
     float oxide=clamp(belt*(.22+.52*stains)+anchor*(1.-smoothstep(3.62,4.7,pos.y))+.49*scar,.0,.87);
     vec2 plate=fract(p*vec2(.095,.486)+vec2(.11,.38));
     float panel=min(abs(plate.x-.5)*10.5,abs(plate.y-.5)*2.);
     float seam=(1.-smoothstep(.006,.034+microns*.23,panel))*fine;
     diffuseColor.rgb*=.75+.45*rust+.29*(stains-.5)+fine*(.25*grit-.084)-.13*seam;
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.205,.055,.018)*(.61+.77*stains),oxide);
     diffuseColor.rgb*=.48+.61*smoothstep(.0,1.23,pos.y+.16*stains);
     if(kind==${finish.hull})diffuseColor.rgb*=mix(vec3(1.),vec3(.93,1.21,1.09),optical);
     gloss=mix(.29,.74,smoothstep(.15,1.9,pos.y))+.094*scar;
    }else if(kind>=${finish.side}&&kind<=${finish.roof}){
     vec2 rim=min(q,1.-q);
     float width=kind==${finish.doors}?2.44:(age>1.?6.058:12.192);
     float seam=min(rim.x*width,rim.y*2.6);
     float edge=smoothstep(.013,.096+microns*.21,seam);
     float seed=fract(age);
     float ribs=width>11.?42.:21.;
     float profile=1.-smoothstep(.19,.63,fwidth(q.x)*ribs);
     float fold=cos(6.283185*(q.x*ribs+.26));
     float ridge=(.33*fold+.10*sin(12.56637*q.x*ribs))*profile;
     float wear=patchAt(q*vec2(width*4.,3.7)+seed*19.);
     float spot=patchAt(q*vec2(51.,19.)+seed*38.);
     float rust=smoothstep(.61,.92,wear+.24*spot-.42*rim.y-.08);
     diffuseColor.rgb*=mix(.55,1.,edge)*(.81+.29*seed+.17*spot+edge*ridge);
     diffuseColor.rgb*=.63+.37*smoothstep(.0,.16,q.y);
     float railShelter=1.-smoothstep(8.1,13.6,pos.y);
     diffuseColor.rgb*=1.-.22*railShelter;
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.18,.065,.021),.67*rust*fine);
     if(kind==${finish.doors}){
      float bar=min(abs(rim.x-.08),abs(rim.x-.417));
      float latch=(1.-smoothstep(.009,.021+microns*.084,bar))*fine;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.28,.30,.292),.82*latch);
      diffuseColor.rgb*=.53+.47*smoothstep(.0,.025,abs(q.x-.5));
     }
     // Corner castings, identification stencils and the small warning
     // plate. No copied carrier marks or photographs enter the shader.
     float stencil=step(.77,q.y)*step(q.y,.91)*step(.04,q.x)*step(q.x,.128)*step(seed,.74);
     float code=step(.22,fract(q.y*22.))*step(.15,fleck(floor(q*vec2(186.,22.))));
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.75),.62*stencil*code*fine);
     if((rim.x*width<.15&&rim.y<.055)||(seed>.56&&q.x>.90&&q.x<.938&&q.y>.21&&q.y<.32))
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.83,.49,.069),.71*fine);
     gloss=.67+.125*wear;
    }else if(kind==${finish.glass}){
     float bright=.35+1.58*patchAt(pos.xz*.86)+.67*q.y;
     diffuseColor.rgb*=bright;
     gloss=.14;
    }else if(kind==${finish.light}){
     totalEmissiveRadiance+=diffuseColor.rgb*mix(4.,.33,harbourDay);
    }else{
     float metal=patchAt((pos.xz+pos.y*vec2(.12,.89))*.87);
     diffuseColor.rgb*=.91+.19*metal;
     if(pos.x< -49.&&pos.y>8.&&pos.y<21.1){
      float ledge=fract((pos.y-7.52)/2.71);
      diffuseColor.rgb*=.67+.37*smoothstep(.0,.24,ledge)*(1.-smoothstep(.72,1.,ledge));
     }
    }
    diffuseColor.rgb*=exposure;
   `)
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=gloss;')
   .replace('#include <fog_fragment>',marineFog.replace('fogDensity*fogDensity',
    'pow(mix(fogDensity,min(fogDensity,mix(.000134,.000016,harbourDay)),optical),2.)'))
 }
 return m
}

// Short wavelets along an anchored waterline. The outer edge dissolves
// into the unmodified sea. Keep the texture in the ship's metre frame.
export function roadsteadWater(time:ClockValue,day:ClockValue,wind?:T.Texture){
 const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,
  polygonOffset:true,polygonOffsetUnits:-1,polygonOffsetFactor:-1})
 mat.forceSinglePass=true
 mat.name='Anchorage / water contact'
 mat.onBeforeCompile=shader=>{
  shader.uniforms.harbourTime=time;shader.uniforms.harbourDay=day
  shader.uniforms.harbourWind={value:wind??null}
  const vary='uniform float harbourTime,harbourDay; varying vec2 surface; varying vec3 margin; varying float telescope;\n'
  shader.vertexShader=vary+'attribute vec3 hullSize;\n'+shader.vertexShader
   .replace('#include <begin_vertex>',`#include <begin_vertex>
    surface=uv; margin=hullSize;
    telescope=smoothstep(20.,38.,projectionMatrix[1][1])*(1.-smoothstep(130.,320.,length(cameraPosition.xz)));
    if(hullSize.b>.5&&telescope<.001)transformed=vec3(0.);
    else if(hullSize.b>1.5){
     float wave=.41+.16*sin(2.11*uv.x+harbourTime*1.96)+.19*sin(.58*uv.x-harbourTime*.76);
     float crest=wave*wave*mix(1.19,.81,harbourDay);
     transformed.y+=crest*(1.-uv.y);
    }`)
  shader.fragmentShader=noise+vary+'uniform sampler2D harbourWind;\n'+shader.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>
    if(margin.b>1.5){
     vec3 ripple=texture2D(harbourWind,surface*vec2(.034,.068)+harbourTime*vec2(-.0031,.012)).rgb;
     float lather=smoothstep(.47,.79,.59*ripple.b+.41*ripple.r+.18*surface.y);
     diffuseColor.rgb=mix(vec3(.027,.071,.078),diffuseColor.rgb,lather);
     diffuseColor.a=telescope*(1.-smoothstep(.52,1.,surface.y))*(.14+.62*lather);
    }else if(margin.b>.5){
     // At 3 km each pixel intersects several metres along the sight
     // line but only centimetres across it. Filter wind spectra in the
     // angular footprint so their profile does not alias into long bands.
     float t=harbourTime,d=surface.y;
     float u=surface.x*3372./d;
     vec2 p=vec2(39.*log(d/3372.),surface.x*.34);
     vec3 large=texture2D(harbourWind,p/65.+vec2(t*.0035,.13+t*.0005)).rgb;
     vec3 chop=textureLod(harbourWind,mat2(.995,.10,-.10,.995)*p/35.+vec2(.22+t*.0051,.67)+large.rg*.008,.53).rgb;
     vec3 cap=textureLod(harbourWind,mat2(.98,-.20,.20,.98)*p/18.6+vec2(.73+t*.0064,.32)+chop.rg*.006,.87).rgb;
     float ridge=.51*large.r+.58*chop.r+.31*cap.r-.7;
     float facet=clamp(.48+2.46*ridge+.19*(chop.b-.46),0.,1.);
     float ribbon=.64*large.g+.36*chop.g;
     float foam=smoothstep(.714,.86,.47*chop.b+.31*cap.b+.22*large.b);
     float glint=smoothstep(.115,.225,ridge+.13*(cap.b-.47))*smoothstep(.47,.56,ribbon);
     vec3 trough=mix(vec3(.027,.059,.087),vec3(.008,.030,.074),harbourDay);
     vec3 gleam=mix(vec3(.192,.241,.276),vec3(.16,.30,.42),harbourDay);
     vec3 sea=mix(trough,gleam,facet*(.31+.69*facet))*(.74+.53*ribbon);
     float range=smoothstep(930.,5280.,d);
     sea+=vec3(.57,.61,.69)*(foam+.69*glint)*(.41+.59*harbourDay);
     sea=mix(sea,mix(vec3(.174,.213,.232),vec3(.067,.126,.206),harbourDay),range*.68);
     // Diffuse, wave-broken penumbra below the moored hull. No stream
     // of churned whitewater under a stationary stern.
     float h=24.*(3372./d-1.);
     float hullShade=exp(-.32*abs(h+.42*ridge))*(1.-smoothstep(47.,71.,abs(u+14.*ridge)));
     sea=mix(sea,vec3(.009,.035,.043),hullShade*(.59+.35*large.b));
     sea=mix(sea,mix(vec3(.188,.219,.217),vec3(.13,.21,.276),harbourDay),.63*smoothstep(4650.,6600.,d));
     float edge=1.-smoothstep(.047,.094,abs(surface.x)/d);
     float influence=telescope*edge*smoothstep(530.,902.,d);
     diffuseColor=vec4(sea,influence*(.93-.1*range));
    }else{
    vec2 m=surface;
    float beam=margin.x;
    float reach=margin.y;
    float t=harbourTime;
    float roll=patchAt(m*vec2(.63,1.57)+vec2(.08*t,.27*t));
    float fine=patchAt(m*vec2(3.29,3.89)+vec2(.36*t,.48*t));
    float u=m.x/reach;
    float edge=beam*(1.-.84*smoothstep(.41,1.,u)-.22*smoothstep(.79,1.,-u));
    float y=abs(m.y)-edge;
    float along=1.-smoothstep(.81,1.14,abs(u));
    float line=abs(y+.63*roll+.31*fine-.46);
    float foam=exp(-line*3.7)*smoothstep(.31,.98,.76*roll+.4*fine);
    float ripple=.26+.74*roll;
    float penumbra=clamp(exp(-max(.0,y)*.36)*.65+.13*exp(-max(.0,y)*.092),0.,.94);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.61,.7,.73)*mix(.55,1.,harbourDay),.79*foam);
    diffuseColor.a=along*max(foam*.74,penumbra*ripple);
    }
   `).replace('#include <fog_fragment>',`if(margin.b<.5){\n${marineFog}\n}`)
 }
 return mat
}
