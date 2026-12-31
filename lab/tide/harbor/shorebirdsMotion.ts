import * as T from 'three'
import type {Surface} from './navigation'

const {sin,cos,PI}=Math,{smoothstep,lerp,clamp}=T.MathUtils
// Wet and dry endpoints, cross-track width, individual scale and lag.
// Corridors thread the gap between the two limestone outcrops and avoid
// the larger loose cobbles along the narrow shell bank.
export const runs=[
 {z:-57.69,wet:28.75,dry:27.94,width:.107,size:.95,lag:.08},
 {z:-57.254,wet:28.57,dry:27.87,width:.043,size:1.02,lag:.22},
 {z:-56.615,wet:28.90,dry:27.64,width:.051,size:.99,lag:.14},
 {z:-56.285,wet:29.04,dry:27.56,width:.049,size:1.04,lag:.04},
 {z:-55.135,wet:29.16,dry:28.29,width:.032,size:.93,lag:.26}
]

// Match beachDistance() in shore-water.ts over the southern beach. The
// green channel is the smoothed phase distance, not the local bed depth.
function distanceAt(map:T.DataTexture|undefined,x:number,z:number){
 if(!map?.image.data)return x-29.85
 const {width,height,data}=map.image
 const u=(x+80)*width/300-.5,v=(z+150)*height/300-.5
 const j=Math.floor(u),i=Math.floor(v),k=4*(i*width+j)+1,l=k+width*4
 const pixel=lerp(lerp(data[k],data[k+4],u-j),lerp(data[l],data[l+4],u-j),v-i)
 return pixel*40/255-10
}

// The local swash calculation follows beachSwash.ts and the short-wave
// part of shore-water.ts. There is no deep-water swell on the beach.
// Ignoring attenuation behind stones gives a conservative retreat.
export function bore(x:number,z:number,d:number,t:number,day:boolean){
 const a=sin(.58*x+.13*z+1.15*t+.46*sin(.18*z+.05*x))
 const b=sin(.41*x-.30*z+1.03*t+1.72*sin(.151*z+.083*x-.31*t))
 const c=sin(.82*x+.49*z+1.67*t+1.39*sin(.219*x-.34*z+.24*t))
 const mass=.78+.22*sin(.064*x+.116*z+.27*t)
 const reflected=sin(.47*x-.65*z+1.31*t+1.6*cos(.082*x+.13*z-.46*t))
 const chop=day?.71:1.07
 const open=(mass*(.14*a+.12*b)+.061*c+.057*reflected+.021*a*a*a)*chop
 const phi=d*1.11+1.41*t+.48*sin(.16*z+.27*t)+.34*sin(.13*x-.064*z)-PI/2
 const pulse=(.5+.5*cos(phi+.39*(cos(phi)-1)))**2
 const pack=.48+.52*(.5+.5*sin(.09*z+.41*t))**.8
 const wave=(lerp(.13,.23,smoothstep(d+1.3,-.8,.55))*pulse-.043)*pack
 const edge=smoothstep(d,-5,-.7)
 const ripple=sin(1.49*x-.43*z+2.67*t+1.13*b+.54*a)
 return open*(1-.52*edge)+wave*edge+smoothstep(d,-5,5)*chop*(.032+.024*c)*(ripple+.305*ripple*ripple)
}

// Predict where the leading edge will meet the actual triangles during
// the next few strides. Cache fixed time samples so this is independent
// of frame rate. The return to wet sand is slower than the retreat.
export function feedingLane(index:number,floor:Surface,depth?:T.DataTexture){
 const run=runs[index],phase=2.16*index
 const step=.1,slots=48
 const samples=new Float64Array(slots),stamp=new Float64Array(slots).fill(-Infinity)
 let clear=true
 function drift(t:number){
  return run.z+run.width*(.71*sin(1.14*t+phase)+.29*sin(2.31*t+phase*.39))
 }
 function limit(n:number){
  const key=T.MathUtils.euclideanModulo(n,slots)
  if(stamp[key]===n)return samples[key]
  const t=n*step,z=drift(t)
  const wet=run.wet-.055*(.5+.5*sin(t*1.52+phase))-.105*(.5+.5*sin(.67*t+phase*1.82))
  let h=0,safe=run.dry
  // Search from the landward side. A ridge farther out may itself be
  // dry but a bird should not cross deep water to get to it.
  for(let j=0;j<=12;j++){
   const x=lerp(run.dry,wet,j/12)
   const clearance=floor(x,z)-bore(x,z,distanceAt(depth,x,z),t,clear)+.004
   if(clearance<0){
    if(j)safe=lerp(safe,x,h/(h-clearance))
    break
   }
   safe=x;h=clearance
  }
  stamp[key]=n;return samples[key]=safe
 }
 function course(n:number){
  let x=run.wet
  for(let i=-17;i<=16;i++){
   const s=i*step
   x=Math.min(x,limit(n+i)+Math.max(0,s-run.lag)*.79+Math.max(0,-s-.09)*.54)
  }
  return x
 }
 return (t:number,day:boolean,out:T.Vector3)=>{
  if(clear!==day){stamp.fill(-Infinity);clear=day}
  const u=t/step,n=Math.floor(u),f=u-n
  // Cubic smoothing avoids velocity jumps at the tick or
  // while the water runs back over a pebble.
  const a=course(n-1),b=course(n),c=course(n+1),d=course(n+2)
  const x=lerp((a+2*b+c)/4,(b+2*c+d)/4,f)+f*(1-f)*.125*(b+c-a-d)
  const z=drift(t)
  return out.set(x,floor(x,z),z)
 }
}

// Upon approach the flock swings out over the rocks. If the visitor stays
// it makes another circuit out at sea instead of landing at their feet.
const knots=[
 [0,0,0],[1.75,.53,.12],[5.8,1.10,.7],[10.6,1.43,.3],
 [15.1,1.61,-2.1],[16.2,1.75,-7.0],[13.2,1.46,-10.8],[8.3,1.19,-11],
 [4.65,1.18,-7.35],[4.63,.94,-2.70]
].map(p=>new T.Vector3(...p))
const loop=new T.CatmullRomCurve3(knots.slice(2),true)
const outPath=new T.CatmullRomCurve3(knots.slice(0,4))
const backPath=new T.CatmullRomCurve3([knots[8],knots[9],new T.Vector3(2.5,.59,-.51),new T.Vector3(.89,.24,.03),knots[0]])
const departure=1.03,orbit=5.25,arrival=1.27,startle=.19,settle=.22
export function flightResponse(){
 let start=-Infinity,land=Infinity,last=-Infinity
 const sample=new T.Vector3()
 function point(t:number){
  if(t<departure)return outPath.getPoint(clamp(t/departure,0,1)*2/3,sample)
  if(t>=land)return backPath.getPoint(.25+.75*clamp((t-land)/arrival,0,1),sample)
  return loop.getPoint(((t-departure)/orbit)%1,sample)
 }
 const offset=new T.Vector3()
 let heading=0,alert=0
 return {
  offset,get heading(){return heading},get alert(){return alert},
  update(time:number,near:boolean){
   if(time<last){start=-Infinity;land=Infinity}
   if(time>last&&near&&start===-Infinity){start=time+startle;land=Infinity}
   last=time
   if(start===-Infinity)return false
   const elapsed=time-start
   if(elapsed>=land+arrival+settle){start=-Infinity;return false}
   const approach=departure+orbit*.875
   if(land===Infinity&&!near&&elapsed<approach)land=approach
   if(land===Infinity&&!near)land=approach+orbit*Math.ceil((elapsed-approach)/orbit)
   if(near&&elapsed<land)land=Infinity
   alert=smoothstep(elapsed,-startle,-.02)*(1-smoothstep(elapsed-land,arrival,arrival+settle))
   const s=clamp(elapsed,0,land+arrival-.01)
   const first=point(s),x=first.x,z=first.z
   const next=point(s+.009)
   heading=Math.atan2(next.z-z,next.x-x)
   offset.copy(point(elapsed))
   return true
  }
 }
}
