import {displayFixed} from '../decimal'
// All dimensions are in µm except station, drawing dimensions and display (mm).
export type Kind='straightness'|'roundness'|'cylindricity'
export type Params={amp:number,bias:number,limit:number}
export type Step=0|1|2
export type View='station'|'detail'|'contact'|'section'
export type State={
 v:1,id:Kind,study:boolean,params:Params,view:View,aligned:boolean,
 station:Step,at:number,turns:Step[],partial:boolean,answer:string,
 decision:''|'in'|'out',verified:boolean,passed:boolean,
}
export const levels=[10,50,90] as const
export const radius=25000
export const height=20000
export const forceScale=40 // magnification of form and setup errors, solely for 3D
export const fmt=(v:number)=> displayFixed(v/1000,3).replace('-','−')
export function defaults(id:Kind):Params{
 if(id==='straightness')return {amp:40,bias:90,limit:50}
 if(id==='roundness')return {amp:35,bias:60,limit:50}
 return {amp:45,bias:30,limit:60}
}
export function fresh(id:Kind,study:boolean):State{
 return {id,v:1,study,params:defaults(id),view:'station',aligned:id==='cylindricity',station:id==='cylindricity'?0:1,
  at:0,turns:[],partial:false,answer:'',decision:'',verified:false,passed:false}
}
export function paramsOK(id:Kind,p:Params){
 const valid=(n:number,lo:number,hi:number)=>Number.isInteger(n)&&n>=lo&&n<=hi&&n%5===0
 return !!p&&valid(p.amp,id==='straightness'?-80:0,80)&&valid(p.bias,-100,100)&&valid(p.limit,10,200)
}
export const end=(id:Kind)=>id==='straightness'?100:360
export const required=(id:Kind):Step[]=>id==='cylindricity'?[0,1,2]:[1]
export const ready=(s:State)=>s.aligned&&!s.partial&&required(s.id).every(n=>s.turns.includes(n))
// Smooth shoulders join the three circular belts with horizontal radius tangents.
export function barrel(p:Params,u:number){
 const drop=p.amp+Math.max(0,u<0?p.bias:-p.bias)
 const t=Math.min(1,Math.abs(u))
 return radius+Math.abs(p.bias)+p.amp-drop*t*t*(3-2*t)
}
// Parameter along the chosen track, x = 0…100 mm or angle = 0…360°.
export function value(id:Kind,p:Params,at:number,station:Step){
 if(id==='straightness')return height+p.amp*(1-(at/50-1)**2)
 if(id==='roundness')return radius+p.amp*Math.cos(at*Math.PI/90)
 return barrel(p,station-1)
}
export function reference(id:Kind,p:Params){
 if(id==='straightness')return {low:height+Math.min(0,p.amp),high:height+Math.max(0,p.amp),width:Math.abs(p.amp)}
 if(id==='roundness')return {low:radius-p.amp,high:radius+p.amp,width:2*p.amp}
 return {low:radius,high:radius+p.amp+Math.abs(p.bias),width:p.amp+Math.abs(p.bias)}
}
export function series(id:Kind,p:Params,station:Step,until=end(id)){
 return Array.from({length:until+1},(_,position)=>value(id,p,position,station))
}
export function result(s:State){
 if(!ready(s))return null
 const data=required(s.id).flatMap(n=>series(s.id,s.params,n))
 const low=Math.min(...data),high=Math.max(...data)
 return {low,high,width:high-low}
}
export function answerValue(text:string){
 const str=text.replace(',','.').trim()
 return /^(?:\d+(?:\.\d+)?|\.\d+)$/.test(str)?Number(str)*1000:NaN
}
export function correct(s:State){
 const r=result(s)
 return !!r&&Math.abs(answerValue(s.answer)-r.width)<1e-6&&s.decision===(r.width<=s.params.limit?'in':'out')
}
export function restore(value:unknown,id:Kind,study:boolean){
 const base=fresh(id,study)
 if(!value||typeof value!=='object')return base
 const v=value as State
 if(v.v!==1||v.id!==id||v.study!==study||!paramsOK(id,v.params))return base
 if(study&&(['amp','bias','limit'] as const).some(k=>base.params[k]!==v.params[k]))return base
 if(!['station','detail','contact','section'].includes(v.view)||!required(id).includes(v.station))return base
 if(!Number.isInteger(v.at)||v.at<0||v.at>end(id)||!Array.isArray(v.turns)||v.turns.length>3)return base
 if(!v.turns.every(n=>required(id).includes(n))||typeof v.partial!=='boolean'||typeof v.aligned!=='boolean')return base
 if(!v.aligned&&(v.partial||v.turns.length||id==='cylindricity'))return base
 if(v.partial&&(v.turns.includes(v.station)||v.at===end(id)))return base
 if(typeof v.answer!=='string'||v.answer.length>18||!['','in','out'].includes(v.decision))return base
 const state:State={...base,params:{amp:v.params.amp,bias:v.params.bias,limit:v.params.limit},aligned:v.aligned,
  view:v.view,at:v.at,station:v.station,turns:[...new Set(v.turns)],partial:v.partial,answer:v.answer,decision:v.decision}
 state.verified=study&&v.verified===true&&correct(state)
 state.passed=state.verified&&v.passed===true
 return state
}
