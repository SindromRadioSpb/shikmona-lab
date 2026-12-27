import {g,measure,sizeOk} from './model'

export type Hole={d:number,x:number,y:number} // µm throughout, ideal parallel cylinders
export const minD=Math.round((g.diameter-g.sizeTolerance)*1000)
export const maxD=Math.round((g.diameter+g.sizeTolerance)*1000)
export const basic=Math.round(g.T*1000)
export const virtual=minD-basic
export const initialHoles=():Hole[]=>[
 {d:9900,x:60,y:40},{d:9950,x:60,y:80},{d:10050,x:-90,y:20},{d:10000,x:80,y:80}
]
export function inspect(b:Hole,mmr=true){
 const valid=sizeOk(b.d/1000)
 const allowance=b.d-minD
 const limit=basic+(mmr&&valid?allowance:0)
 const position=measure(b.x,b.y,limit/1000)
 // Geometric passage is a separate observation, even for an out-of-size hole.
 const room=b.d-virtual
 const passes=room>=0&&4*(b.x*b.x+b.y*b.y)<=room*room
 return {position,valid,passes,limit,allowance,ok:valid&&position.state!==2,
  reserve:(room-2*Math.hypot(b.x,b.y))/2000}
}
export function pattern(holes:Hole[]){
 const rows=holes.map(h=>inspect(h))
 return {rows,passes:rows.every(r=>r.passes),valid:rows.every(r=>r.valid),ok:rows.every(r=>r.ok)}
}

export type Profile={amp:number,waves:number,angle:number}
export const nominalR=g.diameter/2
export const trueX=.08
export function polar(model:Profile,t:number){
 return nominalR+model.amp/1000*Math.cos(model.waves*(t-model.angle*Math.PI/180))
}
// Algebraic least squares fit in centred coordinates. This is an educational
// sampling comparison; the inferred centre is not a normative feature operator.
export function sampleProfile(model:Profile,count:4|32){
 const samples=Array.from({length:count},(_,i)=>{
  const t=2*Math.PI*i/count
  const r=polar(model,t)
  return {t,r,x:trueX+r*Math.cos(t),y:r*Math.sin(t)}
 })
 const avg=(values:number[])=>values.reduce((s,n)=>s+n,0)/values.length
 const mx=avg(samples.map(p=>p.x)),my=avg(samples.map(p=>p.y))
 let xx=0,xy=0,yy=0,xq=0,yq=0
 for(const p of samples){
  const x=p.x-mx,y=p.y-my,q=x*x+y*y
  xx+=x*x;yy+=y*y;xy+=x*y;xq+=x*q;yq+=y*q
 }
 const det=2*(xx*yy-xy*xy)
 const cx=mx+(yy*xq-xy*yq)/det,cy=my+(xx*yq-xy*xq)/det
 const radii=samples.map(p=>Math.hypot(p.x-cx,p.y-cy))
 const span=Math.max(...radii)-Math.min(...radii)
 const e=2*Math.hypot(cx,cy)
 return {samples,cx,cy,span,e,diameter:2*Math.sqrt(avg(radii.map(r=>r*r)))}
}
