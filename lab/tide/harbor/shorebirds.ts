import * as T from 'three'
import type {Surface} from './navigation'
import {birdMaterial,joint,plumage} from './shorebirdsModel'
import {feedingLane,flightResponse,runs} from './shorebirdsMotion'
import {shorebirdShadows} from './shorebirdsShadow'

const {PI,cos,sin,atan2,sqrt,hypot}=Math,{lerp,clamp,smoothstep}=T.MathUtils
const patch=new T.Vector3(28.64,.15,-56.61)
const down=new T.Vector3(0,-1,0)
const tau=2*PI
function beat(t:number,period:number,duration:number){
 const d=Math.abs(t-period*Math.round(t/period))
 return 1-smoothstep(d,.14*duration,.5*duration)
}

/** Time is the exterior clock. An observer camera never alarms the flock. */
export function shorebirds(floor:Surface,compact:boolean,depth?:T.DataTexture){
 const group=new T.Group()
 group.name='Shikmona / sanderlings'
 const count=runs.length
 const palette=new Float32Array(16*joint.count*count)
 const bones=new T.DataTexture(palette,4,joint.count*count,T.RGBAFormat,T.FloatType)
 const geometry=plumage(compact)
 const signal=new T.InstancedBufferAttribute(new Float32Array(3*count),3).setUsage(T.DynamicDrawUsage)
 geometry.setAttribute('signalBird',signal)
 const flock=new T.InstancedMesh(geometry,birdMaterial(bones),count)
 flock.name='Sanderlings / Calidris alba';flock.receiveShadow=true
 flock.instanceMatrix.setUsage(T.DynamicDrawUsage)
 // Pose frames are in the texture, so CPU culling uses a conservative
 // world-space sphere instead of the unscaled millimetre bind mesh.
 flock.boundingSphere=new T.Sphere(patch.clone(),3)
 const shade=shorebirdShadows(count,floor)
 group.add(flock,shade.mesh)
 const response=flightResponse()
 const pose=Array.from({length:joint.count},()=>new T.Matrix4())
 const root=new T.Matrix4(),temp=new T.Matrix4(),turn=new T.Quaternion()
 const floorPoint=new T.Vector3(),ahead=new T.Vector3(),behind=new T.Vector3()
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),legVector=new T.Vector3()
 const angles=new T.Euler()
 function segment(m:T.Matrix4,from:T.Vector3,to:T.Vector3,length:number){
  legVector.subVectors(to,from)
  const stretch=legVector.length()/length
  turn.setFromUnitVectors(down,legVector.normalize())
  m.makeRotationFromQuaternion(turn)
  m.elements[4]*=stretch;m.elements[5]*=stretch;m.elements[6]*=stretch
  m.setPosition(from)
 }
 function individual(i:number){
  const run=runs[i],seed=i*2.176,size=run.size,mm=.001*size
  const path=feedingLane(i,floor,depth)
  let direction=0,stride=seed,last=-Infinity
  const left=pose[joint.toes],right=pose[joint.toes+3]
  const planted=[new T.Vector2(),new T.Vector2()],standing=[false,false]
  return (t:number,day:boolean,flight:boolean)=>{
   const dt=t-last
   last=t
   path(t,day,floorPoint);path(t+.074,day,ahead);path(t-.074,day,behind)
   const vx=(ahead.x-behind.x)/.148,vz=(ahead.z-behind.z)/.148
   const speed=hypot(vx,vz)
   const lift=flight?response.offset.y:0,air=smoothstep(lift,0,.52)
   const alert=flight?response.alert:0
   const spread=smoothstep(lift,.006,.195),tuck=smoothstep(lift,.001,.164)
   const act=smoothstep(speed,.109,.27)
   const focus=atan2(vz,vx),search=(i%2?1:-1)*(1.29+.43*sin(.97*t+seed*.62))
   const turnTo=search+act*atan2(sin(focus-search),cos(focus-search))
   const yaw=alert>.01?response.heading:turnTo
   const diff=atan2(sin(yaw-direction),cos(yaw-direction))
   const rate=Math.max(1.92,speed/(.096*size),4.3*smoothstep(Math.abs(diff),.17,.65))
   if(dt<=0||dt>.22){
    direction=yaw;stride=seed+t*3.57;standing.fill(false)
   }else{
    direction+=clamp(diff,-dt*10,dt*10)
    stride+=dt*rate
   }
   const h=cos(direction),v=sin(direction)
   const x=lerp(floorPoint.x,28.6+.142*(i-2),air)+(flight?response.offset.x:0)
   const z=lerp(floorPoint.z,run.z+.17*(i-2),air)+(flight?response.offset.z:0)
   const ground=floorPoint.y
   const sky=lift*(.96+.046*i)+air*.045*sin(3.9*t+seed)
   const phase=t*(6.82+i*.179)*tau+seed
   const bank=spread*(.19*cos(.94*t)+.063*sin(phase))
   const gait=tau*stride,walk=Math.max(smoothstep(speed,.015,.16),smoothstep(Math.abs(diff),.17,.55))*(1-spread)
   // Short probe, swallow, and occasional double strike between runs.
   const period=1.72+.216*i,seek=t+.69*i+(i===3?.28:0)
   const tap=Math.max(beat(seek,period,.41),beat(seek-.37,period,.34)*(.84+.16*cos(t*.53)))
   const peck=tap*(1-smoothstep(speed,.143,.35))*(1-alert)
   const rise=68-8*peck+1.8*walk*sin(2*gait)+.78*sin(4.3*t+seed)
   const base=lerp(ground,.102,air)+sky+mm*rise
   root.makeRotationY(-direction).multiply(temp.makeScale(size,size,size)).setPosition(x,base,z)
   flock.setMatrixAt(i,root)
   function bed(u:number,w:number){
    return (floor(x+mm*(u*h-w*v),z+mm*(u*v+w*h))-base)/mm
   }
   // Set bill pitch, then solve the head height for the local wet surface.
   // This keeps the tip at the sand even when probing up or down the bank.
   const pitch=lerp(.026*sin(t*4.16+seed)-.03, -.595,peck)
   const gaze=(.24*sin(t*2.7+seed)+.125*Math.tanh(5*sin(t*3.8-seed)))*(1-peck)*(1-alert)
   const reach=53+peck*10+walk*2*sin(gait)+air*5
   const tip=48*cos(pitch)+18.48*sin(pitch)
   const target=peck>0?clamp(bed(reach+tip,0)-48*sin(pitch)+18.48*cos(pitch)-.6,-59,16):0
   const headY=lerp(28+.92*sin(4.8*t+seed)-air*13,target,peck)
   const head=pose[joint.head],body=pose[joint.body]
   head.makeRotationFromEuler(angles.set(bank,gaze,pitch,'YZX')).setPosition(reach,headY,0)
   head.multiply(temp.makeTranslation(-53,-28,0))
   const slope=air===1?0:clamp((bed(33,0)-bed(-33,0))/66,-.22,.22)
   const tilt=lerp(.38*slope-.052*act+.014*sin(3.48*t+seed),clamp((target-6)/66,-.81,-.26),peck)
   body.makeRotationFromEuler(angles.set(bank+.035*walk*sin(gait),0,lerp(tilt,.063,air),'YXZ'))
   signal.setXYZ(i,spread,beat(t+seed,3.22+.26*i,.128),.19+.8*((i*.427)%1))
   for(let j=0;j<2;j++){
    const s=j?1:-1,k=joint.tibia+j*3
    // First half of the step cancels forward motion while the toes are
    // planted. On the return stroke the foot clears the shingle.
    const f=(stride+j*.5)%1
    const contact=f<.5,arc=contact?0:sin((f-.5)*tau)
    const foot=planted[j]
    const advance=clamp((vx*h+vz*v)/(4*mm*rate),-24,24)
    const side=clamp((vz*h-vx*v)/(4*mm*rate),-6,6)
    const step=contact?1-4*f:2*smoothstep(f,.5,1)-1
    let footX=advance*step+3*s,footZ=11*s+side*step
    if(contact&&tuck===0){
     if(!standing[j])foot.set(x+mm*(footX*h-footZ*v),z+mm*(footX*v+footZ*h))
     const dx=(foot.x-x)/mm,dz=(foot.y-z)/mm
     footX=clamp(dx*h+dz*v,-29,29)
     footZ=clamp(s*(dz*h-dx*v),5,17)*s
    }
    standing[j]=contact&&tuck===0
    footX=lerp(footX,-48,tuck)
    // Release both feet at push-off. The bed may already be below the
    // water, well outside the reach of either limb.
    const sole=tuck===1?0:bed(footX,footZ)
    const footY=lerp((tuck?clamp(sole,-rise-8,-rise+11):sole)+1.6+arc*walk*13,-22,tuck)
    const footPitch=tuck===1?0:clamp((bed(footX+17,footZ)-sole)/17,-.55,.55)
    pose[k+2].makeRotationZ(lerp(footPitch-.37*arc*walk,-2.94,tuck)).setPosition(footX,footY,footZ)
    // Two-link leg with a rear-facing hock. Solve in the sagittal plane.
    a.set(5,-15,footZ).applyMatrix4(body)
    c.set(footX,footY,footZ)
    const dx=c.x-a.x,dy=c.y-a.y,d=Math.max(.001,hypot(dx,dy))
    const length=clamp((d*d+35*35-31*31)/(2*d),0,35)
    const bend=sqrt(Math.max(0,35*35-length*length))
    b.set(a.x+(length*dx+bend*dy)/d,a.y+(length*dy-bend*dx)/d,footZ)
    segment(pose[k],a,b,35);segment(pose[k+1],b,c,31)
    const wing=pose[joint.wing+j],wrist=pose[joint.wrist+j]
    const glide=.73+.27*sin(2.89*t+seed)
    wing.copy(body).multiply(temp.makeTranslation(0,10,17*s))
     .multiply(temp.makeRotationX(-s*spread*(.18+glide*.94*sin(phase))))
     .multiply(temp.makeTranslation(0,-10,-17*s))
    wrist.copy(wing).multiply(temp.makeTranslation(0,12,85*s))
     .multiply(temp.makeRotationX(-s*spread*(.35*sin(phase-.96)-.11)))
     .multiply(temp.makeTranslation(0,-12,-85*s))
   }
   for(let k=0;k<pose.length;k++)pose[k].toArray(palette,(i*pose.length+k)*16)
   shade.place(i,root,body,head,left,right,ground,sky,day)
  }
 }
 const birds=runs.map((_,i)=>individual(i))
 let previous=-Infinity,wasClear=true
 function update(seconds:number,day:boolean,cam:T.PerspectiveCamera,walking:boolean){
  const near=walking&&Math.hypot(cam.position.x-patch.x,cam.position.z-patch.z)<3.65
  const flight=response.update(seconds,near)
  const range=cam.position.distanceTo(patch)
  group.visible=range<28||range*Math.tan(cam.fov*PI/360)<24
  if(!group.visible||previous===seconds&&wasClear===day)return
  previous=seconds;wasClear=day
  flock.boundingSphere!.radius=flight?23:3
  shade.mesh.visible=!flight||response.offset.y<.155
  for(const animate of birds)animate(seconds,day,flight)
  flock.instanceMatrix.needsUpdate=signal.needsUpdate=bones.needsUpdate=true
 }
 return {group,update}
}
