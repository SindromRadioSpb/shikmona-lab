import type {BufferGeometry} from 'three'

type Vertex=(u:number,v:number)=>number

/**
 * Tessellate each headland tile independently. A subcell at a resolution
 * transition borrows only the extra vertices on its shared edge. Keeping
 * the other rows intact avoids a long fan flattening the entire storm berm.
 * All resolutions are powers of two, so all shared fractions coincide.
 */
export function tileFaces(triangles:number[],n:number,sides:number[],at:Vertex){
 let last:number[]=[]
 const split=sides.some(side=>side>n)
 for(let row=0;row<=n;row++){
  const next:number[]=[]
  for(let u=0;u<=n;u++)next.push(at(u/n,row/n))
  if(row)for(let u=0;u<n;u++){
   const v=row-1
   if(!split||!((u===0&&sides[0]>n)||(row===n&&sides[1]>n)||
    (u===n-1&&sides[2]>n)||(v===0&&sides[3]>n))){
    triangles.push(last[u],next[u],last[u+1],next[u],next[u+1],last[u+1])
    continue
   }
   const ring:number[]=[]
   const border=[u===0,row===n,u===n-1,v===0]
   for(let edge=0;edge<4;edge++){
    const count=border[edge]?Math.max(1,sides[edge]/n):1
    for(let i=0;i<count;i++){
     const f=i/count
     const dx=edge===0?0:edge===1?f:edge===2?1:1-f
     const dz=edge===0?f:edge===1?1:edge===2?1-f:0
     ring.push(at((u+dx)/n,(v+dz)/n))
    }
   }
   const middle=at((u+.5)/n,(v+.5)/n)
   for(let k=0;k<ring.length;k++)triangles.push(middle,ring[k],ring[(k+1)%ring.length])
  }
  last=next
 }
}

function interval(axis:number[],value:number){
 let lo=0,hi=axis.length-1
 if(value<axis[lo]||value>axis[hi])return -1
 while(hi-lo>1){
  const m=(hi+lo)>>>1
  if(axis[m]<=value)lo=m
  else hi=m
 }
 return lo
}

/** Search the actual original triangle indices, not a second height field.
 * Each bucket is one 5 m cell in the walk area. Positions and indices are
 * the already-uploaded arrays and stay alive only as long as the terrain. */
export function triangleSurface(geo:BufferGeometry,xs:number[],zs:number[],offsets:Uint32Array){
 const pos=geo.getAttribute('position').array,ix=geo.getIndex()!.array
 return (x:number,z:number)=>{
  const col=interval(xs,x),row=interval(zs,z)
  if(col<0||row<0)return
  const cell=row*(xs.length-1)+col
  for(let k=offsets[cell],end=offsets[cell+1];k<end;k+=3){
   const a=3*ix[k],b=3*ix[k+1],c=3*ix[k+2]
   const ax=pos[a],az=pos[a+2],bx=pos[b]-ax,bz=pos[b+2]-az,cx=pos[c]-ax,cz=pos[c+2]-az
   const det=bx*cz-bz*cx
   if(Math.abs(det)<1e-9)continue
   const u=((x-ax)*cz-(z-az)*cx)/det,v=(bx*(z-az)-bz*(x-ax))/det
   if(u<-.00002||v<-.00002||u+v>1.00002)continue
   return pos[a+1]+(pos[b+1]-pos[a+1])*u+(pos[c+1]-pos[a+1])*v
  }
 }
}
