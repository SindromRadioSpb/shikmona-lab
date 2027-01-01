import * as T from 'three'
import contactUrl from './campus-contact.png'

/** The depth test prevents the projection from transferring an upper roof's shade to a lower floor. */
export async function installCampusContact(shell:T.Object3D,base?:T.Object3D){
 const atlas=await new T.TextureLoader().loadAsync(contactUrl)
 atlas.generateMipmaps=false;atlas.minFilter=atlas.magFilter=T.LinearFilter
 const seen=new Set<T.MeshStandardMaterial>()
 function bind(meshes:T.Object3D,strength:number){
  meshes.traverse(o=>{
   if(!(o instanceof T.Mesh))return
   for(const mat of ([] as T.Material[]).concat(o.material)){
    if(!(mat instanceof T.MeshStandardMaterial)||seen.has(mat)||/leaf|palm|stone|rock/i.test(mat.name))continue
    seen.add(mat)
    const compile=mat.onBeforeCompile,key=mat.customProgramCacheKey()
    const core=mat.userData.stairCore as {edge:T.Vector4,extent:T.Vector4}|undefined
    mat.userData.campusOcclusion=atlas
    mat.customProgramCacheKey=()=>key+'-campus-contact-'+strength+(core?'-solid-core':'')
    mat.onBeforeCompile=function(shader,renderer){
     compile.call(this,shader,renderer)
     shader.uniforms.campusContact={value:atlas};shader.uniforms.bounceWeight={value:strength}
     if(core){
      shader.uniforms.coreEdge={value:core.edge}
      shader.uniforms.coreExtent={value:core.extent}
     }
     shader.vertexShader='varying vec3 contactPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      vec4 localForContact=vec4(transformed,1.);
      #ifdef USE_INSTANCING
       localForContact=instanceMatrix*localForContact;
      #endif
      contactPoint=(modelMatrix*localForContact).xyz;
      #include <project_vertex>`)
     shader.fragmentShader=`varying vec3 contactPoint;
      uniform sampler2D campusContact;
      uniform float bounceWeight;
      ${core?'uniform vec4 coreEdge,coreExtent;':''}
      float nearbyBounce(vec2 uv,vec2 tile,float depth){
       if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return 1.;
       vec3 samp=texture2D(campusContact,(tile+clamp(uv,vec2(.001),vec2(.999)))*.5).rgb;
       float nearest=(samp.g*65280.+samp.b*255.)*120./65535.-60.;
       return mix(samp.r,1.,smoothstep(.14,.59,abs(depth-nearest)));
      }
      `+shader.fragmentShader.replace('#include <aomap_fragment>',`#include <aomap_fragment>
       vec3 pContact=contactPoint,nContact=normalize(cross(dFdx(pContact),dFdy(pContact)));
       vec2 xz=(pContact.xz+vec2(51.,28.))/vec2(80.,50.);
       float ny=(pContact.y+1.)/31.;
       float visibility=1.;
       if(nContact.y>.5)visibility=nearbyBounce(xz,vec2(0.),pContact.y);
       else if(abs(nContact.z)>.52)visibility=nearbyBounce(vec2(xz.x,ny),nContact.z<0.?vec2(1.,0.):vec2(0.,1.),abs(nContact.z)/nContact.z*pContact.z);
       else if(nContact.x<-.5)visibility=nearbyBounce(vec2(xz.y,ny),vec2(1.),-pContact.x);
       ${core?`
       // A second set of dark windows from the old gallery must not be
       // baked onto the closed face. Keep contact under the top flashing
       // and on the sill while retaining the atlas on adjacent surfaces.
       vec2 fromCorner=pContact.xz-coreEdge.xy;
       float alongEdge=dot(fromCorner,coreEdge.zw);
       float standOff=dot(fromCorner,vec2(coreEdge.w,-coreEdge.z));
       float rim=min(pContact.y-coreExtent.y,coreExtent.z-pContact.y);
       if(abs(standOff-coreExtent.w)<.004&&alongEdge>=-.004&&alongEdge<=coreExtent.x+.004&&rim>=-.004){
        visibility=.884+.116*smoothstep(.009,.22,rim);
       }`:''}
       float bounce=1.-bounceWeight*(1.-visibility*visibility);
       reflectedLight.indirectDiffuse*=max(.16,bounce);
       reflectedLight.indirectSpecular*=mix(.6,1.,bounce);
       reflectedLight.directDiffuse*=mix(.83,1.,bounce);`)
    }
    mat.needsUpdate=true
   }
  })
 }
 bind(shell,.93)
 if(base)bind(base,.62)
}
