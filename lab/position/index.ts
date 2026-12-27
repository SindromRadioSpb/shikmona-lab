import type {Mount} from '../core'

// The selected example survives navigation, but a request to open a particular
// chapter only applies on the next mount. The lesson stores its own values.
const activeExample='metrology.position.example'
let requestedChapter:number|undefined
let step:number|undefined

// The approved lesson retains its own document, solver, controls and report.
export const mount:Mount=(root,ctx)=>{
 const frame=document.createElement('iframe')
 frame.title='Позиционный допуск · практикум из десяти разделов'
 frame.className='position-frame'
 const query=new URLSearchParams({lab:'1',lang:document.documentElement.lang})
 if(ctx.mode==='explore'){
  query.set('study','')
  try{
   const key=sessionStorage.getItem(activeExample)
   if(key!==null&&/^[0-7]$/.test(key))step=Number(key)
  }catch{}
  if(step!==undefined)query.set('step',String(step))
 }else if(location.hash==='#/position/mmc'){
  query.set('chapter','7')
  history.replaceState(history.state,'','#/position')
 }else if(requestedChapter!==undefined){
  query.set('chapter',String(requestedChapter))
  requestedChapter=undefined
 }
 const previous=ctx.saved as {count?:number}|null
 let count=typeof previous?.count==='number'?previous.count:0
 frame.addEventListener('load',()=>{
  frame.contentWindow?.postMessage({labMotion:ctx.reducedMotion},location.origin)
 },{signal:ctx.signal})
 window.addEventListener('message',event=>{
  if(ctx.signal.aborted||event.origin!==location.origin||event.source!==frame.contentWindow)return
  const d=event.data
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
    outcome:r.outcome==='pass'||r.outcome==='retry'?r.outcome:r.feedback==='Верно'?'pass':r.method.startsWith('Зачёт')?'retry':'info'})
  }
  count=d.attempts.length
  ctx.save({count,summary})
 },{signal:ctx.signal})
 frame.src='./position/index.html?'+query
 if(ctx.mode==='explore'){
  const note=document.createElement('div')
  note.className='position-mode-help'
  note.textContent='Вы в исследовании модели. Выбор раздела КИМ, высотомера или другого задания вернёт вас к занятию. Параметры модели сохранятся.'
  root.replaceChildren(note,frame)
 }else root.replaceChildren(frame)
 return ()=>{
  if(ctx.mode==='explore')frame.contentDocument?.dispatchEvent(new Event('position-checkpoint'))
  frame.remove()
 }
}
