import type {LabEvent,LessonDefinition} from './core'
export type Entry=LabEvent & {at:string}
type Progress={percent:number,summary:string}
export type RecordState=Progress & {retry?:Progress, events:Entry[], snapshot?:unknown, sandbox?:unknown}

const version='metrology.v1'
export class Journal{
 private data=new Map<string,RecordState>()
 private failed=false
 constructor(private notify:(s:string)=>void){}
 private problem(){
  if(this.failed)return
  this.failed=true
  this.notify('Сохранение в этой вкладке недоступно. Скачайте журнал перед обновлением страницы.')
 }
 private key(d:LessonDefinition){return version+'.'+d.id+'@'+d.revision}
 get(d:LessonDefinition){
  const id=this.key(d)
  let entry=this.data.get(id)
  if(entry)return entry
  entry={percent:0,summary:'',events:[]}
  try{
   const v=JSON.parse(sessionStorage.getItem(id)??'null')
   if(v&&Number.isInteger(v.percent)&&v.percent>=0&&v.percent<=100&&typeof v.summary==='string'&&Array.isArray(v.events)){
    entry.summary=v.summary;entry.percent=v.percent
    if(v.percent===100&&Number.isInteger(v.retry?.percent)&&v.retry.percent>=0&&v.retry.percent<100&&typeof v.retry.summary==='string')
     entry.retry={percent:v.retry.percent,summary:v.retry.summary}
    entry.events=v.events.filter((e:Entry)=>e&&['step','detail','at','outcome'].every(k=>typeof e[k as keyof Entry]==='string'))
    entry.snapshot=v.snapshot;entry.sandbox=v.sandbox
   }
  }catch{this.problem()}
  this.data.set(id,entry)
  return entry
 }
 write(d:LessonDefinition){
  const record=this.get(d)
  try{sessionStorage.setItem(this.key(d),JSON.stringify(record))}
  catch{this.problem()}
 }
 log(d:LessonDefinition,ev:LabEvent){
  const record=this.get(d)
  record.events.push({...ev,at:new Date().toISOString()})
  this.write(d)
 }
 update(d:LessonDefinition,n:number,summary:string){
  if(!Number.isFinite(n))return
  const record=this.get(d)
  const percent=Math.max(0,Math.min(100,Math.floor(n)))
  // A finished exercise earns credit for this revision. Later practice keeps
  // its own live progress without overwriting the previous result on reload.
  if(record.percent===100&&percent<100)record.retry={percent,summary}
  else{
   record.percent=percent
   record.summary=summary
   delete record.retry
  }
  this.write(d)
 }
 export(list:LessonDefinition[]){
  return {
   course:'Допуски формы и расположения',exported:new Date().toISOString(),records:list.map(d=>{
    const {percent,summary,retry,events}=this.get(d)
    return {id:d.id,revision:d.revision,title:d.title,percent,summary,retry,events}
   })
  }
 }
}
