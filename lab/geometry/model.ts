import {displayFixed} from '../decimal'
/** Coordinates are in mm. The relative readings, settings and tolerance are in µm. */
export const ids=['profileLine','profileSurface','perpendicularity','angularity','symmetry'] as const
export type Id=typeof ids[number]
export type Config={shift:number,slope:number,bow:number}
export type P=[number,number,number]
export type Touch={point:P,normal:P,reading:number,key:string,caption:string}
export type Sample={name:string,d:number,touches:Touch[]}
export const tolerance=60
export const isProfile=(id:Id)=>id==='profileLine'||id==='profileSurface'
export const isOriented=(id:Id)=>id==='perpendicularity'||id==='angularity'
export const mm=(u:number,digits=3)=>displayFixed(u/1000,digits).replace('-','−')
export const fmt=(x:number)=>displayFixed(x,5).replace('-','−')
export const presets=(id:Id):{title:string,config:Config}[]=>[
 {title:'Задание',config:isProfile(id)?{shift:5,slope:15,bow:25}:id==='perpendicularity'?{shift:20,slope:40,bow:5}:id==='angularity'?{shift:30,slope:15,bow:25}:{shift:20,slope:15,bow:25}},
 {title:'Точно на границе',config:{shift:0,slope:30,bow:0}},
 {title:'Только смещение',config:{shift:45,slope:0,bow:0}},
 {title:'Без отклонений',config:{shift:0,slope:0,bow:0}},
]
const clamp=(x:number)=>Math.min(1,Math.max(-1,x))
/** u = station along the measured face, v = station along the depth, both from -1 to +1. */
export function dev(id:Id,c:Config,u:number,v:number){
 if(id==='symmetry')return c.shift+c.slope*u
 return c.shift+c.slope*clamp(u)+c.bow*(isProfile(id)?clamp(v):1-Math.abs(clamp(u)))
}
export function location(id:Id,c:Config,u:number,v:number,side=1){
 const d=dev(id,c,u,v)/1000
 const y=20+15*v
 let point:P,normal:P
 if(isProfile(id)){
  const theta=Math.PI*u/4, r=20+d
  normal=[Math.sin(theta),0,Math.cos(theta)]
  point=[r*normal[0],y,8+r*normal[2]]
 }else if(id==='angularity'){
  normal=[-.5,0,Math.sqrt(3)/2]
  point=[15*u*normal[2]-.5*d,y,18+7.5*u+normal[2]*d]
 }else if(id==='perpendicularity'){
  normal=[1,0,0]
  point=[20+d,y,20+15*u]
 }else{
  normal=[-side,0,0]
  point=[side*(6+c.bow/1000)+d,20+15*u,12]
 }
 return {point,normal}
}
export function samples(id:Id,c:Config):Sample[]{
 const rows=id==='profileSurface'?[-1,0,1]:[0]
 return rows.flatMap(v=>[-1,0,1].map(u=>{
  const d=dev(id,c,u,v)
  const touch=(side:number,reading:number,key:string,caption:string):Touch=>({...location(id,c,u,v,side),reading,key,caption})
  if(id==='symmetry'){
   const name='Y = '+(20+15*u)+' мм'
   const touches=[touch(-1,d-6000-c.bow,'Xл',name+' · слева'),touch(1,d+6000+c.bow,'Xп',name+' · справа')]
   return {d:(touches[0].reading+touches[1].reading)/2,name,touches}
  }
  if(isProfile(id)){
   const name='Y = '+(20+15*v)+' мм · '+(45*u)+'°'
   return {d,name,touches:[touch(1,20000+d,'R',name)]}
  }
  if(id==='perpendicularity'){
   const name='Z = '+(20+15*u)+' мм'
   return {d,name,touches:[touch(1,20000+d,'X',name)]}
  }
  const name='s = '+(15*u)+' мм'
  return {d,name,touches:[touch(1,d,'d',name)]}
 }))
}
export function model(id:Id,c:Config){
 const values=samples(id,c)
 const contacts=values.flatMap(v=>v.touches)
 const d=values.map(v=>v.d)
 const high=Math.max(...d),low=Math.min(...d)
 const extreme=Math.abs(low)>Math.abs(high)?low:high
 const center=isOriented(id)?(high+low)/2:0
 const width=isOriented(id)?high-low:2*Math.abs(extreme)
 return {values,contacts,high,low,extreme,center,width,pass:width<=tolerance,mask:(1<<contacts.length)-1}
}
export type Result=ReturnType<typeof model>
export function accepts(input:string,width:number){
 const x=input.trim().replace(',','.')
 return /^(?:\d+(?:\.\d+)?|\.\d+)$/.test(x)&&Math.abs(Number(x)*1000-width)<1e-7
}
export const complete=(result:Result,mask:number)=>mask===result.mask
export function validConfig(value:unknown):value is Config{
 if(!value||typeof value!=='object')return false
 const t=value as Config
 return [t.shift,t.slope,t.bow].every(n=>Number.isInteger(n)&&Math.abs(n)<=60)
}
export function checked(id:Id):boolean{return ids.includes(id)}
