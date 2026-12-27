import * as T from 'three'

type Optics={renderer:T.WebGLRenderer;subject:(camera:T.Camera)=>T.Vector3}
/** Render the room through a perspective lens. The instrument keeps its own
 * projection, including the orthographic projection used by dimension labels. */
export function filmWorkshop(scene:T.Scene,set:T.Scene,options:Optics,onCamera:(camera:T.Camera)=>void,level:()=>number){
 const {renderer}=options,original=renderer.render
 const render=original.bind(renderer),background=scene.background
 const lens=new T.PerspectiveCamera(),direction=new T.Vector3()
 const targets=new Map<T.Camera,{image:T.WebGLRenderTarget,key:string}>()
 const post=new T.Scene(),screen=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const type=renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType
 const raw=new T.WebGLRenderTarget(1,1,{depthBuffer:true,depthTexture:new T.DepthTexture(1,1),type})
 const uniforms={color:{value:raw.texture},depth:{value:raw.depthTexture},pixel:{value:new T.Vector2()},near:{value:1},far:{value:40000},focus:{value:400},field:{value:120}}
 const material=new T.ShaderMaterial({uniforms,depthWrite:false,depthTest:false,toneMapped:false,
  vertexShader:'varying vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`uniform sampler2D color,depth;uniform vec2 pixel;uniform float near,far,focus,field;varying vec2 at;
   float distanceAt(vec2 uv){float z=texture2D(depth,uv).r;return near*far/(far-z*(far-near));}
   void main(){
    float d=distanceAt(at);
    float blur=clamp((focus/max(d,1.)-1.)*clamp(600./max(field,1.),3.2,11.),-9.,9.);
    float radius=abs(blur);
    vec3 c=texture2D(color,at).rgb;float count=1.;
    for(int i=0;i<20;i++){
     float k=float(i)+.5,a=k*2.39996323;
     vec2 uv=at+pixel*radius*sqrt(k/20.)*vec2(cos(a),sin(a));
     float sampleDepth=distanceAt(uv);
     float weight=sampleDepth<d*.82?.16:1.;
     c+=weight*texture2D(color,uv).rgb;count+=weight;
    }
    // Gently reduce contrast in the distant field behind the measuring head.
    float air=.065*smoothstep(.05,.85,1.-focus/max(d,focus));
    gl_FragColor=vec4(mix(c/count,vec3(.22,.26,.28),air),1.);
   }`})
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),material);post.add(quad)
 renderer.render=function(s,camera){
  if(s!==scene)return render(s,camera)
  camera.updateMatrixWorld()
  const focusPoint=options.subject(camera)
  onCamera(camera)
  const view=renderer.getViewport(new T.Vector4()),ratio=renderer.getPixelRatio()
  const width=Math.max(1,Math.min(1440,Math.round(view.z*ratio))),height=Math.max(1,Math.round(width*view.w/Math.max(1,view.z)))
  const active=renderer.getRenderTarget(),scissor=renderer.getScissor(new T.Vector4()),test=renderer.getScissorTest()
  const cache=targets.get(camera)??{image:new T.WebGLRenderTarget(width,height,{depthBuffer:false,type}),key:''}
  targets.set(camera,cache)
  const key=[width,height,level(),...focusPoint.toArray(),...camera.matrixWorld.elements,...camera.projectionMatrix.elements].join(',')
  if(cache.key!==key){
   camera.getWorldDirection(direction)
   lens.quaternion.copy(camera.quaternion);lens.aspect=view.z/Math.max(1,view.w)
   let distance=camera.position.distanceTo(focusPoint),field=100
   if(camera instanceof T.OrthographicCamera){
    field=(camera.top-camera.bottom)/camera.zoom
    // Choose the distance of a 34-degree lens which frames the same subject.
    lens.fov=T.MathUtils.lerp(32,45,T.MathUtils.smoothstep(field,30,140));distance=field/(2*Math.tan(T.MathUtils.degToRad(lens.fov*.5)))
    // The centre of the viewport can be shifted in the CMM split view.
    lens.position.copy(focusPoint).addScaledVector(direction,-distance)
   }else if(camera instanceof T.PerspectiveCamera){
    lens.fov=camera.getEffectiveFOV();lens.position.copy(camera.position)
    field=2*distance*Math.tan(T.MathUtils.degToRad(lens.fov/2))
   }
   lens.near=Math.max(.1,distance*.002);lens.far=40000;lens.updateProjectionMatrix()
   cache.image.setSize(width,height);raw.setSize(width,height)
   uniforms.near.value=lens.near;uniforms.far.value=lens.far;uniforms.focus.value=distance;uniforms.field.value=field
   uniforms.pixel.value.set(1/width,1/height)
   try{
    renderer.setScissorTest(false);renderer.setRenderTarget(raw)
    renderer.setViewport(0,0,width,height);render(set,lens)
    renderer.setRenderTarget(cache.image);renderer.setViewport(0,0,width,height);render(post,screen)
    cache.key=key
   }finally{
    renderer.setRenderTarget(active);renderer.setViewport(view);renderer.setScissor(scissor);renderer.setScissorTest(test)
   }
  }
  scene.background=cache.image.texture
  render(scene,camera)
 }
 return ()=>{renderer.render=original;scene.background=background;raw.dispose();for(const v of targets.values())v.image.dispose();quad.geometry.dispose();material.dispose()}
}
