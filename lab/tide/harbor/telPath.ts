import * as T from 'three'
import {trench} from './telCut'
import survey from './geography.json'

// Two mapped paths around the tell, in the visiting frame (metres).
// The 2026 paved overlook, gradients and the rounded turnarounds are
// reconstructions. See docs/TEL-SHIKMONA.md for the field references.
const road=(id:number)=>(survey.roads[id][1] as number[][]).map(([x,z])=>
 new T.Vector3((x-9)*.78801075+(z-6)*.61566148,0,(z-6)*.78801075-(x-9)*.61566148))
const upper=road(746),lower=road(66)
const at=(x:number,z:number)=>new T.Vector3(x,0,z)
const curve=new T.CatmullRomCurve3([
 upper[1],upper[4],upper[7],upper[12],upper[15],
 at(15,-123.5),at(18,-129.5),at(18.8,-137),
 upper[25],upper[28],upper[30],upper[32],
 at(36.6,-179.7),at(39.3,-182),at(42.5,-181.5),at(44.4,-178),
 lower[15],lower[16],lower[18],lower[19],at(29,-100),lower[20],
 lower[21],lower[23],lower[24],lower[25],at(-37,-83.1),at(-39,-85.8)
],true)
curve.arcLengthDivisions=1500
const length=curve.getLength(),count=Math.ceil(length/.38),dx=length/count
const heights=curve.getSpacedPoints(count)
const closest=(x:number,z:number)=>{
 let best=Infinity,index=0
 for(let i=0;i<count;i++){
  const p=heights[i],d=(p.x-x)**2+(p.z-z)**2
  if(d<best){best=d;index=i}
 }
 return index*dx
}
const summit=closest(18,-129.5),easternGate=closest(39.3,-182)
const smooth=T.MathUtils.smoothstep
// A steady running surface at the crown with a gentler landing at
// both ends of each slope. A little camber drains each slab.
function ramp(t:number){
 const x=T.MathUtils.clamp(t,0,1)
 return (x<.14?x*x/.28:x>.86?.86-(1-x)*(1-x)/.28:x-.07)/.86
}
function elevation(d:number){
 const rise=ramp(d/(summit-11)),fall=ramp((d-summit-11)/(easternGate-summit-17))
 return 1.61+6.12*rise-6.51*fall-.23*smooth(d,easternGate+7,easternGate+55)+.62*smooth(d,easternGate+63,length-23)
}
const trackWidth=(d:number)=>1.27+2.39*(1-smooth(Math.abs(d-summit),7.9,12.4))
for(const [i,p] of heights.entries())p.y=elevation(i*dx)

function sample(s:number,side=0,out=new T.Vector3()){
 const d=T.MathUtils.euclideanModulo(s,length),u=d/dx,i=Math.min(count-1,Math.floor(u))
 const a=heights[i],b=heights[i+1]
 out.lerpVectors(a,b,u-i)
 if(side){
  const prev=heights[(i+count-1)%count],next=heights[(i+2)%count]
  const tx=T.MathUtils.lerp(b.x-prev.x,next.x-a.x,u-i)
  const tz=T.MathUtils.lerp(b.z-prev.z,next.z-a.z,u-i)
  const norm=side/Math.hypot(tx,tz)
  out.x-=tz*norm;out.z+=tx*norm
  out.y-=.009*Math.abs(side)
 }
 return out
}

const cell=(x:number,z:number)=>Math.floor(x/8)*100+Math.floor(z/8)
const sections=new Map<number,number[]>()
for(let i=0;i<count;i++){
 const a=heights[i]
 for(let x=-8;x<=8;x+=8)for(let z=-8;z<=8;z+=8){
  const k=cell(a.x+x,a.z+z)
  if(!sections.has(k))sections.set(k,[])
  sections.get(k)!.push(i)
 }
}
/** Segment projection keeps the soil continuous around a bend. */
function nearest(x:number,z:number){
 if(x< -50||x>60||z> -61||z< -193)return
 const ids=sections.get(cell(x,z))
 if(!ids)return
 let best=64,s=0
 for(const i of ids){
  const a=heights[i],b=heights[i+1],u=b.x-a.x,v=b.z-a.z
  const t=T.MathUtils.clamp(((x-a.x)*u+(z-a.z)*v)/(u*u+v*v),0,1)
  const d=(x-a.x-u*t)**2+(z-a.z-v*t)**2
  if(d<best){best=d;s=(i+t)*dx}
 }
 if(best<64)return {s,offset:Math.sqrt(best),width:trackWidth(s)}
}

export const pavingStart=2,pavingEnd=easternGate-12
export const telPath={length,summit,turn:easternGate,sample,nearest,width:trackWidth}

// Preserve the mapped reef, storm ridge, existing institute, and the
// walk surface of the previous shore path. The natural foot of the mound
// is lower at the seaward return than at the excavated western shoulder.
export function telGrade(x:number,z:number,shoreDistance:number,ground:number){
 if(x< -74||x>61||z< -204||z> -58||shoreDistance<2.9)return ground
 const ax=x+3+.25*(z+129),az=z+133-.19*x
 const r=Math.hypot(ax/45,az/53)
 const jag=.025*Math.sin(x*.36-z*.08)+.035*Math.cos(z*.16+x*.21)+.016*Math.sin(x*.71+z*.42)
 const crown=1-smooth(r+jag,.39,1.08)
 const hill=(6.9+.26*Math.sin(.27*z)*Math.cos(.33*x))*crown
 const ridge=trench(x,z,ground+hill)
 const p=nearest(x,z)
 if(!p)return ridge
 const onTop=p.s<easternGate-4
 const level=elevation(p.s)-.009*Math.min(p.offset,p.width)
 const w=onTop?p.width:1.03
 const fade=1-smooth(p.offset,w+.52,7.92)
 // Feather the slab into the two entrances. Keep aggregate beneath it
 // even at the thin end to avoid z-fighting on shallow look angles.
 const bed=smooth(p.s,pavingStart-.46,pavingStart+1.7)*(1-smooth(p.s,pavingEnd-1.7,pavingEnd+.46))
 return T.MathUtils.lerp(ridge,level-.069*bed,fade)
}

export function isPromenade(x:number,z:number,margin=0){
 const p=nearest(x,z)
 return !!p&&p.offset<p.width+margin
}
