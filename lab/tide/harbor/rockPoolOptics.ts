import * as T from 'three'

// Project each underwater vertex through a flat air/water interface.
// Snell's law gives the horizontal offset as a function of the unknown
// incidence point. Iteration converges rapidly from the paraxial limit.
// The live surface shader below adds the displacement from the ripples.
export const waterLight=`
 uniform vec3 lightRay;
 uniform float clearWater,lateSun,poolClock;
 vec3 sunInWater(){
  return -refract(-normalize(lightRay),vec3(0.,1.,0.),1./1.333);
 }
`
export const poolProjection=waterLight+`
 vec3 exitPoint(vec3 point){
  vec2 r=point.xz-cameraPosition.xz;
  float depth=max(.001,-point.y),h=max(.12,cameraPosition.y);
  float f=1./(1.+depth/(1.333*h));
  for(int i=0;i<4;i++){
   float k=sqrt(1.776889*h*h+.776889*f*f*dot(r,r));
   f=1./(1.+depth/k);
  }
  vec2 surface=cameraPosition.xz+r*f;
  return vec3(surface.x,0.,surface.y);
 }
 vec4 throughGlass(vec3 surface,float y){
  vec4 clip=projectionMatrix*viewMatrix*vec4(surface,1.);
  // Use sub-surface depth for occlusion in this pass only.
  clip.z=(-y-.5)*clip.w;
  // Guard band for oblique rays refracted across a screen edge.
  clip.xy*=.91;
  // Top half is the floor receiver, bottom half is the water column.
  #ifdef BED_PASS
   clip.y=.5*(clip.y+clip.w);
  #else
   clip.y=.5*(clip.y-clip.w);
  #endif
  return clip;
 }
`

// Alpha is the compressed ray density from marineSea-atlas.py. Recover
// the light flux at a 55 cm floor, then attenuate it toward the surface.
export const poolCaustics=`
 uniform sampler2D focusMap;
 float sunlightAt(vec3 p,vec3 light){
  vec2 ray=p.xz-p.y*light.xz/max(.54,light.y);
  vec2 motion=poolClock*vec2(.016,.014);
  vec2 sweep=texture2D(focusMap,ray*.36-motion.yx).gb-.5;
  float a=texture2D(focusMap,ray/4.3+motion+sweep*.036).a;
  float b=texture2D(focusMap,mat2(.8,-.6,.6,.8)*ray*.61-.76*motion.yx).a;
  float density=-log(max(.07,1.-(.74*a+.26*b-.075)/.925))/.36;
  return mix(1.,clamp(density,.28,3.72),smoothstep(.025,.39,-p.y));
 }
`

const spine=`
 attribute vec4 swim;
 float yawAt(float x){
  float tail=1.-smoothstep(-.59,.27,x);
  return swim.y*(.018+.84*tail*tail)*sin(swim.x+4.95*x)+swim.z*x*1.64;
 }
 vec3 lateral(vec3 p){
  // Integrate the backbone angle from the shoulder to the tail instead
  // of stretching the caudal peduncle sideways on the power stroke.
  vec2 along=vec2(0.);
  for(int i=0;i<4;i++){
   float a=yawAt(p.x*(float(i)+.5)*.25);
   along+=vec2(cos(a),sin(a));
  }
  float t=yawAt(p.x);
  p.xz=.25*p.x*along+vec2(-sin(t),cos(t))*p.z;
  return p;
 }`
const vary=`
 varying vec3 rest,part,N,P,V;
 varying float morph;
`
const vertexShader=poolProjection+spine+vary+`
 attribute vec3 fishMark;
 void main(){
  part=fishMark;rest=position;morph=swim.w;
  vec3 local=position;
  float angle=yawAt(local.x);
  if(fishMark.z==9.){
   float stroke=sin(swim.x*.61+1.5*sign(local.z))*fishMark.y;
   local.z+=sign(local.z)*.041*stroke;
   local.y+=.024*stroke;
  }
  P=(instanceMatrix*vec4(lateral(local),1.)).xyz;
  vec3 n=normal;
  n.xz=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*n.xz;
  N=normalize(mat3(instanceMatrix)*n);
  vec3 surface=exitPoint(P);
  V=normalize(surface-P);
  gl_Position=throughGlass(surface,P.y);
 }`

const fragmentShader=vary+waterLight+poolCaustics+`
 uniform float splitLine;
 float mote(vec2 p){
  vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));
  v+=dot(v,v.yxz+33.33);
  return fract((v.x+v.y)*v.z);
 }
 void main(){
  if(gl_FragCoord.y>=splitLine)discard;
  vec3 light=sunInWater(),eye=normalize(V);
  vec3 n=normalize(N);
  if(dot(n,eye)<0.)n=-n;
  float lambert=max(.0,dot(n,light));
  float halfLight=max(.0,dot(n,normalize(eye+light)));
  float key=clearWater*(1.-.68*lateSun);
  float facing=abs(dot(eye,n));
  float lens=sunlightAt(P,light);
  vec3 lightTint=mix(vec3(.88,.99,1.03),vec3(1.,.67,.44),lateSun);
  vec3 rgb;
  float alpha=1.,spec=0.;
  #ifdef MEMBRANE
   float rays=part.z==8.?17.:part.z==9.?16.:part.z==10.?7.:part.z==11.?24.:15.;
   float line=abs(fract(part.x*rays+.5)-.5);
   float spine=(1.-smoothstep(.018,.13,line))*(1.-smoothstep(.24,.69,fwidth(part.x)*rays));
   float margin=smoothstep(.88,.985,part.y);
   float tail=part.z==8.?1.:0.;
   float spineLight=.25+.55*pow(halfLight,14.);
   rgb=mix(vec3(.024,.036,.03),vec3(.12,.095,.033),morph*.49)+spineLight*spine*.21;
   rgb*=1.-.69*margin;
   rgb+=.051*vec3(1.,.77,.38)*spine;
   alpha=clamp(.42+.29*spine+.32*margin+.28*tail+.09*(1.-part.y),.29,.91);
   if(part.z==10.){rgb*=.31;alpha+=.08;}
   spec=.15*spine*pow(halfLight,18.);
  #else
   if(part.z<.5){
    // A staggered lattice of overlapping scales. Small variations in
    // the normal produce glints which travel as the fish rolls.
    float row=min(part.y,1.-part.y)*43.;
    float longitudinal=(rest.x+.31)*54.8+.5*mod(floor(row),2.);
    vec2 cell=vec2(longitudinal,row);
    float seed=mote(floor(cell)+morph*31.);
    vec2 uv=fract(cell)-.5;
    float fine=1.-smoothstep(.009,.052,length(fwidth(rest)));
    float arch=uv.x+.91*uv.y*uv.y;
    float rim=1.-smoothstep(.018,.135,abs(arch-.19));
    float plate=1.-smoothstep(.03,.51,max(abs(uv.x),abs(uv.y)));
    float scaleMask=fine*(1.-smoothstep(.236,.309,rest.x));
    float silver=1.-smoothstep(-.104,.187,rest.y+.058*n.y-.009*seed);
    vec3 back=mix(vec3(.015,.039,.034),vec3(.065,.061,.028),morph);
    vec3 flank=mix(vec3(.355,.404,.378),vec3(.49,.459,.352),morph);
    rgb=mix(back,flank,silver);
    float band=(rest.x+.245)*15.15-.143*rest.y+.073*sin(19.*rest.y);
    float strength=.47+.31*morph;
    float bars=(1.-smoothstep(.045,.236,abs(fract(band)-.5)))*smoothstep(-.23,-.187,rest.x)*
      (1.-smoothstep(.23,.284,rest.x))*smoothstep(-.156,.046,rest.y);
    float saddle=(1.-smoothstep(.024,.058,abs(rest.x+.252+.08*rest.y)))*smoothstep(-.083,-.043,rest.y);
    rgb*=1.-strength*bars;
    float face=smoothstep(.263,.35,rest.x);
    rgb*=1.-face*(.29+.21*smoothstep(-.043,.068,rest.y));
    rgb*=1.+face*.093*(mote(floor(rest.xy*136.))-.5)*fine;
    rgb=mix(rgb,vec3(.011,.018,.022),.94*saddle);
    float seam=abs(rest.y-.032-.044*sin(7.7*rest.x+.75));
    rgb*=1.-.23*(1.-smoothstep(.0015,.006,seam))*step(rest.x,.29);
    // Operculum, lighter edge of the gill cover, and the pectoral spot.
    float slit=rest.x-.304+.041*cos((rest.y+.01)*15.1);
    float gill=1.-smoothstep(.10,.146,abs(rest.y+.012));
    rgb*=1.-.61*(1.-smoothstep(.001,.009,abs(slit)))*gill;
    rgb+=vec3(.15)*(1.-smoothstep(.0,.013,abs(slit-.012)))*gill;
    rgb*=1.-.71*(1.-smoothstep(.007,.024,length(rest.xy-vec2(.237,-.055))));
    rgb*=1.+scaleMask*(.46*plate*(seed-.5)-.26*rim);
    float glitter=pow(clamp(halfLight+.039*(seed-.5)*plate,0.,1.),84.);
    spec=.074*pow(halfLight,22.)+.52*glitter*(.12+.86*plate*scaleMask);
    spec+=.29*glitter*face;
   }else if(part.z<1.5)rgb=vec3(.031,.037,.031);
   else if(part.z<2.5){rgb=vec3(.53,.388,.13);spec=.56*pow(halfLight,12.);}
   else if(part.z<3.5){rgb=vec3(.006,.011,.012);spec=.34*pow(halfLight,26.);}
   else if(part.z<4.5){rgb=vec3(.73,.83,.94);spec=.66;}
   else if(part.z<5.5)rgb=vec3(.021,.016,.012);
   else rgb=mix(vec3(.074,.069,.061),vec3(.31,.302,.28),part.z-6.);
  #endif
  vec3 caustic=lightTint*(.24+1.16*lambert*lens)*key;
  vec3 ambient=vec3(.286,.349,.332)*(.87+.17*n.y);
  rgb=rgb*(ambient+caustic)+key*lightTint*spec+vec3(.06,.088,.097)*pow(1.-facing,3.);
  float distanceInWater=-P.y/max(.56,eye.y);
  vec3 loss=exp(-distanceInWater*vec3(.97,.52,.43));
  rgb=rgb*loss+vec3(.022,.116,.128)*(1.-loss);
  gl_FragColor=vec4(rgb,alpha);
 }`

type Uniforms=Record<string,T.IUniform>
export function fishSkin(uniforms:Uniforms,membrane=false){
 const mat=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,
  defines:membrane?{MEMBRANE:1}:{},transparent:membrane,depthWrite:!membrane,side:T.DoubleSide})
 mat.forceSinglePass=true
 mat.name=membrane?'Pool / fin rays':'Pool / silver scales'
 return mat
}

export function fishShade(uniforms:Uniforms){
 // Project the body along the refracted sun vector. The receiver is
 // sampled twice, as the first hit may be on a sloping ledge.
 const mat=new T.ShaderMaterial({uniforms,side:T.DoubleSide,transparent:true,depthWrite:false,defines:{BED_PASS:1},
  vertexShader:poolProjection+spine+`
   uniform sampler2D basinMap;
   varying vec2 bed;
   varying float height;
   void main(){
    vec3 origin=(instanceMatrix*vec4(lateral(vec3(position.x,0.,position.y)),1.)).xyz;
    vec3 dir=sunInWater(),q=origin;
    for(int i=0;i<2;i++){
     float bottom=textureLod(basinMap,(q.xz-vec2(67.,-129.))/24.,0.).r*2.4-1.6;
     q=origin-dir*(origin.y-bottom)/max(.5,dir.y);
    }
    height=origin.y-q.y;
    bed=position.xy;
    gl_Position=throughGlass(exitPoint(q),q.y);
    gl_Position.z-=.018*gl_Position.w;
   }`,
  fragmentShader:`
   uniform float clearWater,lateSun,splitLine;
   varying vec2 bed;
   varying float height;
   void main(){
    if(gl_FragCoord.y<splitLine)discard;
    vec2 uv=vec2((bed.x-.057)*2.66,bed.y*7.63);
    float softness=.28+.86*height;
    float body=1.-smoothstep(.76-softness,1.+softness,length(uv));
    float tail=1.-smoothstep(.27,1.68,length((bed+vec2(.381,0.))*vec2(8.,11.)));
    float alpha=max(body,.52*tail)*(.17+clearWater*.73)*(1.-.5*lateSun)*exp(-height*.72);
    gl_FragColor=vec4(.009,.026,.023,alpha);
   }`})
 mat.forceSinglePass=true;mat.name='Pool / dappled shadows'
 return mat
}
