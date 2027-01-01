import * as T from 'three'

/** A sun map tightly cropped around the deck follows the boat. Sampling
 * this depth buffer does not invalidate the coastline's static sun map. */
export function deckSun(vessel:T.Group,compact:boolean){
 const scene=new T.Scene()
 scene.matrixWorldAutoUpdate=false;scene.children=[vessel]
 const caster=new T.MeshDepthMaterial({side:T.DoubleSide})
 scene.overrideMaterial=caster
 const n=compact?448:896
 const map=new T.WebGLRenderTarget(n,n,{
  depthTexture:new T.DepthTexture(n,n,T.UnsignedIntType),
  generateMipmaps:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter
 })
 const lens=new T.OrthographicCamera(-7.3,7.3,7.3,-7.3,.1,52)
 const matrix=new T.Matrix4(),key=new T.Vector3(),target=new T.Vector3()
 const uniforms={deckLight:{value:matrix},deckMap:{value:map.depthTexture},deckTexel:{value:1/n},deckOn:{value:0}}
 const seen=new Set<T.Material>()
 vessel.traverse(o=>{
  if(!(o instanceof T.Mesh)||!(o.material instanceof T.MeshStandardMaterial))return
  const m=o.material
  if(seen.has(m))return
  seen.add(m)
  const source=m.onBeforeCompile,signature=m.customProgramCacheKey()
  m.customProgramCacheKey=()=>signature+' / deck shade'
  m.onBeforeCompile=(s,renderer)=>{
   source.call(m,s,renderer)
   Object.assign(s.uniforms,uniforms)
   s.vertexShader='uniform mat4 deckLight;varying vec3 deckUV;\n'+s.vertexShader
    .replace('#include <project_vertex>',`#include <project_vertex>
     deckUV=(deckLight*modelMatrix*vec4(transformed,1.)).xyz*.5+.5;`)
   s.fragmentShader='uniform highp sampler2D deckMap;uniform float deckTexel,deckOn;varying vec3 deckUV;\n'+s.fragmentShader
    .replace('#include <aomap_fragment>',`#include <aomap_fragment>
     if(deckOn>.0&&max(abs(deckUV.x-.5),abs(deckUV.y-.5))<.495){
      float shadow=0.;
      vec2 ab=fract(deckUV.xy/deckTexel-.5);
      float bias=clamp(abs(dFdx(deckUV.z))+abs(dFdy(deckUV.z)),.00013,.0013);
      for(int i=-1;i<=2;i++)for(int j=-1;j<=2;j++){
       vec2 offset=vec2(float(i),float(j))-ab;
       vec2 w=max(vec2(0.),vec2(1.)-.5*abs(offset));
       float nearest=texture2D(deckMap,deckUV.xy+offset*deckTexel).r;
       shadow+=w.x*w.y*step(nearest+.00028+bias,deckUV.z)*.25;
      }
      shadow*=deckOn*(1.-smoothstep(.43,.492,max(abs(deckUV.x-.5),abs(deckUV.y-.5))));
      reflectedLight.directDiffuse*=1.-.81*shadow;
      reflectedLight.directSpecular*=1.-.96*shadow;
      reflectedLight.indirectDiffuse*=1.-.18*shadow;
     }`)
  }
 })
 function update(gl:T.WebGLRenderer,sun:T.Vector3,exposed:boolean){
  uniforms.deckOn.value=+exposed
  if(!exposed)return
  vessel.updateWorldMatrix(true,true)
  target.setFromMatrixPosition(vessel.matrixWorld);target.y+=2.18
  key.copy(sun).normalize()
  lens.position.copy(target).addScaledVector(key,25)
  lens.lookAt(target);lens.updateMatrixWorld(true)
  matrix.multiplyMatrices(lens.projectionMatrix,lens.matrixWorldInverse)
  const was=gl.getRenderTarget(),shadow=gl.shadowMap.needsUpdate
  try{
   gl.shadowMap.needsUpdate=false;gl.setRenderTarget(map);gl.render(scene,lens)
  }finally{gl.setRenderTarget(was);gl.shadowMap.needsUpdate=shadow}
 }
 return {update,dispose(){scene.children=[];caster.dispose();map.dispose()}}
}
