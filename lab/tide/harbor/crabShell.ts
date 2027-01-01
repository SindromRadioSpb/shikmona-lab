import * as T from 'three'
import {gardenRandom} from './gardenSprigs'

// Millimetres, upper carapace in XZ and anterior toward +Z. Rigid pieces
// have local coordinates, so the shell pattern never slides at a joint.
export const parts={body:0,eyes:1,legs:3,hands:35,count:43}
export const joints=[
 // shoulder X, Z, plant X, Z, relative robustness
 [17,8.3,42.1,24.6,1.03],[17.3,2,48,6.7,1.08],
 [16.3,-4.85,45.2,-15.8,1],[13.3,-10.7,30,-34,.85]
]
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const {PI,sin,cos,pow,abs}=Math
const tau=2*PI
const power=(x:number,k:number)=>Math.sign(x)*pow(abs(x),k)
type Point=(u:number,s:number)=>T.Vector3

export function crabGeometry(small=false){
 const xyz:number[]=[],attr:number[]=[],tri:number[]=[]
 const rand=gardenRandom(41231)
 let bone=0
 // Wound continuous rings, including the UV seam in the same normal fan.
 function rings(n:number,steps:number,form:number,fn:Point,bias=0){
  const first=xyz.length/3
  for(let j=0;j<=steps;j++){
   const t=j/steps
   for(let i=0;i<n;i++){
    const a=tau*i/n,p=fn(a,t),k=xyz.length/3
    xyz.push(p.x,p.y,p.z)
    attr.push(bone,form,t,bias)
    if(j){
     const next=first+j*n+(i+1)%n
     tri.push(k-n,k,next-n,next-n,k,next)
    }
   }
  }
 }
 function oval(center:T.Vector3,scale:T.Vector3,form:number,bias=0,angle=0,tilt=0,segments=10){
  const n=small?Math.max(6,Math.floor(segments*.57)):segments
  const q=new T.Quaternion().setFromEuler(new T.Euler(tilt,angle,0,'YXZ'))
  rings(n,Math.ceil(n*.65),form,(a,t)=>{
   const b=(t-.5)*PI
   return v(cos(a)*cos(b),sin(b),sin(a)*cos(b)).multiply(scale).applyQuaternion(q).add(center)
  },bias)
 }
 // Linear spine with a tapered, noncircular cross-section.
 function spine(start:T.Vector3,end:T.Vector3,r:number,form:number,r2=.008){
  const q=new T.Quaternion().setFromUnitVectors(v(0,1,0),end.clone().sub(start).normalize())
  // Leg axes are normalized before rigging. Compress radial offsets
  // along that axis so the fine setae stay as fine as on the real foot.
  const leg=bone>=parts.legs&&bone<parts.hands
  rings(leg?4:6,1,form,(a,t)=>{
   const w=r+(r2-r)*t
   const d=v(w*cos(a),0,w*sin(a)).applyQuaternion(q)
   if(leg)d.y*=.1
   return d.add(start.clone().lerp(end,t))
  })
 }
 function arc(a:number,t:number){
  const s=power(sin(a),.59),u=power(cos(a),.59)
  const x=19.95*u*(.943+.057*s)*(1-.021*Math.sin(11*s)+.012*Math.cos(24*s))
  const z=16.91*s+.88*(1-Math.abs(u))+.37*sin(15*u)*(1-Math.abs(u))**2+.19*Math.sin(u*27)*Math.max(0,s)
  const h=.38+t*t*(.74*s+.29*cos(u*5.9))
  // Upper lateral grooves, slight frontal scallops and central saddle.
  const relief=.31*cos(u*t*11+s*t*2.8)*sin(t*3.02)-.42*Math.exp(-((u*t)**2/.043+(s*t-.05)**2/.22))
  const groove=.12*sin(6.73*t+4.91*s)+.08*sin(x*t*.37-z*t*.92)
  return v(x*t,h+6.3*Math.sqrt(Math.max(0,1-t*t))+.3*sin(2.83*s)*t+relief+groove*t,z*t)
 }
 rings(small?36:84,small?18:40,0,(a,t)=>arc(a,cos(1.569*t)))
 rings(small?40:84,8,1,(a,t)=>{
  const p=arc(a,1),r=.73+.27*sin(t*PI/2)
  return v(p.x*r,p.y-(1-t)*5.37,p.z*r)
 })
 oval(v(0,-3.26,-.32),v(15,2.7,13.26),1,0,0,0,18)
 for(let i=0;i<6;i++)oval(v(0,-5.55+.13*i,-9.8+2.82*i),v(6.5-i*.37,.63,1.78),1,.8)
 for(const [side,s] of [-1,1].entries()){
  // Three distinct anterolateral points beyond each orbital rim.
  for(const a of [.12,.36,.63]){
   const p=arc(s===1?a:PI-a,.962)
   spine(p,v(p.x+2.1*s,p.y+.61,p.z+1.29),1.219,0)
  }
  for(let i=0;i<22;i+=small?2:1){
   const a=PI*(.56+.80*i/22)
   const p=arc((s===1?PI-a:a),.995)
   oval(p,v(.22,.16,.22),1,.5,0,0,5)
  }
  // Outer sockets, paired maxillipeds and the short tactile antennae.
  oval(v(s*15.4,1.07,13.52),v(3.82,1.99,2.72),1,.85,-.34*s,0,15)
  oval(v(s*4.7,-1.49,15.25),v(4.83,3.23,2.26),1,.67,.2*s,.23,13)
  oval(v(s*8.15,-.1,15.13),v(1.12,.72,.98),1,.92)
  for(let k=0;k<3;k++){
   const a=v(s*(5.8+k*.83),.15+.21*k,15.68)
   const b=a.clone().add(v(s*(.98-k*.26),.45+k*.35,2.31+k*1.69))
   spine(a,b,.16,6,.063)
   spine(b,b.clone().add(v(.61*s,1.10,1.52+k*1.49)),.06,6)
  }
  for(let k=0;k<6;k++)oval(v(s*(1.62+k*1.17),.65,16.33-.056*k),v(.44,.68,.56),1,.3,0,0,6)
  bone=parts.eyes+side
  oval(v(0,.45,.2),v(1.45,1.73,1.46),1,.33,0,.31,12)
  oval(v(0,1.76,1.42),v(1.27,1.16,1.34),5,.1,0,0,16)
  oval(v(-.4,.99,2.16),v(.48,.18,.31),5,.15,0,0,7)
  for(let i=0;i<4;i++){
   const robust=joints[i][4]
   for(let j=0;j<4;j++){
    bone=parts.legs+side*16+i*4+j
    const w=[2.32,1.98,1.51,.77][j]*robust
    const h=[3.63,2.29,1.79,1.08][j]*robust
    const thick=j===0
    // The leg axis is local +Y. Its length is set from the solved endpoints.
    rings(small?8:12,small?5:9,2,(a,t)=>{
     const r=j===3?pow(1-t,.73)+.025:.76+.25*sin(PI*t)-.21*t
     const curve=(thick?.38:.17)*sin(t*PI)
     return v(w*r*power(cos(a),.88),t,h*(r*power(sin(a),.85)+curve))
    },j)
    if(j<3)oval(v(0,.99,0),v(w*.71,.106,h*.64),2,j,0,0,8)
    if(!small){
     for(const sign of [-1,1]){
      const count=[9,4,9,6][j]
      for(let k=0;k<count;k++){
       const t=.15+.77*(k+rand()*.51)/count
       const r=j===3?pow(1-t,.73):.73+.22*sin(t*PI)-.22*t
       const a=v(sign*r*w,t,.18*h)
       spine(a,v(a.x+sign*(j===3?.51:.88)*rand(),a.y+.032+rand()*.039,a.z+rand()*.41),j===0?.17:.097,4)
       const f=v(sign*.56*w*r,t,h*(.61*r+.23*sin(t*PI)))
       spine(f,v(f.x+sign*rand()*.64,t+.019+rand()*.048,f.z+rand()*.73),.053,6)
      }
     }
    }
   }
  }
  bone=parts.hands+side*4
  oval(v(0,.46,0),v(3,.67,3.28),2,.38,0,0,13)
  bone++
  oval(v(0,.43,0),v(3.42,.65,3.18),3,.2,0,0,14)
  bone++
  // Palm and fixed finger, tapering to a curved ivory tooth.
  const size=side?.957:1.037
  rings(small?12:22,small?11:25,3,(a,t)=>{
   const shaft=1-T.MathUtils.smoothstep(t,.54,.77)
   const radius=.63*sin(t*PI)+.57-.37*t
   const w=2.99*shaft*radius+.21+(.75-.47*t)*(1-shaft)
   const h=4.04*shaft*radius+.22+(.94-.68*t)*(1-shaft)
   const hook=T.MathUtils.smoothstep(t,.79,1)
   const round=.14+.86*Math.sqrt(Math.max(0,1-T.MathUtils.smoothstep(t,.944,1)**2))
   return v(14*t*size,w*power(cos(a),.87)*round-.09*hook,1.74*(1-shaft)-h*power(sin(a),.83)*round-.95*hook)
  },.84)
  oval(v(13.87*size,-.08,.99),v(.23,.27,.32),4,.2,0,0,8)
  for(let j=0;j<4;j++){
   const t=.708+.054*j
   oval(v(t*14*size,0,1.0-.065*j),v(.41,.42,.59),4,j*.08,0,0,8)
  }
  bone++
  rings(small?9:14,12,7,(a,t)=>{
   const r=1.58*(1-t)**.72+.149
   return v(t*7.56*size,cos(a)*r,-sin(a)*r-1.03*sin(t*PI)+2.01*t*t)
  },.78)
  oval(v(.48,0,0),v(1.54,1.69,1.71),3,.2)
  for(let j=0;j<4;j++){
   const t=.235+j*.17
   const edge=1.58*(1-t)**.72+.149-1.03*sin(t*PI)+2.01*t*t
   oval(v(t*7.56*size,0,edge+.08),v(.36,.42,.46),4,.19,0,0,8)
  }
  bone=0
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 g.setAttribute('region',new T.Float32BufferAttribute(attr,4))
 g.setIndex(tri);g.computeVertexNormals()
 // The animation palette moves in millimetres inside a metre-scale group.
 g.boundingSphere=new T.Sphere(v(0,10,0),78)
 return g
}
