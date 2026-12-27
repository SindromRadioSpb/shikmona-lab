import * as T from 'three'

/** Z-up PMREM room for metallic finishes. Set scene.environment to the
 * returned target's texture (intensity ~0.78), then dispose the target
 * with the scene. No room geometry appears in the lesson camera. */
export function labLighting(renderer:T.WebGLRenderer,cmm=false){
 const env=new T.PMREMGenerator(renderer),room=new T.Scene()
 const panel=new T.BoxGeometry(),materials:T.Material[]=[]
 function light(x:number,y:number,z:number,w:number,d:number,h:number,v:number,tint=0xffffff){
  const m=new T.MeshBasicMaterial({color:new T.Color(tint).multiplyScalar(v),toneMapped:false})
  const ob=new T.Mesh(panel,m)
  ob.position.set(x,y,z);ob.scale.set(w,d,h)
  room.add(ob);materials.push(m)
 }
 room.background=new T.Color(.13,.15,.18)
 light(0,0,-5,30,30,.1,.31,0xe0e4e6)
 light(0,0,6,20,20,.1,.89)
 light(0,8,1,20,.1,8,.72,0xe4e9f1)
 light(-8,0,1,.1,16,8,.8)
 light(8,0,1,.1,16,8,.4,0xe4e9f1)
 if(cmm){
  // A bank of windows opposite the stainless shaft, two rows of ceiling
  // diffusers, then the silhouettes of benches below the window sill.
  for(const x of [-5.2,2.9])for(const y of [-3.8,.4,4.6])
   light(x,y,5.86,1.7,3.74,.12,x<0?9:4.6,0xfff6ed)
  light(0,-7.2,.85,16,.1,7.6,.32,0xe3e8f0)
  for(let i=0;i<7;i++){
   const x=-6.8+i*1.6
   light(x,-7,1.25,1.48,.07,3.4,i===4?5:11,0xe6f4ff)
   light(x,-7,3.6,1.48,.07,.94,4.3,0xe1eeff)
   light(x,-6.8,1.2,.043,.04,3.52,.12)
  }
  for(const z of [.4,2.67])light(-2,-6.7,z,11.2,.1,.057,.015)
  light(-2,-6.7,-.65,11.2,.11,.14,1.9)
  light(-.3,-5.1,-1.56,9,.2,1.28,.055)
  for(const x of [-3.6,-2.5,2.7,3.3,4.4])light(x,-4.9,-1.42,.17,.14,2.1,1.47)
  light(5,-4,.45,1.1,.28,6,.028)
  light(-7.7,-.6,.8,.1,3.7,5.1,4,0xffebd6)
  light(-7.6,-1.7,1,.1,.24,5.8,.027)
  light(7.7,0,.3,.1,5.8,6.7,.044)
  for(const y of [-2.88,-2.25,2.3])light(7.5,y,.6,.1,y===2.3?1.28:.32,5.3,11)
  // The bright edge of the bench below each window is reflected in the
  // steel tube when the operator is looking down on it.
  light(6.72,-2.36,-2.91,.13,.73,1.72,5.8,0xe5f1ff)
  light(-5.87,-3.23,-3.16,.1,1.66,1.16,3.35,0xfff4df)
  light(-2,7.6,2,3.7,.1,4.3,3.3,0xfff3db)
  light(4.6,7.4,1.3,.47,.1,5,10)
  light(0,3,-3.2,10,1.4,.04,1.3)
  light(-3,-2,-2.95,1,3,.07,3.8)
 }else{
  for(const x of [-4.4,1.2,5.5])for(const y of [-3.6,3.6])light(x,y,5.8,2.6,4.4,.12,5.8)
  for(const x of [-5,-2.9,-.8])light(x,-7,1.05,1.9,.1,5,8.5,0xeaf6ff)
  for(const x of [-4,-1.87,.27])light(x,-6.65,0,.14,.14,7,.015)
  for(const x of [-5,.7])light(x,-5,-2.5,.33,.18,4,2.8)
  for(const x of [-2.8,1.7])light(x,-3.6,-3.8,.48,.09,2.28,3.4)
  light(5.1,-7,1.4,.65,.12,6.5,10)
  light(-7.7,.1,1,.1,4.5,6,5,0xfff6ed)
  light(7.7,-1.5,1,.1,1.3,5,8)
  light(7.7,1.6,1,.1,.32,5,10)
  light(4,7.7,.8,2,.1,4,6)
 }
 for(const x of [-6.5,-3,2.25,6.3])light(x,6.8,0,.46,.5,5,.045)
 light(0,6.5,-1.5,16,.4,2.4,.068)
 const pm=env.fromScene(room,cmm ? .001 : .006)
 panel.dispose();materials.forEach(m=>m.dispose());env.dispose()
 return pm
}

const size=512
function random(seed:number){
 return ()=>{seed=seed*48271%2147483647;return seed/2147483647}
}
function texture(data:Uint8Array){
 const t=new T.DataTexture(data,size,size)
 t.wrapS=t.wrapT=T.RepeatWrapping
 t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter
 t.generateMipmaps=true;t.anisotropy=4
 t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true
 return t
}

// Wrapped value noise. The grid spacing is independent along the grinding
// direction so the scratches taper out instead of crossing the entire plate.
function grain(noise:()=>number,w:number,h:number){
 const field=Float32Array.from({length:w*h},()=>noise()-.5)
 return (x:number,y:number)=>{
  const u=x*w/size,v=y*h/size
  const i=Math.floor(u),j=Math.floor(v)
  const a=j*w,b=(j+1)%h*w,k=(i+1)%w
  const s=u-i,t=v-j
  return (field[a+i]*(1-s)+field[a+k]*s)*(1-t)+(field[b+i]*(1-s)+field[b+k]*s)*t
 }
}
/** Seamless sRGB map. Use ~100 × 12 mm per tile on brushed metal
 * (metalness 0.76, roughness 0.34). Dispose separately from the material. */
export function brushed(){
 const noise=random(16),data=new Uint8Array(size*size*4)
 const stroke=grain(noise,8,size),fine=grain(noise,76,size),cloud=grain(noise,7,14),pass=grain(noise,4,64)
 for(let y=0;y<size;y++){
  const cut=noise()*8,groove=noise()<.04?-43:0
  for(let x=0;x<size;x++){
   const mark=stroke(x,y)
   const b=Math.min(250,203+cut+mark*44+fine(x,y)*23+cloud(x,y)*16+
    pass(x,y)*20+noise()*17+groove*(mark+.51))
   const i=4*(y*size+x)
   data[i]=b;data[i+1]=b+2;data[i+2]=b+5;data[i+3]=255
  }
 }
 return texture(data)
}
// One irregular mineral per cell. Coordinates wrap over the seam. At 512 px
// the smaller fragments are broken up further by the per-texel chip noise.
function minerals(noise:()=>number,count:number){
 const cells=Float32Array.from({length:count*count*3},noise)
 return (x:number,y:number)=>{
  const u=x*count/size,v=y*count/size
  const i=Math.floor(u),j=Math.floor(v)
  let d=5,value=0
  for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
   const k=3*((b+count)%count*count+(a+count)%count)
   const s=u-a-cells[k],t=v-b-cells[k+1],dist=s*s+t*t
   if(dist<d){d=dist;value=cells[k+2]}
  }
  return value
 }
}
/** Seamless sRGB map. Use ~69 × 69 mm per tile on stone (metalness 0.09,
 * roughness 0.42). Dispose separately from the material. */
export function granite(){
 const noise=random(57),data=new Uint8Array(size*size*4)
 const cloud=grain(noise,15,13),crystal=minerals(noise,90),chips=grain(noise,293,256)
 const vein=grain(noise,78,82)
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const chip=chips(x,y),p=noise(),v=vein(x,y)
  const grain=crystal(x+chip*2.4,y+v*3.2)
  const fleck=Math.max(0,grain+chip*.31+p*.17-.8)
  const b=Math.max(8,24+cloud(x,y)*23+chip*30+grain*21+v*21+p*p*25+fleck*130)
  const i=4*(y*size+x)
  data[i]=b+v*8;data[i+1]=b+2;data[i+2]=b+5-grain*5-v*10;data[i+3]=255
 }
 return texture(data)
}

/** Set UVs in mm per tile on an unscaled, Z-up RoundedBoxGeometry so the
 * grain size stays consistent over the top and the shallow vertical faces. */
export function mapBox(geometry:T.BufferGeometry,width:number,height:number){
 const pos=geometry.getAttribute('position'),uv=geometry.getAttribute('uv')
 for(const group of geometry.groups){
  const face=group.materialIndex!
  for(let i=group.start;i<group.start+group.count;i++){
   const u=face<2?pos.getY(i):pos.getX(i)
   const v=face<4?pos.getZ(i):pos.getY(i)
   uv.setXY(i,u/width,v/height)
  }
 }
}

// All materials keep Three's PMREM reflections, light and shadow pass.
// Pass positions in mm so occlusion follows the moving tip at every zoom.
function finish(m:T.MeshStandardMaterial,code:string,tip?:T.Vector3,relief=''){
 m.onBeforeCompile=shader=>{
  if(tip)shader.uniforms.tip={value:tip}
  const varying='varying vec3 benchPos; varying vec3 stemAxis;\n'
  shader.vertexShader=varying+shader.vertexShader.replace(
   '#include <begin_vertex>',`#include <begin_vertex>
    vec4 localPoint=vec4(position,1.);
    #ifdef USE_INSTANCING
     localPoint=instanceMatrix*localPoint;
    #endif
    benchPos=(modelMatrix*localPoint).xyz;
    stemAxis=normalize(modelMatrix[2].xyz);`)
  shader.fragmentShader=varying+'uniform vec3 tip;\n'+shader.fragmentShader
   .replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec3 eye=isOrthographic?vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]):normalize(cameraPosition-benchPos);
    ${relief}`)
   .replace('#include <opaque_fragment>',`
    ${code}
    #include <opaque_fragment>`)
 }
 m.customProgramCacheKey=()=>code+relief
 return m
}

/** Soft local occlusion at the column seats, moving slide and quill. This
 * also affects ambient light that is absent from the direct shadow map. */
export function housing(color:number,metalness:number,roughness:number,tip:T.Vector3){
 return finish(new T.MeshStandardMaterial({color,metalness,roughness}),`
  vec3 p=benchPos;
  float base=13.+13.*step(0.,p.x);
  float rail=abs(abs(p.x)-84.);
  float foot=length(max(vec2(rail-10.,abs(p.y-tip.y-3.)-22.),vec2(0.)));
  float ao=.62*exp(-foot*.21)*smoothstep(1.,5.,base-p.z);
  float support=(1.-smoothstep(10.,16.,rail))*(1.-smoothstep(13.,19.,abs(p.y-tip.y-12.)));
  ao+=support*(.49*exp(-abs(p.z-base)*.22)+.30*exp(-abs(p.z-103.)*.25));
  vec2 head=abs(p.xy-tip.xy);
  float collar=length(max(head-vec2(11.,12.),vec2(0.)));
  ao+=.38*exp(-collar*.5-abs(abs(p.z-113.)-17.)*.24);
  ao+=.28*exp(-collar*.43-abs(p.z-tip.z-32.)*.56);
  ao+=.34*exp(-abs(p.z+15.)*.61);
  ao+=.27*exp(-abs(p.z)*.47)*smoothstep(7.,10.,rail);
  float shade=1.-min(.82,ao);
  float height=smoothstep(8.,133.,p.z);
  vec3 tint=mix(vec3(.70,.75,.81),vec3(1.07,1.04,1.),height);
  vec3 n=normalize((vec4(normal,0.)*viewMatrix).xyz);
  vec3 r=reflect(-eye,n);
  float strip=exp(-pow2((p.y+.22*p.z-58.*r.y+27.)/23.));
  float face=exp(-pow2((p.x+.38*p.z-52.*r.x-38.)/35.));
  float gloss=mix(.16,.48,metalness)*(.09+.91*smoothstep(.03,.46,diffuseColor.g));
  outgoingLight=(outgoingLight*tint+gloss*(strip*abs(n.x)+.51*face*abs(n.y)))*shade;
 `,tip)
}

/** The face mill marks on the thin sides are horizontal and narrower
 * than the grinding passes on the upper face. */
export function sideWall(map:T.Texture){
 return finish(new T.MeshStandardMaterial({map,color:0xb7c2c8,metalness:.83,roughness:.30}),`
  float strip=(benchPos.x+.27*benchPos.y+9.-eye.x*79.)/15.;
  float side=(benchPos.y+24.+eye.y*40.)/13.;
  outgoingLight*=.81+.86*exp(-strip*strip)+.39*exp(-side*side);
  outgoingLight*=1.-.46*exp(-benchPos.z*.64);
 `)
}

/** Specific to the planes CMM bed, including the 14 holes and rail shadows. */
export function stone(map:T.Texture,tip:T.Vector3){
 return finish(new T.MeshStandardMaterial({map,metalness:.06,roughness:.36}),`
  // Cut the top skin at the threaded inserts. The counterbore and inner
  // thread have their own geometry below this surface.
  vec2 bore=vec2(benchPos.x-19.*clamp(round(benchPos.x/19.),-3.,3.),abs(benchPos.y)-60.);
  if(benchPos.z>-.1 && dot(bore,bore)<4.25)discard;
  // Light falls off under the plate and along the base of each rail.
  vec2 edge=max(abs(benchPos.xy)-vec2(50.,30.),vec2(0.));
  float cover=length(edge);
  float rail=max(0.,abs(abs(benchPos.x)-84.)-10.-step(0.,benchPos.x)*2.);
  float ao=.65*exp(-cover*.14)+.3*exp(-cover*1.45)+.58*exp(-rail*.23);
  float nearFoot=length((abs(benchPos.xy-vec2(0.,tip.y+4.))-vec2(84.,0.))/vec2(23.,40.));
  ao+=.28*exp(-nearFoot*nearFoot)+.24*exp(-abs(length(bore)-2.)*2.4);
  float top=smoothstep(-1.15,0.,benchPos.z);
  // The wall light moves on the polished face, while the coarser side
  // faces stay matte. The part obscures the strip just below its front.
  vec2 reflected=eye.xy/max(.18,eye.z);
  vec2 pane=(benchPos.xy-reflected*72.+vec2(66.,-95.))/vec2(24.,63.);
  vec2 sill=(benchPos.xy-reflected*61.+vec2(-20.,-127.))/vec2(18.,46.);
  float glint=(.068+.19*(1.-eye.z))*exp(-dot(pane,pane))+.085*exp(-dot(sill,sill));
  vec2 part=abs(benchPos.xy-4.*reflected)-vec2(50.,30.);
  float mirror=(1.-smoothstep(-2.,5.,max(part.x,part.y)))*smoothstep(0.,3.,cover);
  outgoingLight*=.65+.21*top;
  outgoingLight+=top*(glint+.049*mirror)*vec3(.85,.94,1.);
  outgoingLight*=1.-top*min(ao,.92);
 `,tip,`
  float mineral=sampledDiffuseColor.g-.034;
  roughnessFactor=clamp(roughnessFactor+min(.14,-.09*benchPos.z)-min(.09,mineral*1.3),.24,.64);
  normal=normalize(normal+mat3(viewMatrix)*vec3(mineral*.13,-mineral*.25,0.));
 `)
}

/** Specific to the planes lesson. Update tip in place with the lower pole
 * of the Ø2 ball in world mm before rendering. */
export function plate(map:T.Texture,tip:T.Vector3){
 return finish(new T.MeshStandardMaterial({map,color:0xdce1e5,metalness:.82,roughness:.315}),`
  // Project the broad window and its mullion onto the ground surface.
  vec2 delta=benchPos.xy-tip.xy;
  float gap=max(0.,tip.z-benchPos.z);
  vec3 nw=normalize((vec4(normal,0.)*viewMatrix).xyz);
  vec3 ray=reflect(-eye,nw);
  float stripe=benchPos.x-.42*benchPos.y+68.*ray.x;
  float window=exp(-pow2((stripe+46.)/19.));
  outgoingLight*=.74+.79*window+.36*exp(-pow2((stripe-11.)/12.));
  vec2 head=delta-eye.xy*(14.+gap);
  vec2 shadow=delta-vec2(7.,5.);
  outgoingLight*=1.-.24*exp(-dot(head,head)/135.)-.19*exp(-dot(shadow,shadow)/214.);
  // Short penumbra of the shaft cast by the window. Keep the hard
  // contact and the wider area shadow distinct through the lift.
  vec2 key=normalize(vec2(145.,175.));
  float z=dot(delta,key)-.86*gap;
  float width=.57+.37*max(0.,z)+.26*gap;
  float penumbra=exp(-pow2(dot(delta,vec2(-key.y,key.x))/width));
  outgoingLight*=1.-penumbra*.64*smoothstep(-.46,1.,z)*exp(-.35*max(0.,z)-.46*gap);
  // Distinctive, elongated area-light reflections at a grazing angle.
  float wash=exp(-pow2((benchPos.x+.58*benchPos.y+11.*ray.x+1.)/3.5));
  float glancing=1.-smoothstep(.22,.59,eye.z);
  outgoingLight*=mix(vec3(1.),vec3(.54,.60,.65)+wash*vec3(.69,.67,.64),glancing);
  // Distance from the mirror ray to the ruby centre. The reflected
  // footprint widens with path length and breaks up across grinding marks.
  vec3 centre=vec3(-delta,1.+gap);
  float along=max(.0,dot(ray,centre));
  float miss=length(centre-along*ray);
  float spread=.058+.15*along;
  float rubyMask=(1.-smoothstep(.83-spread,1.01+spread,miss))/(1.+.19*along*along);
  float lowerLimb=smoothstep(.04,.8,centre.z-along*ray.z);
  vec3 reflection=mix(vec3(.105,.001,.018),vec3(1.42,.003,.14),lowerLimb);
  outgoingLight=mix(outgoingLight,reflection,.96*rubyMask);
  // Projected solid angle of the ball (R = 1). The last few tenths of
  // a millimetre pick up light emerging from the lower, red crescent.
  float ao=centre.z*pow(dot(centre,centre),-1.5);
  outgoingLight*=1.-.96*ao;
  vec2 caustic=delta-.19*key;
  outgoingLight+=vec3(.41,.001,.035)*exp(-14.*(gap+dot(caustic,caustic)));
 `,tip,`
  // The fine cut crosses only the shading normal. Geometry and actual
  // measurement heights stay in millimetres. LOD bias approximates the
  // shallow focal plane on the close-up, without a second render target.
  vec2 uv=benchPos.xy;
  float closeUp=1.-smoothstep(.025,.14,length(fwidth(uv)));
  float focus=abs(dot(benchPos-tip,eye));
  float blur=.88*closeUp*smoothstep(.1,5.,focus);
  float line=texture2D(map,uv*vec2(.096,.46),4.*blur).g-.66;
  float fine=texture2D(map,uv*vec2(.61,-1.94),4.*blur).g-.66;
  float dust=texture2D(map,uv*vec2(.30,.068)+.39,4.*blur).g-.66;
  float grit=texture2D(map,uv.yx*vec2(.29,.27),4.*blur).g-.66;
  float groove=line+.73*fine+.51*dust+.38*grit;
  diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*.66,blur);
  diffuseColor.rgb*=1.+.61*groove;
  roughnessFactor=clamp(roughnessFactor-.20*groove+.07*blur,.2,.53);
  normal=normalize(normal+mat3(viewMatrix)*vec3(.11*(dust-grit),.246*groove,0.));
 `)
}

/** Polished steel shaft. Local +Z points towards the probe body. Supply
 * the opposite pole of the ball in world mm (centre minus 1 mm along +Z). */
export function shank(tip:T.Vector3,map:T.Texture|null=null){
 return finish(new T.MeshStandardMaterial({map,color:0xb9b7b2,metalness:.91,roughness:.16}),`
  float contact=exp(-max(0.,h-1.714)*4.2);
  outgoingLight*=1.-.62*exp(-abs(15.-h)*2.5);
  outgoingLight*=mix(vec3(1.),vec3(.58,.10,.14),contact);
 `,tip,`
  vec3 local=benchPos-tip;
  vec3 axis=normalize(stemAxis);
  float h=dot(local,axis);
  #ifdef USE_MAP
  vec3 across=normalize(cross(abs(axis.y)<.95?vec3(0.,1.,0.):vec3(1.,0.,0.),axis));
  vec2 uv=vec2(dot(local,across+cross(axis,across)),h);
  float grain=texture2D(map,uv*vec2(.75,.49)).g-.66;
  float fine=texture2D(map,uv.yx*vec2(.19,.85)).g-.66;
  diffuseColor.rgb=diffuse*(.87+grain*.44+fine*.29);
  roughnessFactor=clamp(roughnessFactor+.16*grain+.1*fine,.10,.23);
  normal=normalize(normal+mat3(viewMatrix)*(across*(fine*.054)+axis*(grain*.14)));
  #endif
 `)
}

/** Ruby for a camera and an environment map. The shank points
 * along the ball mesh's local +Z axis. Rotating its parent also rotates the
 * shaded core. The returned material owns no textures. */
export function ruby(){
 // Trace the chord through a sphere once instead of using a screen-space
 // transmission buffer for a single 2 mm ball. The steel socket shades its
 // core. Absorption and internal scattering are artistic approximations.
 const m=new T.MeshPhysicalMaterial({color:0x56000d,roughness:.052,ior:1.76})
 return finish(m,`
  vec3 n=normalize(vec3(vec4(normal,0.)*viewMatrix));
  vec3 inside=refract(-eye,n,1./1.76);
  float path=-2.*dot(inside,n);
  vec3 exitN=normalize(n+path*inside);
  vec3 through=refract(inside,-exitN,1.76);
  vec3 bounce=reflect(inside,exitN);
  vec3 exit2=normalize(exitN+path*bounce);
  vec3 ray=refract(bounce,-exit2,1.76);
  float light=.29,secondary=.23;
  #ifdef ENVMAP_TYPE_PMREM
    light+=min(7.,textureLod(envMap,envMapRotation*through,1.35).g);
    secondary+=textureLod(envMap,envMapRotation*ray,1.15).g;
  #endif
  float core=smoothstep(.16,.66,dot(exitN+.35*eye,stemAxis));
  float edge=1.-max(0.,dot(eye,n));
  float lower=smoothstep(.29,.95,dot(-n+.5*eye,stemAxis));
  float rim=exp(-pow2((edge-.64)/.073));
  // The first internal reflection reverses the image of the room. Light
  // striking the steel seat on that return path is largely intercepted.
  float seat=smoothstep(.47,.74,dot(exit2,stemAxis));
  vec3 glow=vec3(1.83,.005,.26)*exp(-path*vec3(1.21,2.,1.62));
  glow*=(light*(1.-.94*core)+secondary*(1.-.91*seat)*(.37+.41*edge));
  glow*=.21+1.64*lower+.67*edge;
  float centre=length(cross(n-.22*stemAxis,eye));
  glow*=.22+.78*smoothstep(.22,.49,centre);
  glow+=vec3(.83,.005,.18)*rim*(.22+lower);
  glow*=1.-.85*smoothstep(.65,.93,edge);
  outgoingLight=totalSpecular*1.19+.05*totalDiffuse+glow;
 `)
}
