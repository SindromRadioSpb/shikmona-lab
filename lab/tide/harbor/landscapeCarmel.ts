import {inAvenue} from './distantTerrain'
import {nearCycle} from './cycleProfile'
import data from './geography.json'
import buildings from './landscapeCity.json'
import transit from './yardSurveyTransit.json'
import {SimplexNoise} from 'three/addons/math/SimplexNoise.js'
import * as T from 'three'
import type {Terrain} from './landscapeHabitat'
import type {RidgeContact} from './ridgeContact'
import rockUrl from './shore-kurkar.jpg'

// Dry strips beside the railway are visually important in 065/085. Keep
// trees out of the ballast, streets and mapped houses. The result is used
// only while instancing vegetation, not as a replacement for map geometry.
export function exclusion(){
 const W=1320,H=1600,grid=new Uint8Array(W*H)
 function rectangle(x0:number,z0:number,x1:number,z1:number,value:number){
  const l=Math.max(0,Math.floor((x0+2400)/2)),r=Math.min(W-1,Math.floor((x1+2400)/2))
  const t=Math.max(0,Math.floor((z0+2000)/2)),b=Math.min(H-1,Math.floor((z1+2000)/2))
  if(r<l)return
  for(let j=t;j<=b;j++)grid.fill(value,j*W+l,j*W+r+1)
 }
 for(const row of buildings){
  const points=row[2] as number[][]
  let z0=Infinity,z1=-Infinity
  for(const [,z] of points){z0=Math.min(z,z0);z1=Math.max(z,z1)}
  // Follow the true polygon at two-metre scanline spacing. The former
  // axis-aligned exclusion rectangles erased entire gardens beside the
  // oblique apartment blocks adjoining the railway.
  const scan:number[]=[]
  for(let z=Math.floor(z0/2)*2+1;z<z1+2;z+=2){
   scan.length=0
   for(let i=0;i<points.length;i++){
    const [x,a]=points[i],[u,b]=points[(i+1)%points.length]
    if((a>z)===(b>z))continue
    scan.push(x+(u-x)*(z-a)/(b-a))
   }
   scan.sort((a,b)=>a-b)
   for(let i=0;i+1<scan.length;i+=2)rectangle(scan[i]-1.6,z-1.6,scan[i+1]+1.6,z+1.6,1)
  }
 }
 function trace(pts:number[][],r:number,value:number){
  for(let j=1;j<pts.length;j++){
   const [x,z]=pts[j-1],dx=pts[j][0]-x,dz=pts[j][1]-z
   const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/2))
   for(let i=0;i<=n;i++)rectangle(x+dx*i/n-r,z+dz*i/n-r,x+dx*i/n+r,z+dz*i/n+r,value)
  }
 }
 for(const row of data.roads)trace(row[1] as number[][],(row[0] as number)*.52+.25,2)
 for(const tr of transit.tracks)trace(tr,3.8,3)
 return (x:number,z:number)=>{
  if(inAvenue(x,z)||nearCycle(x,z))return 2
  const i=Math.floor((x+2400)/2),j=Math.floor((z+2000)/2)
  return i<0||i>=W||j<0||j>=H?0:grid[i+W*j]
 }
}

type Cover=(x:number,z:number,y:number,h:number,tile:number,tone:number)=>void
/** The west slope is a mosaic of dry bench, low maquis and darker pockets
 * of trees. Allow groves to cross the 20 m DEM rows. Stronger vegetation in
 * concavities, exposed limestone on convex steep faces. */
export function carmelGroves(height:Terrain,blocked:ReturnType<typeof exclusion>,add:Cover){
 let seed=62415
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
 const noise=new SimplexNoise({random})
 const smooth=T.MathUtils.smoothstep
 for(let i=0;i<2340;i++){
  const x=127-random()*1510,z=-1520+random()*2200
  const y=height(x,z)
  if(y<7.2||Math.hypot(x,z)<207)continue
  const e=height(x+24,z),w=height(x-24,z),n=height(x,z+24),south=height(x,z-24)
  const a=e-w,b=n-south
  const hollow=T.MathUtils.clamp((e+w+n+south-4*y)/11,-1,1)
  const orientation=Math.atan2(a,-b)+.39*(random()-.5)
  const c=Math.cos(orientation),s=Math.sin(orientation)
  const cover=.48+noise.noise(x*.007,z*.009)*.43+.22*hollow
  const forest=cover>.64&&y>12
  const length=23+random()*93,width=9+random()*29
  const samples=8+Math.floor(smooth(cover,.16,.83)*28)
  if(cover<.20)continue
  for(let j=0;j<samples;j++){
   const u=(random()-.5)*length,v=(random()-.5)*width
   const X=x+c*u-s*v,Z=z+s*u+c*v
   if(blocked(X,Z)||Math.hypot(X,Z)<178)continue
   const floor=height(X,Z)
   if(floor<5.9)continue
   const fade=smooth(floor,5.9,16)
   const tall=random()<(forest?.47:.14)*fade
   const ridge=smooth(floor,98,148)
   const h=(tall?4.1+random()*6.1:1.05+random()**.7*3.8)*(.65+.35*fade)*(1-.41*ridge)
   const tile=tall?(random()<.09?4:random()<.5?1:0):random()<.54?2:3
   add(X,Z,floor,h,tile,.46+.42*cover+.36*random())
  }
 }
 // The first row of streets needs shorter trees and shrub fringes below
 // the apartment blocks. Do not align them in a continuous straight row.
 for(const road of data.roads){
  const width=road[0] as number,pts=road[1] as number[][]
  if(width<4)continue
  for(let i=1;i<pts.length;i++){
   const [x,z]=pts[i-1],dx=pts[i][0]-x,dz=pts[i][1]-z,l=Math.hypot(dx,dz)
   if(Math.hypot(x,z)>1370||l<.1)continue
   for(let k=6*random();k<l;k+=8+random()*16){
    const offset=(width*.5+3.6+random()*4)*(random()<.5?-1:1)
    const X=x+(dx*k+dz*offset)/l,Z=z+(dz*k-dx*offset)/l
    if(Math.hypot(X,Z)<172||blocked(X,Z))continue
    const floor=height(X,Z)
    if(floor<3.7)continue
    add(X,Z,floor,3.8+random()*6,random()<.12?4:random()<.5?1:0,.65+random()*.6)
    for(let j=0;j<4;j++){
     const t=random()*12-6,xx=X+t*dx/l,zz=Z+t*dz/l
     if(!blocked(xx,zz))add(xx,zz,height(xx,zz),1.62+random()*2,random()<.45?2:3,.58+random()*.53)
    }
   }
  }
 }
}

// Small sections of exposed strata behind the highway in 087/138. The
// buried part extends below the steepest local samples. Most faces are
// hidden in the hillside, leaving a broken crest in the exposed cuts.
export async function ledgeRock(){
 const map=await new T.TextureLoader().loadAsync(rockUrl)
 map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping
 return map
}
export function escarpments(height:Terrain,blocked:ReturnType<typeof exclusion>,map:T.Texture,shade:RidgeContact){
 let state=987342
 const rand=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296
 const matrices:T.Matrix4[]=[],colors:T.Color[]=[]
 const axis=new T.Vector3(0,1,0)
 for(let i=0;i<2120;i++){
  const x=-212-rand()*962,z=-1200+rand()*1784,y=height(x,z)
  if(y<12||y>174||blocked(x,z))continue
  const a=height(x+12,z)-height(x-12,z),b=height(x,z+12)-height(x,z-12)
  const grade=Math.hypot(a,b)
  if(grade<3.93+rand()*4.35||rand()>.73+.24*Math.sin(y*.68+z*.027))continue
  const angle=Math.atan2(a,-b)
  const c=Math.cos(angle),s=Math.sin(angle)
  const length=14+rand()*26
  for(let j=0;j<7;j++){
   const u=(rand()-.5)*length,v=(rand()-.5)*4.1
   const X=x+c*u-s*v,Z=z+s*u+c*v
   if(blocked(X,Z))continue
   const h=.78+rand()*1.26,wide=2.1+rand()*4.6
   const orientation=new T.Quaternion().setFromAxisAngle(axis,-angle+(rand()-.5)*.35)
   matrices.push(new T.Matrix4().compose(new T.Vector3(X,height(X,Z)-h*.24,Z),orientation,new T.Vector3(wide,h,1.46+rand()*1.62)))
   colors.push(new T.Color(0xd5c7ab).lerp(new T.Color(0x8e816c),rand()))
   shade.plant(X,Z,wide,wide*.8,.34)
  }
 }
 // Low continuous ledges breaking into irregular patches of calcarenite.
 const granite=new T.BufferGeometry(),points:number[]=[],index:number[]=[]
 for(let ring=0;ring<4;ring++){
  for(let i=0;i<9;i++){
   const a=2*Math.PI*i/9,r=[1.03,.96,.86,.66][ring]*(.87+.24*rand())
   const h=[-1.32,.03,.41,.66][ring]
   const k=9*ring+i,next=9*ring+(i+1)%9
   points.push(r*Math.cos(a)+.037*ring,h+.14*rand()+.074*Math.cos(a),r*Math.sin(a))
   if(ring>0)index.push(k-9,k,next,next,next-9,k-9)
   if(ring===3)index.push(k,36,next)
  }
 }
 points.push(.15,.79,-.21)
 granite.setAttribute('position',new T.Float32BufferAttribute(points,3))
 granite.setIndex(index)
 granite.computeVertexNormals()
 const mat=new T.MeshStandardMaterial({map,roughness:.92,envMapIntensity:.39})
 mat.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 strataP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n strataP=(instanceMatrix*vec4(position,1.)).xyz;')
  s.fragmentShader='varying vec3 strataP;\n'+s.fragmentShader.replace('#include <map_fragment>',`
   vec3 deposit=texture2D(map,vec2(strataP.x*.22+strataP.z*.19,strataP.y*.68)).rgb;
   float stone=dot(deposit,vec3(.29,.60,.11));
   float seam=abs(fract(.95*strataP.y+.23*deposit.r+.012*strataP.x)-.5);
   float fissure=(1.-smoothstep(.018,.146,seam))*(1.-smoothstep(.31,1.,fwidth(strataP.y)));
   diffuseColor.rgb*=vec3(.196+.93*stone)*vec3(1.,1.01,1.05)*(1.-.31*fissure);`)
 }
 const mesh=new T.InstancedMesh(granite,mat,matrices.length)
 mesh.name='Carmel limestone benches'
 matrices.forEach((m,i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,colors[i])})
 return mesh
}
