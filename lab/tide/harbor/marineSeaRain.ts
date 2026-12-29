// Wind and distributed droplet impacts share the world clock. The
// short gravity-capillary wave train is evaluated as a slope so that
// it bends both the reflection and the viewing ray into the water.
export const rainOptics=`
 vec3 dropHash(vec3 cell){
  vec3 seed=fract(cell*vec3(.1389,.1437,.1131));
  seed+=dot(seed,seed.yxz+19.19);
  return fract((seed.xxy+seed.yzz)*seed.zyx);
 }
 vec2 ringSlope(vec2 location,float t){
  vec2 index=floor(location);
  float tick=t+dropHash(vec3(index,17.)).r;
  float age=fract(tick);
  vec3 event=dropHash(vec3(index,floor(tick)));
  vec2 at=fract(location)-.5-(event.xy-.5)*.32;
  float r=length(at);
  float pulse=r-(.025+.232*sqrt(age));
  float front=sin(pulse*113.)*exp(-pulse*pulse*823.);
  float tail=sin((pulse+.039)*137.)*exp(-(pulse+.078)*(pulse+.078)*289.);
  float fade=smoothstep(.012,.09,age)*(1.-smoothstep(.23,.96,age));
  return at/max(.013,r)*(front+.29*tail)*fade*(.032+.12*event.z);
 }
 vec2 rainSurface(vec2 p,vec2 quay,float t,float pixelSpan){
  float exposure=max(smoothstep(-.12,.63,-quay.y),smoothstep(8.13,11.3,quay.y));
  exposure=max(exposure,smoothstep(14.8,18.4,quay.x));
  exposure=max(exposure,smoothstep(5.1,8.8,-quay.x));
  float visible=exposure*(1.-smoothstep(.004,.023,pixelSpan));
  vec2 ripple=vec2(0.);
  if(visible>.001){
   const mat2 rotate=mat2(.8,.6,-.6,.8);
   ripple=ringSlope(p*2.43,t*1.77);
   ripple+=.69*transpose(rotate)*ringSlope(rotate*p*3.47+5.,t*2.18);
  }
  return visible*ripple;
 }
`
