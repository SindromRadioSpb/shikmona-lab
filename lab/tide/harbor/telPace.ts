import * as T from 'three'
import {telPath} from './telPath'

// Build time ↔ metres for each lane once. A constant phase velocity
// makes the outer foot skate on a bend. Run cycles follow distance
// measured on the offset path, independent of the browser's frame rate.
export function trailPace(runner:boolean){
 const sign=runner?1:-1,nominal=runner?3.68:1.32
 const origin=telPath.summit+(runner?-7.5:1.85)
 const count=Math.ceil(telPath.length/.24),step=telPath.length/count
 const station=(i:number)=>origin+sign*i*step
 const samples=Array.from({length:count},(_,i)=>telPath.sample(station(i),sign*.53))
 const speed=new Float64Array(count)
 const turns=new Float64Array(count)
 for(let i=0;i<count;i++){
  const prev=samples[(i+count-3)%count],p=samples[i],next=samples[(i+3)%count]
  const dx=p.x-prev.x,dz=p.z-prev.z,sx=next.x-p.x,sz=next.z-p.z
  const bend=Math.atan2(dz*sx-dx*sz,dx*sx+dz*sz)
  const path=Math.max(.32,.5*(next.distanceTo(p)+prev.distanceTo(p)))
  const curve=bend/path
  const rise=(next.y-prev.y)/(2*path)
  turns[i]=curve
  const limit=Math.sqrt((runner?2.6:1.45)/Math.max(.001,Math.abs(curve)))
  speed[i]=Math.min(limit,nominal*(1-1.28*Math.max(0,rise)+.16*Math.min(0,rise)))
 }
 // Ease in and out of each turn before planting the leading foot.
 for(let pass=0;pass<3;pass++){
  for(const dir of [1,-1]){
   for(let j=0;j<count;j++){
    const i=dir>0?j:count-1-j,near=(i+count-dir)%count
    const dist=samples[i].distanceTo(samples[near])
    speed[i]=Math.min(speed[i],Math.sqrt(speed[near]**2+2*dist*(runner?1.48:.72)))
   }
  }
 }
 const schedule=new Float64Array(count+1),distance=new Float64Array(count+1)
 for(let i=0;i<count;i++){
  const next=(i+1)%count
  const metre=samples[i].distanceTo(samples[next])
  schedule[i+1]=schedule[i]+2*metre/(speed[i]+speed[next])
  distance[i+1]=distance[i]+metre
 }
 const duration=schedule[count],lap=distance[count]
 const state={s:0,distance:0,speed:0,bank:0}
 function at(time:number){
  const t=T.MathUtils.euclideanModulo(time,duration)
  let i=0,n=count
  while(n-i>1){const k=(i+n)>>1;if(schedule[k]>t)n=k;else i=k}
  const u=(t-schedule[i])/(schedule[i+1]-schedule[i])
  state.s=T.MathUtils.euclideanModulo(station(i+u),telPath.length)
  state.distance=lap*Math.floor(time/duration)+T.MathUtils.lerp(distance[i],distance[i+1],u)
  state.speed=T.MathUtils.lerp(speed[i],speed[(i+1)%count],u)
  state.bank=-Math.atan(state.speed**2*T.MathUtils.lerp(turns[i],turns[(i+1)%count],u)/9.81)*.69
  return state
 }
 return {duration,lap,at}
}
