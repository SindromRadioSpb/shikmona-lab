import * as T from 'three'

// Inside a radius of 2 m the measured-in-scene poolShape tile is fully
// sheltered (G=B=1). The shallowest bed there is -0.433 m. Two shoals
// cross in plan but feed in different depth bands. All units are metres.
export const poolCentre=new T.Vector3(78.55,0,-113.71)
const tracks=[
 [[.24,-.79],[.94,-.52],[1.21,.06],[.93,.39],[.31,.34],[-.16,.12],
  [-.71,.19],[-1.18,-.11],[-1.14,-.57],[-.45,-.93]],
 [[.87,-1.04],[.12,-1.17],[-.57,-1.29],[-.94,-.98],[-.84,-.55],[-.07,-.32],
  [.38,.05],[.93,.18],[1.28,-.29]]
].map(points=>{
 const path=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)),true)
 path.arcLengthDivisions=600
 return {path,length:path.getLength()}
})
// Phase lag in metres, distance to the shoal axis, and total length.
// The slightly larger fish lead. The schools compress during turns.
export const school=[
 [0,.04,.13],[-.14,-.15,.108],[-.24,.17,.119],[-.35,-.026,.10],
 [-.49,-.19,.125],[-.58,.10,.106],[-.74,-.072,.115],
 [0,-.02,.094],[-.14,.13,.085],[-.22,-.103,.084],[-.32,.049,.102],[-.48,-.066,.077]
]
const {sin,cos,atan2,PI,hypot}=Math
const {euclideanModulo,clamp}=T.MathUtils

// Same offshore swell groups as shore-water, a delayed exchange through
// the two openings at z ~= -111 and a short corrective kick on each surge.
export function poolSurge(t:number){
 const x=78.94,z=-110.8
 const incident=.58*x+.13*z+t*1.15+.46*sin(z*.18+x*.05)
 return (.5+.5*sin(incident-.72))**4
}

export function swimTrack(i:number){
 const [lag,lateral,size]=school[i],lower=i>=7
 const {path,length}=tracks[lower?1:0]
 const lead=new T.Vector3(),trail=new T.Vector3(),aft=new T.Vector3(),fore=new T.Vector3()
 const centre=new T.Vector3(),e=new T.Euler(),q=new T.Quaternion(),scale=new T.Vector3().setScalar(size)
 const seed=i*4.216
 let tangent=0,curvature=0
 function sample(t:number,p:T.Vector3){
  const surge=poolSurge(t-.14*i)
  const travel=lower?.203*t+.088*sin(.81*t+.9):.179*t+.108*sin(.74*t)
  const distance=travel+lag+.022*sin(.96*t+seed)+.045*surge
  const u=euclideanModulo(distance/length,1)
  path.getPointAt(u,p)
  path.getPointAt(euclideanModulo(u+.061/length,1),lead)
  path.getPointAt(euclideanModulo(u-.061/length,1),trail)
  const dx=lead.x-trail.x,dz=lead.z-trail.z
  tangent=atan2(dz,dx)
  curvature=sin(atan2(lead.z-p.z,lead.x-p.x)-atan2(p.z-trail.z,p.x-trail.x))
  const spread=(lateral*(.94-.19*surge)+.024*sin(t*1.24+seed))/hypot(dx,dz)
  p.x+=poolCentre.x-spread*dz+.029*sin(.93*t)
  p.z+=poolCentre.z+spread*dx-.073*poolSurge(t-.53)
  p.y=(lower?-.309:-.171)+.011*sin(1.34*t+seed)+.012*cos(.81*t+2*seed)-.011*surge
 }
 return (seconds:number,world:T.Matrix4,signal:T.Vector4)=>{
  sample(seconds-.085,aft);sample(seconds+.085,fore);sample(seconds,centre)
  const dx=(fore.x-aft.x)/.17,dz=(fore.z-aft.z)/.17,speed=hypot(dx,dz)
  // The incoming pulse can briefly overcome forward motion. Keep
  // facing into it rather than flipping at a near-zero velocity.
  const progress=dx*cos(tangent)+dz*sin(tangent),slip=dz*cos(tangent)-dx*sin(tangent)
  const yaw=tangent+atan2(slip,Math.max(.084,progress))
  const bank=clamp(.84*curvature,-.27,.27)+.067*sin(seconds*3.84+seed)
  const pitch=clamp(atan2(fore.y-aft.y,.17*Math.max(speed,.11)),-.22,.22)
  q.setFromEuler(e.set(bank,-yaw,pitch,'YZX'))
  world.compose(centre,q,scale)
  const beat=2*PI*(seconds*(2.62+.081*i)+.25*sin(seconds*1.79+seed)+.38*poolSurge(seconds-.14*i))+seed
  signal.set(beat,clamp(.28+2.34*speed,.32,1.23),bank,(.41+i*.61803)%1)
 }
}
