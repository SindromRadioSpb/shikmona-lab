import localization from './localize.mjs'
import {build} from 'vite'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import finish from './position/finish.mjs'
const lab=fileURLToPath(new URL('.',import.meta.url))
const root=resolve(lab,'..')
const outDir=resolve(root,'build/lab-public/position')
const hooks={
 name:'position-live-bridge',
 enforce:'pre',
 transform(code,id){
  if(!id.replaceAll('\\','/').endsWith('/app/course.ts'))return
  // Only this generated bundle is instrumented. Refuse to build if any hook
  // moves or becomes ambiguous after the independent lesson is changed.
  const replace=(anchor,replacement)=>{
   if(code.split(anchor).length!==2)this.error('Position bridge needs review at '+anchor)
   code=code.replace(anchor,()=>replacement)
  }
  const motion=" const media=matchMedia('(prefers-reduced-motion: reduce)')"
  const save='  if(!saveThisTab||section<0)return'
  const nav=' function nav(i:number,explore=false,step?:number){'
  replace(" const key='position-lesson-26.12.steps.1'",`
 const embedded=parent!==window&&new URLSearchParams(location.search).has('lab')
 const key='position-lesson-26.12.steps.1'+(embedded?'.lab':'')
 const tell=(data:object)=>parent.postMessage(data,location.origin)`)
  replace(save,save+`
  if(embedded)tell({kind:'position-outcome',flags:progress(),grade:examStep+extension.oral,attempts})`)
  replace(nav,nav+`
  if(embedded&&explore!==params.has('study')){
   if(explore)save()
   else checkpointModel()
   tell({kind:'position-mode',explore,step,chapter:i})
   return
  }`)
  replace("if(navigation?.type==='reload'){","if(embedded||navigation?.type==='reload'){")
  replace("  nav(2,true)",`  const step=Number(params.get('step'))
  nav(2,true,embedded&&params.has('step')&&lessons[step]?step:undefined)
`)
  replace(" if(restore())nav(section,restoreFree,restoreFree?lesson:undefined)",`
 const requested=Number(params.get('chapter'))
 if(embedded&&!params.has('study')&&params.has('chapter')&&parts[requested]){
  restore()
  nav(requested)
 }else if(restore())nav(section,restoreFree,restoreFree?lesson:undefined)`)
  replace(motion,`
 if(embedded){
  const launch=el('launchModel') as HTMLAnchorElement
  launch.href=parent.location.href.split('#')[0]+'#/position/explore'
  launch.target='_parent'
  launch.title='Исследовать модель в лаборатории'
  launch.querySelector('svg')?.remove()
  launch.onclick=event=>{
   event.preventDefault()
   save()
   tell({kind:'position-mode',explore:true})
  }
  if(params.has('study')){
   el('resumePath').onclick=()=>{
    checkpointModel()
    tell({kind:'position-mode',explore:false})
   }
   for(const event of ['input','change','click','pointerup','position-checkpoint']){
    document.addEventListener(event,checkpointModel)
   }
  }
  window.addEventListener('message',e=>{
   if(e.origin===location.origin&&e.source===parent&&typeof e.data?.labMotion==='boolean')
    input('still').checked=e.data.labMotion
  })
 }
`+motion)
  replace("back.innerText=free?'К вопросам'", "back.innerText=free?(embedded?'К занятию':'К вопросам')")
  replace('feedback:ok?why:hint}',"feedback:ok?why:hint,outcome:ok?'pass':'retry'}")
  replace('feedback:ok?q.why:q.hint}',"feedback:ok?q.why:q.hint,outcome:ok?'pass':'retry'}")
  return code
 }
}
await build({configFile:false,root,base:'./',publicDir:false,plugins:[hooks,finish,localization()],build:{outDir,emptyOutDir:true,chunkSizeWarningLimit:1100}})
if(!process.argv.includes('--position-only'))await build({configFile:resolve(lab,'vite.config.mjs')})
