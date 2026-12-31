import * as T from 'three'

/** Circle of confusion derived from the live depth buffer; only the macro lens uses this pass. */
export function macroLens(renderer:T.WebGLRenderer){
 const depth=new T.DepthTexture(1,1,T.UnsignedIntType)
 const floating=!!renderer.getContext().getExtension('EXT_color_buffer_float')
 const plate=new T.WebGLRenderTarget(1,1,{type:floating?T.HalfFloatType:T.UnsignedByteType,depthTexture:depth,samples:2})
 const size=new T.Vector2()
 const soft=new T.WebGLRenderTarget(1,1,{type:plate.texture.type,depthBuffer:false})
 const aperture=new T.Vector2()
 const uniforms={plate:{value:plate.texture},depthMap:{value:depth},pixel:{value:new T.Vector2()},focus:{value:1},clip:{value:new T.Vector2()}}
 const glass=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms,
  vertexShader:'varying vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`varying vec2 at;uniform sampler2D plate,depthMap;uniform vec2 pixel,clip;uniform float focus;
   void main(){
    float d=texture2D(depthMap,at).x;
    float z=clip.x*clip.y/(clip.y*(1.-d)+clip.x*d);
    float coc=focus>0.?smoothstep(.075,.94,abs(1.-focus/z)):0.;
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
 // The botanical lens has a short sharp interval around the flower.
 // Gather in linear light. Do not mix the bright petals into a dark
 // background where the neighbouring circle of confusion is smaller.
 const closeup=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms,
  vertexShader:glass.vertexShader,
  fragmentShader:`varying vec2 at;
   uniform sampler2D plate,depthMap;
   uniform vec2 pixel,clip;
   uniform float focus;
   float defocus(vec2 p){
    float d=textureLod(depthMap,p,0.).r;
    float z=clip.x/(1.-d*(1.-clip.x/clip.y));
    float error=abs(1.-focus/z);
    return smoothstep(.088,.91,error);
   }
   void main(){
    float coc=defocus(at);
    vec3 centre=textureLod(plate,at,0.).rgb;
    vec3 colour=centre;
    if(coc>.012){
     float weight=1.;
     vec2 radial=vec2(1.,0.);
     float phase=6.283185*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
     radial=vec2(cos(phase),sin(phase));
     const int blades=${matchMedia('(pointer: coarse)').matches?28:52};
     for(int i=0;i<blades;i++){
      float r=sqrt((float(i)+.5)/float(blades));
      vec2 p=at+pixel*radial*(r*coc);
      float edge=smoothstep(-.048,.09,defocus(p)-r*coc);
      vec3 tap=textureLod(plate,p,0.).rgb;
      float w=edge*(1.+.26*smoothstep(.75,2.5,dot(tap,vec3(.3,.57,.13))));
      colour+=w*tap;weight+=w;
      radial=mat2(-.737369,.67549,-.67549,-.737369)*radial;
     }
     colour/=weight;
    }
    gl_FragColor=vec4(max(vec3(0.),colour),coc);
   }`})
 // A second, depth-aware resolve suppresses sampling grain in bright
 // bokeh without softening the in-focus filaments or their silhouettes.
 const resolve=new T.ShaderMaterial({depthTest:false,depthWrite:false,
  uniforms:{...uniforms,blurred:{value:soft.texture},stepSize:{value:aperture}},
  vertexShader:glass.vertexShader,
  fragmentShader:`varying vec2 at;uniform sampler2D plate,depthMap,blurred;
   uniform vec2 stepSize,clip;uniform float focus;
   void main(){
    float d=textureLod(depthMap,at,0.).r;
    float z=clip.x/(1.-d*(1.-clip.x/clip.y));
    float amount=smoothstep(.088,.91,abs(1.-focus/z));
    vec3 centre=textureLod(plate,at,0.).rgb;
    vec3 colour=centre;
    if(amount>.012){
     vec3 sum=vec3(0.);float weight=0.;
     for(int j=-1;j<=1;j++)for(int k=-1;k<=1;k++){
      vec2 shift=vec2(float(j),float(k));
      vec4 v=textureLod(blurred,at+shift*stepSize*(.45+.67*amount),0.);
      float accept=1.-smoothstep(.092,.45,abs(v.a-amount));
      float w=accept*(1.-.28*dot(shift,shift));
      sum+=v.rgb*w;weight+=w;
     }
     if(weight>.001)colour=mix(centre,sum/weight,smoothstep(.012,.084,amount));
    }
    colour*=1.-.098*dot(at-.5,at-.5);
    gl_FragColor=vec4(max(vec3(0.),colour),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb=clamp((gl_FragColor.rgb-.46)*1.14+.46,0.,1.);
   }`})
 const card=new T.Mesh(new T.PlaneGeometry(2,2),glass),screen=new T.Scene(),camera=new T.Camera()
 screen.add(card)
 function paint(scene:T.Scene,eye:T.PerspectiveCamera,focus:number,iris=0,room?:T.Scene,taskShadow=false){
   renderer.getDrawingBufferSize(size)
   if(size.x!==plate.width||size.y!==plate.height)plate.setSize(size.x,size.y)
   uniforms.pixel.value.set(1/size.x,1/size.y).multiplyScalar(iris?Math.min(25,Math.min(size.x,size.y)*.029)*iris:Math.min(12,size.y*.014))
   card.material=iris?closeup:glass
   uniforms.clip.value.set(eye.near,eye.far);uniforms.focus.value=focus
   const target=renderer.getRenderTarget(),tone=renderer.toneMapping
   try{
    renderer.setRenderTarget(plate);renderer.render(scene,eye)
    if(room){
     const clear=renderer.autoClear,needsShadow=renderer.shadowMap.needsUpdate
     try{
      renderer.autoClear=false
      renderer.shadowMap.needsUpdate=taskShadow
      renderer.clearDepth()
      renderer.render(room,eye)
     }finally{
      renderer.autoClear=clear
      renderer.shadowMap.needsUpdate=needsShadow
     }
    }
    if(iris){
     soft.setSize(Math.ceil(size.x*.67),Math.ceil(size.y*.67))
     aperture.set(1/soft.width,1/soft.height)
     renderer.setRenderTarget(soft);renderer.render(screen,camera)
     card.material=resolve
     if(floating)renderer.toneMapping=T.AgXToneMapping
    }
    renderer.setRenderTarget(target)
    renderer.render(screen,camera)
   }finally{renderer.toneMapping=tone;renderer.setRenderTarget(target)}
 }
 return {
  render:paint,
  room(scene:T.Scene,room:T.Scene,eye:T.PerspectiveCamera,focus:number,needsShadow:boolean){
   paint(scene,eye,focus,0,room,needsShadow)
  },
  dispose(){plate.dispose();glass.dispose();closeup.dispose();soft.dispose();resolve.dispose();card.geometry.dispose()}
 }
}
