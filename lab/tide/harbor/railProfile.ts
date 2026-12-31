import * as T from 'three'
import survey from './yardSurveyTransit.json'

// Chainage zero at the two OSM vertices opposite the pedestrian ramp.
// A common inferred vertical alignment replaces the relief of individual
// roofs and the old shoreline DEM under the two tracks. Heights in metres.
function level(d:number){
 const step=T.MathUtils.smoothstep
 return 6.28+1.67*step(-d,330,860)-1.92*step(-d,35,350)
   +2.78*step(d,-50,378)-4.2*step(d,740,1350)
}
function route(nodes:number[][]){
 const distances=[0]
 for(let i=1;i<nodes.length;i++){
  const [x,z]=nodes[i],a=nodes[i-1]
  distances.push(distances[i-1]+Math.hypot(x-a[0],z-a[1]))
 }
 const zero=distances[nodes.findIndex(([x,z])=>Math.abs(x+293)<5&&Math.abs(z-62)<5)]
 const start=-zero,end=distances.at(-1)!-zero
 const step=3,points:T.Vector3[]=[]
 // Round the joins without cutting across the long straights. Using a
 // moving 24 m window limits the lateral deviation to a fraction of a metre.
 for(let d=start;d<end+step;d+=step){
  const p=new T.Vector3(0,level(d),0)
  for(let j=-12;j<=12;j+=2){
   const s=d+zero+j
   let k=1
   while(k<distances.length-1&&distances[k]<s)k++
   const t=(s-distances[k-1])/(distances[k]-distances[k-1])
   const a=nodes[k-1],b=nodes[k]
   p.x+=T.MathUtils.lerp(a[0],b[0],t)/13
   p.z+=T.MathUtils.lerp(a[1],b[1],t)/13
  }
  points.push(p)
 }
 function sample(d:number,out=new T.Vector3(),cross=0,rise=0){
  const i=T.MathUtils.clamp(Math.floor((d-start)/step),0,points.length-2)
  const a=points[i],b=points[i+1]
  out.lerpVectors(a,b,(d-start)/step-i)
  out.x-=(b.z-a.z)*cross/step;out.z+=(b.x-a.x)*cross/step;out.y+=rise
  return out
 }
 return {sample,start,end,points}
}
export const rails=survey.tracks.map(route)

// Index the corridor once, not a search of both polylines per terrain vertex.
const cells=new Map<number,T.Vector3[]>()
const cell=(x:number,z:number)=>Math.floor(x/32)+256*Math.floor(z/32)
for(const route of rails)for(const p of route.points){
 for(let dx=-32;dx<=32;dx+=32)for(let dz=-32;dz<=32;dz+=32){
  const k=cell(p.x+dx,p.z+dz)
  if(!cells.has(k))cells.set(k,[])
  cells.get(k)!.push(p)
 }
}
function nearest(x:number,z:number){
 const points=cells.get(cell(x,z))
 if(!points)return
 let best=Infinity,hit:T.Vector3|undefined
 for(const p of points){
  const d=(p.x-x)**2+(p.z-z)**2
  if(d<best){best=d;hit=p}
 }
 return hit
}
// Old saved poses can predate the barriers. Never resume inside the line.
export function withinRails(x:number,z:number){
 const p=nearest(x,z)
 return !!p&&Math.hypot(x-p.x,z-p.z)<4.13
}
export function railCut(x:number,z:number,ground:number){
 const p=nearest(x,z)
 if(!p)return ground
 const d=Math.hypot(p.x-x,p.z-z)
 return T.MathUtils.lerp(p.y-.49,ground,T.MathUtils.smoothstep(d,5.5,17))
}
export function nearRail(x:number,z:number){
 const p=nearest(x,z)
 return p&&Math.hypot(p.x-x,p.z-z)<28
}
