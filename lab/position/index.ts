import type {Mount} from '../core'
import {attemptMeta} from '../../app/attempts'

// The selected example survives navigation, but a request to open a particular
// chapter only applies on the next mount. The lesson stores its own values.
const activeExample='metrology.position.example'
const courseKey='position-lesson-26.12.steps.1.lab'
const validTime=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=1e12
const time=(v:unknown)=>validTime(v)?v:0
let requestedChapter:number|undefined
let step:number|undefined

// The approved lesson retains its own document, solver, controls and report.
export const mount:Mount=(root,ctx)=>{
 const frame=document.createElement('iframe')
 frame.title='Позиционный допуск · практикум из десяти разделов'
 frame.className='position-frame'
 const query=new URLSearchParams({lab:'1',lang:document.documentElement.lang})
 const restored=ctx.saved&&typeof ctx.saved==='object'?ctx.saved as {count?:number;summary?:string;positionState?:unknown;positionModel?:unknown;positionModels?:Record<string,unknown>;positionStateAt?:number;positionModelTimes?:Record<string,number>;example?:number}:{}
 let saved={...restored}
 let epoch='initial'
 try{epoch=localStorage.getItem('metrology.v2.epoch')??'initial'}catch{}
 if(ctx.mode==='explore'){
  query.set('study','')
  try{
   if(step===undefined&&Number.isInteger(restored.example)&&restored.example!>=0&&restored.example!<8)step=restored.example
   else if(step===undefined){
    const key=sessionStorage.getItem(activeExample)
    if(key!==null&&/^[0-7]$/.test(key))step=Number(key)
   }
  }catch{}
  if(step!==undefined)query.set('step',String(step))
 }else if(location.hash==='#/position/mmc'){
  query.set('chapter','7')
  history.replaceState(history.state,'','#/position')
 }else if(requestedChapter!==undefined){
  query.set('chapter',String(requestedChapter))
  requestedChapter=undefined
 }
 const modelKey=courseKey+'.model?'+query.toString()
 const modelId=step===undefined?'default':String(step)
 if(ctx.mode==='explore'){
  const legacyId=restored.example===undefined?'default':String(restored.example)
  saved={...saved,positionModels:{...(restored.positionModel?{[legacyId]:restored.positionModel}:{}),...restored.positionModels}}
  saved.positionModelTimes=Object.fromEntries(Object.keys(saved.positionModels??{}).map(id=>[id,time(restored.positionModelTimes?.[id])]))
 }
 let count=Number.isInteger(restored.count)&&restored.count!>=0?restored.count!:0
 const persist=(patch:typeof saved)=>{saved={...saved,...patch};ctx.save(saved)}
 const persistModel=(value:unknown,at:number)=>{
  if(at<time(saved.positionModelTimes?.[modelId]))return
  persist({positionModels:{...saved.positionModels,[modelId]:value},positionModelTimes:{...saved.positionModelTimes,[modelId]:at},...(modelId==='default'?{}:{example:Number(modelId)})})
 }
 const persistState=(value:unknown,at:number)=>{
  if(at<time(saved.positionStateAt))return
  persist({positionState:value,positionStateAt:at,count})
 }
 const storageKey=ctx.mode==='study'?courseKey:modelKey
 const readSession=()=>{
  try{
   const meta=JSON.parse(sessionStorage.getItem(storageKey+'.meta')??'null')
   const value=JSON.parse(sessionStorage.getItem(storageKey)??'null')
   if(meta?.epoch===epoch&&validTime(meta.at)&&value&&typeof value==='object')return {value,at:meta.at as number}
  }catch{}
 }
 const persistSession=()=>{
  const draft=readSession()
  if(!draft)return
  if(ctx.mode==='study')persistState(draft.value,draft.at)
  else persistModel(draft.value,draft.at)
 }
 const seedSession=()=>{
  const value=ctx.mode==='study'?saved.positionState:saved.positionModels?.[modelId]
  const at=ctx.mode==='study'?time(saved.positionStateAt):time(saved.positionModelTimes?.[modelId])
  const draft=readSession()
  // A deliberate restart overrides the iframe's previous tab draft.
  const restarted=ctx.mode==='study'&&ctx.saved===null
  if(!restarted&&draft&&draft.at>at){persistSession();return}
  try{
   if(value){
    sessionStorage.setItem(storageKey,JSON.stringify(value))
    sessionStorage.setItem(storageKey+'.meta',JSON.stringify({epoch,at}))
   }else{
    sessionStorage.removeItem(storageKey)
    sessionStorage.removeItem(storageKey+'.meta')
   }
  }catch{}
 }
 seedSession()
 const checkpoint=()=>{
  if(ctx.mode==='explore')frame.contentDocument?.dispatchEvent(new Event('position-checkpoint'))
  persistSession()
 }
 window.addEventListener('shikmona-course-flush',checkpoint,{signal:ctx.signal})
 frame.addEventListener('load',()=>{
  frame.contentWindow?.postMessage({labMotion:ctx.reducedMotion},location.origin)
 },{signal:ctx.signal})
 window.addEventListener('message',event=>{
  if(ctx.signal.aborted||event.origin!==location.origin||event.source!==frame.contentWindow)return
  const d=event.data
  if(d?.kind==='position-snapshot'&&d.state&&typeof d.state==='object'&&d.epoch===epoch&&validTime(d.at)){
   if(ctx.mode==='study'&&d.channel==='study')persistState(d.state,d.at)
   if(ctx.mode==='explore'&&d.channel==='model')persistModel(d.state,d.at)
   return
  }
  if(d?.kind==='position-mode'&&typeof d.explore==='boolean'&&d.explore!==(ctx.mode==='explore')){
   if(d.explore){
    step=Number.isInteger(d.step)&&d.step>=0&&d.step<8?d.step:undefined
    try{
     if(step===undefined)sessionStorage.removeItem(activeExample)
     else sessionStorage.setItem(activeExample,String(step))
    }catch{}
   }else requestedChapter=Number.isInteger(d.chapter)&&d.chapter>=0&&d.chapter<10?d.chapter:undefined
   ctx.navigate('position',d.explore?'explore':'study')
   return
  }
  if(d?.kind!=='position-outcome'||ctx.mode!=='study'||!Array.isArray(d.flags)||!Array.isArray(d.attempts))return
  if(d.flags.length!==10||!Number.isInteger(d.grade)||d.grade<0||d.grade>8)return
  const completed=d.flags.filter((value:unknown,i:number)=>i!==6&&value===true).length
  const summary='Разделов с выполненными заданиями: '+completed+' из 9. Зачёт: '+d.grade+' из 8.'
  ctx.progress(Math.floor(completed*100/9),summary)
  if(d.attempts.length>count)for(const r of d.attempts.slice(count)){
   if(typeof r?.method!=='string')continue
   ctx.log({step:r.method,detail:[r.source,r.response,r.feedback].filter(Boolean).join(' · '),
    outcome:attemptMeta(r).outcome})
  }
  count=d.attempts.length
  persist({count,summary})
 },{signal:ctx.signal})
 frame.src='./position/index.html?'+query
 if(ctx.mode==='explore'){
  const note=document.createElement('div')
  note.className='position-mode-help'
  note.textContent='Вы в исследовании модели. Выбор раздела КИМ, высотомера или другого задания вернёт вас к занятию. Параметры модели сохранятся.'
  root.replaceChildren(note,frame)
 }else root.replaceChildren(frame)
 return ()=>{
  checkpoint()
  frame.remove()
 }
}
