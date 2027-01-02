import * as T from 'three'
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js'

// Every ocean mirror uses linear light. On desktops the main scene also
// goes into a linear target. Compiling only for the display back buffer
// stalls the very first draw on the unprepared linear shader variants.
export async function warmHarbor(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera,displayPass:boolean,signal:AbortSignal,studio?:T.Scene){
 const tiny=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
 const previous=renderer.getRenderTarget()
 try{
  renderer.setRenderTarget(tiny)
  await Promise.all([renderer.compileAsync(scene,camera),studio&&renderer.compileAsync(studio,camera)])
 }finally{renderer.setRenderTarget(previous);tiny.dispose()}
 // Direct outdoor rendering (touch devices or no float extension)
 // uses the sRGB variant too. Let ANGLE link in parallel before drawing.
 if(displayPass&&!signal.aborted)await renderer.compileAsync(scene,camera)
}

/** One linear-light negative for the main camera. Contact shade is traced in
 * its depth and taken from ambient light only: every opaque lit material
 * leaves the share of direct light in alpha (coastalLight.ts). The display
 * transform is the one the touch path applies inside its materials. */
export function fieldCamera(renderer:T.WebGLRenderer){
 const gl=renderer.getContext()
 if(!gl.getExtension('EXT_color_buffer_float')||matchMedia('(pointer: coarse)').matches)return
 const depth=new T.DepthTexture(1,1,T.UnsignedIntType)
 const frame=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthTexture:depth,samples:Math.min(4,renderer.capabilities.maxSamples)})
 const plate=()=>new T.WebGLRenderTarget(1,1,{format:T.RGFormat,type:T.HalfFloatType,depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
 const raw=plate(),soft=plate()
 const size=new T.Vector2()
 const globals={
  tDepth:{value:depth},tScene:{value:frame.texture},tShade:{value:raw.texture as T.Texture},
  tGlare:{value:null as T.Texture|null},source:{value:null as T.Texture|null},step:{value:new T.Vector2()},
  projection:{value:new T.Vector4()},clipRange:{value:new T.Vector2()},pixel:{value:new T.Vector2()},axis:{value:new T.Vector2()}
 }
 const vertexShader=`varying vec2 uvFrame;
 void main(){uvFrame=uv;gl_Position=vec4(position.xy,0.,1.);}`
 const common=`
 varying vec2 uvFrame;
 uniform sampler2D tDepth,tScene,tShade;
 uniform vec2 clipRange,pixel,axis;
 uniform vec4 projection;
 float distanceZ(vec2 uv){
  // Screen buffers have one level. Explicit LOD avoids implicit gradients
  // inside the depth-dependent sampling loop on ANGLE/D3D11.
  float z=textureLod(tDepth,uv,0.).x;
  return clipRange.x/(1.-z*(1.-clipRange.x/clipRange.y));
 }
 // The shade buffer is half size, so its pixel centres fall on the edge
 // between two depth texels. Without snapping, whole rows read a neighbour's
 // depth and draw thin horizontal bands across open ground.
 vec2 texel(vec2 uv){return (floor(uv/pixel-.25)+.5)*pixel;}
 vec3 unprojectPoint(vec2 uv,float z){return vec3(((2.*uv-1.)+projection.zw)*projection.xy,-1.)*z;}
 `
 // Ground-truth AO: the two horizons of a slice through the view ray,
 // weighted by the cosine around the projected normal.
 const occlusion=new T.ShaderMaterial({uniforms:globals,depthTest:false,depthWrite:false,vertexShader,
  fragmentShader:common+`
   vec3 gradientAt(vec2 uv,vec3 p,vec2 axis){
    vec3 a=unprojectPoint(uv+axis,distanceZ(uv+axis))-p;
    vec3 b=p-unprojectPoint(uv-axis,distanceZ(uv-axis));
    return abs(a.z)<abs(b.z)?a:b;
   }
   void main(){
    vec2 uv=texel(uvFrame);float z=distanceZ(uv);
    if(z>90.){gl_FragColor=vec4(1.,z,0.,1.);return;}
    vec3 p=unprojectPoint(uv,z),v=normalize(-p);
    vec3 n=normalize(cross(gradientAt(uv,p,vec2(pixel.x,0.)),gradientAt(uv,p,vec2(0.,pixel.y))));
    float radius=min(1.9,.42+.05*z);
    vec2 span=min(vec2(.16),radius*.5/(projection.xy*z));
    vec2 cell=mod(floor(gl_FragCoord.xy),4.);
    float turn=fract((cell.x*4.+mod(cell.x*3.+cell.y*5.,4.)*1.+cell.y)*.0625+.03);
    float start=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    float open=0.;
    for(int k=0;k<2;k++){
     float phi=3.14159265*(float(k)+turn)*.5;
     vec2 dir=vec2(cos(phi),sin(phi));
     vec3 along=vec3(dir,0.),ortho=along-dot(along,v)*v,axis=normalize(cross(ortho,v));
     vec3 flatN=n-axis*dot(n,axis);
     float weight=length(flatN);
     float side=sign(dot(ortho,flatN));
     float gamma=side*acos(clamp(dot(flatN,v)/max(.0001,weight),-1.,1.));
     vec2 horizon=vec2(-1.);
     for(int s=0;s<2;s++){
      float way=s==0?-1.:1.,best=cos(gamma+way*1.5707963);
      for(int i=0;i<5;i++){
       float t=(float(i)+start+.12)/5.;
       vec2 at=texel(uv+way*dir*(span*t*t+1.6*pixel));
       vec3 d=unprojectPoint(at,distanceZ(at))-p;
       float l=length(d);
       // A thin blade or rail must not shade like an endless wall.
       float fall=1.-smoothstep(.35*radius,radius,l);
       best=max(best,mix(cos(gamma+way*1.5707963),dot(d,v)/max(.0005,l)-.025,fall));
      }
      if(s==0)horizon.x=best;else horizon.y=best;
     }
     float a=-acos(clamp(horizon.x,-1.,1.)),b=acos(clamp(horizon.y,-1.,1.));
     a=gamma+max(a-gamma,-1.5707963);b=gamma+min(b-gamma,1.5707963);
     float arc=.25*(-cos(2.*a-gamma)+cos(gamma)+2.*a*sin(gamma))+.25*(-cos(2.*b-gamma)+cos(gamma)+2.*b*sin(gamma));
     open+=weight*arc;
    }
    open=clamp(open*.5,0.,1.);
    gl_FragColor=vec4(mix(open,1.,smoothstep(40.,90.,z)),z,0.,1.);
   }`})
 // The 4x4 rotation tile averages out exactly under this kernel. Planes
 // tilted away from the camera keep their own gradient instead of a cut-off.
 const denoise=new T.ShaderMaterial({uniforms:globals,depthTest:false,depthWrite:false,vertexShader,
  fragmentShader:common+`
   void main(){
    vec2 c=textureLod(tShade,uvFrame,0.).rg;
    float z1=textureLod(tShade,uvFrame+axis,0.).g,z0=textureLod(tShade,uvFrame-axis,0.).g;
    float slope=abs(z1-c.g)<abs(c.g-z0)?z1-c.g:c.g-z0;
    float sum=c.r*1.,total=1.;
    for(int i=-3;i<=3;i++){
     if(i==0)continue;
     vec2 s=textureLod(tShade,uvFrame+axis*float(i),0.).rg;
     float w=(abs(i)==3?.5:1.)*exp(-abs(s.g-c.g-slope*float(i))/(.006+.0035*c.g)*.9);
     sum+=s.r*w;total+=w;
    }
    gl_FragColor=vec4(sum/total,c.g,0.,1.);
   }`})
 // Every lens and every eye scatters a few per cent of the light. Five
 // halvings carry it from a pixel to a third of the frame. The sum replaces
 // the same share of the picture, so nothing gets brighter on average.
 const halo=[0,1,2,3,4].map(()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false}))
 const scatter=(body:string,extra={})=>new T.ShaderMaterial({uniforms:globals,depthTest:false,depthWrite:false,vertexShader,fragmentShader:`varying vec2 uvFrame;uniform sampler2D source;uniform vec2 step;
  vec3 tap(vec2 o){return textureLod(source,uvFrame+o*step,0.).rgb;}
  void main(){${body}}`,...extra})
 // The first halving weighs by brightness: a single glint must not flash.
 const gather=scatter('vec3 s=vec3(0.);float t=0.;for(int i=0;i<4;i++){vec3 c=min(vec3(24.),tap(vec2(float(i&1),float(i>>1))*2.-1.));float w=1./(1.+.35*max(c.r,max(c.g,c.b)));s+=c*w;t+=w;}gl_FragColor=vec4(s/t,1.);')
 const shrink=scatter('gl_FragColor=vec4(.25*(tap(vec2(-1.,-1.))+tap(vec2(1.,-1.))+tap(vec2(-1.,1.))+tap(vec2(1.,1.))),1.);')
 const spread=scatter('gl_FragColor=vec4((4.*tap(vec2(0.))+2.*(tap(vec2(1.,0.))+tap(vec2(-1.,0.))+tap(vec2(0.,1.))+tap(vec2(0.,-1.)))+tap(vec2(1.))+tap(vec2(-1.))+tap(vec2(1.,-1.))+tap(vec2(-1.,1.)))/16.,.56);',{transparent:true,blending:T.NormalBlending,premultipliedAlpha:false})
 const finish=new T.ShaderMaterial({uniforms:globals,depthTest:false,depthWrite:false,vertexShader,
  fragmentShader:common+`
   uniform sampler2D tGlare;
   void main(){
    vec2 uv=uvFrame;float z=distanceZ(uv);
    vec4 centre=textureLod(tScene,uv,0.);
    vec3 rgb=centre.rgb;
    if(z<90.){
     // Joint upsampling: take the shade of our own surface at silhouettes.
     vec2 cell=2.*pixel,base=(floor(uv/cell-.5)+.5)*cell,f=(uv-base)/cell;
     float open=0.,total=0.;
     for(int i=0;i<4;i++){
      vec2 o=vec2(float(i&1),float(i>>1));
      vec2 s=textureLod(tShade,base+o*cell,0.).rg;
      vec2 q=mix(1.-f,f,o);
      float w=(q.x*q.y+.001)/(1e-3+abs(s.g-z)/(.02+.01*z));
      open+=s.r*w;total+=w;
     }
     open/=total;
     // Cut-out foliage, sea and glass leave no share: assume half a day sky.
     float ambient=centre.a>.965?.30:clamp(1.-centre.a/.96,0.,1.);
     // Light bounced between pale surfaces fills a corner (Jimenez 2016).
     vec3 albedo=vec3(.36,.32,.27);
     vec3 a=2.0404*albedo-.3324,b=-4.7951*albedo+.6417,c=2.7552*albedo+.6903;
     vec3 filled=max(vec3(open),((open*a+b)*open+c)*open);
     rgb*=1.-ambient*(1.-filled)-.22*(1.-ambient)*pow(1.-open,2.);
    }
    // Resolve fine detail at native pixel pitch. Limit enhancement in
    // bright edges and smooth sparse glints smaller than one pixel.
    vec3 n=textureLod(tScene,uv+vec2(0.,pixel.y),0.).rgb;
    vec3 s=textureLod(tScene,uv-vec2(0.,pixel.y),0.).rgb;
    vec3 w=textureLod(tScene,uv-vec2(pixel.x,0.),0.).rgb;
    vec3 e=textureLod(tScene,uv+vec2(pixel.x,0.),0.).rgb;
    vec3 high=max(max(n,s),max(e,w)),low=min(min(n,s),min(e,w));
    vec3 blur=.25*(n+s+w+e);
    float contrast=dot(high-low,vec3(.2126,.7152,.0722));
    float smoothness=1.-smoothstep(.10,.38,contrast);
    float outlier=dot(abs(centre.rgb-clamp(centre.rgb,low,high)),vec3(.2126,.7152,.0722));
    float stipple=smoothstep(60.,150.,z)*smoothstep(.095,.41,outlier);
    rgb+=clamp(centre.rgb-blur,vec3(-.028),vec3(.028))*.35*smoothness*(1.-smoothstep(65.,220.,z));
    rgb=mix(rgb,blur,.70*stipple);
    rgb=mix(rgb,textureLod(tGlare,uv,0.).rgb,.055);
    gl_FragColor=vec4(max(vec3(0.),rgb),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    // Break up the eight-bit steps of a clear sky.
    gl_FragColor.rgb+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;
   }`})
 const quad=new FullScreenQuad(occlusion)
 const pass=(target:T.WebGLRenderTarget|null,material:T.ShaderMaterial)=>{renderer.setRenderTarget(target);quad.material=material;quad.render(renderer)}
 return {
  paint(scene:T.Scene,cam:T.PerspectiveCamera){
   renderer.getDrawingBufferSize(size)
   const width=size.x,height=size.y
   if(width<2||height<2||width*height>4200000||renderer.getRenderTarget())return renderer.render(scene,cam)
   frame.setSize(width,height)
   for(const t of [raw,soft])t.setSize(Math.ceil(width/2),Math.ceil(height/2))
   halo.forEach((t,i)=>t.setSize(Math.max(2,width>>i+2),Math.max(2,height>>i+2)))
   globals.pixel.value.set(1/width,1/height)
   globals.clipRange.value.set(cam.near,cam.far)
   const m=cam.projectionMatrix.elements
   globals.projection.value.set(1/m[0],1/m[5],m[8],m[9])
   cam.updateMatrixWorld()
   try{
    renderer.setRenderTarget(frame);renderer.render(scene,cam)
    pass(raw,occlusion)
    globals.tShade.value=raw.texture;globals.axis.value.set(1/raw.width,0);pass(soft,denoise)
    globals.tShade.value=soft.texture;globals.axis.value.set(0,1/raw.height);pass(raw,denoise)
    const auto=renderer.autoClear
    for(let i=0;i<halo.length;i++){
     const from=i?halo[i-1]:frame
     globals.source.value=from.texture;globals.step.value.set((i?.5:1)/from.width,(i?.5:1)/from.height);pass(halo[i],i?shrink:gather)
    }
    renderer.autoClear=false
    for(let i=halo.length-1;i>0;i--){globals.source.value=halo[i].texture;globals.step.value.set(1/halo[i].width,1/halo[i].height);pass(halo[i-1],spread)}
    renderer.autoClear=auto
    globals.tGlare.value=halo[0].texture
    globals.tShade.value=raw.texture;pass(null,finish)
   }finally{renderer.setRenderTarget(null)}
  },
  dispose(){frame.dispose();depth.dispose();raw.dispose();soft.dispose();halo.forEach(t=>t.dispose());for(const m of [finish,occlusion,denoise,gather,shrink,spread])m.dispose();quad.dispose()}
 }
}
