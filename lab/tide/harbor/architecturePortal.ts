import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {glazingState,probeShader,steelLobe,filmShader,type GlazingMaps} from './glazing'
import portalUrl from './architecture-portal.glb?url'

// The Blender source is already in site coordinates. Three static batches
// preserve continuous tube normals across the elbows and rail returns.
export async function architecturePortal(){
 const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(portalUrl)
 scene.traverse(child=>{
  if(!(child instanceof T.Mesh))return
  child.castShadow=child.receiveShadow=true
  const m=child.material as T.MeshStandardMaterial
  if(m.metalness>.5)brushedFinish(m)
 })
 return scene
}

export function brushedFinish(m:T.MeshStandardMaterial){
 const windows=glazingState(m)
 m.customProgramCacheKey=()=> 'architecture-satin-316'
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,windows)
  s.fragmentShader=probeShader+steelLobe+s.fragmentShader
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    vec3 pBrush=cameraPosition-vViewPosition*mat3(viewMatrix);
    bool rail=pBrush.x<-29.4;
    vec2 brushUv=rail?vec2(pBrush.x,pBrush.y+.17*pBrush.z):vec2(pBrush.z+.14*pBrush.x,pBrush.y);
    vec3 patina=texture2D(windowSkin,brushUv*(rail?vec2(.46,3.9):vec2(4.2,.69))).rgb;
    float axis=rail?brushUv.y:brushUv.x;
    float hairline=sin(3339.*axis+5.*sin(83.*axis))*(1.-smoothstep(.00035,.0023,fwidth(axis)));
    float oxide=smoothstep(.58,.92,patina.b);
    float oil=(1.-smoothstep(.081,.19,abs(pBrush.y-3.813)))*(1.-smoothstep(.071,.135,abs(abs(pBrush.z+8.46)-.115)))*.044;
    float wetMetal=windowRain*mix(.19,.87,float(rail));
    float bead=length(patina.rg-.502);
    roughnessFactor=clamp(roughnessFactor-.046+.052*hairline+.13*oxide+oil-.085*wetMetal+.16*bead,.155,.62);
    diffuseColor.rgb*=vec3(.91,.93,.94)+.038*hairline+.26*(patina.b-.50)-.081*wetMetal;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.146,.111,.072),.39*oxide);`)
   .replace('#include <opaque_fragment>',`
    vec3 inBrush=normalize(pBrush-cameraPosition);
    vec3 satinNormal=normalize(normal*mat3(viewMatrix));
    vec3 polished=normalize(satinNormal+vec3(patina.r-.502,patina.g-.502,.0)*wetMetal*.22);
    vec3 outBrush=reflect(inBrush,polished);
    float weight=1.-smoothstep(5.4,18.,length(pBrush-cameraPosition));
    if(weight>.01){
     vec3 localSky=reflectedSteel(pBrush,outBrush,roughnessFactor);
     float angular=pow(1.-clamp(abs(dot(satinNormal,inBrush)),0.,1.),3.);
     float gloss=smoothstep(.32,.80,metalnessFactor);
     outgoingLight+=weight*gloss*(localSky*(.345+.29*angular)-outgoingLight*.33);
    }
    #include <opaque_fragment>`)
 }
}

/** Real rooms remain behind the glass. A reflection coefficient applies
 * to scene-linear radiance, then a separate extinction factor to the view
 * through the pane. Do not apply the Fresnel coefficient twice via alpha. */
export function entranceGlass(m:T.MeshStandardMaterial,weather:T.Texture,owner?:GlazingMaps){
 const entry=!!owner,windows=glazingState(m,owner)
 m.transparent=true;m.opacity=.30;m.depthWrite=false
 m.userData.dust=weather
 m.customProgramCacheKey=()=>entry?'porch-reflection-v2':'sample-reflection-v2'
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,windows,{dustMap:{value:weather}})
  s.fragmentShader=probeShader+filmShader+'uniform sampler2D dustMap;\n'+s.fragmentShader
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    vec3 panePoint=cameraPosition-vViewPosition*mat3(viewMatrix);
    vec2 paneMetres=panePoint.zy;
    float lateral=abs(panePoint.z+8.46);
    float side=${entry?'smoothstep(.893,.937,lateral)':'0.'};
    float border=${entry?'min(abs(lateral-.93),min(lateral,1.6-lateral))':'min(vMapUv.x,1.-vMapUv.x)'};
    float beadLine=${entry?'abs(panePoint.y-3.56)':'min(abs(panePoint.y-3.777),abs(panePoint.y-2.178))'};
    border=min(border,beadLine);
    float edge=1.-smoothstep(.021,.094,border);
    vec3 grime=texture2D(dustMap,paneMetres*vec2(.89,.26)).rgb;
    float dust=texture2D(dustMap,paneMetres*vec2(.416,.138)).g;
    float openSky=${entry?'.16+.37*side+.18*edge':'.79-.45*smoothstep(3.71,4.26,panePoint.y)'};
    vec3 film=paneFilm(paneMetres,openSky);
    float wetDrop=smoothstep(.034,.43,length(film.xy));
    float grimeStrength=clamp(.13*dust+.18*grime.g+.32*edge+.19*film.b,0.,1.);
    roughnessFactor=.066+.087*grimeStrength+.071*edge-.029*wetDrop;`)
   .replace('#include <opaque_fragment>',`
    vec3 incident=normalize(panePoint-cameraPosition);
    vec2 slope=film.xy*.32+.0027*(grime.rg-.32);
    vec3 planeNormal=normalize(vec3(-1.,slope.y,slope.x));
    vec3 ray=reflect(incident,planeNormal);
    float cosTheta=clamp(abs(dot(incident,planeNormal)),0.,1.);
    float rim=pow(1.-cosTheta,5.);
    float fresnel=mix(.079,.93,rim)+.059*wetDrop;
    float head=1.-smoothstep(.02,.23,abs(panePoint.y-4.37));
    float distanceToEye=length(cameraPosition-panePoint);
    int zone=${entry?'0':'(panePoint.x<-31.?2:1)'};
    float blur=.16+.76*grimeStrength+.50*edge+.69*smoothstep(3.,15.,distanceToEye);
    vec3 paneRadiance=reflectedCourt(panePoint,ray,zone,blur);
    float absorption=${entry?'.132+.124*side':'.23+.037*head'}+.14*grimeStrength+.16*edge;
    float paneTransmission=clamp((1.-fresnel)*(1.-absorption),.028,.91);
    float paneOpacity=1.-paneTransmission;
    vec3 boundary=vec3(.011,.014,.014)*grimeStrength+vec3(.013,.013,.012)*wetDrop;
    vec3 coating=min(paneRadiance,vec3(3.81))*vec3(.87,.958,.994)*fresnel;
    outgoingLight=(coating+outgoingLight*.038+boundary)*(1.-.41*edge)/paneOpacity;
    diffuseColor.a=paneOpacity;
    ${entry?`
     float etched=1.-smoothstep(.014,.019,abs(panePoint.y-4.06));
     outgoingLight=mix(outgoingLight,vec3(.32,.355,.35),etched*.65);
     diffuseColor.a+=etched*(.84-diffuseColor.a);`:''}
    #include <opaque_fragment>`)
 }
}
