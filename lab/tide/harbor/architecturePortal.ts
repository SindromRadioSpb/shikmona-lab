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

/** A shallow virtual vestibule. A ray through the outer glass hits one of
 * five interior planes. No access through the door, no extra render target.
 * The measured envelope and court probe remain independent of this study. */
export function entranceGlass(m:T.MeshStandardMaterial,view:T.Texture,weather:T.Texture){
 m.userData.courtView=view;m.userData.dust=weather
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{courtView:{value:view},dustMap:{value:weather}})
  s.fragmentShader='uniform sampler2D courtView,dustMap;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 Pdoor=cameraPosition-vViewPosition*mat3(viewMatrix);
   vec3 Idoor=normalize(Pdoor-cameraPosition);
   vec3 Rdoor=reflect(Idoor,vec3(-1.,0.,0.));
   vec3 origin=Pdoor+vec3(28.195,-2.66,8.46);
   vec3 plane=vec3(4.6,Idoor.y>0.?2.64:0.,Idoor.z>0.?1.6:-1.6);
   vec3 span=abs(plane-origin)/max(abs(Idoor),vec3(.0001));
   float distanceIn=min(span.x,min(span.y,span.z));
   vec3 hit=origin+Idoor*distanceIn;
   vec3 walls=vec3(.069,.073,.069);
   vec2 pane=vec2(Pdoor.z,Pdoor.y);
   float grit=texture2D(dustMap,pane*vec2(1.82,.37)).b;
   float dust=texture2D(dustMap,pane*vec2(.37,.23)).g;
   if(distanceIn==span.x){
    // Recessed inner opening, lit from the enclosed light court.
    float reveal=1.-smoothstep(.80,.89,abs(hit.z));
    float transom=1.-smoothstep(2.19,2.235,hit.y);
    float slot=smoothstep(.12,.23,hit.y)*(1.-smoothstep(2.06,2.23,hit.y));
    float bar=smoothstep(.024,.047,abs(hit.z));
    walls=mix(vec3(.091,.087,.074),vec3(.018,.023,.024),reveal*transom);
    walls+=vec3(.20,.28,.29)*bar*slot*(1.-smoothstep(.704,.743,abs(hit.z)))*smoothstep(.59,1.26,hit.y);
   }else if(distanceIn==span.z){
    // Vertical oak battens and a dark skirting return, filtered at distance.
    vec2 woodUV=hit.xy*vec2(1.94,.139);
    float wood=texture2D(dustMap,woodUV).g;
    float battens=.5-.5*cos(75.398224*hit.x);
    float aa=smoothstep(.013,.081,fwidth(hit.x));
    float recess=mix(.26+.74*smoothstep(.01,.34,battens),.80,aa);
    float pool=smoothstep(.033,.97,hit.y)*(.54+.46*cos(hit.x*4.2));
    walls=vec3(.19,.099,.041)*(.63+wood)*(.17+.83*recess)*(.35+pool)*smoothstep(.045,.088,hit.y);
   }else if(hit.y>1.){
    vec2 lights=abs(vec2(fract(hit.x/1.50)-.5,abs(hit.z)-.72));
    walls=vec3(.045,.045,.04)+vec3(1.27,1.06,.73)*(1.-smoothstep(.035,.068,lights.x))*(1.-smoothstep(.30,.37,lights.y));
   }else{
    vec2 grid=abs(fract(hit.xz/.68)-.5);
    float line=smoothstep(.002,.011,min(grid.x,grid.y));
    walls=vec3(.10,.09,.077)*(.71+.29*line)*(.67+.48*texture2D(dustMap,hit.xz*.50).r);
    walls+=vec3(.025,.041,.043)*(1.-smoothstep(.4,.83,abs(hit.z)));
   }
   // The probe was rendered just outside the threshold. Front glazing is
   // clear, with higher reflectance toward the outer fixed sidelights.
   float depthDoor=Rdoor.y<-.1?min(14.,origin.y/(-Rdoor.y)):10.;
   vec3 lookupDoor=normalize(Pdoor+Rdoor*max(2.,depthDoor)-vec3(-28.54,4.18,-8.46));
   vec2 probeUV=vec2(.5+atan(-lookupDoor.z,-lookupDoor.x)/6.2831853,.5+asin(lookupDoor.y)/3.14159265);
   vec3 reflected=texture2D(courtView,probeUV+.00074*(grit-.5)).rgb;
   float fresnel=.109+.61*pow(1.-abs(Rdoor.x),4.);
   float side=smoothstep(.89,.93,abs(origin.z));
   float border=min(abs(abs(origin.z)-.93),min(abs(origin.z),1.6-abs(origin.z)));
   float edge=1.-smoothstep(.026,.096,border);
   float grime=clamp(.25*dust+.23*grit+.38*edge,0.,1.);
   outgoingLight=outgoingLight*.18+walls*vec3(.48,.56,.59)*(1.-fresnel)*(.83-.63*side)
     +reflected*vec3(.53,.68,.73)*(fresnel+.047*side+.053*grime);
   outgoingLight+=vec3(.047,.048,.044)*grime;
   outgoingLight*=1.-.37*edge;
   float etched=1.-smoothstep(.015,.019,abs(Pdoor.y-4.06));
   outgoingLight=mix(outgoingLight,vec3(.32,.355,.35),etched*.52);
   #include <opaque_fragment>`)
 }
}
