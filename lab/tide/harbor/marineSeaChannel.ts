import * as T from 'three'

// The tall shoulders of the channel are a closed Blender mesh. Their
// former 2.4 m height map was clipped at +0.8 m and also included the
// footprint of a wider inferred base. Project the actual upper surface
// for shadow and reflection rays, preserving all the survey channels
// used by the rest of the reef.
export const channelBounds={x:35,z:-68.6,width:7,depth:3.9}
export const channelGLSL=`
 vec2 shoulderUV(vec2 p){
  return (p-vec2(35.,-68.6))/vec2(7.,3.9);
 }
 float rockHeight(vec2 p){
  vec2 uv=shoulderUV(p);
  float h=-1.4;
  if(min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y))>=0.)
   h=textureLod(selectedBank,uv,0.).b*2.8-1.4;
  else h=textureLod(selectedBank,(p-vec2(25.,-79.))/vec2(30.,29.),0.).r*2.4-1.6;
  return h;
 }
`

/** Orthographic upper envelope. Existing red, green and alpha remain
 * registered to the full bank, blue resolves 7 × 3.9 m in the notch. */
export function rasterChannel(g:T.BufferGeometry,pixels:Uint8ClampedArray,w:number,h:number){
 const p=g.getAttribute('position'),faces=g.getIndex()?.array
 const {x,z,width,depth}=channelBounds
 for(let k=2;k<pixels.length;k+=4)pixels[k]=0
 const xy=new Float32Array(p.count*2)
 for(let i=0;i<p.count;i++){
  xy[2*i]=(p.getX(i)-x)*w/width-.5
  xy[2*i+1]=(p.getZ(i)-z)*h/depth-.5
 }
 for(let k=0;k<(faces?.length??p.count);k+=3){
  const a=faces?.[k]??k,b=faces?.[k+1]??k+1,c=faces?.[k+2]??k+2
  const u=xy[2*a],v=xy[2*a+1]
  const du=xy[2*b]-u,dv=xy[2*b+1]-v,eu=xy[2*c]-u,ev=xy[2*c+1]-v
  const area=du*ev-dv*eu
  if(Math.abs(area)<1e-7)continue
  const i0=Math.max(0,Math.ceil(u+Math.min(0,du,eu))),i1=Math.min(w-1,Math.floor(u+Math.max(0,du,eu)))
  const j0=Math.max(0,Math.ceil(v+Math.min(0,dv,ev))),j1=Math.min(h-1,Math.floor(v+Math.max(0,dv,ev)))
  const level=p.getY(a),dh=p.getY(b)-level,eh=p.getY(c)-level
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
   const s=((i-u)*ev-(j-v)*eu)/area,t=((j-v)*du-(i-u)*dv)/area
   if(s<-.00001||t<-.00001||s+t>1.00001)continue
   const id=(i+j*w)*4+2
   pixels[id]=Math.max(pixels[id],(level+s*dh+t*eh+1.4)*255/2.8)
  }
 }
}

export function registerChannel(texture:T.Texture,g:T.BufferGeometry){
 const image=texture.image as HTMLImageElement,canvas=document.createElement('canvas')
 const w=canvas.width=image.naturalWidth,h=canvas.height=image.naturalHeight
 const ctx=canvas.getContext('2d',{willReadFrequently:true})!
 ctx.drawImage(image,0,0)
 const pixels=ctx.getImageData(0,0,w,h)
 rasterChannel(g,pixels.data,w,h)
 ctx.putImageData(pixels,0,0)
 texture.image=canvas
 texture.needsUpdate=true
}
