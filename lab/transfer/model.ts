import data from './content.json'

export type OriginalLessonId=keyof typeof data.lessons
export type Variant=0|1
type Unit='mm'|'count'
type Scenario={rowNames:string[],rows:number[][],limit:number,extra:number[]}
type Field={label:string,unit:Unit}
export type Content={question:string,methods:string[],methodHint:string,reasons:string[],reasonHint:string,calcHint:string,fields:Field[],headers:string[],diagram:string,scenarios:Scenario[]}
export const lessons=data.lessons as Record<OriginalLessonId,Content>
export const ui=data.ui
export function isOriginalId(id:string):id is OriginalLessonId{return Object.hasOwn(lessons,id)}
export const ids=Object.keys(lessons) as OriginalLessonId[]
export type Solution={values:number[],pass:boolean}
const max=(a:number[])=>Math.max(...a)
const min=(a:number[])=>Math.min(...a)
const span=(a:number[])=>max(a)-min(a)
const absMax=(a:number[])=>max(a.map(Math.abs))
const diam=(x:number,y:number)=>2*Math.hypot(x,y)
const sizeOk=(n:number,a:number,b:number)=>n>=a&&n<=b
// All dimensional quantities are integral µm (or rational µm for averages).
// A squared comparison is used for circular zones, avoiding a rounded verdict.
const inCircularZone=(x:number,y:number,d:number)=>d>=0&&4*(x*x+y*y)<=d*d
export function solve(id:OriginalLessonId,variant:Variant):Solution{
 const {rows,limit,extra}=lessons[id].scenarios[variant]
 const a=rows.flat()
 switch(id){
  case 'intro':return {values:[max(a),span(a)],pass:min(a)>=extra[0]&&max(a)<=extra[1]&&span(a)<=limit}
  case 'datums':{
   const locked=a.reduce((x,y)=>x+y,0)
   return {values:[locked,6-locked],pass:locked===6}
  }
  case 'straightness':
  case 'flatness':
  case 'roundness':
  case 'cylindricity':return {values:[max(a),span(a)],pass:span(a)<=limit}
  case 'parallelism':return {values:[span(a),0],pass:span(a)<=limit}
  case 'perpendicularity':
  case 'angularity':return {values:[min(a),span(a)],pass:span(a)<=limit}
  case 'profileLine':
  case 'profileSurface':{
   const d=absMax(a.map(x=>x-extra[0]))
   return {values:[d,2*d],pass:2*d<=limit}
  }
  case 'concentricity':{
   const [x,y]=rows.map(([l,h])=>(l+h)/2)
   return {values:[x,y,diam(x,y)],pass:inCircularZone(x,y,limit)}
  }
  case 'runout':return {values:[min(a),max(a),span(a)],pass:span(a)<=limit}
  case 'total':return {values:[max(rows.map(span)),span(a)],pass:span(a)<=limit}
  case 'symmetry':{
   const d=absMax(rows.map(([l,h])=>(l+h)/2))
   return {values:[d,2*d],pass:2*d<=limit}
  }
  case 'position':{
   const e=rows.map(([x,y])=>diam(x,y))
   return {values:[...e,max(e)],pass:rows.every(([x,y,d])=>sizeOk(d,extra[0],extra[1])&&inCircularZone(x,y,limit))}
  }
  case 'shaftMMC':{
   const [d,x,y]=rows[0]
   const allowance=extra[1]+limit-d
   return {values:[allowance,diam(x,y)],pass:sizeOk(d,extra[0],extra[1])&&inCircularZone(x,y,allowance)}
  }
  case 'lmc':{
   const [d,x]=rows[0]
   const wall=extra[2]-x-d/2
   const envelope=d+2*Math.abs(x)
   return {values:[wall,envelope],pass:sizeOk(d,extra[0],extra[1])&&envelope<=extra[1]+limit}
  }
 }
}
export function numberInput(text:string,unit:Unit):number{
 const s=text.trim().replaceAll('−','-').replace(',','.')
 if(s.length>20||!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s))return NaN
 const n=Number(s)*(unit==='mm'?1000:1)
 return Number.isFinite(n)?n:NaN
}
export function answerMatches(text:string,wanted:number,unit:Unit){
 const got=numberInput(text,unit)
 if(!Number.isFinite(got))return false
 // Input may be rounded to the nearest displayed micrometre. Count is exact.
 return unit==='count'?got===wanted:Math.abs(got-Math.round(wanted))<1e-7
}
export type State={
 version:1,id:OriginalLessonId,variant:Variant,stage:0|1|2|3|4,
 method:number|null,recorded:number[],answers:string[],decision:'pass'|'fail'|null,reason:number|null,
 attempts:number,hints:number,usedHints:number[],skipped:number[]
}
export function fresh(id:OriginalLessonId,variant:Variant=0):State{
 return {version:1,id,variant,stage:0,method:null,recorded:[],answers:lessons[id].fields.map(()=>''),decision:null,reason:null,attempts:0,hints:0,usedHints:[],skipped:[]}
}
const integer=(x:unknown,lo:number,hi:number)=>typeof x==='number'&&Number.isInteger(x)&&x>=lo&&x<=hi
const uniqueInt=(a:unknown,hi:number):a is number[]=>Array.isArray(a)&&a.every(x=>integer(x,0,hi))&&new Set(a).size===a.length
const option=(x:unknown)=>x===null||integer(x,0,2)
export function calculationOK(s:State){
 const r=solve(s.id,s.variant)
 return s.answers.every((x,i)=>answerMatches(x,r.values[i],lessons[s.id].fields[i].unit))&&s.decision===(r.pass?'pass':'fail')
}
export function restore(id:OriginalLessonId,saved:unknown):State{
 const blank=fresh(id)
 if(!saved||typeof saved!=='object'||Array.isArray(saved))return blank
 const d=saved as Partial<State>
 if(d.version!==1||d.id!==id||!integer(d.variant,0,1)||!integer(d.stage,0,4))return blank
 const s=d as State
 const L=lessons[id],q=L.scenarios[s.variant]
 const skipped=s.skipped??[]
 if(!uniqueInt(skipped,3)||skipped.some(n=>n>=s.stage))return blank
 // Reject malformed or injected snapshots, including successful stages with unverified evidence.
 if(!option(s.method)||!option(s.reason)||!uniqueInt(s.recorded,q.rows.length-1)||
  !Array.isArray(s.answers)||s.answers.length!==L.fields.length||!s.answers.every(a=>typeof a==='string'&&a.length<=20)||
  ![null,'pass','fail'].includes(s.decision)||!integer(s.attempts,0,1000000)||
  !integer(s.hints,0,1000000)||!uniqueInt(s.usedHints,3)||s.hints!==s.usedHints.length)return blank
 if(s.stage>=1&&!skipped.includes(0)&&s.method!==0)return blank
 if(s.stage===0&&s.recorded.length!==0)return blank
 if(s.stage>=2&&!skipped.includes(1)&&s.recorded.length!==q.rows.length)return blank
 if(s.stage>=3&&!skipped.includes(2)&&!calculationOK(s))return blank
 if(s.stage===4&&!skipped.includes(3)&&s.reason!==0)return blank
 return {...fresh(id,s.variant),stage:s.stage,method:s.method,recorded:[...s.recorded],answers:[...s.answers],
  decision:s.decision,reason:s.reason,attempts:s.attempts,hints:s.hints,usedHints:[...s.usedHints],skipped:[...skipped]}
}
export function orderedOptions(id:OriginalLessonId,variant:Variant,stage:'method'|'reason'):number[]{
 // rotate correct answer through all three positions, differing by variant and stage.
 const shift=(ids.indexOf(id)+variant+(stage==='reason'?1:0))%3
 const options=[1,2];options.splice(shift,0,0);return options
}
