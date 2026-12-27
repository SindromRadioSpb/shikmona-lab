import raw from './content.json'
export const ids=['checkpoint1','checkpoint2','checkpoint3','checkpoint4','checkpoint5','checkpoint6','capstone'] as const
export type Id=typeof ids[number]
export type Rule='max'|'min'|'interval'|'lock'|'materialPin'|'materialHole'|'uInterval'|'uMax'
export type Operation='sizeDeviation'|'locks'|'range'|'profileWidth'|'centre'|'axis'|'symmetry'|'envelope'|'wall'|'mean'
export type Decision='pass'|'fail'|'review'
export interface Variant {values:number[];limit:number;lower?:number;upper?:number;uncertainty?:number}
export interface Step {
 title:string;diagram:string;frame:string;problem:string;correct:string;wrong:string;diagnosis:string;
 labels:string[];units:'mm'|'count';operation:Operation;rule:Rule;
 requirement:string;question:string;hint:string;solution:string;
 variants:[Variant,Variant]
}
export interface Lesson { title:string;object:string;intro:string;steps:Step[] }
export const lessons=raw as unknown as Record<Id,Lesson>
export const isId=(s:unknown):s is Id=>typeof s==='string'&&ids.includes(s as Id)
export const result=(step:Step,v:Variant)=>{
 const a=v.values,r=v.limit
 let value:number
 switch(step.operation){
 case 'sizeDeviation':value=Math.max(...a.map(n=>Math.abs(n-10000)));break
 case 'locks':value=a[0]-a.slice(1).reduce((s,n)=>s+n,0);break
 case 'range':value=Math.max(...a)-Math.min(...a);break
 case 'profileWidth':value=2*Math.max(...a.map(Math.abs));break
 case 'centre':value=2*Math.hypot(a[0],a[1]);break
 case 'axis':value=2*Math.max(Math.hypot(a[0],a[1]),Math.hypot(a[2],a[3]));break
 case 'symmetry':value=Math.max(...a.filter((_,i)=>!(i%2)).map((n,i)=>Math.abs(n+a[i*2+1])));break
 case 'envelope':value=a[0]+2*Math.hypot(a[1],a[2]);break
 case 'wall':value=a[0]-a[1]-a[2]/2;break
 case 'mean':value=a.reduce((s,n)=>s+n,0)/a.length;break
 }
 let decision:Decision
 switch(step.rule){
 case 'max':case 'lock':decision=value<=r?'pass':'fail';break
 case 'min':decision=value>=r?'pass':'fail';break
 case 'interval':decision=value>=v.lower!&&value<=v.upper!?'pass':'fail';break
 case 'materialPin':decision=a[0]>=v.lower!&&a[0]<=v.upper!&&value<=r?'pass':'fail';break
 case 'materialHole':decision=a[2]>=v.lower!&&a[2]<=v.upper!&&a[2]+2*Math.abs(a[1])<=2*a[0]-2*r&&value>=r?'pass':'fail';break
 case 'uInterval':case 'uMax': {
  const lower=step.rule==='uMax'?-Infinity:v.lower!,upper=step.rule==='uMax'?r:v.upper!,u=v.uncertainty!;
  decision=value-u>=lower&&value+u<=upper?'pass':value+u<lower||value-u>upper?'fail':'review';break
 }
 }
 return {value,decision}
}
export function numberInput(s:string,units:Step['units']){
 const text=s.trim().replace(',','.')
 if(!/^-?(?:\d+(?:\.\d{1,3})?|\.\d{1,3})$/.test(text))return NaN
 const n=Number(text)
 return units==='mm'?n*1000:n
}
export function accepts(s:string,step:Step,variant:Variant){
 return Math.abs(numberInput(s,step.units)-result(step,variant).value)<0.001
}
export function overall(decisions:Decision[]):Decision{
 return decisions.includes('fail')?'fail':decisions.includes('review')?'review':'pass'
}
export type State={version:1,id:Id,variant:0|1,step:number,entries:Entry[],verdict?:Decision}
export type Entry={method:boolean,mask:number,answer:string,decision:Decision|'',passed:boolean,attempts:number,hints:number}
const empty=():Entry=>({method:false,mask:0,answer:'',decision:'',passed:false,attempts:0,hints:0})
export function fresh(id:Id,variant:0|1=0):State{
 return {version:1,id,variant,step:0,entries:lessons[id].steps.map(empty)}
}
export const allMask=(step:Step,v:Variant)=>(1<<v.values.length)-1
const finiteInt=(n:unknown,min:number,max:number):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=min&&n<=max
export function restore(id:Id,raw:unknown):State{
 if(!raw||typeof raw!=='object')return fresh(id)
 const r=raw as Partial<State>
 if(r.version!==1||r.id!==id||(r.variant!==0&&r.variant!==1)||!Array.isArray(r.entries)||r.entries.length!==lessons[id].steps.length)return fresh(id)
 const f=fresh(id,r.variant)
 let unlocked=true
 f.entries=f.entries.map((blank,i)=>{
  if(!unlocked)return blank
  const e=r.entries![i],t=lessons[id].steps[i],v=t.variants[f.variant],mask=allMask(t,v)
  if(!e||typeof e!=='object'){unlocked=false;return blank}
  const method=e.method===true,passed=method&&e.mask===mask&&typeof e.answer==='string'&&e.answer.length<=24&&accepts(e.answer,t,v)&&e.decision===result(t,v).decision&&e.passed===true&&finiteInt(e.attempts,1,10000)
  unlocked=passed
  return {method,mask:method&&finiteInt(e.mask,0,mask)?e.mask:0,answer:typeof e.answer==='string'?e.answer.slice(0,24):'',decision:['pass','fail','review'].includes(e.decision)?e.decision:'',passed,attempts:finiteInt(e.attempts,0,10000)?e.attempts:0,hints:finiteInt(e.hints,0,10000)?e.hints:0}
 })
 const first=f.entries.findIndex(e=>!e.passed),last=first<0?f.entries.length:first
 f.step=finiteInt(r.step,0,last)?r.step:last
 if(first<0&&r.verdict===overall(lessons[id].steps.map(t=>result(t,t.variants[f.variant]).decision)))f.verdict=r.verdict
 return f
}
