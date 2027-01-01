import * as T from 'three'
import line from './cycleRoute.json'

// The surveyed line is OpenStreetMap way 1067745652, not the pedestrian
// promenade or the path to the archaeological summit. Coordinates are in
// the same map metres as the street, coast, and railways. See COAST-CYCLE.
const route=new T.CatmullRomCurve3(line.points.map(([x,z])=>new T.Vector3(x,0,z)))
route.arcLengthDivisions=2200
const length=route.getLength()
const smooth=T.MathUtils.smoothstep
export const cycleStart=148,cycleEnd=884
const begin=110,limit=916,step=.5
const up=new T.Vector3(0,1,0)

// The DEM includes cars, trees and the much higher railway. Grade the
// small bench from the unobstructed intervals instead of following those
// jumps. The shelf stays seaward of the pre-existing rail cutting.
const heights=[[110,4.21],[154,1.392],[196,1.188],[264,1.306],[327,1.417],
 [390,1.639],[445,1.443],[479,1.737],[552,3.853],[606,2.957],[669,1.69],
 [729,2.41],[803,2.997],[854,3.19],[916,4.04]]
function profile(d:number){
 let i=1
 while(i<heights.length-1&&d>heights[i][0])i++
 const [a,h]=heights[i-1],[b,k]=heights[i]
 return T.MathUtils.lerp(h,k,smooth(d,a,b))
}

const path=Array.from({length:1+(limit-begin)/step},(_,i)=>{
 const d=begin+i*step,u=d/length
 const point=route.getPointAt(u),lateral=route.getTangentAt(u).cross(up)
 // A slight offset where the coarse six-metre ribbon for Hubert Humphrey
 // Street would cover the OSM line. Leave a shoulder at the street kerb.
 const pinch=1.54*(1-smooth(Math.abs(d-666),14,55))
 const gap=.48*(1-smooth(Math.abs(d-153),10,47))
 point.addScaledVector(lateral,-pinch-gap)
 point.y=profile(d)
 return point
})
const tangents=path.map((_,i)=>new T.Vector3().subVectors(path[Math.min(path.length-1,i+1)],path[Math.max(0,i-1)]).normalize())
const cross=tangents.map(t=>new T.Vector3(-t.z,0,t.x).normalize())

/** Map distance along the route, positive offset towards the railway.
 * The grade carries 1.4% crossfall towards the sea. */
export function cyclePoint(d:number,offset=0,out=new T.Vector3()){
 const u=T.MathUtils.clamp((d-begin)/step,0,path.length-1)
 const i=Math.min(path.length-2,Math.floor(u)),f=u-i
 out.lerpVectors(path[i],path[i+1],f)
 out.addScaledVector(cross[i],offset*(1-f)).addScaledVector(cross[i+1],offset*f)
 out.y+=.014*offset
 return out
}

// Index chords once. Query only near this strip, including the half-
// diagonal of a terrain cell. No global scan in a walking or camera loop.
const key=(x:number,z:number)=>Math.floor(x/32)*1000+Math.floor(z/32)
const grid=new Map<number,number[]>()
for(let i=0;i<path.length-1;i+=8){
 const {x,z}=path[i]
 for(let ix=-32;ix<=32;ix+=32)for(let iz=-32;iz<=32;iz+=32){
  const hash=key(x+ix,z+iz)
  let cell=grid.get(hash)
  if(!cell){cell=[];grid.set(hash,cell)}
  cell.push(i)
 }
}
function nearby(x:number,z:number){
 const ids=grid.get(key(x,z))
 if(!ids)return
 let best=24**2,reach=0,side=0
 for(const i of ids){
  const end=Math.min(i+8,path.length-1)
  const a=path[i],b=path[end]
  const dx=b.x-a.x,dz=b.z-a.z
  const f=T.MathUtils.clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),0,1)
  const u=x-a.x-f*dx,v=z-a.z-f*dz
  const r=u*u+v*v
  if(r<best){best=r;reach=begin+(i+(end-i)*f)*step;side=(v*dx-u*dz)/Math.hypot(dx,dz)}
 }
 return reach?{reach,side,distance:Math.sqrt(best)}:undefined
}
export function nearCycle(x:number,z:number,margin?:number){
 const p=nearby(x,z)
 if(!p)return false
 const clearance=margin??(p.side>0?10.17:5.71)
 return p.distance<clearance&&p.reach>cycleStart-clearance&&p.reach<cycleEnd+clearance
}
// Only the old simplified strip for the same street should be suppressed.
// Keep a short overlap at the joints; the street continues beyond the ride.
export function cycleStreetOverlap(x:number,z:number){
 const p=nearby(x,z)
 return !!p&&p.side>0&&p.side<8.06&&p.reach>cycleStart+2&&p.reach<cycleEnd-2
}
export function cycleGrade(x:number,z:number,original:number){
 const p=nearby(x,z)
 if(!p||p.distance>13.41||original<.095)return original
 // Only the inland shoulder extends to the parallel Hubert Humphrey
 // roadway. Stop well short of the nearest rail centre, 19 m away.
 const band=p.side>0?smooth(p.distance,10.21,13.41):smooth(p.distance,6.56,10.7)
 const blend=smooth(p.reach,115,144)*(1-smooth(p.reach,887,913))*(1-band)
 return T.MathUtils.lerp(original,profile(p.reach)+.014*p.side,blend)
}
