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

/** One linear-light negative for the main camera. The sky, glass and
 * translucent parts all receive the same display transform. Reflections
 * are rendered first in scene-linear space and never invoke this pass. */
export function fieldCamera(renderer:T.WebGLRenderer){
 const gl=renderer.getContext()
 if(!gl.getExtension('EXT_color_buffer_float')||matchMedia('(pointer: coarse)').matches)return
 const depth=new T.DepthTexture(1,1,T.UnsignedIntType)
 const frame=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthTexture:depth,samples:Math.min(4,renderer.capabilities.maxSamples)})
 const contacts=new T.WebGLRenderTarget(1,1,{format:T.RedFormat,depthBuffer:false})
 const size=new T.Vector2()
 const globals={
  tDepth:{value:depth},tScene:{value:frame.texture},tContact:{value:contacts.texture},
  projection:{value:new T.Vector4()},clipRange:{value:new T.Vector2()},pixel:{value:new T.Vector2()},
  sunlit:{value:0},goldenHour:{value:0},worldRotation:{value:new T.Matrix3()},eyeY:{value:0},lightRay:{value:new T.Vector3(35,78,-53).normalize()}
 }
 const vertexShader=`varying vec2 uvFrame;
 void main(){uvFrame=uv;gl_Position=vec4(position.xy,0.,1.);}`
 const common=`
 varying vec2 uvFrame;
 uniform sampler2D tDepth,tScene,tContact;
 uniform vec2 clipRange,pixel;
 uniform vec4 projection;
 uniform float sunlit,eyeY,goldenHour;
 uniform mat3 worldRotation;
 uniform vec3 lightRay;
 float distanceZ(vec2 uv){
  // Screen buffers have one level. Explicit LOD avoids implicit gradients
  // inside the depth-dependent sampling loop on ANGLE/D3D11.
  float z=textureLod(tDepth,uv,0.).x;
  return clipRange.x/(1.-z*(1.-clipRange.x/clipRange.y));
 }
 // The contact buffer is half size, so its pixel centres fall on the edge
 // between two depth texels. Without snapping, whole rows read a neighbour's
 // depth and draw thin horizontal bands across open ground.
 vec2 texel(vec2 uv){return (floor(uv/pixel-.25)+.5)*pixel;}
 vec3 unprojectPoint(vec2 uv,float z){return vec3(((2.*uv-1.)+projection.zw)*projection.xy,-1.)*z;}
 `
 const occlusion=new T.ShaderMaterial({uniforms:globals,depthTest:false,depthWrite:false,vertexShader,
  fragmentShader:common+`
   // At a silhouette use whichever neighbouring pixel belongs to our surface.
   vec3 gradientAt(vec2 uv,vec3 p,vec2 axis){
    vec3 a=unprojectPoint(uv+axis,distanceZ(uv+axis))-p;
    vec3 b=p-unprojectPoint(uv-axis,distanceZ(uv-axis));
    return abs(a.z)<abs(b.z)?a:b;
   }
   void main(){
    vec2 uv=texel(uvFrame);float z=distanceZ(uv);
    if(z>85.){gl_FragColor=vec4(0.);return;}
    vec3 p=unprojectPoint(uv,z);
    vec3 n=normalize(cross(gradientAt(uv,p,vec2(pixel.x,0.)),gradientAt(uv,p,vec2(0.,pixel.y))));
    float radius=min(1.54,.25+.045*z);
    vec2 span=min(vec2(.12),radius*.5/(projection.xy*z));
    float angle=6.2831853*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    vec2 dir=vec2(cos(angle),sin(angle));
    float sum=0.;
    for(int i=0;i<18;i++){
     float f=(float(i)+.85)/18.;
     vec2 v=texel(uv+dir*(span*f*f+1.5*pixel));
     vec3 delta=unprojectPoint(v,distanceZ(v))-p;
     float dist=max(.0005,length(delta));
     sum+=max(0.,dot(delta,n)/dist-.078-.0022/dist)*(1.-smoothstep(.18*radius,radius,dist));
     dir=mat2(-.737369,.67549,-.67549,-.737369)*dir;
    }
    gl_FragColor=vec4(min(.72,sum*.154)*(1.-smoothstep(32.,85.,z)));
   }`})
 const finish=new T.ShaderMaterial({uniforms:globals,depthTest:false,depthWrite:false,vertexShader,
  fragmentShader:common+`
   void main(){
    vec2 uv=uvFrame;float z=distanceZ(uv);
    vec3 rgb=texture2D(tScene,uv).rgb;
    float occ=0.,count=0.;
    if(z<85.){
     for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
      vec2 v=uv+vec2(float(i),float(j))*pixel*2.;
      float w=1./(1.+abs(distanceZ(v)-z)/(.013+.006*z));
      occ+=textureLod(tContact,v,0.).r*w;
      count+=w;
     }
     occ/=max(.01,count);
     rgb*=1.-occ*vec3(.93,.91,.87);
    }
    // A thin veil lifted by the sea breeze. Optical distance is the
    // integral through a height-dependent layer, so raising the camera
    // does not add a uniform milky tint to nearby roofs.
    vec3 ray=worldRotation*unprojectPoint(uv,z);
    float metres=length(ray);
    float dz=ray.y/214.;
    float column=exp(-max(.0,eyeY)/214.)*(abs(dz)<.009?1.-.5*dz:(1.-exp(-clamp(dz,-2.,20.)))/dz);
    // The telephoto views keep more local contrast through haze.
    float tele=smoothstep(2.8,8.6,1./projection.y);
    float optical=max(.0,metres-32.)*column*mix(.00035,.000151,sunlit)*(1.-.63*tele);
    float airWeight=(1.-exp(-optical))*(1.-smoothstep(2750.,5310.,z));
    vec3 unitRay=normalize(ray);
    float forward=pow(max(.0,dot(unitRay,lightRay)),5.);
    vec3 scattering=mix(vec3(.384,.407,.435),vec3(.385,.494,.654),sunlit);
    scattering+=sunlit*forward*vec3(.17,.15,.105);
    scattering=mix(scattering,vec3(.37,.275,.251)+forward*vec3(.61,.209,.035),goldenHour);


    // Resolve fine detail at native pixel pitch. Limit enhancement in
    // bright edges and smooth sparse glints smaller than one pixel.
    vec3 n=texture2D(tScene,uv+vec2(0.,pixel.y)).rgb;
    vec3 s=texture2D(tScene,uv-vec2(0.,pixel.y)).rgb;
    vec3 w=texture2D(tScene,uv-vec2(pixel.x,0.)).rgb;
    vec3 e=texture2D(tScene,uv+vec2(pixel.x,0.)).rgb;
    vec3 mid=texture2D(tScene,uv).rgb;
    vec3 high=max(max(n,s),max(e,w)),low=min(min(n,s),min(e,w));
    vec3 blur=.25*(n+s+w+e);
    float contrast=dot(high-low,vec3(.2126,.7152,.0722));
    float smoothness=1.-smoothstep(.10,.38,contrast);
    vec3 deviation=mid-blur;
    float outlier=dot(abs(mid-clamp(mid,low,high)),vec3(.2126,.7152,.0722));
    float stipple=smoothstep(60.,150.,z)*smoothstep(.095,.41,outlier);
    rgb+=clamp(deviation,vec3(-.028),vec3(.028))*.35*smoothness*(1.-smoothstep(65.,220.,z));
    rgb=mix(rgb,blur,.70*stipple);
    rgb=mix(rgb,scattering,min(.34,airWeight));
    // Daylight film response with an open shoulder in cloud highlights.
    float y=dot(rgb,vec3(.2126,.7152,.0722));
    // Keep the photographed blue sky through the AgX shoulder. Fade
    // smoothly through the far haze rather than keying on a hard sky mask.
    float sky=smoothstep(2200.,5900.,z);
    float chroma=mix(1.005,1.061,sunlit)+sky*sunlit*.28-.12*sky*goldenHour;
    rgb=mix(vec3(y),rgb,chroma);
    rgb*=mix(vec3(.971,1.,1.046),vec3(1.034,1.,.993),sunlit);
    rgb*=1.-.10*dot(uv-.5,uv-.5);
    gl_FragColor=vec4(max(vec3(0.),rgb),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb=clamp((gl_FragColor.rgb-.46)*1.205+.46,0.,1.);
   }`})
 const quad=new FullScreenQuad(occlusion)
 return {
  paint(scene:T.Scene,cam:T.PerspectiveCamera,day:boolean,sunset=false){
   renderer.getDrawingBufferSize(size)
   const width=size.x,height=size.y
   if(width<2||height<2||width*height>4200000||renderer.getRenderTarget())return renderer.render(scene,cam)
   frame.setSize(width,height)
   contacts.setSize(Math.ceil(width/2),Math.ceil(height/2))
   globals.pixel.value.set(1/width,1/height)
   globals.clipRange.value.set(cam.near,cam.far)
   const m=cam.projectionMatrix.elements
   globals.projection.value.set(1/m[0],1/m[5],m[8],m[9])
   globals.sunlit.value=day?1:0
   globals.goldenHour.value=sunset?1:0
   if(sunset)globals.lightRay.value.set(78.65,6.67,-61.73).normalize()
   else globals.lightRay.value.set(35,78,-53).normalize()
   cam.updateMatrixWorld()
   globals.worldRotation.value.setFromMatrix4(cam.matrixWorld)
   globals.eyeY.value=cam.position.y
   const tone=renderer.toneMapping,exposure=renderer.toneMappingExposure
   try{
    renderer.setRenderTarget(frame);renderer.render(scene,cam)
    renderer.setRenderTarget(contacts);quad.material=occlusion;quad.render(renderer)
    renderer.setRenderTarget(null)
    renderer.toneMapping=T.AgXToneMapping;renderer.toneMappingExposure=sunset?1.09:day?1.17:.96
    quad.material=finish;quad.render(renderer)
   }finally{
    renderer.setRenderTarget(null)
    renderer.toneMapping=tone;renderer.toneMappingExposure=exposure
   }
  },
  dispose(){frame.dispose();contacts.dispose();finish.dispose();occlusion.dispose();quad.dispose()}
 }
}
