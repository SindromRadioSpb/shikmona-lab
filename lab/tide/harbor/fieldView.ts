import * as T from 'three'

// The ground survey is on the GPU. Instead of copying its height map back
// every frame, intersect the *whole possible stem column* with the view.
// Widen each plane by a bound for the geometry and wind displacement.
export function columnVisible(planes:T.Plane[],x:number,z:number,reach:number){
 let low=.49,high=300
 for(let k=0;k<planes.length;k++){
  const {normal:n,constant}=planes[k]
  const delta=x*n.x+z*n.z+constant+reach
  if(n.y>0)low=Math.max(low,-delta/n.y)
  else if(n.y<0)high=Math.min(high,-delta/n.y)
  else if(delta<0)return false
  if(low>high)return false
 }
 return true
}

/** Compact only the costly foreground meshes. The cheap two-plane
 * impostors farther out keep their fixed GPU buffers. The position of
 * a root in the shader always comes from the original unmodified seed. */
export function seedWindow(g:T.InstancedBufferGeometry,span:number,growth:number|'stone',sight=Infinity,chosen?:(x:number,z:number,lot:number)=>boolean){
 // The choice per root is kept until the lattice window wraps that root.
 const roots=chosen?new Float64Array(g.getAttribute('fieldSeed').count*2).fill(Infinity):undefined,grows=new Uint8Array(roots?roots.length/2:0)
 const source=g.getAttribute('fieldSeed').array.slice() as Float32Array
 const output=g.getAttribute('fieldSeed') as T.InstancedBufferAttribute
 output.setUsage(T.DynamicDrawUsage)
 const p=g.getAttribute('position')
 let radius=0,lift=0
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  radius=Math.max(radius,Math.hypot(x,y,z))
  lift=Math.max(lift,Math.abs(y))
 }
 const stones=growth==='stone',scale=stones?2.44:growth*1.45
 const height=lift*scale
 // Bending is proportional to lifted height squared. A visitor can also
 // press stalks aside, but only within 62 cm of the camera.
 const free=radius*scale+.051+(stones?0:.665*height*height)
 const pressed=free+(stones?0:height*1.11)
 const prev=new T.Vector2(Infinity,Infinity),clip=new T.Matrix4().makeScale(0,0,0)
 return (frustum:T.Frustum,view:T.Matrix4,centre:T.Vector2,eye:T.Vector3)=>{
  if(prev.equals(centre)&&clip.equals(view))return
  prev.copy(centre);clip.copy(view)
  let used=0,changed=false
  for(let i=0;i<source.length;i+=3){
   const u=source[i],v=source[i+1]
   // Toroidal lattice, identical to placement() in coastField. At a
   // wrapping boundary both candidates have faded to exactly zero.
   const x=span*(u+Math.floor(centre.x/span-u+.5))
   const z=span*(v+Math.floor(centre.y/span-v+.5))
   if(Math.max(Math.abs(x-centre.x),Math.abs(z-centre.y))>span*.491)continue
   if((x-eye.x)**2+(z-eye.z)**2>sight*sight)continue
   if(roots){
    const k=i/3
    if(roots[2*k]!==x||roots[2*k+1]!==z){roots[2*k]=x;roots[2*k+1]=z;grows[k]=+chosen!(x,z,source[i+2])}
    if(!grows[k])continue
   }
   const reach=Math.abs(x-eye.x)<.63&&Math.abs(z-eye.z)<.63?pressed:free
   if(!columnVisible(frustum.planes,x,z,reach))continue
   const at=used++*3
   if(output.array[at]!==u||output.array[at+1]!==v||output.array[at+2]!==source[i+2]){
    changed=true
    output.array[at]=u;output.array[at+1]=v;output.array[at+2]=source[i+2]
   }
  }
  if(changed)output.needsUpdate=true
  g.instanceCount=used
 }
}
