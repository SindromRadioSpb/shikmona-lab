import * as T from 'three'

// Limits of the surveyed southern beach, in the unrotated harbour frame.
const main={west:14,south:-132,width:49,length:110}
const extension={west:31,south:-243,width:47,length:122}
export const contactCoordinates=`
 vec2 beachUV(vec2 p){return (p-vec2(${main.west}.,${main.south}.))/vec2(${main.width}.,${main.length}.);}
 vec2 southUV(vec2 p){return (p-vec2(${extension.west}.,${extension.south}.))/vec2(${extension.width}.,${extension.length}.);}
 float southernWash(vec2 p){
  return smoothstep(124.,137.,-p.y)*(1.-smoothstep(211.,237.,-p.y))*
   smoothstep(31.,38.,p.x)*(1.-smoothstep(70.,78.,p.x));
 }
 float swashPhase(vec2 p,float t,float d){
  // Low spurs on the southern shelf spread a crest into short tongues.
  // The wet ground and the water use the same phase at a given station.
  float bend=southernWash(p)*(.32*sin(.62*p.y+.24*p.x-.39*t)+.16*sin(1.23*p.y+.48*t));
  return d*1.11+t*1.41+.48*sin(p.y*.16+t*.27)+.34*sin(p.x*.13-p.y*.064)+bend;
 }
 // A short steep front followed by a longer return. No discontinuity
 // at the end of the period, even while a wave group is changing strength.
 float shorePulse(float phase){
  float a=phase-1.5707963;
  float u=.5+.5*cos(a+.39*(cos(a)-1.));
  return u*u;
 }
 float swashPack(vec2 p,float t){
  return .48+.52*pow(.5+.5*sin(p.y*.09+t*.41),.8);
 }
`

/**
 * Fill the spare channels of the broad optical depth map with the actual
 * rendered height of the sloping southern strand. Rasterising the indexed
 * faces (rather than re-evaluating noise hundreds of thousands of times)
 * gives consistent crossings when the water peels off a bank.
 */
export function imprintStrand(geometry:T.BufferGeometry,depth:T.DataTexture,extend=false){
 // Both windows are inside the continuous land mesh. Use the same
 // opacity channel for a second, independent elevation survey only when
 // both registrations are requested. RG retains its offshore meaning.
 raster(geometry,depth,main,2)
 if(extend)raster(geometry,depth,extension,3)
 depth.needsUpdate=true
}
function raster(geometry:T.BufferGeometry,depth:T.DataTexture,{west,south,width,length}:typeof main,channel:2|3){
 const position=geometry.getAttribute('position'),ix=geometry.getIndex()!.array
 const {width:w,height:h}=depth.image
 const pixels=depth.image.data as Uint8Array
 const cs=Math.cos(38*Math.PI/180),sn=Math.sin(38*Math.PI/180)
 const uv=new Float32Array(position.count*2)
 for(let i=0;i<position.count;i++){
  const x=position.getX(i)-9,z=position.getZ(i)-6
  uv[2*i]=(cs*x+sn*z-west)*w/width-.5
  uv[2*i+1]=(cs*z-sn*x-south)*h/length-.5
 }
 for(let k=0;k<ix.length;k+=3){
  const a=ix[k]*2,b=ix[k+1]*2,c=ix[k+2]*2
  const x=uv[a],z=uv[a+1],x1=uv[b],z1=uv[b+1],x2=uv[c],z2=uv[c+1]
  const left=Math.max(0,Math.ceil(Math.min(x,x1,x2))),right=Math.min(w-1,Math.floor(Math.max(x,x1,x2)))
  if(left>right)continue
  const top=Math.max(0,Math.ceil(Math.min(z,z1,z2))),bottom=Math.min(h-1,Math.floor(Math.max(z,z1,z2)))
  if(top>bottom)continue
  const dx=x1-x,dz=z1-z,ex=x2-x,ez=z2-z,det=dx*ez-dz*ex
  if(Math.abs(det)<1e-8)continue
  const y=position.getY(a/2),v1=position.getY(b/2)-y,v2=position.getY(c/2)-y
  for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
   const u=((i-x)*ez-(j-z)*ex)/det,v=((j-z)*dx-(i-x)*dz)/det
   if(u<-.00001||v<-.00001||u+v>1.00001)continue
   const idx=4*(i+j*w)
   const value=T.MathUtils.clamp((y+v1*u+v2*v+.6)/1.8,0,1)
   pixels[idx+channel]=Math.round(value*255)
   if(channel===2)pixels[idx+3]=255
  }
 }
}
