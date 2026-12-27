import {axis,contacts,examples,fmt,g,measure,plate,points,solve} from './model'

export const parts=['Сборка','Базирование','Допуск','КИМ','Высотомер','Зачёт','Отчёт','Максимум материала','Калибр','Форма и точки']
export const holes=[examples[0],examples[3],examples[5],examples[1]]
export const depths=[2,4,6]
export const fit=(dx:number)=>{
 const clearance=(g.diameter*1000-9900)/2
 return {clearance,pass:Math.abs(dx)<=clearance,reserve:clearance-Math.abs(dx),position:measure(dx,0)}
}
export function sampleSection(i:number,z:number){
 const a=holes[i],{dx,dy}=axis(a,z)
 const [x,y,u=x,v=y]=a
 const c=contacts(i,dx,dy,g.diameter)
 // Opposite extrema of a tilted cylindrical bore in the plate's XY plane.
 const extra=(offset:number)=>g.diameter/2*(Math.hypot(1,offset/(1000*plate.depth))-1)
 return [c[0]-extra(u-x),c[1]+extra(u-x),c[2]-extra(v-y),c[3]+extra(v-y)].map(n=>+n.toFixed(5))
}
export type Observations=Map<number,number[]>
export function reconstruction(i:number,obs:Observations){
 const complete=[...obs].filter(([,c])=>c.length===4).sort(([a],[b])=>a-b)
 if(complete.length<2)return null
 const [z0,p0]=complete[0], [z1,p1]=complete[complete.length-1]
 const start=solve(p0,i),end=solve(p1,i)
 const slope={x:(end.x-start.x)/(z1-z0),y:(end.y-start.y)/(z1-z0)}
 const at=(z:number)=>points[i].map((value,k)=>{
  const name=k===0?'x':'y'
  return Math.round(1000*(start[name]+slope[name]*(z-z0)-value))
 })
 const offsets=[...at(0),...at(plate.depth)]
 return {z0,z1,start,end,slope,offsets,result:axis(offsets,0)}
}
export function fromReadings(i:number,obs:Observations){
 return reconstruction(i,obs)?.result??null
}
export function gauge(pin:number,shift:number){
 const play=(g.diameter*1000-pin)/2
 if(play<0)return null
 const offset=play*shift/100
 const readings=points[3].map((n,k)=>Math.round(n*1000+holes[3][k]+pin/2+offset)/1000)
 return {play,readings,centers:readings.map(n=>n-pin/2000)}
}
export const answer=(s:string)=>s.trim()&&/^[+-]?(?:\d+[.,]?\d*|[.,]\d+)$/.test(s.trim())?Number(s.replace(',','.')):NaN
export const match=(text:string,n:number,precision=3)=>Number.isFinite(answer(text))&&fmt(answer(text),precision)===fmt(n,precision)
export const escapeText=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
