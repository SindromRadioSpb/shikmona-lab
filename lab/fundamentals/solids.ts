import * as T from 'three'

// True circular wall with a tangential bevel and separate face normals.
// Profiles (radius,z) are in mm, progressing from the axis out around the rim.
export function turned(radius:number,height:number,bevel:number,angle=112){
 const r=radius,h=height/2,b=Math.min(height*.23,r*.12,bevel)
 const path=[ [0,-h],[r-b,-h],[r-b*.29,-h+b*.29],[r,-h+b],[r,h-b],[r-b*.29,h-b*.29],[r-b,h],[0,h] ]
 return new T.LatheGeometry(path.map(([x,y])=>new T.Vector2(x,y)),angle).rotateX(Math.PI/2)
}

// Preserve the bore diameter and its actual offset independently of the outside.
// The gauge has a sharp entry at z=0, even if its outside is chamfered.
export function sleeve(r:number,h:number,inner:number,ex:number,ey:number,gauge=false){
 const outer=.12,lip=gauge?0:.09,top=.10
 const loops=[
  [r-outer,0,0,0,0,-1],[r,outer,0,0,1,0],[r,h-outer,0,0,1,0],[r-outer,h,0,0,0,1],
  [inner+top,h,ex,ey,0,1],[inner,h-top,ex,ey,-1,0],[inner,lip,ex,ey,-1,0],
  ...(gauge?[]:[[inner+lip,0,ex,ey,0,-1]])
 ]
 const pos:number[]=[],norm:number[]=[],indices:number[]=[]
 const steps=192
 for(let i=0;i<loops.length;i++){
  const [a,b]=[loops[i],loops[(i+1)%loops.length]]
  const from=pos.length/3
  for(let j=0;j<=steps;j++){
   const t=j*2*Math.PI/steps,x=Math.cos(t),y=Math.sin(t)
   for(const q of [a,b]){
    pos.push(q[0]*x+q[2],q[0]*y+q[3],q[1])
    const bevel=a[1]!==b[1]&&a[0]!==b[0]
    const nr=bevel?.7071*(a[4]+b[4]):a[1]===b[1]?0:q[4]
    const nz=bevel?.7071*(a[5]+b[5]):a[1]===b[1]?(a[1]===0?-1:1):q[5]
    norm.push(x*nr,y*nr,nz)
   }
   const at=from+2*j
   if(j<steps)indices.push(at,at+2,at+1,at+2,at+3,at+1)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
 g.setIndex(indices)
 return g
}

// Real diagonal cut facets on the outside of the check ring.
export function knurl(r:number,h:number){
 const n=168,rows=8,pos:number[]=[],indices:number[]=[]
 for(let j=0;j<=rows;j++){
  for(let i=0;i<n;i++){
   const a=2*Math.PI*i/n
   const v=r+((i+j)%2?.040:0)
   pos.push(v*Math.cos(a),v*Math.sin(a),j*h/rows)
   if(j===rows)continue
   const p=j*n+i,q=j*n+(i+1)%n
   if((i+j)%2)indices.push(p,q,p+n,q,q+n,p+n)
   else indices.push(p,q,q+n,p,q+n,p+n)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setIndex(indices)
 const flat=g.toNonIndexed();g.dispose();flat.computeVertexNormals()
 return flat
}
export function inscription(){
 const canvas=document.createElement('canvas')
 canvas.height=176;canvas.width=1024
 const c=canvas.getContext('2d')!
 c.font='62px "Segoe UI", sans-serif'
 c.fillStyle='#161c21'
 c.textAlign='center';c.textBaseline='middle'
 c.fillText('⌀10,100   •   mm',512,88)
 const t=new T.CanvasTexture(canvas)
 t.anisotropy=8;t.colorSpace=T.SRGBColorSpace
 return new T.MeshBasicMaterial({map:t,transparent:true,opacity:.9,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1})
}
