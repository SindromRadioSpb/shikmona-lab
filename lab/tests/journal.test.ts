import {expect,it,vi,afterEach} from 'vitest'
import {Journal,validateArchive} from '../journal'
import type {LessonDefinition} from '../core'
const d={id:'straightness',revision:1,title:'Прямолинейность'} as LessonDefinition
const d2={id:'position',revision:1,title:'Позиционный допуск'} as LessonDefinition
const all=[d,d2]
function memory(){
 const saved=new Map<string,string>()
 const store={
  get length(){return saved.size},
  key:(i:number)=>[...saved.keys()][i]??null,
  getItem:(k:string)=>saved.get(k)??null,
  setItem:(k:string,v:string)=>{saved.set(k,v)},
  removeItem:(k:string)=>{saved.delete(k)},
  clear:()=>saved.clear()
 }
 return store
}
function environment(){
 const local=memory(),session=memory()
 vi.stubGlobal('localStorage',local)
 vi.stubGlobal('sessionStorage',session)
 return {local,session}
}
afterEach(()=>vi.unstubAllGlobals())
it('retains guided credit after retry, refresh and reopening',()=>{
 const {local}=environment()
 const notify=vi.fn()
 let j=new Journal(notify)
 j.update(d,45,'Scan')
 j.update(d,0,'Start')
 expect(j.get(d).percent).toBe(0)
 j.update(d,100,'Result')
 j.update(d,0,'Reset')
 j.update(d,60,'New series')
 vi.stubGlobal('sessionStorage',memory())
 j=new Journal(notify)
 expect(j.export([d]).records[0]).toMatchObject({percent:100,summary:'Result',retry:{percent:60,summary:'New series'}})
 j.update(d,100,'New result')
 expect(j.get(d).retry).toBeUndefined()
 expect(j.get(d).summary).toBe('New result')
 expect(j.get({...d,revision:2}).percent).toBe(0)
 expect(local.length).toBeGreaterThan(0)
 expect(notify).not.toHaveBeenCalled()
})
it('replays only the guided answers, retaining credit, independent work, history and exploration',()=>{
 environment()
 const course=new Journal(vi.fn())
 course.save(d,'snapshot',{answer:4,passed:true})
 course.save(d,'sandbox',{value:3})
 course.save(d,'transfer',{stage:4})
 course.update(d,100,'Passed')
 course.complete(d,'Independent')
 course.log(d,{step:'Question',detail:'4',outcome:'pass'})
 course.save(d2,'snapshot',{chapter:3})
 course.update(d2,45,'Draft')
 const before=course.get(d)
 const other=course.get(d2)
 course.restartLesson(d)
 const reopened=new Journal(vi.fn())
 expect(reopened.get(d)).toEqual({...before,snapshot:null,retry:{percent:0,summary:'Повторное прохождение'}})
 expect(reopened.get(d2)).toEqual(other)
 const backup=reopened.archive(all)
 expect(validateArchive(backup,all)).toEqual(backup)
 reopened.save(d,'snapshot',{answer:2})
 reopened.update(d,35,'Resumed')
 expect(new Journal(vi.fn()).get(d)).toEqual({...before,snapshot:{answer:2},retry:{percent:35,summary:'Resumed'}})
})
it('starts a partial lesson at zero even before a first progress event',()=>{
 environment()
 const course=new Journal(vi.fn())
 for(const percent of [0,22]){
  course.save(d,'snapshot',{answer:2,chapter:2})
  course.update(d,percent,'Draft')
  course.log(d,{step:'Answer',detail:'2',outcome:'retry'})
  const events=course.get(d).events
  course.restartLesson(d)
  const restored=new Journal(vi.fn()).get(d)
  expect(restored).toMatchObject({percent:0,snapshot:null,events})
  expect(restored.mastery).toBeUndefined()
  expect(restored.retry).toBeUndefined()
 }
})
it('migrates old completion, guided and sandbox snapshots, but never claims independent mastery',()=>{
 const {session}=environment()
 session.setItem('metrology.v1.straightness@1',JSON.stringify({percent:100,summary:'Passed',events:[],sandbox:{x:1},snapshot:{answer:true}}))
 const j=new Journal(()=>{})
 expect(j.get(d)).toMatchObject({percent:100,sandbox:{x:1},snapshot:{answer:true}})
 expect(j.get(d).mastery).toBeUndefined()
 expect(session.getItem('metrology.v1.straightness@1')).toBeNull()
 j.update(d,0,'Retry')
 const rec=j.export([d]).records[0]
 expect(rec.percent).toBe(100)
 expect(rec).not.toHaveProperty('sandbox')
 expect(rec).not.toHaveProperty('snapshot')
 expect(j.archive([d]).records[0]).toMatchObject({sandbox:{x:1},snapshot:{answer:true}})
})
it('preserves independently changing fields, historical achievement, and both tabs’ events',()=>{
 environment()
 const a=new Journal(()=>{}),b=new Journal(()=>{})
 a.update(d,100,'Guided')
 b.save(d,'sandbox',{value:3})
 a.save(d,'snapshot',{value:5})
 a.complete(d,'Independent problem checked')
 a.log(d,{step:'Step A',detail:'10 mm',outcome:'pass'},'independent')
 b.log(d,{step:'Step B',detail:'Retry',outcome:'retry'})
 b.update(d,15,'Fresh practice')
 b.save(d,'transfer',{value:7})
 const read=new Journal(()=>{}).get(d)
 expect(read).toMatchObject({percent:100,retry:{percent:15},mastery:{summary:'Independent problem checked'},snapshot:{value:5},sandbox:{value:3},transfer:{value:7}})
 expect(read.events.map(x=>x.step).sort()).toEqual(['Step A','Step B'])
})
it('exports, safely replaces state and protects unrelated origin data and stale tabs',()=>{
 const {local}=environment(),a=new Journal(()=>{}),b=new Journal(()=>{})
 local.setItem('unrelated-key','keep')
 a.update(d,100,'Guide')
 a.save(d,'snapshot',{values:[1,2]})
 a.save(d,'transfer',{draft:'123'})
 a.complete(d,'Mastered')
 a.log(d,{step:'Independent',detail:'Response',outcome:'pass'},'independent')
 const archive=a.archive(all)
 expect(validateArchive(archive,all)).not.toBeNull()
 expect(a.reset(all)).toBe(true)
 expect(a.get(d).percent).toBe(0)
 b.update(d,100,'Stale write')
 expect(new Journal(()=>{}).get(d).percent).toBe(0)
 expect(local.getItem('unrelated-key')).toBe('keep')
 expect(a.replace(archive,all)).toBe(true)
 expect(new Journal(()=>{}).get(d)).toMatchObject({percent:100,snapshot:{values:[1,2]},transfer:{draft:'123'},mastery:{summary:'Mastered'}})
})
it('rejects unknown IDs/keys, invalid scores, harmful snapshots, and duplicate IDs atomically',()=>{
 environment()
 const j=new Journal(()=>{})
 j.update(d,50,'Current')
 const archive=j.archive(all)
 const mutate=(action:(x:any)=>void)=>{const bad=structuredClone(archive);action(bad);expect(j.replace(bad,all)).toBe(false);expect(j.get(d).percent).toBe(50)}
 mutate(x=>x.schema='other')
 mutate(x=>x.records[0].id='unknown')
 mutate(x=>x.records[0].revision=99)
 mutate(x=>x.records[0].extra='unexpected')
 mutate(x=>x.records[0].percent=101)
 mutate(x=>x.records.push(x.records[0]))
 mutate(x=>x.records[0].snapshot=JSON.parse('{"__proto__":{"polluted":true}}'))
 mutate(x=>x.records[0].snapshot={answer:'<img onerror=alert(1)>'})
 mutate(x=>x.records[0].mastery={summary:'Impossible',at:new Date().toISOString()})
 expect(Object.getPrototypeOf({})).toBe(Object.prototype)
})
it('leaves existing course intact if a replacement cannot be stored',()=>{
 const {local}=environment(),j=new Journal(()=>{})
 j.update(d,50,'Current')
 const archive=j.archive(all)
 const real=local.setItem
 local.setItem=(k:string,v:string)=>{if(k!=='metrology.v2.epoch'&&k.includes('position'))throw new DOMException('QuotaExceeded','QuotaExceededError');real(k,v)}
 expect(j.replace(archive,all)).toBe(false)
 expect(new Journal(()=>{}).get(d).percent).toBe(50)
})
it('falls back to tab state if local storage is disabled and never grants mastery early',()=>{
 const {local}=environment();local.setItem=()=>{throw Error('blocked')}
 const notify=vi.fn(),j=new Journal(notify)
 j.update(d,50,'Current')
 j.complete(d,'Not yet')
 expect(j.get(d).mastery).toBeUndefined()
 expect(new Journal(()=>{}).get(d).percent).toBe(50)
 expect(notify).toHaveBeenCalledTimes(1)
})
it('migrates the embedded True Position session state and model with no fake independent credit',()=>{
 const {session}=environment()
 session.setItem('metrology.v1.position@1',JSON.stringify({percent:40,summary:'4 steps',events:[],snapshot:{count:7}}))
 session.setItem('position-lesson-26.12.steps.1.lab',JSON.stringify({section:3,attempts:[{method:'step'}]}))
 session.setItem('position-lesson-26.12.steps.1.lab.model?lab=1&lang=ru&study=',JSON.stringify({id:0,depth:2}))
 session.setItem('metrology.position.example','3')
 const j=new Journal(()=>{})
 expect(j.get(d2)).toMatchObject({percent:40,snapshot:{count:7,positionState:{section:3}},sandbox:{positionModel:{id:0},example:3}})
 expect(j.get(d2).mastery).toBeUndefined()
 expect(new Journal(()=>{}).get(d2).snapshot).toEqual(j.get(d2).snapshot)
})
it('compacts only sealed writers, preserving their event history and the active tab',()=>{
 const {local}=environment(),active=new Journal(()=>{})
 active.update(d,10,'Still working')
 active.log(d,{step:'active',detail:'draft',outcome:'info'})
 for(let i=0;i<5;i++){
  const closed=new Journal(()=>{})
  closed.update(d,100,'Guided')
  closed.complete(d,'Independent')
  closed.log(d,{step:'closed-'+i,detail:'measurement',outcome:'pass'})
  closed.seal([d])
 }
 const current=new Journal(()=>{})
 const result=current.compactAll([d])
 expect(result.after).toBeLessThan(result.before)
 expect(current.get(d).mastery?.summary).toBe('Independent')
 expect(current.get(d).events).toHaveLength(6)
 expect([...Array(local.length)].map((_,i)=>local.key(i)!).filter(k=>k.includes('straightness')).length).toBeLessThanOrEqual(3)
 active.save(d,'sandbox',{next:1})
 expect(current.get(d).sandbox).toEqual({next:1})
 expect(current.get(d).events).toHaveLength(6)
})
it('merges all eight Position drafts independently across stale concurrent maps and compaction',()=>{
 environment()
 const a=new Journal(()=>{}),b=new Journal(()=>{})
 a.save(d2,'sandbox',{positionModels:{default:{depth:2},'3':{depth:3}},positionModelTimes:{default:100,'3':103},example:3})
 b.save(d2,'sandbox',{positionModels:{default:{depth:0},'7':{depth:7}},positionModelTimes:{default:0,'7':107},example:7})
 for(let i=0;i<8;i++){
  const j=new Journal(()=>{})
  j.save(d2,'sandbox',{positionModels:{[String(i)]:{depth:i+10}},positionModelTimes:{[String(i)]:200+i},example:i})
  j.seal([d2])
 }
 a.seal([d2]);b.seal([d2])
 const j=new Journal(()=>{})
 expect(j.get(d2).sandbox).toMatchObject({positionModels:{default:{depth:2},'0':{depth:10},'3':{depth:13},'7':{depth:17}}})
 j.compactAll([d2])
 const result=j.get(d2).sandbox as {positionModels:Record<string,{depth:number}>}
 expect(Object.keys(result.positionModels)).toHaveLength(9)
 for(let i=0;i<8;i++)expect(result.positionModels[String(i)].depth).toBe(i+10)
 expect(result.positionModels.default.depth).toBe(2)
})
