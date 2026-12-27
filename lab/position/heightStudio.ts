import * as T from 'three'

// All distances are in the original viewer's millimetres. For a cylindrical
// part the local XY pair has unit radius, even when its axis is horizontal.
export type GaugeParts={plug:T.Mesh,plugFace:T.Mesh,beam:T.Mesh,tip:T.Mesh,slide:T.Group,wheel:T.Mesh,keys:T.Mesh[]}
export type Paints=Record<'red'|'inox'|'granite'|'alloy'|'blue'|'night'|'enamel'|'black'|'brass',T.Material>

export function shopMaterials(room:T.Texture,grain:T.Texture,ball:T.Vector3,parts:GaugeParts,paint:Paints){
 const slide=new T.Vector3(),shoe=new T.Vector3()
 function finish(color:number,metalness:number,roughness:number,code:string){
  const m=new T.MeshStandardMaterial({color,metalness,roughness,envMap:room,envMapIntensity:.77})
  m.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,{slideMM:{value:slide},shoeMM:{value:shoe},ballMM:{value:ball},grind:{value:grain}})
   const varying='varying vec3 mm; varying vec3 localMM;\n'
   shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    mm=(modelMatrix*vec4(position,1.)).xyz;
    localMM=position;`)
   shader.fragmentShader=varying+'uniform vec3 slideMM,shoeMM,ballMM; uniform sampler2D grind;\n'+shader.fragmentShader
    .replace('#include <opaque_fragment>',`
     vec3 Nw=normalize((vec4(normal,0.)*viewMatrix).xyz);
     vec3 eye=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
     vec3 refl=reflect(-eye,Nw);
     vec3 toSlide=mm-slideMM;
     ${code}
     #include <opaque_fragment>`)
  }
  m.customProgramCacheKey=()=>code
  return m
 }

 // The circular end is finely turned. The two opposing lobes rotate with
 // the eye. Fade the fine feed marks before they reach the Nyquist limit.
 const end=finish(0x9ba4b0,.84,.32,`
  vec2 u=localMM.xy;
  float r=length(u);
  vec2 dir=u/max(r,.001);
  float phase=r*212.;
  float feed=cos(phase)*exp(-.36*fwidth(phase));
  vec2 halfL=normalize(eye.xz+vec2(-.8,.45));
  float alignment=dot(dir,halfL);
  float sheen=pow(abs(alignment),9.);
  float brushed=texture2D(grind,u*.67).r-.66;
  vec3 face=vec3(.32,.345,.38)*(.69+.35*alignment+.15*u.y+.52*brushed+.19*feed);
  outgoingLight=face+.29*outgoingLight+sheen*vec3(.58,.57,.56);
  outgoingLight*=1.-.44*smoothstep(.88,1.,r);
 `)
 const plug=finish(0xb4bdc7,.95,.14,`
  float y=localMM.z*28.;
  float cut=texture2D(grind,vec2(localMM.x-localMM.y,y)*vec2(.17,.22)).g-.66;
  float slot=exp(-pow2((refl.z-.44)/.18));
  float floorBounce=smoothstep(-.64,-.18,refl.z);
  outgoingLight=(outgoingLight*.72+.55*slot)*(.42+.58*floorBounce)*(.98+cut*.67);
  float shoeGap=length(max(abs(mm-shoeMM)-vec3(2.5,1.25,.65),vec3(0.)));
  outgoingLight*=1.-.86*exp(-shoeGap*.9);
  outgoingLight*=1.-.61*exp(-abs(mm.y)*.55)-.32*exp(-abs(mm.z)*.65);
 `)
 const knob=finish(0xb1b7be,.92,.22,`
  float angle=atan(localMM.y,localMM.x+.00001);
  float rib=cos(angle*36.)*exp(-.12*fwidth(angle*36.));
  float grip=1.-smoothstep(.32,.41,abs(localMM.z));
  outgoingLight*=mix(.96,.59+.54*rib,grip);
  outgoingLight*=1.-.81*exp(-pow2((abs(localMM.z)-.39)/.035));
 `)
 const blade=finish(0xb0bac3,.87,.21,`
  float z=localMM.z;
  float lamp=exp(-pow2((mm.x+38.*refl.x+3.)/10.));
  float grain=texture2D(grind,vec2(mm.x/32.,z*.24)).r-.66;
  outgoingLight=(.54*outgoingLight+.63*lamp+.31*smoothstep(-1.5,1.3,z))*(1.+grain);
  outgoingLight*=1.-.78*exp(-abs(mm.x-37.5)*.56);
  outgoingLight*=1.-.39*exp(-length(mm-shoeMM)*.45);
 `)
 parts.plug.material=plug
 parts.plugFace.material=end
 parts.wheel.material=knob
 parts.beam.material=blade
 // Original key colours, with a moulded outer lip and a shallow dish.
 const keyCap=`
  vec2 u=localMM.xy;
  float r=length(u);
  float lip=exp(-pow2((r-.78)/.16));
  float spot=exp(-pow2(length(u-vec2(-.3,.48))/.39));
  outgoingLight*=.79+.25*u.y-.52*smoothstep(.75,1.,r);
  outgoingLight+=vec3(.63,.68,.72)*(.31*spot+lip*(.17+.15*u.y));
 `
 const grey=finish(0xe0e5e7,.1,.39,keyCap)
 const caps=[finish(0x27d09d,.09,.39,keyCap),grey,grey,finish(0xef7119,.1,.39,keyCap)]
 parts.keys.forEach((key,i)=>{key.material=caps[i]})

 // Glancing reflection on the column and the quill, cut by the sliding
 // carriage. The probe stem picks up the ruby and the dark bore below it.
 const column=finish(0xc7cdd3,.91,.155,`
  vec2 uv=vec2(localMM.z,localMM.x+localMM.y);
  float grindLine=texture2D(grind,uv/vec2(59.,6.)).r-.66;
  float pane=exp(-pow2((uv.y+3.+5.*refl.x+.024*uv.x)/1.7));
  float slideShade=exp(-max(0.,abs(toSlide.z-2.)-10.)*.42);
  float post=1.-smoothstep(4.,10.,length(toSlide.xy));
  vec3 d=mm-ballMM;
  float quill=1.-smoothstep(4.,9.,length(d.xy));
  float throat=exp(-max(0.,abs(mm.z-99.)-16.)*.26);
  outgoingLight=(.8*outgoingLight+.46*pane)*(.91+grindLine);
  outgoingLight*=1.-max(.73*slideShade*post,.68*throat*quill);
  outgoingLight*=1.-.7*exp(-abs(mm.z-10.)*.75)*post;
  if(quill>.9 && d.z<18.){
   float strip=exp(-pow2((refl.x+.67)/.23));
   float window=exp(-pow2((refl.x-.11)/.26));
   float reflected=exp(-max(.0,d.z-.72)*3.);
   float socket=exp(-pow2((d.z-13.35)/.065))+.83*exp(-pow2((d.z-16.99)/.18));
   outgoingLight=(.62*outgoingLight+1.29*strip+.64*window)*mix(vec3(1.),vec3(.57,.014,.068),reflected);
   outgoingLight*=1.-.75*socket;
   outgoingLight*=1.-.61*exp(-abs(d.z-11.)*2.);
   outgoingLight*=.48+.52*smoothstep(-3.,2.,mm.z);
  }
 `)
 const collar=finish(0x919aa4,.8,.29,`
  float post=length(max(abs(toSlide.xy-vec2(0.,2.))-vec2(4.5,3.5),vec2(0.)));
  float rail=abs(abs(mm.x)-74.);
  outgoingLight*=1.-.68*exp(-post*.43)-.59*exp(-abs(rail-3.)*.42);
  outgoingLight*=.79+.48*exp(-pow2((mm.y+.32*mm.x+53.*refl.y-46.)/18.));
 `)
 const shell=`
  float isGauge=step(1000.,ballMM.z);
  float cap=exp(-pow2((mm.x+.27*mm.z+69.*refl.x-42.)/16.));
  float side=exp(-pow2((mm.y+.09*mm.z+54.*refl.y+11.)/19.));
  float high=smoothstep(1.,70.,mm.z);
  vec3 tint=mix(vec3(.59,.67,.76),vec3(1.12,1.08,1.04),high);
  float nearBase=exp(-abs(mm.z)*.62);
  float quill=length(max(abs(mm.xy-ballMM.xy)-vec2(12.,10.),vec2(0.)));
  float head=exp(-quill*.25)*exp(-abs(mm.z-99.)*.09);
  float foot=exp(-abs(abs(mm.x)-74.)*.08)*(1.-isGauge);
  float joint=foot*(exp(-abs(mm.z-6.)*.27)+exp(-abs(mm.z-85.)*.3));
  float shade=1.-.45*nearBase-.46*joint-.42*head;
  float gleam=.08*cap*abs(Nw.y)+.12*side*abs(Nw.x);
  float textureGrain=texture2D(grind,vec2(mm.z,mm.x+mm.y)*.036).r-.66;
  // Environment and paint falloff across the bridge uprights.
  float column=exp(-abs(abs(mm.x)-74.)*.045);
  shade*=1.-(1.-isGauge)*column*(.27*exp(-abs(mm.z-6.)*.11)+.26*exp(-abs(mm.z-85.)*.12));
  shade*=1.+.18*textureGrain;
  outgoingLight=(outgoingLight*tint+gleam*vec3(.76,.87,1.))*shade;
 `
 const panel=finish(0x1957a1,.36,.24,shell+`
  // Recesses in the moulded front panel follow the four physical buttons.
  float face=isGauge*(1.-smoothstep(.03,.14,abs(toSlide.y+9.)));
  // Satin insert in the blue frame. Leave the LCD and its text untouched.
  vec2 border=abs(localMM.xz)-vec2(10.25,6.8);
  float rim=length(max(border,vec2(0.)));
  float inset=face*(1.-smoothstep(.86,1.,rim));
  float reflection=exp(-pow2((localMM.x-.28*localMM.z+12.*refl.x)/5.4));
  outgoingLight=mix(outgoingLight,.17*outgoingLight+vec3(.041,.051,.064)*(.68+.97*reflection+.37*textureGrain),inset);
  outgoingLight+=face*vec3(.33,.39,.45)*exp(-pow2((rim-.97)/.124));
  vec2 rel=toSlide.xz-vec2(2.5,-3.);
  rel.x-=5.*clamp(round(rel.x/5.),-2.,1.);
  float recess=length(rel);
  float bezel=length(max(abs(toSlide.xz-vec2(0.,4.))-vec2(11.,4.5),vec2(0.)));
  outgoingLight*=1.-face*(.84*exp(-pow2((recess-1.19)/.49))+.75*exp(-bezel*2.));
 `)
 const housing=finish(0x213044,.42,.32,shell+`
  float base=isGauge*(1.-smoothstep(7.,7.55,mm.z))*smoothstep(-.3,0.,mm.z);
  float sole=1.-smoothstep(.95,1.13,mm.z);
  float lamp=exp(-pow2((mm.x-52.+15.*refl.x)/6.5));
  vec3 polished=vec3(.41,.46,.52)*(.62+.8*lamp+.5*textureGrain);
  outgoingLight=mix(outgoingLight,polished,base*sole);
  outgoingLight*=1.-base*.74*exp(-pow2((mm.z-1.32)/.29));
  // Front edge of the cast shoe and the slide's return lip.
  outgoingLight+=base*vec3(.08,.1,.12)*lamp*smoothstep(1.5,6.,mm.z);
  outgoingLight*=1.-.41*isGauge*exp(-abs(toSlide.y+5.)*1.6)*exp(-abs(toSlide.z-2.)*.06);
 `)
 const materials=new Map<T.Material,T.MeshStandardMaterial>([
  [paint.inox,column],[paint.alloy,collar],[paint.blue,panel],
  [paint.night,housing],
  [paint.enamel,finish(0xe9ebec,.28,.26,shell)],
  [paint.black,finish(0x1a2027,.33,.37,`
   outgoingLight*=.85+.5*smoothstep(-1.,1.,localMM.z);
  `)],
  [paint.brass,finish(0xe69c44,.82,.26,'outgoingLight*=1.1;')]
 ])
 return {materials,update(){
  parts.slide.getWorldPosition(slide)
  parts.tip.getWorldPosition(shoe)
 }}
}
