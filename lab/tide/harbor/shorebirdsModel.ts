import * as T from 'three'

// One shared sanderling, authored in millimetres. X faces the bill, Y is
// dorsal, Z is starboard. The origin is above the feet, inside the breast.
// Shoulder and rump rings follow a winter bird with its wings folded.
// Entries are x, ventral y, dorsal y and half width.
const profile=[
 [-87,-9,-6,4],[-78,-13,-2,11],[-64,-19,5,18],[-50,-25,13,24],
 [-35,-30,21,29],[-19,-35,28,33],[-4,-36,32,34],[11,-34,34,33],
 [23,-29,36,30],[33,-23,39,26],[39,-16,43,23],[44,-6,46,21],
 [48,5,47.5,20],[52,10,48,19],[58,12,47,18],[64,13,44,16],
 [69,15,40,13],[73,17,35,9],[76,20,30,5],[77,24,26,1]
]
type Point=[number,number,number]
const {sin,cos,PI,sqrt}=Math
const {lerp,smoothstep}=T.MathUtils
function contour(x:number,a:number,raise=0):Point{
 let i=0;while(i<profile.length-1&&profile[i+1][0]<=x)i++
 const v=profile[i],w=profile[Math.min(profile.length-1,i+1)]
 const t=w===v?0:(x-v[0])/(w[0]-v[0])
 const prev=profile[Math.max(0,i-1)],next=profile[Math.min(profile.length-1,i+2)]
 function field(j:number){
  const start=(w[0]-v[0])*(w[j]-prev[j])/(w[0]-prev[0]||1)
  const end=(w[0]-v[0])*(next[j]-v[j])/(next[0]-v[0]||1)
  return lerp(v[j],w[j],t*t*(3-2*t))+t*(1-t)*((1-t)*start-t*end)
 }
 const bottom=field(1),top=field(2)
 return [x,.5*(bottom+top)+(.5*(top-bottom)+raise)*cos(a),(field(3)+raise)*sin(a)]
}

// Rigid pose frames. Only the neck and extended wrist need blended weights.
export const joint={body:0,head:1,tibia:2,tarsus:3,toes:4,wing:8,wrist:10,count:12}
const part={body:1,covert:2,primary:3,iris:4,bill:5,scale:6,glint:7,ring:8,tail:9}
export function plumage(compact:boolean){
 const p:number[]=[],fly:number[]=[],m:number[]=[],uv:number[]=[],rgb:number[]=[],indices:number[]=[]
 const tint=new T.Color()
 let seed=3268
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
 function point(v:Point,u:number,t:number,kind:number,bone:number,other=bone,blend=0,wing=v){
  p.push(...v);fly.push(...wing);uv.push(u,t)
  m.push(bone,other,blend,kind);rgb.push(tint.r,tint.g,tint.b)
 }
 function patch(rows:number,cols:number,at:(t:number,u:number,i:number,j:number)=>void,flip=false){
  for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
   const k=p.length/3
   at(i/rows,j/cols,i,j)
   if(i&&j){
    if(flip)indices.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1)
    else indices.push(k-cols-2,k,k-1,k-cols-2,k-cols-1,k)
   }
  }
 }
 function ellipsoid(centre:Point,size:Point,colour:number,kind:number,bone:number,n=10){
  tint.setHex(colour)
  patch(n>>1,n,(t,u)=>{
   const r=Math.max(.0001,sin(t*PI))
   point([centre[0]-size[0]*cos(PI*t),centre[1]+size[1]*r*cos(2*PI*u),
    centre[2]+size[2]*r*sin(2*PI*u)],u,t,kind,bone)
  })
 }
 // Rings for modelling a tapered shaft, mandible or joint.
 function shaft(rings:number[][],colour:number,kind:number,bone:number,aroundX:boolean,segments=7){
  tint.setHex(colour)
  patch(rings.length-1,segments,(t,u,i)=>{
   const [x,y,z,r,b=r]=rings[i],a=2*PI*u
   point(aroundX?[x,y+r*cos(a),z+b*sin(a)]:[x+r*cos(a),y,z+b*sin(a)],u,t,kind,bone)
  })
 }
 tint.setHex(0xffffff)
 const sides=compact?16:30,divisions=compact?1:2
 patch((profile.length-1)*divisions,sides,(t,u,i)=>{
  const k=Math.floor(i/divisions),x=lerp(profile[k][0],profile[Math.min(k+1,profile.length-1)][0],i/divisions-k)
  const v=contour(x,u*2*PI),neck=smoothstep(v[0]+.42*v[1],31,60)
  point(v,u,t,part.body,joint.body,joint.head,neck)
 })
 // Wisps on the cheek, breast and flanks soften the outline when the
 // observation lens gets close enough to resolve the edges of down.
 if(!compact)for(let i=0;i<335;i++){
  const x=i<110?35+rand()*31:-50+rand()*85
  const a=(rand()<.5?-1:1)*(1.24+1.72*rand())
  const len=1.7+rand()*4,da=.005+.008*rand()
  const k=p.length/3
  for(const v of [contour(x,a-da,.1),contour(x,a+da,.1),contour(x-len,a+.024*sin(a),.2+.76*rand())]){
   point(v,T.MathUtils.euclideanModulo(a/(PI*2),1),0,part.body,joint.body,joint.head,smoothstep(v[0]+.42*v[1],31,60))
  }
  indices.push(k,k+1,k+2)
 }
 // Upper and lower mandible meet at a rounded, slightly downturned tip.
 shaft([[68,24,0,4.6,5.6],[76,21.2,0,3.35,4.65],[84,17.2,0,2.02,3.20],
  [95,12.9,0,1.81,2.45],[99,11.1,0,1.43,1.99],[101,9.52,0,.42,.46]],
  0x242124,part.bill,joint.head,true,10)
 shaft([[70,20,0,2.45,4.85],[76,17.7,0,1.66,3.84],[85,14.89,0,1.29,2.81],
  [96,10.67,0,.96,2],[100.5,9.31,0,.27,.51]],0x16181e,part.bill,joint.head,true)
 for(const s of [-1,1]){
  const side=s===1?1:0
  // Eye set into the plumage, narrow orbital ring and corneal reflection.
  ellipsoid([60,28.6,16.38*s],[3.78,3.68,1.54],0x48403a,part.ring,joint.head,12)
  ellipsoid([60,28.6,16.79*s],[3.25,3.16,2.09],0x120f0e,part.iris,joint.head,compact?10:16)
  ellipsoid([60.8,29.74,18.69*s],[.4,.37,.25],0xf3f5ff,part.glint,joint.head,6)
  ellipsoid([77.3,21.72,s*4.25],[2.2,.53,.34],0x0a090b,part.bill,joint.head,8)
  // The upper part of the tibia is tucked into the flank. The bare
  // tarsus and the three long forward toes are articulated separately.
  const leg=joint.tibia+side*3
  shaft([[0,0,0,8],[0,-16,0,6.4],[0,-22,0,3.7],[0,-25,0,1.8]],0xe9e6df,part.ring,leg,false)
  shaft([[0,-21,0,2.1],[0,-31,0,1.41],[0,-34,0,2.16],[0,-36,0,1.47]],0x2c2925,part.scale,leg,false)
  shaft([[0,0,0,2.02],[0,-4,0,1.61],[0,-25,0,1.28],[0,-30,0,1.95],[0,-32,0,1.18]],0x211f1d,part.scale,leg+1,false)
  for(const digit of [-1,0,1]){
   const n=19-4*Math.abs(digit)
   shaft([[-3,.24,0,1.42],[.9,.22,0,1.58],[.39*n,-.42,3*digit,.84],
    [.84*n,-.7,7.3*digit,.77],[n,-.81,8.4*digit,.23]],0x211f1d,part.scale,leg+2,true,compact?4:6)
  }
 }
 // Individual rectrices form a shallow fan under the folded primaries.
 for(let j=-4;j<=4;j++){
  tint.setHex(Math.abs(j)>2?0xe0ded8:0x353238)
  patch(4,compact?2:4,(t,u)=>{
   const w=2*u-1,edge=1-t**6
   const base:Point=[-42-t*(57-1.33*Math.abs(j)),1-7*t+.27*(4-Math.abs(j))-.5*w*w,
    j*(4-1.4*t)+w*4.31*(.14+.86*sqrt(edge))]
   const open:Point=[base[0]+Math.abs(j)*2*t,base[1],base[2]+t*(4.7*j+1.85*w)]
   point(base,w,t,part.tail,0,0,0,open)
  })
 }
 for(const s of [-1,1]){
  const side=s===1?1:0
  // Each vane has a raised rachis, overlapping edge and a separate
  // deployed position on the arm or hand. The wrist lags the downbeat.
  function feather(rest:(u:number,t:number)=>Point,open:(u:number,t:number)=>Point,
    tone:number,kind:number,rows:number,cols:number){
   tint.setHex(tone).multiplyScalar(.68+.51*rand())
   patch(rows,cols,(t,q)=>{
    t=sin(PI*.5*t)
    const u=2*q-1,w=u*(.015+.985*sqrt(1-t**4)),v=open(w,t),weight=smoothstep(Math.abs(v[2]),66,98)
    point(rest(w,t),u,t,kind,joint.wing+side,joint.wrist+side,weight,v)
   },s>0)
  }
  // The underwing lining bridges the gaps between secondaries. Its
  // leading edge bows forward from shoulder to carpus before tapering.
  tint.setHex(0x655f59)
  patch(6,12,(t,u)=>{
   const z=19+145*u
   const lead=14+34*Math.sin(u*1.75),trail=-43+84*u**1.34
   const open:Point=[lerp(lead,trail,t),10+3.7*sin(PI*t)+2*sin(PI*u),s*z]
   point([15-45*t,7,s*(5+12*u)],.34,.45,part.covert,joint.wing+side,joint.wrist+side,smoothstep(z,66,98),open)
  },s>0)
  // Dark hand feathers, pale fringes and white greater coverts.
  const n=compact?7:10
  for(let j=0;j<n;j++){
   const f=j/(n-1)
   feather((w,t)=>[-16-(81-21*f)*t,16+3.3*f-(19-2*f)*t+.88*(1-w*w),
    s*(6+19*f-3.6*t+w*4.2)],
    (w,t)=>[lerp(39-32*f,48-69*f,t)+w*(6.7+2.5*t),
     16.8+2.5*sin(PI*t)-w*w-2.6*f,
     s*(lerp(79-13*f,174-79*f,t)-w*(2+5*t))],
    j<4?0x191a20:0x47403c,part.primary,compact?4:6,compact?2:4)
  }
  const rows=compact?4:6,cols=compact?5:8
  for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
   const row=i/(rows-1),f=j/(cols-1)
   const root=lerp(-31,22,row)+14*f-12*f*f+(rand()-.5)*10
   const length=lerp(42,15,row)+6.6*rand()
   const a=.038+1.31*f+.145*(rand()-.5)
   const colour=i===0?0x3e3936:i===1?0x605448:row<.66?0x76685b:0x897c6c
   feather((w,t)=>{
    const x=root-length*t
    const angle=s*(a+(.21+.33*f)*t+w*(compact?.35:.236))
    return contour(x,angle,.81+row*1.68+t*1.18-w*w*.51)
   },(w,t)=>{
    const z=19+f*69+5*t+w*(compact?12.6:8.7)
    const lead=16+24*f,trail=-50+32*f
    const rootX=lerp((lead+trail)/2,lead,row)
    const tipX=lerp(trail,lead-18,row)
    return [lerp(rootX,tipX,t),14.9+3.61*row+2.2*sin(PI*f)-w*w,s*z]
   },colour,i===0?part.primary:part.covert,compact?4:6,compact?2:4)
  }
 }
 const g=new T.BufferGeometry()
 g.setIndex(indices)
 g.setAttribute('position',new T.Float32BufferAttribute(fly,3))
 g.computeVertexNormals()
 g.setAttribute('openNormal',g.getAttribute('normal').clone())
 g.setAttribute('openPosition',g.getAttribute('position'))
 g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setAttribute('binding',new T.Float32BufferAttribute(m,4))
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 g.computeVertexNormals()
 return g
}

// The pose palette is tiny (one 4x4 matrix per joint per bird). Keep
// the full articulated flock in a single draw, including the dark eyes.
export function birdMaterial(bones:T.DataTexture){
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.83,side:T.DoubleSide})
 mat.name='Sanderling / winter plumage'
 mat.userData.bones=bones
 mat.onBeforeCompile=shader=>{
  shader.uniforms.birdPose={value:bones}
  const vary='varying vec4 birdPart; varying vec2 vane,deployed; varying vec3 life;\n'
  shader.vertexShader=vary+`
   attribute vec4 binding;
   attribute vec3 openPosition,openNormal,signalBird;
   uniform highp sampler2D birdPose;
   mat4 jointMatrix(float bone){
    int row=gl_InstanceID*${joint.count}+int(bone);
    return mat4(texelFetch(birdPose,ivec2(0,row),0),texelFetch(birdPose,ivec2(1,row),0),
     texelFetch(birdPose,ivec2(2,row),0),texelFetch(birdPose,ivec2(3,row),0));
   }
   `+shader.vertexShader
  shader.vertexShader=shader.vertexShader
   .replace('#include <beginnormal_vertex>',`
    mat4 pose=jointMatrix(binding.x);
    if(binding.z>0.)pose=pose*(1.-binding.z)+binding.z*jointMatrix(binding.y);
    vec3 objectNormal=mat3(pose)*mix(normal,openNormal,signalBird.x);
    birdPart=vec4(position,binding.w);
    deployed=vec2(openPosition.x,abs(openPosition.z));
    vane=uv;
    life=signalBird;`)
   .replace('#include <begin_vertex>',`
    vec3 transformed=(pose*vec4(mix(position,openPosition,signalBird.x),1.)).xyz*.001;`)
  shader.fragmentShader=vary+`
   float grain(vec2 p){
    vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
    v+=dot(v,v.yzx+33.33);
    return fract((v.x+v.y)*v.z);
   }
   float fleck(vec2 p){
    vec2 q=floor(p),u=fract(p);u=u*u*(3.-2.*u);
    return mix(mix(grain(q),grain(q+vec2(1,0)),u.x),
     mix(grain(q+vec2(0,1)),grain(q+vec2(1,1)),u.x),u.y);
   }
   `+shader.fragmentShader
  shader.fragmentShader=shader.fragmentShader
   .replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 rest=birdPart.xyz;
    float kind=birdPart.w;
    float gloss=.83;
    vec3 chalk=vec3(.704,.697,.676);
    vec3 taupe=mix(vec3(.072,.053,.037),vec3(.168,.153,.141),life.z);
    if(kind<1.5){
     // Fine shafts run towards the tail. The crown breaks into short
     // flecks while the cheek stays pale around the black lore.
     vec2 field=vec2(rest.x,119.*min(vane.x,1.-vane.x)+.127*rest.x);
     field.y+=.43*sin(field.x*.39+field.y*.63);
     float detail=1.-smoothstep(.34,1.9,length(fwidth(field)));
     float n=fleck(field*vec2(.35,.83)+life.z*103.);
     float streak=fleck(field*vec2(.68,2.7)+life.z*113.);
     float hair=fleck(field*vec2(1.22,4.27)+life.z*57.);
     float crown=smoothstep(32.,40.,rest.y+8.*(n-.5)+.18*(62.-rest.x));
     float collar=1.-smoothstep(3.,16.,abs(rest.x-28.-(rest.y-15.)*.26));
     float bib=smoothstep(-.5,22.,rest.y+10.*(n-.61))*collar;
     float mantle=(1.-smoothstep(18.,52.,rest.x))*smoothstep(4.,19.,rest.y+4.*n);
     float line=28.6-.23*(rest.x-60.);
     float mask=(1.-smoothstep(1.,6.,abs(rest.y-line)))*smoothstep(41.,60.,rest.x)*(1.-smoothstep(62.,76.,rest.x));
     float eye=1.-smoothstep(2.8,7.1,length(rest.xy-vec2(60.,28.6)));
     float dark=max(.84*crown,max(.85*bib,mantle));
     float dapple=clamp(1.13+1.1*(n-.52)+detail*1.13*(streak-.5),.27,1.18);
     diffuseColor.rgb=mix(chalk,taupe,clamp(dark*dapple,0.,1.));
     diffuseColor.rgb*=1.+detail*(hair-.5)*(.25+.54*dark);
     diffuseColor.rgb*=1.-max(mask*.53,eye*.81);
     float shoulder=length((rest.xy-vec2(8.,-3.))/vec2(14.,9.));
     diffuseColor.rgb*=mix(.28+.72*smoothstep(.67,1.17,shoulder+.16*streak),1.,life.x);
     diffuseColor.rgb*=.83+.17*smoothstep(-36.,-6.,rest.y);
    }else if(kind<3.5||kind>8.5){
     float f=abs(vane.x),t=vane.y;
     float visible=1.-smoothstep(.025,.24,length(fwidth(vane)));
     float strand=fleck(vec2(f*9.,(t-.16*f)*73.));
     float band=smoothstep(.82,.99,t+.13*(strand-.5));
     float tip=max(band,.52*smoothstep(.68,.98,f));
     float rib=(1.-smoothstep(.014,.061,f))*visible;
     diffuseColor.rgb*=.41+.55*t+.31*(1.-f)+visible*(strand-.5)*.52;
     float rim=(kind>2.5&&kind<3.5&&rest.x< -75.)?.021:.223;
     diffuseColor.rgb=mix(diffuseColor.rgb,chalk,tip*rim+rib*.10);
     diffuseColor.rgb*=vec3(1.04,1.,.94)+life.z*vec3(-.08,.014,.107);
     if(kind<3.5&&life.x>0.){
      float stripe=1.-smoothstep(2.1,5.3,abs(deployed.x+39.-.507*deployed.y+.59*vane.x+1.8*(strand-.5)));
      stripe*=.89*(1.-smoothstep(110.,170.,deployed.y));
      if(!gl_FrontFacing){
       float fan=abs(fract((deployed.y+.44*min(deployed.x,32.))*.126)-.5);
       float barb=fleck(deployed*vec2(.47,1.3));
       vec3 lining=chalk*(.87+.16*barb+.12*smoothstep(.08,.34,fan));
       diffuseColor.rgb=mix(diffuseColor.rgb,lining,.88*life.x*(1.-smoothstep(86.,149.,deployed.y)));
      }
      diffuseColor.rgb=mix(diffuseColor.rgb,chalk,life.x*stripe);
     }
    }else if(kind<4.5){
     float eyelid=smoothstep(1.1-life.y*1.26,1.18-life.y*1.26,(rest.y-25.4)*.157);
     diffuseColor.rgb=mix(diffuseColor.rgb,taupe,eyelid);
     gloss=mix(.12,.78,eyelid);
    }else if(kind<5.5){
     gloss=.415;
    }else if(kind<6.5){
     gloss=.44;
     diffuseColor.rgb*=.88+.16*sin(8.*rest.y);
    }else if(kind<7.5){
     totalEmissiveRadiance+=vec3(1.06)*(1.-life.y);
     diffuseColor.rgb=mix(diffuseColor.rgb,taupe,life.y);
    }
    `)
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=gloss;')
 }
 return mat
}
