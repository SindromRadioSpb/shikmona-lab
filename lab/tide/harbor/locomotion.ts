import * as T from 'three'
import {EYE_HEIGHT,type WalkSurface} from './navigation'

/** First-person body and camera rig. The body owns the collision state; the
 * rig only adds what the eyes feel. Rendering never feeds back into physics.
 *
 * `mode` is the extension point: a future 'swim' or 'door' state gets its own
 * branch in Body.step and shares the same input, events and camera rig. */
export type Mode='ground'|'air'|'climb'
export type Input={forward:number,strafe:number,run:boolean}
export type Feel={kind:'step'|'jump'|'land'|'climb',strength:number}

export const WALK_SPEED=2.05,RUN_SPEED=5.6
const JUMP=4.95,RISE=14.5,FALL=19
// Grace periods that make a jump land when the player meant it.
const COYOTE=.11,BUFFER=.15
const SOFT_DROP=.95,HARD_DROP=3.2

export class Body{
 /** Nominal eye point: feet plus EYE_HEIGHT, without any camera motion. */
 readonly position=new T.Vector3()
 readonly velocity=new T.Vector3()
 mode:Mode='ground'
 running=false
 /** Metres travelled on foot, the phase of the gait. */
 stride=0
 /** Vertical distance the feet moved in one step over a kerb or stair. */
 stepped=0
 private air=0
 private wish=0
 private fallFrom=0
 private lastFoot=0
 private climb?:{from:T.Vector3,to:T.Vector3,t:number,time:number}
 private safe=new T.Vector3()
 constructor(private nav:WalkSurface,private feel:(event:Feel)=>void=()=>{}){}

 get speed(){return Math.hypot(this.velocity.x,this.velocity.z)}
 get foot(){return this.position.y-EYE_HEIGHT}
 place(eye:T.Vector3){
  this.position.copy(eye);this.safe.copy(eye);this.velocity.set(0,0,0)
  this.mode='ground';this.climb=undefined;this.air=this.wish=this.stepped=0;this.running=false
 }
 halt(){this.velocity.x=this.velocity.z=0;this.wish=0;this.running=false}
 jump(){this.wish=BUFFER}

 step(dt:number,input:Input,yaw:number){
  this.stepped=0
  const {x,y,z}=this.position
  // Fixed small slices keep a slow frame from changing the jump height.
  for(let left=Math.min(dt,.12);left>1e-6;){
   const h=Math.min(left,1/90);left-=h
   this.slice(h,input,yaw)
  }
  // A slow frame can end at rest and still have moved in its first slices.
  return this.mode!=='ground'||this.speed>.004||this.position.x!==x||this.position.y!==y||this.position.z!==z
 }
 private slice(h:number,input:Input,yaw:number){
  if(this.mode==='climb'){this.climbing(h);return}
  let forward=T.MathUtils.clamp(input.forward,-1,1),strafe=T.MathUtils.clamp(input.strafe,-1,1)
  const length=Math.hypot(forward,strafe)
  if(length>1){forward/=length;strafe/=length}
  const amount=Math.min(1,length),grounded=this.mode==='ground'
  if(grounded)this.running=input.run&&forward>.25&&amount>.5
  // Stepping backwards or sideways is naturally slower than striding ahead.
  const pace=(this.running?RUN_SPEED:WALK_SPEED)*(forward<-.1?.78:Math.abs(strafe)>.8*amount&&!this.running?.9:1)
  const s=Math.sin(yaw),c=Math.cos(yaw)
  const tx=(s*forward+c*strafe)*pace,tz=(-c*forward+s*strafe)*pace
  const rate=grounded?(amount<.02?13:this.running?6.5:10):(amount<.02?.25:2.1)
  const k=1-Math.exp(-rate*h)
  this.velocity.x+=(tx-this.velocity.x)*k;this.velocity.z+=(tz-this.velocity.z)*k
  if(grounded&&amount<.02&&this.speed<.05)this.velocity.x=this.velocity.z=0

  this.wish=Math.max(0,this.wish-h)
  this.air=grounded?0:this.air+h
  if(this.wish>0&&(grounded||this.air<COYOTE&&this.velocity.y<=0)){
   this.wish=0
   // A low wall straight ahead is climbed, anything else is jumped.
   if(amount>.2&&this.grab(tx,tz,.42))return
   this.mode='air';this.velocity.y=JUMP;this.air=COYOTE;this.fallFrom=this.foot
   this.feel({kind:'jump',strength:this.running?1:.6})
  }
  if(this.mode==='ground')this.walk(h)
  else this.fly(h,amount>.2?tx:0,amount>.2?tz:0)
 }
 private walk(h:number){
  const dx=this.velocity.x*h,dz=this.velocity.z*h,d=Math.hypot(dx,dz)
  if(d<1e-6)return
  const foot=this.foot
  const next=this.nav.move(this.position,dx,dz),moved=Math.hypot(next.x-this.position.x,next.z-this.position.z)
  if(moved<d*.35){
   // The step solver refused. Either this is an edge to drop from, or a wall.
   const x=this.position.x+dx,z=this.position.z+dz
   if(this.nav.clear(x,z,foot,.34)){
    const below=this.nav.floorBelow(x,z,foot)
    if(below!==undefined&&foot-below<(this.running?HARD_DROP:SOFT_DROP)){
     this.position.x=x;this.position.z=z
     if(foot-below>.02){this.mode='air';this.velocity.y=0;this.air=0;this.fallFrom=foot}
     return
    }
   }
  }
  const rise=next.y-this.position.y
  // Keep only the part of the speed that the wall allowed.
  if(moved<d*.92){this.velocity.x=(next.x-this.position.x)/h;this.velocity.z=(next.z-this.position.z)/h}
  this.position.copy(next)
  // Kerbs and treads are absorbed by the camera, slopes are followed.
  if(Math.abs(rise)>.035)this.stepped+=rise
  this.safe.copy(this.position)
  const pace=this.running?1.32:.74,before=Math.floor(this.stride/pace)
  this.stride+=moved
  if(Math.floor(this.stride/pace)!==before)this.feel({kind:'step',strength:this.running?1:.55})
 }
 private fly(h:number,tx:number,tz:number){
  const foot=this.foot
  this.velocity.y-=(this.velocity.y>0?RISE:FALL)*h
  let x=this.position.x,z=this.position.z
  const dx=this.velocity.x*h,dz=this.velocity.z*h
  const open=(px:number,pz:number)=>this.nav.floorBelow(px,pz,foot+.02)!==undefined&&this.nav.clear(px,pz,foot)
  if(open(x+dx,z+dz)){x+=dx;z+=dz}
  else{
   if((tx||tz)&&this.grab(tx,tz,.3))return
   const s=this.nav.slide(dx,dz)
   if(s&&open(x+s.x,z+s.z)){x+=s.x;z+=s.z;this.velocity.x=s.x/h;this.velocity.z=s.z/h}
   else{this.velocity.x*=.2;this.velocity.z*=.2}
  }
  let y=foot+this.velocity.y*h
  if(this.velocity.y>0&&!this.nav.clear(x,z,y)){y=foot;this.velocity.y=0}
  this.fallFrom=Math.max(this.fallFrom,y)
  const floor=this.nav.floorBelow(x,z,foot+.02,8)
  if(floor===undefined){this.position.copy(this.safe);this.velocity.set(0,0,0);this.mode='ground';return}
  if(this.velocity.y<=0&&y<=floor){
   y=floor;this.mode='ground'
   this.feel({kind:'land',strength:T.MathUtils.clamp((this.fallFrom-floor)/1.6,.15,1)})
   this.velocity.y=0
  }
  this.position.set(x,y+EYE_HEIGHT,z)
 }
 /** Look for a waist-high top edge in the direction of travel. */
 private grab(tx:number,tz:number,low:number){
  const l=Math.hypot(tx,tz)
  if(l<.1)return false
  const ux=tx/l,uz=tz/l,foot=this.foot
  for(let d=.3;d<=1.0;d+=.1){
   const x=this.position.x+ux*d,z=this.position.z+uz*d
   const top=this.nav.ledge(x,z,foot,this.mode==='air'?.1:low,this.mode==='air'?.75:1.25)
   if(top===undefined)continue
   // Land with both feet on the ledge when there is room for them.
   const fx=x+ux*.12,fz=z+uz*.12,deep=this.nav.ledge(fx,fz,foot,low,1.25)
   const to=deep!==undefined&&Math.abs(deep-top)<.1?new T.Vector3(fx,deep+EYE_HEIGHT,fz):new T.Vector3(x,top+EYE_HEIGHT,z)
   this.climb={from:this.position.clone(),to,t:0,time:.24+.26*Math.max(0,top-foot)}
   this.mode='climb';this.velocity.y=0
   this.feel({kind:'climb',strength:T.MathUtils.clamp(top-foot,.3,1)})
   return true
  }
  return false
 }
 private climbing(h:number){
  const c=this.climb!
  c.t=Math.min(1,c.t+h/c.time)
  const up=1-(1-Math.min(1,c.t*1.45))**3,ahead=T.MathUtils.smoothstep(c.t,.28,1)
  this.position.set(T.MathUtils.lerp(c.from.x,c.to.x,ahead),T.MathUtils.lerp(c.from.y,c.to.y,up),T.MathUtils.lerp(c.from.z,c.to.z,ahead))
  if(c.t<1)return
  this.position.copy(c.to);this.safe.copy(c.to);this.climb=undefined;this.mode='ground'
  this.velocity.multiplyScalar(.6)
 }
}

/** Eye motion layered over the body: gait, landing, stair smoothing, lean and
 * lens. With reduced motion only the smoothing remains. */
export class EyeRig{
 readonly offset=new T.Vector3()
 roll=0
 lens=0
 private lag=0
 private dip=0
 private dipSpeed=0
 private gait=0
 constructor(private calm:boolean){}
 reset(){this.offset.set(0,0,0);this.roll=this.lens=this.lag=this.dip=this.dipSpeed=this.gait=0}
 land(strength:number){if(!this.calm)this.dipSpeed-=.55+1.25*strength}
 update(dt:number,body:Body,yaw:number,strafe:number){
  this.lag=T.MathUtils.clamp(this.lag-body.stepped,-.5,.5)*Math.exp(-13*dt)
  if(Math.abs(this.lag)<.0004)this.lag=0
  if(this.calm){this.offset.set(0,this.lag,0);return this.lag!==0}
  const walking=body.mode==='ground'?Math.min(1,body.speed/WALK_SPEED):0
  const ease=1-Math.exp(-8*dt),run=body.running&&body.mode!=='climb'?T.MathUtils.clamp((body.speed-WALK_SPEED)/(RUN_SPEED-WALK_SPEED),0,1):0
  this.gait+=(walking-this.gait)*ease
  this.dipSpeed+=(-this.dip*210-this.dipSpeed*22)*dt;this.dip+=this.dipSpeed*dt
  if(Math.abs(this.dip)+Math.abs(this.dipSpeed)<.0005)this.dip=this.dipSpeed=0
  // One vertical beat per footfall, one lateral sway per pair of steps.
  const pace=body.running?1.32:.74,phase=body.stride/pace*Math.PI
  const lift=this.gait*(.011+.020*run),sway=this.gait*(.007+.012*run)
  const side=Math.sin(phase)*sway
  this.offset.set(Math.cos(yaw)*side,this.lag+this.dip-Math.abs(Math.cos(phase))*lift+lift*.64,Math.sin(yaw)*side)
  this.roll+=(-strafe*.006*walking-this.roll)*ease
  this.lens+=(run*6.5-this.lens)*(1-Math.exp(-5.5*dt))
  if(this.lens<.004&&!run)this.lens=0
  return this.gait>.003||this.lag!==0||this.dip!==0||this.lens!==0||Math.abs(this.roll)>.0001
 }
}
