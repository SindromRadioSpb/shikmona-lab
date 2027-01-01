// Rain at macro scale. All coordinates and radii are in millimetres.
// Three channels carry a rounded surface gradient and coverage, the
// fourth stores the faint refracted crescent opposite the dark meniscus.
export const waterLens=`
 vec3 rainGrain(vec2 cell){
  vec3 v=fract(cell.xyx*vec3(.1071,.153,.1323));
  v+=dot(v,v.yzx+37.13);
  return fract((v.xxy+v.yzz)*v.zyx);
 }
 vec4 pinnedDrop(vec2 p,float pitch,float t,float span){
  vec2 st=p/pitch;
  vec2 id=floor(st);
  vec3 seed=rainGrain(id);
  float cycle=t*(.042+.127*seed.y)+seed.z;
  vec3 mixSeed=rainGrain(id+vec2(7.,53.)*floor(cycle)+51.84);
  float age=fract(cycle);
  float collapse=smoothstep(.93,.99,age);
  vec2 q=fract(st)-(.21+.58*mixSeed.xy);
  q.y-=.066*collapse*collapse;
  float size=.166*(.42+.58*seed.x)*(.75+.25*age);
  size*=smoothstep(.001,.014,age)*(1.-smoothstep(.97,.999,age));
  vec2 d=q*vec2(.997+.146*mixSeed.z,.96-.24*collapse)/max(size,.001);
  float h=length(d);
  float width=clamp(span/(pitch*max(size,.001)),.025,.4);
  float wet=(1.-smoothstep(1.-width,1.+width,h))*step(.366,mixSeed.z);
  wet*=smoothstep(.004,.017,size)*(1.-smoothstep(.52,1.33,span/(pitch*max(size,.001))));
  float lip=1.-smoothstep(.005,.26,abs(h-.934));
  float crescent=pow(max(0.,1.-length((d-vec2(-.24,.51))*vec2(1.52,1.98))),2.);
  return vec4(clamp(d,vec2(-1.),vec2(1.))*wet*(.52+.71*h),wet,wet*(1.36*crescent-.61*lip));
 }
 // The offset is evaluated in the surface chart, not screen coordinates.
 // Tangents retain the viewing angle on both sides of the arched shell.
 vec3 wetNormal(vec3 normal,vec3 eyeP,vec2 chart,vec2 shift){
  vec3 x=dFdx(eyeP),y=dFdy(eyeP);
  vec2 u=dFdx(chart),v=dFdy(chart);
  vec3 h=cross(y,normal),k=cross(normal,x);
  vec3 a=h*u.x+k*v.x,b=h*u.y+k*v.y;
  float basis=sign(dot(h,x))*inversesqrt(max(1.e-26,max(dot(a,a),dot(b,b))));
  return normalize(normal+(a*shift.x+b*shift.y)*basis);
 }
 vec2 hitRing(vec2 p,float t){
  vec2 cell=floor(p/24.);
  vec3 r=rainGrain(cell);
  float stamp=t*(.47+.39*r.z)+r.x;
  vec3 hit=rainGrain(cell+vec2(91.,7.)*floor(stamp));
  vec2 v=(fract(p/24.)-(.37+.26*hit.xy))*24.;
  float age=fract(stamp),radius=length(v);
  float front=radius-56.*age;
  float fade=smoothstep(.0,.012,age)*(1.-smoothstep(.06,.135,age));
  float cap=exp(-front*front*.62);
  return v/max(radius,.001)*(.36*fade*sin(front*2.4)*cap);
 }
`
