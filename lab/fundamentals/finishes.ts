import * as T from 'three'

export type Cut='turned'|'ground'|'profile'|'probe'|'flange'
export type Lighting={surface:T.Texture;probe:T.Vector3;fixture:T.Vector4;ring:T.Vector4}

// Work in part coordinates for tool marks and in the laboratory frame for
// highlights and contact shading. The reference unit of this scene is mm.
export function machineFinish(m:T.MeshStandardMaterial,cut:Cut,scale:number,light:Lighting){
 const lathe=['turned','flange','probe'].includes(cut)
 m.customProgramCacheKey=()=>['machining-4',cut,scale].join(':')
 m.onBeforeCompile=s=>{
  s.uniforms.scuffMap={value:light.surface}
  s.uniforms.tipMm={value:light.probe}
  s.uniforms.ringMm={value:light.ring}
  s.uniforms.fixtureMm={value:light.fixture}
  const io='varying vec3 millPart; varying vec3 millWorld; varying vec3 millFace;\n'
  s.vertexShader=io+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   millPart=position;millFace=normal;
   millWorld=(modelMatrix*vec4(position,1.)).xyz;
  `)
  s.fragmentShader=io+`
  uniform sampler2D scuffMap;
  uniform vec3 tipMm;
  uniform vec4 ringMm;
  uniform vec4 fixtureMm;
  // Reflected finite softboxes on the brushed surface, with a smooth penumbra.
  float softstrip(float x,float spread){float d=x/spread;return 1./(1.+d*d*d*d);}
  float toolwave(float v){return (1.-smoothstep(.5,2.9,fwidth(v)))*cos(v);}
  `+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   vec3 q=millPart/${scale.toFixed(3)};
   vec3 nf=normalize(millFace);
   float cap=smoothstep(.1,.92,abs(nf.z));
   vec2 radial=q.xy;
   float rho=max(.001,length(radial));
   float bearing=atan(q.y,q.x+.000001);
   vec2 finishUV=${lathe?'vec2(bearing*0.95492966,mix(q.z,rho,cap)/13.0)':'vec2((q.x-q.y*.31)/75.,mix(q.z,q.y,cap)/17.0)'};
   float profile=texture2D(scuffMap,finishUV).r-.65;
   float fine=texture2D(scuffMap,finishUV*vec2(4.,2.3)+vec2(.19,.74)).r-.65;
   float striation=.235*profile+.12*fine+.013*toolwave(finishUV.y*370.);
   roughnessFactor=clamp(roughnessFactor+striation*.67,.12,.62);
   diffuseColor.rgb*=1.+striation*.66;
  `).replace('#include <opaque_fragment>',`
   vec3 eye=normalize(vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]));
   vec3 wn=normalize((vec4(normal,0.)*viewMatrix).xyz);
   float grazing=1.-abs(dot(eye,wn));
   vec3 refl=normalize(reflect(-eye,wn));
   vec3 w=millWorld/${scale.toFixed(3)};
   vec3 panel=w+refl*63.;
   float stripe=panel.x-.42*panel.y+.24*panel.z;
   vec3 glint=vec3(1.,.962,.91)*(.39*softstrip(stripe-12.,16.)+.16*softstrip(stripe+35.,6.));
   glint+=vec3(.67,.84,1.)*.36*softstrip(panel.y-.32*panel.z-15.,9.);
   glint+=vec3(.76,.91,1.)*.32*softstrip(panel.z+16.,6.);
   float shade=.74+.20*softstrip(stripe-10.,71.);
   ${lathe?`
   vec2 radialDir=radial/rho;
   float cosine=dot(radialDir,normalize(eye.xy+vec2(.001)));
   float fan=pow(abs(cosine),16.)+.42*pow(max(0.,1.-cosine*cosine),21.);
   glint=mix(glint,vec3(1.,.984,.93)*(.095+.62*fan)*(.75+.18*softstrip(rho-16.,11.)),.94*cap);
   shade-=cap*.19;
   `:''}
   outgoingLight=(outgoingLight*shade+glint*(.74+grazing*.3))*(.98+striation);
   ${cut==='ground'||cut==='profile'?`
   // Trace the reflected ray towards the R1 stylus on any tilted face.
   vec3 toSphere=tipMm-millWorld;
   float r2=max(1.,dot(toSphere,toSphere));
   float cosineSphere=max(0.,dot(toSphere,wn))*inversesqrt(r2);
   float shadow=cosineSphere/r2;
   float opticalPath=max(0.,dot(refl,toSphere));
   float error=length(toSphere-opticalPath*refl);
   float haze=.075+.11*opticalPath;
   float isVisible=smoothstep(.0,.20,cosineSphere)*smoothstep(.01,.25,opticalPath);
   float strength=isVisible*(1.-smoothstep(.83-haze,1.06+haze,error))/(1.+.225*opticalPath*opticalPath);
   float facet=clamp(.62*dot(toSphere-opticalPath*refl,wn)+.42,.0,1.);
   vec3 ruby=mix(vec3(.093,.002,.009),vec3(.84,.006,.078),facet);
   outgoingLight=mix(outgoingLight,ruby,clamp(strength*.94,0.,1.));
   outgoingLight*=1.-.95*shadow;
   outgoingLight+=vec3(.32,.001,.023)*exp(-7.*(r2-1.))*cosineSphere;
   outgoingLight*=1.-.20*exp(-max(0.,q.z)*.40);
   `:''}
   ${cut==='profile'?`
   outgoingLight*=vec3(.97,.99,1.)*(.65+.35*smoothstep(-.52,.98,wn.z));
   `:''}
   ${cut==='turned'||cut==='flange'||cut==='ground'?`
   // Darken the bore towards its far end. fixture = (centre x,y, radius, top).
   vec2 boreVec=millWorld.xy-fixtureMm.xy;
   float inner=smoothstep(.6,.97,-dot(normalize(boreVec+vec2(.00001)),wn.xy));
   float boreFactor=1.-smoothstep(.1,.3,abs(length(boreVec)-fixtureMm.z));
   outgoingLight*=1.-inner*boreFactor*(.22+.53*(1.-exp(-.75*max(0.,fixtureMm.w-millWorld.z))));
   `:''}
   ${cut==='flange'?`
   float cylinderDist=max(length(millWorld.xy-ringMm.xy)-ringMm.z,0.);
   outgoingLight*=1.-.73*exp(-2.*cylinderDist);
   float d=distance(millWorld.xy,vec2(0.));
   float gap=max(0.,d-8.);
   outgoingLight*=1.-.59*exp(-.7*ringMm.w-2.*gap);
   `:''}
   ${cut==='turned'?`
   if(ringMm.z>0.){
    float band=abs(millWorld.z-ringMm.w-1.05);
    outgoingLight*=1.-.59*exp(-2.8*max(0.,band-1.05));
    outgoingLight*=1.-.24*exp(-max(0.,millWorld.z)*3.);
   }
   `:''}
   #include <opaque_fragment>
  `)
 }
}

// Ground plane with an analytic area shadow. The contact footprint follows the
// outside dimensions, including the eccentric bore in a thin-walled specimen.
export function backdrop(kind:string,light:Lighting,contactOnly=false){
 const disk=kind==='concentricity'||kind==='shaftMMC',plate=kind==='datums'||kind==='intro'
 const m=new T.ShaderMaterial({
  transparent:contactOnly,depthWrite:!contactOnly,uniforms:{hole:{value:light.fixture}},
  vertexShader:`varying vec2 xy;
   void main(){ vec4 p=modelMatrix*vec4(position,1.);xy=p.xy;gl_Position=projectionMatrix*viewMatrix*p; }`,
  fragmentShader:`varying vec2 xy;
   uniform vec4 hole;
   float sdf(vec2 p){
    ${disk?'return length(p)-10.;':`vec2 q=abs(p-${plate?'vec2(0.)':'vec2(-3.,0.)'})-${kind==='datums'?'vec2(56.7,41.7)':kind==='intro'?'vec2(40.,22.5)':'vec2(9.,8.)'};
      return length(max(q,vec2(0.)))+min(0.,max(q.x,q.y));`}
   }
   void main(){
    vec2 pos=xy;
    float s=${plate?'1.0':'.25'};
    float d=sdf(pos)/s,edge=sdf(pos-vec2(3.6,3.1)*s)/s;
    float vignette=smoothstep(30.,128.,length(xy)/s);
    vec3 paper=vec3(.68,.735,.77)*(.84+.16*smoothstep(-25.,70.,xy.y/s));
    float occlusion=.26*exp(-max(0.,d)*.58)+.16*exp(-max(0.,d)*.16);
    float soft=.28*exp(-max(edge,0.)*.18);
    vec3 light=paper*(1.-soft-occlusion-.075*vignette);
    if(hole.z>0.){
      float through=hole.z-length(xy-hole.xy);
      float rim=clamp(through/hole.z,0.,1.);
      light=mix(light,paper*(.26+.35*sqrt(rim)),step(-.04,through));
    }
    gl_FragColor=${contactOnly?'vec4(.015,.024,.029,clamp(soft+occlusion,0.,.9))':'vec4(light,1.)'};
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`,
  side:T.FrontSide
 })
 return m
}

// The top plate, side stops and support feet occlude different parts of the
// light field. Project onto the machine bed instead of attaching a fixed decal.
export function fixtureBed(block:T.Group,map:T.Texture){
 const bed=new T.MeshStandardMaterial({color:0x353e43,roughness:.42,metalness:.61})
 bed.onBeforeCompile=s=>{
  s.uniforms.blockFrame={value:block.matrixWorld}
  s.uniforms.marks={value:map}
  s.vertexShader='uniform mat4 blockFrame; varying vec3 supportPoint,localPlate;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   supportPoint=(modelMatrix*vec4(position,1.)).xyz;
   localPlate=(inverse(blockFrame)*vec4(supportPoint,1.)).xyz;`)
  s.fragmentShader='uniform sampler2D marks; varying vec3 supportPoint,localPlate;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   float deckNoise=texture2D(marks,supportPoint.xy/vec2(66.,15.)).g;
   float depth=max(0.,-localPlate.z);
   vec2 span=abs(localPlate.xy-.24*depth)-vec2(40.,25.);
   float outside=max(span.x,span.y);
   float plateShade=.83*exp(-depth*.055)*(1.-smoothstep(-.62*depth,1.1*depth,outside));
   vec2 point=supportPoint.xy;
   float hardware=min(length(vec2(abs(point.x)-24.,point.y+28.)),length(point-vec2(-43.,0.)));
   float screw=length(abs(point)-vec2(51.,36.));
   float feet=min(length(vec2(abs(point.x)-28.,point.y+14.)),length(point-vec2(0.,17.)));
   float edgeDistance=min(min(hardware-4.,screw-3.4),feet-4.4);
   float shade=.61*exp(-max(0.,edgeDistance)*1.24)+.24*exp(-max(0.,edgeDistance)*.33);
   vec3 eye=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
   float gloss=(point.x-.43*point.y+100.*eye.x+28.)/34.;
   outgoingLight=(outgoingLight*(.71+.26*deckNoise)+vec3(.041)*exp(-gloss*gloss))*(1.-plateShade)*(1.-shade);
   #include <opaque_fragment>`)
 }
 return bed
}
