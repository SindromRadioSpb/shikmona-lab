import * as T from 'three'

/** Circle of confusion derived from the live depth buffer; only the macro lens uses this pass. */
export function macroLens(renderer:T.WebGLRenderer){
 const depth=new T.DepthTexture(1,1,T.UnsignedIntType)
 const plate=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthTexture:depth,samples:2})
 const size=new T.Vector2()
 const uniforms={plate:{value:plate.texture},depthMap:{value:depth},pixel:{value:new T.Vector2()},focus:{value:1},clip:{value:new T.Vector2()}}
 const glass=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms,
  vertexShader:'varying vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`varying vec2 at;uniform sampler2D plate,depthMap;uniform vec2 pixel,clip;uniform float focus;
   void main(){
    float d=texture2D(depthMap,at).x;
    float z=clip.x*clip.y/(clip.y*(1.-d)+clip.x*d);
    float coc=smoothstep(.075,.94,abs(1.-focus/z));
    vec3 color=texture2D(plate,at).rgb;
    if(coc>.012){
     vec3 iris=color;
     for(int j=0;j<24;j++){
      float i=float(j)+.5;float theta=i*2.399963;float radius=sqrt(i/24.);
      iris+=texture2D(plate,at+pixel*coc*radius*vec2(cos(theta),sin(theta))).rgb;
     }
     color=iris/25.;
    }
    gl_FragColor=vec4(color,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`})
 const card=new T.Mesh(new T.PlaneGeometry(2,2),glass),screen=new T.Scene(),camera=new T.Camera()
 screen.add(card)
 return {
  render(scene:T.Scene,eye:T.PerspectiveCamera,focus:number){
   renderer.getDrawingBufferSize(size)
   if(size.x!==plate.width||size.y!==plate.height)plate.setSize(size.x,size.y)
   uniforms.pixel.value.set(1/size.x,1/size.y).multiplyScalar(Math.min(12,size.y*.014))
   uniforms.clip.value.set(eye.near,eye.far);uniforms.focus.value=focus
   renderer.setRenderTarget(plate);renderer.render(scene,eye)
   renderer.setRenderTarget(null);renderer.render(screen,camera)
  },
  dispose(){plate.dispose();glass.dispose();card.geometry.dispose()}
 }
}
