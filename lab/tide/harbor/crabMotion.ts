import * as T from 'three'
import {joints,parts} from './crabShell'

const {sin,cos,PI,sqrt,abs}=Math
const {smoothstep,clamp,lerp}=T.MathUtils
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const up=vec(0,1,0)
const steps=[[1.38,2.45,18],[6.22,7.41,-29],[11.06,11.86,22],[16.3,17.54,-11]]
export const crabSite={x:35.535,z:-86.28,level:.291,yaw:-2.32}
// Millimetres in the coordinate system of the walking shelf.
export function slab(x:number,z:number){
 const trend=-.046*x-.104*z
 return trend+1.43*sin(.06*x+.024*z)*cos(.053*z)+.82*sin(.18*z-.071*x)+.48*cos(.27*x-.093*z)
   +7*sin(.03*z+.012*x)*smoothstep(Math.hypot(x,z),59,135)
}
export function crabbing(){
 const matrices=new Float32Array(16*parts.count)
 const pose=new T.Matrix4(),rig=new T.Matrix4(),rotation=new T.Matrix4()
 const ox=vec(),oy=vec(),oz=vec(),sideAxis=vec(),joint=vec(),temp=vec()
 const attitude=new T.Euler()
 const anchor=vec(),target=vec(),heel=vec(),ankle=vec(),knee=vec()
 const feet=Array.from({length:8},()=>vec()),body=vec(),pincer=vec()
 const segment=(i:number,a:T.Vector3,b:T.Vector3)=>{
  oy.subVectors(b,a)
  ox.crossVectors(oy,up).normalize()
  if(ox.lengthSq()<.1)ox.set(1,0,0)
  oz.crossVectors(ox,oy).normalize()
  pose.makeBasis(ox,oy,oz).setPosition(a).toArray(matrices,16*i)
 }
 function middle(start:T.Vector3,end:T.Vector3,a:number,b:number,climb:number){
  sideAxis.subVectors(end,start)
  const measured=sideAxis.length()
  sideAxis.multiplyScalar(1/Math.max(.01,measured))
  const length=clamp(measured,abs(a-b)+.1,a+b-.3)
  const d=(a*a-b*b+length*length)/(2*length)
  temp.copy(up).addScaledVector(sideAxis,-sideAxis.y).normalize()
  return knee.copy(start).addScaledVector(sideAxis,d).addScaledVector(temp,climb*sqrt(Math.max(0,a*a-d*d)))
 }
 let last=-1,alarm=-Infinity,returnAt=-Infinity
 // The clock freezes on pause. A walker provokes a lateral dash, while a
 // distant spectator using a close lens does not disturb the animal.
 function update(time:number,near:boolean){
  if(time<last)reset()
  if(time>last&&near){
   if(time>returnAt+1.9)alarm=time
   returnAt=time+1.37
  }
  last=time
  const entering=smoothstep(time-alarm,.16,.76)
  const leaving=smoothstep(time-returnAt,0,1.9)
  const hide=entering*(1-leaving)
  const t=T.MathUtils.euclideanModulo(time,19)
  let gait=-4,stride=0
  for(const [start,end,delta] of steps){
   gait+=delta*smoothstep(t,start,end)
   stride+=smoothstep(t,start,start+.125)*(1-smoothstep(t,end-.125,end))
  }
  const swing=Math.max(stride*(1-hide),smoothstep(hide,.001,.06)*(1-smoothstep(hide,.96,1)))
  const feed=sin(1.12*time+.4*sin(time))**8
  const x=lerp(gait,164,hide)
  const y=slab(x,0)+8.7+.14*sin(4.1*time)-.97*feed-1.62*hide
  const z=1.36*sin(.68*time)-1.45*feed
  const heading=.092*sin(time*.61)+.032*cos(time*1.51)
  body.set(x,y,z)
  rig.makeRotationFromEuler(attitude.set(.097+.035*feed,heading,-.047+.019*sin(time*1.26),'YXZ')).setPosition(body)
  rig.toArray(matrices,0)
  const nearAlert=smoothstep(time-alarm,0,.14)*(1-smoothstep(time-alarm,.21,.62))
  for(let slot=0;slot<2;slot++){
   const s=slot?1:-1
   joint.set(s*15.53,1.24,13.74).applyMatrix4(rig)
   rotation.makeRotationX(.11*sin(time*2.18+s)+.42*nearAlert)
   pose.multiplyMatrices(rig,rotation).setPosition(joint).toArray(matrices,16*(parts.eyes+slot))
   for(let k=0;k<4;k++){
    const [sx,sz,tx,tz,factor]=joints[k]
    const shift=(slot^k)&1
    const q=shift*.5+.064*k+x/10.72,base=Math.floor(q),u=q-base
    // Alternating groups hold the same foothold through the stance.
    const progress=smoothstep(u,.51,.998)
    const fx=(base+progress-shift*.5-.064*k+.264)*10.72
    const lift=3.8*swing*sin(PI*progress)
    const point=feet[slot*4+k]
    point.set(s*tx+fx,0,tz+sin(.24*fx+.7*k))
    point.y=slab(point.x,point.z)+lift
    anchor.set(s*sx,-1.55,sz).applyMatrix4(rig)
    sideAxis.subVectors(point,anchor).setY(0).normalize()
    heel.copy(point).addScaledVector(sideAxis,-3.7*factor);heel.y+=6.45*factor
    ankle.copy(heel).addScaledVector(sideAxis,-7.4*factor);ankle.y+=7.12*factor
    middle(anchor,ankle,15.72*factor,8.51*factor,.74)
    const i=parts.legs+slot*16+4*k
    segment(i,anchor,knee);segment(i+1,knee,ankle)
    segment(i+2,ankle,heel);segment(i+3,heel,point)
   }
   anchor.set(s*12.55,-2.24,9.42).applyMatrix4(rig)
   const feeding=slot===1?feed:.58*powPulse(.83*time)
   const spread=1.9*feeding+1.55*nearAlert
   joint.set(s*(22.14+spread),-.22+.5*feeding,12.83).applyMatrix4(rig)
   pincer.set(s*(16.68+spread),-1.37+2*feeding,20.13+.45*sin(2.7*time+s)).applyMatrix4(rig)
   pincer.y=Math.max(slab(pincer.x,pincer.z)+5.05,pincer.y)
   const claw=parts.hands+4*slot
   segment(claw,anchor,joint);segment(claw+1,joint,pincer)
   ox.set(-s,.079+feeding*.21,.28+.24*feeding).normalize()
   oy.crossVectors(ox,up).normalize()
   oz.crossVectors(ox,oy).normalize()
   pose.makeBasis(ox,oy,oz).setPosition(pincer).toArray(matrices,16*(claw+2))
   target.set(6.35,0,-.95).applyMatrix4(pose)
   rotation.makeRotationY(.046+.34*feeding+.31*nearAlert+.091*powPulse(time*2.15+s))
   pose.multiply(rotation).setPosition(target).toArray(matrices,16*(claw+3))
  }
  return {hide,body,feet}
 }
 function reset(){last=-1;alarm=returnAt=-Infinity}
 update(0,false)
 return {matrices,update,reset,feet,body}
}
function powPulse(t:number){return (.5+.5*Math.sin(t+.23*Math.cos(t*2.3)))**5}
