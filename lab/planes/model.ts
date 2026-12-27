import {displayFixed} from '../decimal'
/** mm for coordinates, µm for individual height deviations. */
export type Method='flatness'|'parallelism'
export const scenarios=[
 {label:'Наклон и выпуклость',rise:100,crown:30,bump:0},
 {label:'Ровный клин',rise:100,crown:0,bump:0},
 {label:'Только выпуклость',rise:0,crown:60,bump:0},
 {label:'Скрытый выступ',rise:100,crown:30,bump:135}
] as const
export const points=Array.from({length:9},(_,i)=>({x:(i%3-1)*40,y:(1-Math.floor(i/3))*20})).concat({x:-20,y:10})
export const path=[0,1,2,5,4,3,6,7,8]
export const tolerance=60
export const mm=(u:number,n=3)=>displayFixed(u/1000,n)
export type Contact={x:number,y:number,h:number}
export function height(index:number,x:number,y:number){
 const {rise,crown,bump}=scenarios[index]
 const tent=(a:number,b:number)=>Math.max(0,1-Math.max(Math.abs(a),Math.abs(b)))
 return rise*x/80+crown*tent(x/40,y/20)+bump*tent((x+20)/20,(y-10)/10)
}
export function contact(index:number,id:number):Contact{
 const {x,y}=points[id]
 return {x,y,h:height(index,x,y)}
}
export const required=(index:number)=>index===3?10:9
export function complete(index:number,mask:number){
 const all=(1<<required(index))-1
 return (mask&all)===all
}
type Vector=[number,number,number]
const dot=([x,y,z]:Vector,[a,b,c]:Vector)=>x*a+y*b+z*c
const cross=([x,y,z]:Vector,[a,b,c]:Vector):Vector=>[y*c-z*b,z*a-x*c,x*b-y*a]
const difference=([x,y,z]:Vector,[a,b,c]:Vector):Vector=>[x-a,y-b,z-c]

/** Exact comparisons on this small grid. Every candidate is normal to two
 * measured-point differences. The plate spans both x and y, so no line data.
 * Width is measured perpendicular to the supporting planes. */
export function zone(method:Method,contacts:Contact[]){
 if(contacts.length<3)throw Error('Для плоскости нужны минимум три точки.')
 const rows:Vector[]=contacts.map(p=>[1000*p.x,1000*p.y,p.h])
 const directions=rows.flatMap((a,i)=>rows.slice(i+1).map(b=>difference(a,b)))
 let n:Vector=[0,0,1],lo=0,hi=0
 let squared=-1n,norm2=1n
 function consider(q:Vector){
  let [a,b,c]=q
  if(a===0&&b===0&&c===0)return
  if(c<0)q=[-a,-b,-c]
  const projections=rows.map(p=>dot(p,q))
  const min=Math.min(...projections), max=Math.max(...projections)
  const x=BigInt(q[0]),y=BigInt(q[1]),z=BigInt(q[2])
  const den=x*x+y*y+z*z, num=BigInt(max-min)**2n
  if(squared<0n||num*norm2<squared*den){
   n=q;lo=min;hi=max;squared=num;norm2=den
  }
 }
 consider(n)
 if(method==='flatness'){
  for(let i=0;i<directions.length;i++)
   for(let j=i+1;j<directions.length;j++)consider(cross(directions[i],directions[j]))
 }
 if(n[2]===0)throw Error('Вырожденный набор точек.')
 const offset=(x:number,y:number)=>(n[0]*x+n[1]*y)*1000
 return {
  distance:Math.sqrt(Number(squared)/Number(norm2)),
  inside:squared<=BigInt(tolerance)**2n*norm2,
  low:(x:number,y:number)=>(lo-offset(x,y))/n[2],
  high:(x:number,y:number)=>(hi-offset(x,y))/n[2]
 }
}
export function evaluate(method:Method,index:number,mask:number){
 if(!complete(index,mask))return null
 const measured=points.slice(0,required(index)).map((_,i)=>contact(index,i))
 return zone(method,measured)
}
export function parseDeviation(text:string){
 const value=text.trim().replace(',','.')
 return /^(?:\d+([.]\d*)?|[.]\d+)$/.test(value)?Number(value):NaN
}
export function accepts(text:string,distance:number){
 const number=parseDeviation(text)
 return Number.isFinite(number)&&number>=0&&number.toFixed(4)===(distance/1000).toFixed(4)
}
