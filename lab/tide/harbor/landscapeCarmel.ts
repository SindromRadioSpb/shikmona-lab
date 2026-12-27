import data from './geography.json'
import buildings from './landscapeCity.json'
import {SimplexNoise} from 'three/addons/math/SimplexNoise.js'
import type {Terrain} from './landscapeHabitat'

// A coarse, temporary occupancy grid keeps groves below houses and at the
// verges of mapped roads. Four metres is smaller than one distant crown.
function occupied(){
 const pixels=new Uint8Array(350*700)
 function rectangle(x0:number,z0:number,x1:number,z1:number){
  const left=Math.max(0,Math.floor(-x1/4)),right=Math.min(349,Math.floor(-x0/4))
  const top=Math.max(0,350+Math.floor(z0/4)),bottom=Math.min(699,350+Math.floor(z1/4))
  if(right<left)return
  for(let j=top;j<=bottom;j++)pixels.fill(1,350*j+left,350*j+right+1)
 }
 for(const row of buildings){
  const points=row[2] as number[][]
  let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity
  for(const [x,z] of points){x0=Math.min(x,x0);x1=Math.max(x,x1);z0=Math.min(z,z0);z1=Math.max(z,z1)}
  rectangle(x0,z0,x1,z1)
 }
 for(const row of data.roads){
  const pts=row[1] as number[][],width=row[0] as number
  for(let j=1;j<pts.length;j++){
   const [x,z]=pts[j-1],dx=pts[j][0]-x,dz=pts[j][1]-z
   const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/4)),r=width*.43
   for(let i=0;i<=n;i++)rectangle(x+dx*i/n-r,z+dz*i/n-r,x+dx*i/n+r,z+dz*i/n+r)
  }
 }
 return (x:number,z:number)=>pixels[Math.floor(-x/4)+350*(350+Math.floor(z/4))]
}

// The folded west face in 041/102 and 138 has dense, low belts of trees in
// hollows between streets. Use the DEM gradient to grow those belts laterally.
export function carmelGroves(height:Terrain,add:(x:number,z:number,y:number,h:number,tile:number,tone:number)=>void){
 const blocked=occupied()
 let seed=62415
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
 const noise=new SimplexNoise({random})
 for(let i=0;i<1470;i++){
  const x=-127-random()**1.38*1030,z=-1230+random()*2060
  const y=height(x,z)
  if(y<5||y>154)continue
  const a=height(x+14,z)-height(x-14,z),b=height(x,z+14)-height(x,z-14)
  const orientation=Math.atan2(a,-b)+.65*random()
  const c=Math.cos(orientation),s=Math.sin(orientation)
  const grove=noise.noise(x*.006,z*.006)*.5+.5
  if(grove<.18&&Math.abs(a)+Math.abs(b)<6)continue
  const length=24+random()*91,width=9+random()*24
  for(let j=0;j<30;j++){
   const u=(random()-.5)*length,v=(random()-.5)*width
   const X=x+c*u-s*v,Z=z+s*u+c*v
   if(X> -120||blocked(X,Z))continue
   const floor=height(X,Z)
   if(floor<4.2)continue
   const tall=random()<.55
   // The high ridge seen in 085 has a low crown line. Leave the mapped
   // tree heights intact, taper only the supplementary shrub layer.
   const ridge=Math.min(1,Math.max(0,(floor-76)/35))
   const h=(tall?5.2+random()*5.8:2.4+random()*3.7)*(1-.83*ridge*ridge*(3-2*ridge))
   add(X,Z,floor-h*.11,h,(tall?0:2)+(random()<.5?0:1),.57+.73*grove+.31*random())
  }
 }
}
