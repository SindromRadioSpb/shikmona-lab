import {MathUtils} from 'three'

export type Plan=[number,number]
export const lane:Plan[]=[[-81,1.32],[-67,7.02],[-52,9.5],[-38,10.2],[-24.1,10.4]]
export const laneLevel=(x:number)=>1.625+.075*MathUtils.smoothstep(x,-69,-48)
export const fenceOffset=4.63
export const vergeRise=.121
export function laneEdge(i:number,side:number):Plan{
 const [x,z]=lane[i],a=lane[Math.max(0,i-1)],b=lane[Math.min(lane.length-1,i+1)]
 const len=Math.hypot(b[0]-a[0],b[1]-a[1])
 return [x-side*(b[1]-a[1])/len,z+side*(b[0]-a[0])/len]
}
// Intersect the offset polyline with a plane of fixed X. Its joins do
// not share the X of the centreline, especially near the bend in 106.
export function laneAt(x:number,side:number){
 let p=laneEdge(0,side)
 for(let i=1;i<lane.length;i++){
  const q=laneEdge(i,side)
  if(x<=q[0]||i===lane.length-1)return MathUtils.lerp(p[1],q[1],(x-p[0])/(q[0]-p[0]))
  p=q
 }
 return p[1]
}
export const hedgePatches:Plan[]=[[-64.19,-59.63],[-58.2,-55.24],[-50.3,-47.26],[-46.8,-39.22]]
export const rosettes:Plan[]=[[-53.07,.84],[-52.52,.39],[-41.81,.69],[-41.32,.42]]

export function inLanePlanting(x:number,z:number){
 if(x< -67||x> -38||z<3||z>16)return false
 if(hedgePatches.some(([a,b])=>x>a-.38&&x<b+.38)&&z>laneAt(x,-3.1)&&z<laneAt(x,-1.78))return true
 for(const [cx,h] of rosettes)if(Math.abs(cx-x)<1.1&&Math.hypot(x-cx,z-laneAt(cx,3.92))<h*.66+.19)return true
 return false
}
