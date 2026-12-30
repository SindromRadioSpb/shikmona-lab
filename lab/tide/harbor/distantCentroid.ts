import * as T from 'three'

// The centre of an MSAA pixel can be outside a thin triangle. Sampling
// from there extrapolates a dry, sunlit leaf to black or white. Evaluate
// only at covered samples, in both the main image and the water mirror.
export function coveredSamples(shader:Parameters<T.Material['onBeforeCompile']>[0]){
 const vertex=shader.vertexShader,fragment=shader.fragmentShader
 const vary=(chunk:string)=>chunk.replaceAll('varying vec','centroid varying vec')
 shader.vertexShader=vertex
  .replace('#include <color_pars_vertex>',vary(T.ShaderChunk.color_pars_vertex))
  .replace('#include <uv_pars_vertex>',vary(T.ShaderChunk.uv_pars_vertex))
  .replace('#include <normal_pars_vertex>',vary(T.ShaderChunk.normal_pars_vertex))
  .replace('varying vec3 vViewPosition','centroid varying vec3 vViewPosition')
 shader.fragmentShader=fragment
  .replace('#include <color_pars_fragment>',vary(T.ShaderChunk.color_pars_fragment))
  .replace('#include <uv_pars_fragment>',vary(T.ShaderChunk.uv_pars_fragment))
  .replace('#include <normal_pars_fragment>',vary(T.ShaderChunk.normal_pars_fragment))
  .replace('varying vec3 vViewPosition','centroid varying vec3 vViewPosition')
}
