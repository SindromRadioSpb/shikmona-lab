import * as T from 'three'
import {coveredSamples} from './distantCentroid'

/** Optical treatment of thin living tissue. Dorsal stripes and veins are
 * expressed in the surface's own coordinates, not projected photographs. */
export function daffodilMaterial(gust:{value:number},rain:{value:number}){
 const mat=new T.MeshStandardMaterial({name:'Pancratium / wax and lamina',side:T.DoubleSide,
  vertexColors:true,roughness:.68,metalness:0,envMapIntensity:.64})
 mat.onBeforeCompile=s=>{
  coveredSamples(s)
  s.uniforms.lilyTime=gust
  s.uniforms.lilyRain=rain
  const common='centroid varying vec4 bloomUV; uniform float lilyRain;\n'
  s.vertexShader=common+'attribute vec4 floral; uniform float lilyTime;\n'+s.vertexShader
   .replace('#include <begin_vertex>',`
    #include <begin_vertex>
    bloomUV=floral;
    // A common cantilever flexion keeps tube, corolla and stamens joined.
    // The stem attaches below the sand and the lighter tips flutter.
    float phase=dot(modelMatrix[3].xz,vec2(.82,.31));
    float wind=.66*sin(1.81*lilyTime+phase)+.29*sin(3.54*lilyTime+phase*.71)+.17*sin(.54*lilyTime);
    float flapping=sin(6.37*lilyTime+floral.w*19.+phase);
    float bend=pow(clamp(position.y/.304,0.,1.13),1.91);
    float breeze=(1.+.67*lilyRain)*wind;
    transformed.xz+=vec2(-.00271,.00108)*bend*breeze;
    if(floral.z==2.)transformed.y+=floral.x*floral.x*.00044*flapping;
    if(floral.z==1.||floral.z==7.)transformed.z+=.0013*floral.x*flapping;`)
  s.fragmentShader=common+`
   vec3 lilyHash(vec2 p){
    vec3 v=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    v+=dot(v,v.yxz+33.33);
    return fract((v.xxy+v.yxx)*v.zyx);
   }
   float veins(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(lilyHash(i).r,lilyHash(i+vec2(1.,0.)).r,f.x),
     mix(lilyHash(i+vec2(0.,1.)).r,lilyHash(i+1.).r,f.x),f.y);
   }
  `+s.fragmentShader
   .replace('#include <color_fragment>',`
    #include <color_fragment>
    float runL=bloomUV.x,uL=bloomUV.y;
    float arcL=2.*uL-1.,partL=bloomUV.z;
    float phaseL=bloomUV.w*6.283;
    bool bladeL=abs(partL-2.)<.3;
    bool cupL=abs(partL-3.)<.3;
    bool antherL=abs(partL-5.)<.3;
    bool leafL=abs(partL-1.)<.3||abs(partL-7.)<.3;
    float thinL=bladeL||cupL?1.:leafL?.47:.17;
    float seamL=0.,reliefL=0.,waterL=0.,pollenL=0.,rimL=0.;
    vec2 dropL=vec2(0.);
    vec2 uvL=vec2(uL,runL);
    float pixelL=length(fwidth(uvL));
    float closeL=1.-smoothstep(.009,.072,pixelL);
    // Keep the fibre pattern below the camera's Nyquist limit while
    // allowing broad folds to remain visible a little farther away.
    float acrossL=arcL*max(.22,sin(3.14159*runL))+.035*sin(runL*7.+phaseL);
    float lineL=sin(37.*acrossL+phaseL)+.46*cos(72.*acrossL+phaseL+.74*sin(7.*runL));
    float ridgeL=1.-smoothstep(.02,.29,abs(arcL)+.032*sin(runL*17.+phaseL));
    if(bladeL){
     // Fine veins wander along a gently curving central keel. Coarser
     // folds persist after the microscopic fibres become sub-pixel.
     float stripeL=(gl_FrontFacing?.046:.68)*ridgeL*(1.-.55*runL);
     float stemL=acrossL+.041*sin(phaseL+18.*runL+arcL);
     float fibreL=veins(vec2(24.*stemL+phaseL,runL*5.9))-.5;
     float broadL=veins(vec2(6.*stemL+phaseL,runL*2.63))-.5;
     float chipL=veins(vec2(uL*28.,runL*83.)+phaseL)-.5;
     rimL=smoothstep(.754,.996,abs(arcL)+.073*chipL);
     diffuseColor.rgb*=1.+(.052*lineL+.138*fibreL+.093*chipL)*closeL+.196*broadL-.055*ridgeL;
     diffuseColor.rgb+=vec3(.082,.068,.044)*rimL;
     reliefL=(.028*fibreL+.009*lineL+.013*chipL)*closeL;
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.242,.038),stripeL);
     float baseL=1.-smoothstep(.041,.49,runL);
     diffuseColor.rgb*=1.-.24*baseL;
     seamL=.35*lineL*closeL+.44*ridgeL;
    }else if(cupL){
     float grooveL=pow(.5+.5*cos(37.699*uL),21.);
     float warpL=veins(vec2(uL*43.,runL*6.71));
     float foldL=sin(226.195*uL+2.9*warpL+.701*sin(runL*9.+phaseL));
     float ribL=veins(vec2(uL*169.,runL*8.1))-.5;
     rimL=smoothstep(.925,.997,runL+.022*sin(491.*uL));
     diffuseColor.rgb*=1.-.154*grooveL+(.053*foldL+.15*ribL)*closeL+.22*rimL;
     reliefL=(.041*ribL+.016*foldL)*closeL*smoothstep(.106,.58,runL);
     diffuseColor.rgb*=mix(vec3(.76,.82,.58),vec3(1.),smoothstep(.03,.75,runL));
     seamL=.24*foldL*closeL+.61*grooveL;
    }else if(antherL){
     vec2 lattice=floor(uvL*vec2(28.,111.));
     float speck=lilyHash(lattice).r-.5;
     float cortex=veins(uvL*vec2(6.,32.));
     diffuseColor.rgb*=.824+.43*cortex+.28*speck;
     pollenL=.093+.63*smoothstep(.47,.98,cortex+.51*speck);
     seamL=.72*speck;
    }else{
     diffuseColor.rgb*=1.+(leafL?.104:.077)*lineL*closeL;
     seamL=.39*lineL*closeL;
    }
    if(lilyRain>.05&&(bladeL||cupL)){
     // Scattered beads gather along the rolled rims in rain. Use the
     // real local slope for the solar pinprick and smooth Fresnel edge.
     vec2 qL=uvL*(bladeL?vec2(6.2,21.):vec2(42.,11.))+phaseL;
     vec3 scatter=lilyHash(floor(qL));
     vec2 uvDrop=fract(qL)-.5-(scatter.xy-.5)*.55;
     float radiusL=.063+.196*scatter.y;
     dropL=uvDrop/radiusL;
     float dL=length(dropL);
     waterL=(1.-smoothstep(.64,1.1,dL))*smoothstep(.67,.887,scatter.z)*closeL*lilyRain;
     diffuseColor.rgb*=1.-waterL*(.16+.63*dL);
    }`)
   .replace('#include <roughnessmap_fragment>',`
    float roughnessFactor=mix((antherL?.85:leafL?.72:.585)-.171*lilyRain+.067*seamL,.08,waterL);`)
   .replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec3 traceL=cross(normal,vec3(.04,.82,.23));
    // Perturb the view normal using the screen derivatives of relief,
    // measured in mm, in the petal's own tangent frame.
    vec3 dxL=dFdx(-vViewPosition),dyL=dFdy(-vViewPosition);
    vec3 txL=cross(dyL,normal),tyL=cross(normal,dxL);
    float detL=dot(dxL,txL);
    vec3 gL=(txL*dFdx(reliefL)+tyL*dFdy(reliefL))*.001;
    vec3 rippleL=sign(detL)*gL/max(abs(detL),1e-11);
    normal=normalize(normal+traceL*seamL*.098-clamp(rippleL,vec3(-.34),vec3(.34)));
    normal=normalize(normal+waterL*vec3(dropL*vec2(.97,.82),.33));`)
   .replace('#include <opaque_fragment>',`
    #if NUM_DIR_LIGHTS > 0
     // Diffuse transmission from the reverse of the sheet. Very thin
     // rims carry warmer light when the sun drops over the sea.
     vec3 sourceL=directionalLights[0].direction;
     float rearL=max(0.,-dot(normal,sourceL));
     float forwardL=pow(clamp(dot(-normalize(vViewPosition),sourceL),0.,1.),5.);
     float marginL=bladeL?pow(abs(arcL),4.):cupL?smoothstep(.72,1.,runL):0.;
     float thicknessL=thinL*(1.+.48*marginL-.09*ridgeL+.19*seamL);
     float glintL=pow(max(0.,dot(normal,normalize(sourceL+normalize(vViewPosition)))),51.);
     float sparkleL=1.-smoothstep(.136,.43,length(dropL-vec2(-.216,.349)));
     outgoingLight+=vec3(.219,.14,.012)*pollenL;
     outgoingLight+=(waterL*(.03+glintL*1.68)+.049*rimL)*directionalLights[0].color;
     outgoingLight+=waterL*vec3(.77,.86,.99)*sparkleL;
     float glowL=thicknessL*(.029+rearL*(.144+.137*forwardL));
     outgoingLight+=glowL*vec3(1.,.984,.903)*directionalLights[0].color*diffuseColor.rgb;
    #endif
    #include <opaque_fragment>`)
 }
 return mat
}
