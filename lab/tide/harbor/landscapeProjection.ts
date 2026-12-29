import * as T from 'three'
import hillside from './landscapeHillside.png'

/** Project only the surveyed strip of distant ground/architecture. Occluded
 * foreground and sky are alpha-masked offline. Diverging views crossfade
 * to the ordinary, independently lit and textured 3D materials. */
export async function fieldProjection(){
 const reference=await new T.TextureLoader().loadAsync(hillside)
 reference.colorSpace=T.SRGBColorSpace;reference.anisotropy=8
 return (group:T.Group)=>{
  const handled=new Set<T.Material>()
  group.traverse(object=>{
   if(!(object instanceof T.Mesh))return
   for(const mat of ([] as T.Material[]).concat(object.material)){
    if(handled.has(mat)||mat instanceof T.ShaderMaterial)continue
    handled.add(mat)
    const before=mat.onBeforeCompile.bind(mat),key=mat.customProgramCacheKey()
    mat.customProgramCacheKey=()=>key+'/shikmona-field'
    mat.userData.fieldReference=reference
    mat.onBeforeCompile=(s,r)=>{
     before(s,r)
     s.uniforms.fieldReference={value:reference}
     s.vertexShader='varying vec3 fieldWorld;\n'+s.vertexShader.replace('#include <fog_vertex>',`#include <fog_vertex>
      fieldWorld=mvPosition.xyz*mat3(viewMatrix)+cameraPosition;`)
     s.fragmentShader='varying vec3 fieldWorld;uniform sampler2D fieldReference;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 ob=fieldWorld-vec3(81.,2.,-119.);
      float along=dot(ob,vec3(-.56220184,.04164458,.82595086));
      if(along>175.){
       vec2 fieldPx=vec2(928.83,396.03)+1179.88*vec2(dot(ob,vec3(-.826668,0.,-.56268998)),-dot(ob,vec3(.02343299,.99913249,-.03442624)))/along;
       vec2 obsUv=vec2((fieldPx.x-1070.)/530.,(443.-fieldPx.y)/168.);
       if(min(obsUv.x,obsUv.y)>0.&&max(obsUv.x,obsUv.y)<1.){
        vec4 observed=texture2D(fieldReference,obsUv);
        float divergence=length(normalize(fieldWorld-cameraPosition)-normalize(ob));
        float cropEdge=smoothstep(0.,.12,min(obsUv.x,1.-obsUv.x))*smoothstep(0.,.06,min(obsUv.y,1.-obsUv.y));
        // A distant camera looking parallel to the reference ray can still
        // be many city blocks away. Restrict registration in space as well.
        float originMask=1.-smoothstep(3.,45.,distance(cameraPosition,vec3(81.,2.,-119.)));
        float weight=originMask*cropEdge*(1.-smoothstep(.018,.081,divergence))*smoothstep(175.,350.,along)*observed.a;
        float wet=0.;
        #ifdef FOG_EXP2
         wet=smoothstep(.00045,.00091,fogDensity);
        #endif
        vec3 color=observed.rgb*mix(.80,.66,wet)+vec3(.008,.010,.010);
        outgoingLight=mix(outgoingLight,color,weight*.64);
       }
      }
      #include <opaque_fragment>`)
    }
   }
  })
 }
}