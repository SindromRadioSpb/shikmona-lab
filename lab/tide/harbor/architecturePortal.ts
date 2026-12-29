import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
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
 m.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   vec3 pBrush=cameraPosition-vViewPosition*mat3(viewMatrix);
   vec3 brushN=normalize(cross(dFdx(pBrush),dFdy(pBrush)));
   float axis=abs(brushN.y)>.62?pBrush.z:pBrush.y+pBrush.x*.04;
   float grain=sin(2700.*axis+4.*sin(67.*axis))*(1.-smoothstep(.0004,.0025,fwidth(axis)));
   float oxide=.5+.5*sin(dot(pBrush,vec3(8.1,21.2,37.5))+.72*sin(pBrush.x*57.));
   roughnessFactor=clamp(roughnessFactor+.077*grain+.085*oxide,.19,.6);
   diffuseColor.rgb*=vec3(.93,.94,.95)+.05*grain+.046*oxide;`)
 }
}

/** Real geometry is visible through the pane. The court probe only
 * contributes the reflected lobe and uses a projected ground hit. */
export function entranceGlass(m:T.MeshStandardMaterial,view:T.Texture,weather:T.Texture,entry=true){
 m.transparent=true;m.opacity=.30;m.depthWrite=false
 m.userData.courtView=view;m.userData.dust=weather
 m.customProgramCacheKey=()=>entry?'porch-reflection':'sample-reflection'
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{courtView:{value:view},dustMap:{value:weather}})
  s.fragmentShader='uniform sampler2D courtView,dustMap;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 p=cameraPosition-vViewPosition*mat3(viewMatrix);
   vec3 ray=normalize(p-cameraPosition);
   vec3 R=reflect(ray,vec3(-1.,0.,0.));
   vec2 pane=vec2(p.z,p.y);
   float grit=texture2D(dustMap,pane*vec2(1.82,.37)).b;
   float dust=texture2D(dustMap,pane*vec2(.37,.23)).g;
   float depthDoor=R.y<-.1?min(14.,(p.y-1.83)/(-R.y)):10.;
   vec3 lookupDoor=normalize(p+R*max(2.,depthDoor)-vec3(-28.54,4.18,-8.46));
   vec2 probeUV=vec2(.5+atan(-lookupDoor.z,-lookupDoor.x)/6.2831853,.5+asin(lookupDoor.y)/3.14159265);
   vec3 reflected=texture2D(courtView,probeUV+.0011*(grit-.5)).rgb;
   float fresnel=pow(1.-clamp(abs(ray.x),0.,1.),4.);
   float lateral=abs(p.z+8.46);
   float side=${entry?'smoothstep(.89,.93,lateral)':'0.'};
   float border=${entry?'min(abs(lateral-.93),min(lateral,1.6-lateral))':'min(vMapUv.x,1.-vMapUv.x)'};
   float tide=${entry?'abs(p.y-3.56)':'min(abs(p.y-3.777),abs(p.y-2.178))'};
   border=min(border,tide);
   float edge=1.-smoothstep(.026,.096,border);
   float grime=clamp(.25*dust+.23*grit+.38*edge,0.,1.);
   float head=1.-smoothstep(.026,.25,abs(p.y-4.37));
   outgoingLight=outgoingLight*.41+reflected*vec3(.34,.44,.48)*(.36+.61*fresnel+.094*side+.13*grime);
   float film=smoothstep(.34,.55,grit+.11*dust);
   outgoingLight+=vec3(.052,.056,.051)*(grime+.29*film);
   outgoingLight*=1.-.11*film*smoothstep(.19,.57,grime);
   outgoingLight*=1.-.41*edge-${entry?'0.':'.27*head'};
   diffuseColor.a=clamp(${entry?'.245':'.364'}+.16*grime+.16*side+.53*fresnel,.26,.78);
   ${entry?`
    float etched=1.-smoothstep(.015,.019,abs(p.y-4.06));
    outgoingLight=mix(outgoingLight,vec3(.32,.355,.35),etched*.65);
    diffuseColor.a+=etched*(.84-diffuseColor.a);`:''}
   #include <opaque_fragment>`)
 }
}
