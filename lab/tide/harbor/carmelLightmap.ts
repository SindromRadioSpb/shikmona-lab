import * as T from 'three'

// The directional shadow volume follows the visitor and cannot cover the
// entire ridge. A single greyscale atlas carries local cast shadows on
// walls and roofs, using the same clear-sky direction as marineLight().
const cos=Math.cos(38*Math.PI/180),sin=Math.sin(38*Math.PI/180)
const towardSun={x:(35*cos+53*sin)/78,z:(35*sin-53*cos)/78}

export class CarmelLightmap {
 readonly texture:T.DataTexture
 private readonly size:number
 private readonly pixels:Uint8Array
 private readonly skyline:Uint16Array
 constructor(compact:boolean){
  this.size=compact?1024:2048
  this.skyline=new Uint16Array(this.size).fill(2)
  this.pixels=new Uint8Array(this.size*this.size)
  this.texture=new T.DataTexture(this.pixels,this.size,this.size,T.RedFormat)
  this.texture.magFilter=T.LinearFilter
  this.texture.minFilter=T.LinearMipMapLinearFilter
  this.texture.generateMipmaps=true
  this.texture.needsUpdate=true
 }
 // Give the near facades most of the texels. Reserve (0,0) as clear
 // and keep two pixels between allocations for bilinear sampling.
 surface(x0:number,y0:number,w:number,h:number,distance:number){
  if(distance>705||w<2.25||h<1)return
  const size=this.size
  const scale=(size/2048)*(distance<405?5.3:distance<557?2.68:1.49)
  const width=Math.ceil(w*scale)+3,height=Math.ceil(h*scale)+3
  if(width>size)return
  // A chart for a long slab should not reserve an entire row of the
  // atlas at that height. Pack at the lowest free run of columns.
  let best=-1,level=size-height+1
  search:for(let x=0;x<=size-width;x++){
   let y=0
   for(let k=x;k<x+width;k++){
    const value=this.skyline[k]
    if(value>=level){x=k;continue search}
    y=Math.max(y,value)
   }
   best=x;level=y
  }
  if(best<0)return
  this.skyline.fill(level+height,best,best+width)
  const left=best+1,top=level+1,pixels=this.pixels
  const right=left+width-3,base=top+Math.ceil(h*scale)
  const ox=left+0.5-x0*scale,oy=top+0.5-y0*scale
  // Soft-edged, rotated footprint in metres. Shadow opacity accumulates
  // by maximum, so adjacent pieces of the same object do not double up.
  function print(x:number,y:number,width:number,height:number,angle:number,strength:number){
   const cx=ox+scale*x-.5,cy=oy+scale*y-.5
   const a=Math.cos(angle),b=Math.sin(angle)
   const rx=.5*scale*width,ry=.5*scale*height
   const dx=Math.abs(a)*rx+Math.abs(b)*ry+1,dy=Math.abs(b)*rx+Math.abs(a)*ry+1
   const xmin=Math.max(left,Math.ceil(cx-dx)),xmax=Math.min(right,Math.floor(cx+dx))
   const ymin=Math.max(top,Math.ceil(cy-dy)),ymax=Math.min(base,Math.floor(cy+dy))
   for(let j=ymin;j<=ymax;j++){
    const v=j-cy
    for(let i=xmin;i<=xmax;i++){
     const u=i-cx
     const edge=Math.min(rx-Math.abs(a*u+b*v),ry-Math.abs(a*v-b*u))
     if(edge<=-.65)continue
     const k=i+j*size
     pixels[k]=Math.max(pixels[k],Math.round(255*strength*Math.min(1,.5+.77*edge)))
    }
   }
  }
  return {
   uv(out:number[],x:number,y:number){out.push((ox+x*scale)/size,(oy+y*scale)/size)},
   print,
   roof(x:number,z:number,w:number,d:number,angle:number,lift:number,solid=true){
    const dx=-towardSun.x*lift,dz=-towardSun.z*lift
    print(x,z,w+.21,d+.21,angle,solid?.41:.18)
    if(solid)print(x+dx*.5,z+dz*.5,w,d,angle,.75)
    print(x+dx,z+dz,w,d,angle,.93)
   },
   // Wall axes are distance along the edge and depth down from the roof.
   wall(x:number,y:number,w:number,h:number,depth:number,tx:number,tz:number,nx:number,nz:number){
    print(x,y,w+.26,h+.24,0,.34)
    const sun=towardSun.x*nx+towardSun.z*nz
    if(sun<.08)return
    const down=depth/sun,along=-down*(towardSun.x*tx+towardSun.z*tz)
    const count=Math.min(7,Math.max(1,Math.ceil(down*scale*.72)))
    for(let k=1;k<=count;k++){
     print(x+along*k/count,y+down*k/count,w,h+down/count,0,.89)
    }
   }
  }
 }
}
export type HouseSurface=ReturnType<CarmelLightmap['surface']>
