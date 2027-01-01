import * as T from 'three'
import type {WalkSurface} from './navigation'

/** Where the closed thickets of Tel Shikmona stand, in metres of the walking
 * frame. Topology follows the 2021 aerial view of the site: a long belt between
 * the yard and the dirt track, a second mass beside the lane, a dark clump on
 * the landward side of the ruins. Exact outlines are a reconstruction, since
 * the model's car park is not the surveyed one. */
type Outline=readonly (readonly [number,number])[]
export type Thicket={name:string,line:Outline,tall:number,trees:number,species:readonly number[]}
// species: shares of lentisk, buckthorn, saltbush, dead wood
export const thickets:readonly Thicket[]=[
 {name:'yard belt',tall:.92,trees:.035,species:[.44,.27,.17,.12],line:[[-34,-30],[-34.6,-35.6],[-42,-38.2],[-52,-41.2],[-60.6,-42.4],[-64.6,-38],[-64.2,-33],[-50,-31.9]]},
 {name:'track belt',tall:1.12,trees:.15,species:[.42,.34,.12,.12],line:[[-71.6,-23.6],[-70.6,-33],[-72,-43],[-83,-44.4],[-95,-49.6],[-104,-49.4],[-107,-41],[-102,-31],[-95,-23.6],[-83,-23.2]]},
 {name:'lane clump',tall:1.05,trees:.16,species:[.40,.40,.10,.10],line:[[-87,5],[-86.6,12],[-93,18],[-103,15.5],[-109,7],[-105,2.6],[-97,3.2]]},
 {name:'ruin clump',tall:.86,trees:.02,species:[.58,.18,.14,.10],line:[[-23.5,-151],[-22.6,-139],[-27,-129],[-37,-127.5],[-43.5,-138],[-38,-150]]}
]
/** Distance from an outline, positive inside. */
function within(line:Outline,x:number,z:number){
 let best=Infinity,inside=false
 for(let i=0,j=line.length-1;i<line.length;j=i++){
  const [ax,az]=line[i],[bx,bz]=line[j],dx=bx-ax,dz=bz-az
  if((az>z)!==(bz>z)&&x<dx*(z-az)/dz+ax)inside=!inside
  const t=T.MathUtils.clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1)
  best=Math.min(best,Math.hypot(x-ax-t*dx,z-az-t*dz))
 }
 return inside?best:-best
}
/** Metres inside the nearest thicket. Negative on open ground. */
export function thicketDepth(x:number,z:number){
 if(x>-20||x<-112||z>21||z<-154)return -9
 let depth=-9
 for(const t of thickets)depth=Math.max(depth,within(t.line,x,z))
 return depth
}
export const depthIn=(t:Thicket,x:number,z:number)=>within(t.line,x,z)
/** Rounded outline drawn in by `inset`, for a wall that a visitor slides along. */
export function hedgeWall(t:Thicket,inset:number){
 const curve=new T.CatmullRomCurve3(t.line.map(([x,z])=>new T.Vector3(x,0,z)),true,'centripetal')
 const points=curve.getSpacedPoints(Math.round(curve.getLength()/1.6)).slice(0,-1),n=points.length
 return points.map((p,i)=>{
  const a=points[(i+n-1)%n],b=points[(i+1)%n],l=Math.hypot(b.x-a.x,b.z-a.z),nx=(b.z-a.z)/l,nz=-(b.x-a.x)/l
  const side=within(t.line,p.x+nx*.8,p.z+nz*.8)>within(t.line,p.x-nx*.8,p.z-nz*.8)?1:-1
  let d=inset
  // The rounded line swings out at sharp corners: draw the wall back to the outline there.
  for(let k=0;k<12;k++){const out=-within(t.line,p.x+nx*side*d,p.z+nz*side*d);if(out<=0)break;d+=out+.02}
  return [p.x+nx*side*d,p.z+nz*side*d] as [number,number]
 })
}
export function fence(nav:WalkSurface,a:[number,number],b:[number,number],ya:number,yb:number,h:number){
 const p={x:a[0],y:ya,z:a[1]},s={x:b[0],y:yb,z:b[1]}
 nav.add(p,s,{...s,y:yb+h});nav.add(p,{...s,y:yb+h},{...p,y:ya+h})
}
/** A continuous wall just inside the leaves, rounded so that nobody snags. */
export function raiseHedge(nav:WalkSurface,t:Thicket,floor:(x:number,z:number)=>number){
 const wall=hedgeWall(t,.65)
 wall.forEach((a,i)=>{const b=wall[(i+1)%wall.length];fence(nav,a,b,floor(...a)-.6,floor(...b)-.6,3.4)})
}
/** Sight lines of the observation points that low growth must respect. */
const corridors:[number,number,number,number,number,number][]=[ // eye x,z, towards x,z, half angle, metres
 [9,-44,-20,-24,.50,46],[20.52,-139.05,8,-60,.42,70],[50.2,-146.8,53.07,-150.1,.6,14],[37.8,-97.77,37.94,-97.93,.5,9],[42,-76,-2,-7,.24,60],
 [-19.1,-154.38,3.1,-128.3,.62,34],[-143.6,-19.8,-171,56,.30,90],[-52,-8.46,-24,-8.46,.5,30]
]
export function openView(x:number,z:number){
 return corridors.some(([ex,ez,tx,tz,half,reach])=>{const d=Math.hypot(x-ex,z-ez);return d<2.5||d<reach&&Math.abs(Math.atan2((x-ex)*(tz-ez)-(z-ez)*(tx-ex),(x-ex)*(tx-ex)+(z-ez)*(tz-ez)))<half})
}
