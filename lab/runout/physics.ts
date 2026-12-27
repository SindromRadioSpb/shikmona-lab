/** Nominal Ø20 × 200 mm mandrel. Lengths in µm except the axial position in mm. */
export type Geometry = {eccentricity:number, rise:number}
export type Exercise = Geometry & {limit:number}
export type Sweep = {min:number,max:number,delta:number}
export const stations = [-80,0,80] as const
export type Station = typeof stations[number]
export const preload=205
export const defaults: Readonly<Exercise> = Object.freeze({eccentricity:30,rise:50,limit:80})
const radius=10000
/** Intersection of the measuring ray with a translated circular cross-section. */
export function read(c:Geometry,x:number,deg:number){
 const a=deg*Math.PI/180
 const R=radius+c.rise*x/160
 const y=c.eccentricity*Math.sin(a)
 return preload+c.eccentricity*Math.cos(a)+Math.sqrt(R*R-y*y)-radius
}

/** One degree is sampled at a time, including both extrema (0° and 180°). */
export function trace(c: Geometry,x:Station){
 return Array.from({length:361},(_,a)=>read(c,x,a))
}
export function range(samples:number[]):Sweep {
 if(!samples.length||!samples.every(Number.isFinite))throw new Error('Некорректная серия показаний')
 const min=Math.min(...samples),max=Math.max(...samples)
 return {min,max,delta:max-min}
}
/** Partial or abandoned turns do not establish a result. */
export type Measurements=Partial<Record<Station,number[]>>
export function evaluate(total:boolean,x:Station,measured:Measurements):Sweep|null{
 const positions:readonly Station[]=total?stations:[x]
 const values:number[]=[]
 for(const position of positions){
  const readings=measured[position]
  if(!readings||readings.length!==361||!readings.every(Number.isFinite))return null
  values.push(...readings)
 }
 return range(values)
}
/** Closed-form cross-check for this particular linear taper and constant offset. */
export function reference(c:Exercise,total:boolean,x:Station):Sweep{
 const localOrigin=preload+(total?0:c.rise*x/160)
 const span=c.eccentricity+(total?Math.abs(c.rise)/2:0)
 return {min:localOrigin-span,max:localOrigin+span,delta:2*span}
}
export function isExercise(v:unknown):v is Exercise{
 if(!v||typeof v!=='object')return false
 const c=v as Exercise
 return Number.isInteger(c.eccentricity)&&c.eccentricity>=0&&c.eccentricity<=80&&c.eccentricity%5===0
  &&Number.isInteger(c.rise)&&Math.abs(c.rise)<=100&&c.rise%10===0
  &&Number.isInteger(c.limit)&&c.limit>=10&&c.limit<=300&&c.limit%5===0
}
export function parseAnswer(s:string){
 const text=s.trim().replace(',','.')
 if(!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(text))return NaN
 const value=Number(text)*1000
 return Number.isFinite(value)&&value<=1000?value:NaN
}
