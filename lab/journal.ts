import type {LabEvent,LessonDefinition} from './core'
export type Entry=LabEvent & {at:string; id?:string; stage?:'guided'|'independent'}
type Progress={percent:number,summary:string}
type Mastery={summary:string; at:string}
export type RecordState=Progress & {retry?:Progress, events:Entry[], snapshot?:unknown, sandbox?:unknown, transfer?:unknown, mastery?:Mastery}
type Timed<T>={value:T; at:number; seq:number; by:string}
type Shard={version:2;sealed?:true; guided?:Timed<Progress>; passed?:Timed<Progress>; snapshot?:Timed<unknown>; sandbox?:Timed<unknown>; transfer?:Timed<unknown>; mastery?:Timed<Mastery>; events:Entry[]}
type Archive={schema:'shikmona.course-state';version:2;created:string;records:({id:string;revision:number}&RecordState)[]}
const prefix='metrology.v2.'
const epochKey=prefix+'epoch'
const legacyPrefix='metrology.v1.'
const baseEpoch='initial'
export const maxArchiveBytes=8_000_000
const maxEvents=50_000
const outcomeSet=new Set(['pass','retry','info'])
const plain=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v)&&(Object.getPrototypeOf(v)===Object.prototype||Object.getPrototypeOf(v)===null)
const text=(v:unknown,max=8192):v is string=>typeof v==='string'&&v.length<=max
const int=(v:unknown,a:number,b:number):v is number=>typeof v==='number'&&Number.isInteger(v)&&v>=a&&v<=b
const keys=(v:Record<string,unknown>,allowed:string[])=>Object.keys(v).every(k=>allowed.includes(k))
const iso=(v:unknown):v is string=>text(v,64)&&Number.isFinite(Date.parse(v))
const copy=<T>(v:T):T=>structuredClone(v)
const empty=():RecordState=>({percent:0,summary:'',events:[]})
const blank=():Shard=>({version:2,events:[]})
const bytes=(s:string)=>new TextEncoder().encode(s).length
const parse=(s:string|null|undefined):unknown=>{try{return JSON.parse(s??'null')}catch{return null}}
const id=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)
const epochValid=(v:unknown)=>typeof v==='string'&&/^[a-z0-9-]{1,80}$/i.test(v)
const fields=['guided','passed','snapshot','sandbox','transfer','mastery'] as const
type Field=typeof fields[number]
// Snapshots are opaque module state, but imports must contain bounded, inert JSON only.
export function safeSnapshot(value:unknown):boolean{
 let count=0
 const check=(v:unknown,depth:number):boolean=>{
  if(depth>16||++count>60_000)return false
  if(v===null||typeof v==='boolean')return true
  if(typeof v==='number')return Number.isFinite(v)&&Math.abs(v)<=1e12
  if(typeof v==='string')return v.length<=16384&&!/<[a-z!?/]/iu.test(v)
  if(Array.isArray(v))return v.length<=10000&&v.every(x=>check(x,depth+1))
  return plain(v)&&Object.keys(v).length<=200&&Object.entries(v).every(([k,x])=>k.length<=128&&!['__proto__','prototype','constructor'].includes(k)&&check(x,depth+1))
 }
 return check(value,0)
}
const isProgress=(v:unknown):v is Progress=>plain(v)&&keys(v,['percent','summary'])&&int(v.percent,0,100)&&text(v.summary)
const isMastery=(v:unknown):v is Mastery=>plain(v)&&keys(v,['summary','at'])&&text(v.summary)&&iso(v.at)
const isEvent=(v:unknown):v is Entry=>plain(v)&&keys(v,['step','detail','outcome','at','id','stage'])&&text(v.step)&&text(v.detail,16384)&&iso(v.at)&&typeof v.outcome==='string'&&outcomeSet.has(v.outcome)&&
 (v.id===undefined||text(v.id,128))&&(v.stage===undefined||v.stage==='guided'||v.stage==='independent')
const eventKey=(e:Entry)=>e.id||[e.at,e.step,e.detail,e.outcome].join('|')
function uniqueEvents(a:Entry[]){
 const m=new Map<string,Entry>()
 for(const e of a)if(isEvent(e))m.set(eventKey(e),e)
 return [...m.values()].sort((a,b)=>a.at.localeCompare(b.at)||eventKey(a).localeCompare(eventKey(b)))
}
function stateFrom(v:unknown,strict=false):RecordState|null{
 if(!plain(v)||!int(v.percent,0,100)||!text(v.summary)||!Array.isArray(v.events)||v.events.length>maxEvents)return null
 if(strict&&(!keys(v,['percent','summary','retry','events','snapshot','sandbox','transfer','mastery'])||!v.events.every(isEvent)))return null
 const s:RecordState={percent:v.percent,summary:v.summary,events:uniqueEvents(v.events.filter(isEvent))}
 if(v.retry!==undefined){if(isProgress(v.retry)&&s.percent===100&&v.retry.percent<100)s.retry=v.retry;else if(strict)return null}
 if(v.mastery!==undefined){if(isMastery(v.mastery)&&s.percent===100)s.mastery=v.mastery;else if(strict)return null}
 for(const f of ['snapshot','sandbox','transfer'] as const)if(v[f]!==undefined){
  if(safeSnapshot(v[f]))s[f]=v[f]
  else if(strict)return null
 }
 return s
}
const newer=<T>(a:Timed<T>|undefined,b:Timed<T>|undefined):Timed<T>|undefined=>!a?b:!b?a:
 a.at>b.at||a.at===b.at&&(a.seq>b.seq||a.seq===b.seq&&a.by>=b.by)?a:b
// Position exploration examples are independent drafts, not one whole-tab LWW record.
function newerSandbox(a:Timed<unknown>|undefined,b:Timed<unknown>|undefined):Timed<unknown>|undefined{
 const latest=newer(a,b)
 if(!latest||!a||!b||!plain(a.value)||!plain(b.value))return latest
 if(!plain(a.value.positionModels)||!plain(b.value.positionModels)||!plain(latest.value))return latest
 const positionModels:Record<string,unknown>={},positionModelTimes:Record<string,number>={}
 for(const entry of [latest===a?b:a,latest]){
  if(!plain(entry.value)||!plain(entry.value.positionModels))continue
  const times=plain(entry.value.positionModelTimes)?entry.value.positionModelTimes:{}
  for(const [id,value] of Object.entries(entry.value.positionModels)){
   if(!/^(default|[0-7])$/.test(id))continue
   const savedAt=times[id]
   const at=int(savedAt,0,1e12)?savedAt:Math.max(0,entry.at-1577836800000)
   if(positionModelTimes[id]!==undefined&&positionModelTimes[id]>at)continue
   positionModels[id]=value;positionModelTimes[id]=at
  }
 }
 return {...latest,value:{...latest.value,positionModels,positionModelTimes}}
}
function readShard(raw:unknown):Shard|null{
 if(!plain(raw)||raw.version!==2||!Array.isArray(raw.events)||raw.events.length>maxEvents||!keys(raw,['version','events','sealed',...fields]))return null
 const out=blank()
 if(raw.sealed===true)out.sealed=true
 out.events=raw.events.filter(isEvent)
 for(const f of fields){
  const v=raw[f]
  if(v===undefined)continue
  if(!plain(v)||!keys(v,['value','at','seq','by'])||!int(v.at,0,1e15)||!int(v.seq,0,1e10)||!text(v.by,128))continue
  if(f==='guided'||f==='passed'){
   if(isProgress(v.value)&&(f!=='passed'||v.value.percent===100))out[f]=v as Timed<Progress>
  }else if(f==='mastery'){
   if(isMastery(v.value))out[f]=v as Timed<Mastery>
  }else if(safeSnapshot(v.value))out[f]=v as Timed<unknown>
 }
 return out
}
function compacted(shards:Shard[]):Shard{
 const result:Shard={...blank(),sealed:true}
 for(const s of shards){
  for(const f of fields){
   const a=result[f],b=s[f]
   if(b)Object.assign(result,{[f]:(f==='sandbox'?newerSandbox:newer)(a as Timed<unknown>|undefined,b as Timed<unknown>)})
  }
  result.events.push(...s.events)
 }
 result.events=uniqueEvents(result.events)
 return result
}
function combine(shards:Shard[]):RecordState{
 const out=empty()
 let guided:Timed<Progress>|undefined,passed:Timed<Progress>|undefined,mastery:Timed<Mastery>|undefined
 const recent:{snapshot?:Timed<unknown>;sandbox?:Timed<unknown>;transfer?:Timed<unknown>}={}
 const events:Entry[]=[]
 for(const s of shards){
  guided=newer(guided,s.guided);passed=newer(passed,s.passed);mastery=newer(mastery,s.mastery)
  for(const f of ['snapshot','sandbox','transfer'] as const)recent[f]=(f==='sandbox'?newerSandbox:newer)(recent[f],s[f])
  events.push(...s.events)
 }
 if(passed){Object.assign(out,passed.value);if(guided?.value.percent===0||guided&&guided.value.percent<100){
  if(newer(guided,passed)===guided)out.retry=guided!.value
 }}
 else if(guided)Object.assign(out,guided.value)
 if(mastery&&out.percent===100)out.mastery=mastery.value
 for(const f of ['snapshot','sandbox','transfer'] as const)if(recent[f])out[f]=recent[f]!.value
 out.events=uniqueEvents(events)
 return out
}
const storage=(name:'localStorage'|'sessionStorage'):Storage|undefined=>{
 try{const s=globalThis[name];return s&&typeof s.getItem==='function'?s:undefined}catch{return undefined}
}
const knownKey=(d:LessonDefinition)=>d.id+'@'+d.revision
const storageKeys=(s:Storage|undefined)=>s&&Number.isInteger(s.length)?Array.from({length:s.length},(_,i)=>s.key(i)).filter((k):k is string=>typeof k==='string'):[]
export function clearCourseSession(){
 const session=storage('sessionStorage')
 for(const k of storageKeys(session))if(k.startsWith(legacyPrefix)||k.startsWith(prefix)||k.startsWith('position-lesson-26.12.steps.1.lab')||k==='metrology.position.example')try{session?.removeItem(k)}catch{}
}
export function validateArchive(raw:unknown,list:LessonDefinition[]):Archive|null{
 if(!plain(raw)||!keys(raw,['schema','version','created','records'])||raw.schema!=='shikmona.course-state'||raw.version!==2||!iso(raw.created)||!Array.isArray(raw.records)||raw.records.length>list.length)return null
 const seen=new Set<string>(),records:Archive['records']=[]
 for(const v of raw.records){
  if(!plain(v)||!text(v.id,80)||!int(v.revision,1,9999)||!list.some(d=>d.id===v.id&&d.revision===v.revision)||seen.has(v.id))return null
  const {id,revision,...rest}=v
  const state=stateFrom(rest,true)
  if(!state)return null
  seen.add(id);records.push({id,revision,...state})
 }
 const archive:Archive={schema:'shikmona.course-state',version:2,created:raw.created,records}
 return bytes(JSON.stringify(archive))<=maxArchiveBytes?archive:null
}
export class Journal{
 private local=storage('localStorage')
 private session=storage('sessionStorage')
 private epoch=baseEpoch
 private writer=id()
 private seq=0
 private lastStamp=0
 private shards=new Map<string,Shard>()
 private migrated=new Set<string>()
 private scanned=new Set<string>()
 private closed=false
 private failed=false
 private stale=false
 constructor(private notify:(s:string)=>void){
  try{const value=this.local?.getItem(epochKey);if(epochValid(value))this.epoch=value!}catch{this.local=undefined}
 }
 private problem(){
  if(this.failed)return
  this.failed=true
  this.notify('Автосохранение ограничено. Скачайте файл состояния перед закрытием страницы.')
 }
 private current(){
  try{const v=this.local?.getItem(epochKey)??baseEpoch;return epochValid(v)?v:baseEpoch}catch{return this.epoch}
 }
 private validEpoch(){
  if(this.stale||this.closed)return false
  if(this.local&&this.current()!==this.epoch){
   this.stale=true
   this.notify('Состояние курса изменилось в другой вкладке. Обновите страницу.')
   return false
  }
  return true
 }
 private prefix(d:LessonDefinition,epoch=this.epoch){return prefix+epoch+'.'+knownKey(d)+'.'}
 private own(d:LessonDefinition){
  const key=knownKey(d)
  let s=this.shards.get(key)
  if(!s){s=blank();this.shards.set(key,s)}
  return s
 }
 private stamp<T>(value:T,d?:LessonDefinition):Timed<T>{
  let at=Math.max(Date.now(),this.lastStamp+1)
  if(d)for(const shard of [...this.readAll(d),this.own(d)])for(const f of fields){
   const t=shard[f];if(t)at=Math.max(at,t.at+1)
  }
  this.lastStamp=at
  return {value:copy(value),at,seq:++this.seq,by:this.writer}
 }
 private legacy(d:LessonDefinition){
  if(this.epoch!==baseEpoch||this.migrated.has(knownKey(d)))return
  this.migrated.add(knownKey(d))
  try{
   const state=stateFrom(parse(this.session?.getItem(legacyPrefix+knownKey(d))))
   // The old embedded course stored its actual answers separately from the summary.
   const oldCourse=d.id==='position'?parse(this.session?.getItem('position-lesson-26.12.steps.1.lab')):null
   if(!state&&!oldCourse)return
   const s=state??empty()
   if(oldCourse&&safeSnapshot(oldCourse)){
    const prior=plain(s.snapshot)?s.snapshot:{}
    s.snapshot={...prior,positionState:oldCourse}
   }
   if(d.id==='position'){
    const modelKeys=storageKeys(this.session).filter(k=>k.startsWith('position-lesson-26.12.steps.1.lab.model?')&&!k.endsWith('.meta'))
    const positionModels:Record<string,unknown>={}
    for(const k of modelKeys){
     const query=new URLSearchParams(k.split('?')[1]??'')
     const step=query.get('step')
     const model=parse(this.session?.getItem(k))
     if(model&&safeSnapshot(model)&&(step===null||/^[0-7]$/.test(step)))positionModels[step??'default']=model
    }
    const example=this.session?.getItem('metrology.position.example')
    const model=positionModels[example??'default']??Object.values(positionModels)[0]
    if(model||example&&/^[0-7]$/.test(example)){
     const prior=plain(s.sandbox)?s.sandbox:{}
     s.sandbox={...prior,...(model?{positionModel:model,positionModels}:{}),...(example&&/^[0-7]$/.test(example)?{example:Number(example)}:{})}
    }
   }
   const old=this.readAll(d),migration=this.fromState(s)
   // Imported tab-era state is always older than a new course interaction.
   for(const f of fields){const v=migration[f];if(v)v.at=0}
   const own=this.own(d)
   for(const f of fields){
    if(!migration[f]||old.some(other=>other[f]!==undefined))continue
    Object.assign(own,{[f]:migration[f]})
   }
   own.events=uniqueEvents([...own.events,...s.events])
   this.flush(d)
   // Successful migration is durable; keep old session state if local storage failed.
   if(this.local&&!this.failed)this.session?.removeItem?.(legacyPrefix+knownKey(d))
  }catch{this.problem()}
 }
 private readAll(d:LessonDefinition){
  const list:Shard[]=[]
  try{
   const p=this.prefix(d)
   for(const store of [this.local,this.session])for(const k of storageKeys(store))if(k.startsWith(p)&&k!==p+this.writer){
    const s=readShard(parse(store?.getItem(k)))
    if(s)list.push(s)
   }
  }catch{this.problem()}
  return list
 }
 private fromState(s:RecordState):Shard{
  const out=blank()
  if(s.percent===100)out.passed=this.stamp({percent:100,summary:s.summary})
  out.guided=this.stamp(s.retry??{percent:s.percent,summary:s.summary})
  for(const f of ['snapshot','sandbox','transfer','mastery'] as const){
   if(s[f]===undefined)continue
   if(f==='mastery')out.mastery=this.stamp(s.mastery!)
   else out[f]=this.stamp(s[f])
  }
  out.events=copy(s.events)
  return out
 }
 get(d:LessonDefinition):RecordState{
  this.validEpoch()
  this.legacy(d)
  if(!this.scanned.has(knownKey(d))){
   this.scanned.add(knownKey(d))
   this.compact(d)
  }
  return combine([...this.readAll(d),this.own(d)])
 }
 getMany(list:LessonDefinition[]):RecordState[]{
  this.validEpoch()
  const grouped=new Map<string,Shard[]>()
  for(const d of list){
   this.legacy(d)
   if(!this.scanned.has(knownKey(d))){this.scanned.add(knownKey(d));this.compact(d)}
   grouped.set(knownKey(d),[this.own(d)])
  }
  const base=prefix+this.epoch+'.'
  try{
   for(const store of [this.local,this.session])for(const k of storageKeys(store)){
    if(!k.startsWith(base))continue
    const relative=k.slice(base.length),dot=relative.indexOf('.')
    const rows=dot<0?undefined:grouped.get(relative.slice(0,dot))
    if(!rows||relative.slice(dot+1)===this.writer)continue
    const row=readShard(parse(store?.getItem(k)))
    if(row)rows.push(row)
   }
  }catch{this.problem()}
  return list.map(d=>combine(grouped.get(knownKey(d))!))
 }
 private flush(d:LessonDefinition){
  if(!this.validEpoch())return
  const raw=JSON.stringify(this.own(d))
  try{
   if(!this.local)throw new Error('no local storage')
   this.local.setItem(this.prefix(d)+this.writer,raw)
  }catch{
   this.problem()
   try{this.session?.setItem(this.prefix(d)+this.writer,raw)}catch{/* export remains possible */}
  }
 }
 save(d:LessonDefinition,f:'snapshot'|'sandbox'|'transfer',value:unknown){
  if(!this.validEpoch())return
  let json:string|undefined
  try{json=JSON.stringify(value)}catch{this.problem();return}
  if(json===undefined)return
  const data=parse(json)
  if(!safeSnapshot(data)){this.problem();return}
  this.legacy(d)
  this.own(d)[f]=this.stamp(data,d)
  this.flush(d)
 }
 log(d:LessonDefinition,ev:LabEvent,stage:'guided'|'independent'='guided'){
  if(!this.validEpoch()||!text(ev.step)||!text(ev.detail,16384)||!outcomeSet.has(ev.outcome))return
  this.legacy(d)
  const s=this.own(d)
  if(s.events.length>=maxEvents){this.problem();return}
  s.events=uniqueEvents([...s.events,{...ev,stage,at:new Date().toISOString(),id:this.writer+'-'+(++this.seq)}])
  this.flush(d)
 }
 restartLesson(d:LessonDefinition){
  if(!this.validEpoch()||this.get(d).percent!==100)return
  const row=this.own(d)
  // A newer empty snapshot supersedes completed answers in earlier tabs
  // and backups. The last pass, independent work and history stay intact.
  row.snapshot=this.stamp(null,d)
  row.guided=this.stamp({percent:0,summary:'Повторное прохождение'},d)
  this.flush(d)
 }
 update(d:LessonDefinition,n:number,summary:string){
  if(!Number.isFinite(n)||!text(summary)||!this.validEpoch())return
  this.legacy(d)
  const percent=Math.max(0,Math.min(100,Math.floor(n)))
  const s=this.own(d)
  const stamp=this.stamp({percent,summary},d)
  s.guided=stamp
  if(percent===100)s.passed=stamp
  this.flush(d)
 }
 complete(d:LessonDefinition,summary:string){
  if(!text(summary)||!this.validEpoch()||this.get(d).percent!==100)return
  const s=this.own(d)
  s.mastery=this.stamp({summary,at:new Date().toISOString()},d)
  this.flush(d)
 }
 // A page that is genuinely going away seals its writer shards. A page saved
 // in bfcache stays active, and a crashed tab is never assumed to be closed.
 seal(list:LessonDefinition[]){
  if(!this.validEpoch())return
  for(const d of list){
   const s=this.shards.get(knownKey(d))
   if(!s||!Object.keys(s).some(k=>k!=='version'&&k!=='events')&&!s.events.length)continue
   s.sealed=true;this.flush(d)
  }
  this.closed=true
 }
 private compact(d:LessonDefinition,minimum=3):number{
  if(!this.local||!this.validEpoch())return 0
  try{
   const p=this.prefix(d),old:{key:string,raw:string,value:Shard}[]=[]
   for(const k of storageKeys(this.local))if(k.startsWith(p)&&k!==p+this.writer){
    const raw=this.local.getItem(k)
    if(!raw)continue
    const s=readShard(parse(raw))
    if(s?.sealed)old.push({key:k,raw,value:s})
   }
   if(old.length<minimum)return 0
   const merged=compacted(old.map(s=>s.value))
   if(merged.events.length>maxEvents)return 0
   const key=p+'merged-'+id()
   // The new immutable aggregate is written and verified before any old
   // immutable shard is removed. Active writers have no sealed flag and can
   // never be reclaimed by this operation.
   const raw=JSON.stringify(merged)
   this.local.setItem(key,raw)
   if(this.local.getItem(key)!==raw||!this.validEpoch())return 0
   let removed=0
   for(const s of old)if(this.local.getItem(s.key)===s.raw){this.local.removeItem(s.key);removed++}
   return removed
  }catch{return 0}
 }
 sizeEstimate(){
  try{return storageKeys(this.local).filter(k=>k.startsWith(prefix)).reduce((n,k)=>n+(k.length+(this.local?.getItem(k)?.length??0))*2,0)}catch{return 0}
 }
 compactAll(list:LessonDefinition[]){
  const before=this.sizeEstimate()
  let removed=0
  for(const d of list)removed+=this.compact(d,2)
  return {before,after:this.sizeEstimate(),removed}
 }
 export(list:LessonDefinition[]){
  return {course:'Инженерная метрология',exported:new Date().toISOString(),records:list.map(d=>{
   const {percent,summary,retry,events,mastery}=this.get(d)
   return {id:d.id,revision:d.revision,title:d.title,percent,summary,retry,events,mastery}
  })}
 }
 archive(list:LessonDefinition[]):Archive{
  return {schema:'shikmona.course-state',version:2,created:new Date().toISOString(),records:list.map(d=>({id:d.id,revision:d.revision,...this.get(d)}))}
 }
 // Stage all new keys first, then publish an epoch pointer. Other tabs cannot
 // add data to the new epoch. A failed storage write leaves the previous course.
 replace(archive:unknown,list:LessonDefinition[],purgeInactive=false):boolean{
  const validated=validateArchive(archive,list)
  if(!validated||!this.local||!this.validEpoch())return false
  const priorEpoch=this.epoch,epoch=id(),written:string[]=[]
  // Capture only pre-existing old keys. The UI serializes replacements with
  // Web Locks where supported; never delete another import's newly staged data.
  const oldKeys=storageKeys(this.local).filter(k=>k.startsWith(purgeInactive?prefix:prefix+priorEpoch+'.')&&k!==epochKey)
  const staged=new Map<string,Shard>()
  try{
   for(const r of validated.records){
    const d=list.find(d=>d.id===r.id)!
    const k=this.prefix(d,epoch)+this.writer
    const shard=this.fromState(r)
    this.local.setItem(k,JSON.stringify(shard));written.push(k);staged.set(knownKey(d),shard)
   }
   if(!this.validEpoch())throw new Error('stale')
   this.local.setItem(epochKey,epoch)
  }catch{
   for(const k of written)try{this.local.removeItem(k)}catch{}
   this.problem();return false
  }
  this.epoch=epoch;this.shards.clear();this.migrated.clear();this.scanned.clear();this.failed=false
  // Only this course's old keys. Never clear the origin's unrelated settings.
  for(const k of oldKeys)try{this.local.removeItem(k)}catch{}
  clearCourseSession()
  // The current writer's staged rows are normally ignored by readAll.
  this.shards=staged
  return true
 }
 reset(list:LessonDefinition[]){return this.replace({schema:'shikmona.course-state',version:2,created:new Date().toISOString(),records:[]},list,true)}
}
