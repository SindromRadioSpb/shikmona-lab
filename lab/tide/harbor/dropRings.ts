// Short gravity-capillary ripples, in metres. Two independent arrival
// intervals avoid a single beat across the whole road. The wave packet
// dies before reaching a cell edge. Surface slopes perturb specular rays
// only; the aggregate relief remains stationary underneath the water.
export const dropRings=`
 uniform float wetClock,wetWeather;
 vec3 dropSeed(vec2 cell){
  vec3 a=fract(cell.xyx*vec3(.1031,.103,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.xxy+a.yzz)*a.zyx);
 }
 vec2 dropSlope(vec2 p,float instant,float scale,float period){
  vec2 grid=p*scale;
  vec2 cell=floor(grid);
  vec3 base=dropSeed(cell);
  float phase=instant/period+base.x;
  vec3 variation=dropSeed(cell+vec2(13.,19.)*floor(phase));
  float time=fract(phase)*period;
  vec2 delta=(fract(grid)-(.29+.42*variation.yz))/scale;
  float r=max(.0001,length(delta));
  float wave=r-.248*time;
  float width=.013+.018*time;
  float crest=exp(-wave*wave/(width*width));
  float fade=smoothstep(.0,.025,time)*(1.-smoothstep(.23,.42,time));
  float amp=.18*(.47+.53*variation.x)*fade/(1.+time*3.);
  return delta*(amp/r)*sin(335.*wave+.62)*crest;
 }
 vec2 smallWaves(vec2 p,float pixelSpan,float exposure){
  float lit=wetWeather*exposure*(1.-smoothstep(.003,.016,pixelSpan));
  if(lit<.025)return vec2(0.);
  mat2 rot=mat2(.8,.6,-.6,.8);
  vec2 primary=dropSlope(p,wetClock,2.48,.846);
  vec2 secondary=dropSlope(rot*p+vec2(.12,.35),wetClock,2.16,1.121)*rot;
  return lit*(primary+secondary);
 }
`
