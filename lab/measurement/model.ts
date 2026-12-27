/** All lengths in integer micrometres. No decisions use rounded display strings. */
export const ids=['measureUnits','readInstrument','repeatMeasure','conformity'] as const
export type Id=typeof ids[number]
export type Decision='accept'|'reject'|'review'
export type UnitCase={nominal:number;plus:number;minus:number;actual:number}
export type Instrument={id:'ruler'|'caliper'|'mic25'|'mic50';min:number;max:number;resolution:number}
export type InstrumentCase={expectedMin:number;expectedMax:number;requiredResolution:number;actual:number;base:number}
export type RepeatCase={reference:number;referenceReading:number;readings:readonly number[]}
export type ConformityCase={lo:number;hi:number;y:number;U:number}
export const unitsCases:readonly UnitCase[]=[
 {nominal:25000,plus:20,minus:-20,actual:24986},
 {nominal:18000,plus:35,minus:-15,actual:18036},
 {nominal:18000,plus:35,minus:-15,actual:18035}
]
export const instruments:readonly Instrument[]=[
 {id:'ruler',min:0,max:150000,resolution:1000},
 {id:'caliper',min:0,max:150000,resolution:20},
 {id:'mic25',min:0,max:25000,resolution:10},
 {id:'mic50',min:25000,max:50000,resolution:10}
]
export const instrumentCases:readonly InstrumentCase[]=[
 {expectedMin:12000,expectedMax:13000,requiredResolution:10,actual:12370,base:0},
 {expectedMin:32000,expectedMax:33000,requiredResolution:10,actual:32630,base:25000}
]
export const repeatCases:readonly RepeatCase[]=[
 {reference:10000,referenceReading:10004,readings:[10024,10020,10022,10026,10018]},
 {reference:25000,referenceReading:24997,readings:[24996,24997,24994,24992,24996]}
]
export const conformityCases:readonly ConformityCase[]=[
 {lo:9900,hi:10100,y:10090,U:20},
 {lo:9900,hi:10100,y:10090,U:5},
 {lo:9900,hi:10100,y:10120,U:10},
 {lo:9900,hi:10100,y:9890,U:10},
 {lo:9900,hi:10100,y:10095,U:5}
]
export function units(c:UnitCase){
 const lo=c.nominal+c.minus,hi=c.nominal+c.plus,delta=c.actual-c.nominal
 return {lo,hi,delta,decision:(c.actual>=lo&&c.actual<=hi?'accept':'reject') as Decision}
}
export function suitable(i:Instrument,c:InstrumentCase){
 return i.min<=c.expectedMin&&i.max>=c.expectedMax&&i.resolution<=c.requiredResolution
}
/** Model of a 0–25 mm relative sleeve scale, plus the range's lower reference dimension. */
export function micrometer(actual:number,base=0){
 const relative=actual-base
 if(!Number.isSafeInteger(actual)||!Number.isSafeInteger(base)||base<0||relative<0||relative>25000||relative%10!==0)throw Error('Invalid graduation')
 const sleeve=Math.floor(relative/500)*500
 const divisions=(relative-sleeve)/10
 return {base,sleeve,divisions,reading:base+sleeve+10*divisions}
}
export function repeated(c:RepeatCase){
 const mean=c.readings.reduce((s,v)=>s+v,0)/c.readings.length
 const spread=Math.max(...c.readings)-Math.min(...c.readings)
 const bias=c.referenceReading-c.reference
 return {mean,spread,bias,corrected:mean-bias}
}
export function decide(c:ConformityCase){
 if(c.lo>c.hi||!Number.isSafeInteger(c.U)||c.U<0)throw Error('Invalid bounds or U')
 const low=c.y-c.U,high=c.y+c.U
 // This is the explicitly taught interval rule, not a universal rule.
 const decision:Decision=low>=c.lo&&high<=c.hi?'accept':high<c.lo||low>c.hi?'reject':'review'
 return {low,high,decision}
}
export const cases:Record<Id,number>={measureUnits:unitsCases.length,readInstrument:instrumentCases.length,repeatMeasure:repeatCases.length,conformity:conformityCases.length}
export const guided:Record<Id,number>={measureUnits:1,readInstrument:1,repeatMeasure:1,conformity:2}
export function required(id:Id,idx:number){
 return id==='repeatMeasure'?repeatCases[idx].readings.length+1:id==='readInstrument'?2:1
}
/** Accept comma/dot but reject malformed or unbounded input. */
export function numeric(raw:string){
 const t=raw.trim().replaceAll('−','-').replace(',','.')
 if(t.length>24||!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(t))return NaN
 const n=Number(t)
 return Number.isFinite(n)&&Math.abs(n)<=1e8?n:NaN
}
export function matches(input:string,expected:number,scale=1){
 return Math.abs(numeric(input)*scale-expected)<1e-6
}
