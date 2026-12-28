import '@fontsource-variable/manrope'
import './shell.css'
import {archiveCatalog,catalog,references} from './catalog'
import {Journal,maxArchiveBytes,validateArchive,clearCourseSession} from './journal'
import type {LessonContext,LessonDefinition,Dispose,LessonId,OriginalLessonId,LabEvent} from './core'
import {initRoomSound,workshopSound} from './tide/roomSound'
import {lessonText} from './language'
import topics from './topics.json'
import packageInfo from '../package.json'
import hero from './images/dial.jpg'
import {groups,bridges} from './groups'
let selected=-1

const el=(id:string)=>document.getElementById(id)!
const host=el('laboratory'), panel=el('lab-panel') as HTMLDialogElement
const menu=el('lab-select') as HTMLSelectElement
const all=el('lab-after')
const restart=el('lab-restart') as HTMLButtonElement
const motion=matchMedia('(prefers-reduced-motion: reduce)')
const esc=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const journal=new Journal(s=>{el('lab-note').hidden=false;el('lab-note').innerText=s})
const idFor=(id:LessonId)=>catalog.find(d=>d.id===id)!
const exploreFirst=(d:LessonDefinition)=>d.page>0
const path=(d:LessonDefinition,explore=false)=>'#/'+d.id+(explore?'/explore':exploreFirst(d)?'/study':'')
let active:LessonDefinition|undefined
let cleanup:Dispose|undefined
let current:AbortController|undefined
let explore=false
let checking=false
let reduced=motion.matches
try{const v=sessionStorage.getItem('lab.motion');if(v)reduced=v==='yes'}catch{}
const tip='Учебная модель. Размеры и допущения разбираются в каждом опыте. Для производственной приёмки требуется отдельная проверка.'
const titles={pass:'Верно',retry:'Повторить',info:'Наблюдение'}
const requiresCheck=(d:LessonDefinition)=>d.page>0&&!['flatness','runout','total'].includes(d.id)
const allowExplore=(d:LessonDefinition)=>!/^checkpoint[1-6]$/.test(d.id)&&d.id!=='capstone'
const complete=(d:LessonDefinition)=>{const r=journal.get(d);return r.percent===100&&(!requiresCheck(d)||!!r.mastery)}
const verificationPath=(d:LessonDefinition)=>'#/'+d.id+'/check'
const recommendedPath=(d:LessonDefinition)=>path(d,exploreFirst(d))
function state(d:LessonDefinition){
 const r=journal.get(d)
 return complete(d)?(d.page?'Освоено':'Пройдено'):r.percent===100?'К самостоятельной проверке':r.percent?r.percent+'%':r.events.length?'Начато':'Начать'
}
function progress(){
 const n=journal.getMany(catalog).filter((r,i)=>r.percent===100&&(!requiresCheck(catalog[i])||!!r.mastery)).length
 el('lab-count').innerText=n+'/'+catalog.length
 return n
}
function modal(title:string,body:string,kind=''){
 el('panel-title').innerText=title
 el('lab-content').innerHTML=body
 panel.className='lab-dialog '+kind
 if(!panel.open)panel.showModal()
 panel.scrollTop=0
}
function sourceLinks(d:LessonDefinition){
 return d.sources.map(k=>{
  const [name,url]=references[k]
  return '<a target="_blank" rel="noopener noreferrer" href="'+url+'">'+name+' ↗</a>'
 }).join('')
}
function after(d:LessonDefinition){
 const n=catalog.indexOf(d),r=journal.get(d),to=catalog[n+1]
 const mastered=complete(d),guided=r.percent===100
 if(!checking)restart.hidden=explore&&!guided
 all.hidden=false
 const badges='<b class="course-step">'+(checking?'Самостоятельная проверка':'Практикум')+' · <bdi dir="ltr">'+(n+1)+' / '+catalog.length+'</bdi></b>'
 const next=mastered?(to?'<a class="course-primary" href="'+recommendedPath(to)+'">Далее · '+to.title+' ›</a>':'<button class="course-primary" id="course-results">Итоговый отчёт ›</button>'):
   !checking&&guided&&requiresCheck(d)?'<a class="course-primary" id="course-independent" href="'+verificationPath(d)+'">Самостоятельная проверка ›</a>':''
 const skip=!mastered&&!explore?(to?'<a class="'+(next?'course-secondary':'course-primary')+'" id="course-skip" href="'+recommendedPath(to)+'">Далее без зачёта · '+to.title+' ›</a>':'<button class="course-primary" id="course-results">Итоговый отчёт ›</button>'):''
 const back='<a class="course-secondary" href="#/">К карте курса</a>'
 const desc=explore?'Свободный опыт. Учебный результат сохранён отдельно.':
   checking?mastered?'Самостоятельная проверка пройдена. '+esc(r.mastery?.summary??''):'Решите задачу на новом объекте.':
   r.retry?'<b>Повторная попытка · '+r.retry.percent+'%</b> <bdi>'+esc(r.retry.summary)+'</bdi>':
   mastered&&!d.page?esc(r.summary):mastered?'<b>Урок освоен.</b> '+esc(r.mastery?.summary??r.summary):
   guided?'<b>Учебный опыт пройден.</b> '+esc(r.summary)+'<br>Проверьте навык без готового решения.':
   r.percent?'Выполняйте действия в текущем практикуме.':'Начните с условий задачи.'
 const bridge=mastered&&!explore?'<br>'+(d.id==='capstone'&&catalog.some(x=>!complete(x))?'Итоговая работа выполнена. В курсе есть незавершённые темы.':bridges[d.id])+(['roundness','runout','total'].includes(d.id)?' <a class="relatedLab" href="#/compare">Сравнить круглость и биение</a>':''):''
 all.innerHTML='<span>'+badges+'<br>'+desc+bridge+'</span><div class="course-actions">'+
  (explore?'<a class="course-primary" href="'+path(d)+'">Занятие</a>':next)+skip+
  (checking?'<a class="course-secondary" href="'+path(d)+'">К учебному опыту</a>':mastered&&requiresCheck(d)&&!explore?'<a class="course-secondary" href="'+verificationPath(d)+'">Повторить самостоятельную проверку</a>':'')+back+'</div>'
 const result=el('course-results')
 if(result)result.onclick=showLog
 const skipLink=el('course-skip')
 if(skipLink)skipLink.onclick=()=>journal.log(d,{step:'Переход без зачёта',detail:'Задание осталось незавершённым.',outcome:'info'},checking?'independent':'guided')
}
function route(id:LessonId,mode:'study'|'explore'='study'){
 const d=idFor(id)
 if(!d)return
 const next=path(d,mode==='explore'&&allowExplore(d))
 if(location.hash!==next)location.hash=next
}
function home(){
 const done=progress()
 const resume=catalog.find(d=>!complete(d)&&journal.get(d).percent>0)??catalog.find(d=>!complete(d))
 const group=(name:string,img:string,ids:LessonId[],index:number)=>`<section class="station" data-block="${index}">
 <div class="stationPhoto"><img src="${img}" alt=""></div>
 <div class="stationBody"><h2>${name}</h2>${ids.map(id=>{
 const d=idFor(id)
 return `<div class="lab-item"><a class="lessonRow" href="${recommendedPath(d)}"><div><b>${d.title}</b><p>${d.objective}</p></div><span>${state(d)} ›</span></a>${exploreFirst(d)?'<a class="lab-direct" href="'+path(d)+'" aria-label="Занятие'+' · '+d.title+'">Занятие</a>':allowExplore(d)?'<a class="lab-direct" href="'+path(d,true)+'" aria-label="Исследовать модель · '+d.title+'">Исследовать модель ↗</a>':''}</div>`
 }).join('')}</div></section>`
 host.innerHTML=`<div class="lab-catalog">
  <section class="lab-hero">
    <a id="lab-show" href="#/show"><span>▶</span> Демонстрация · 44 с</a>
    <img src="${hero}" alt="Стрелочный индикатор с наконечником у поверхности стальной оправки">
    <div class="lab-lead">
     <a class="studio-open" href="#/studio"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m4 7 8-4 8 4v10l-8 4-8-4Z M4 7l8 4 8-4m-8 4v10"/></svg>Осмотр приборов в 3D →</a>
     <h1>Инженерная<br>метрология</h1>
     <p>От первого измерения до инженерного заключения. Учитесь на практике и проверяйте результат самостоятельно.</p>
     <div class="lab-primary-actions">${done===catalog.length?'<button id="course-home-results" class="primaryLab">Открыть итоговый отчёт →</button>':'<a class="primaryLab" href="'+recommendedPath(resume??catalog[0])+'">'+(resume&&(done||journal.get(resume).percent)?'Продолжить · '+resume.title:'Начать с основ')+' →</a>'}
     <a href="#/runout/explore">Исследовать стенд</a><a href="#/tide">Приливная станция →</a></div>
    </div>
  </section>
  <div class="lab-h2"><h2>Практикумы <span>· ${done} из ${catalog.length} пройдено</span></h2>
  <a href="#/compare" id="lab-compare"><svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="10" cy="13" r="8"/><circle cx="16" cy="13" r="8" stroke-dasharray="4 2"/></svg>Опыт для класса · Круглость и биение →</a></div>
  <nav class="lab-groups" aria-label="Разделы курса">${['Все занятия',...groups.map(e=>e.name)].map((name,i)=>'<button data-group="'+(i-1)+'">'+name+'</button>').join('')}</nav>
  <div class="lab-stations">
   ${groups.map(({name,photo,lessons},i)=>group(name,photo,lessons,i)).join('')}
  </div>
  <div class="lab-end">Лаборатория · ${packageInfo.version}　 ${tip}</div>
 </div>`
 const choose=(index:number)=>{
  selected=index
  host.querySelectorAll<HTMLButtonElement>('[data-group]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.group)===index)))
  host.querySelectorAll<HTMLElement>('[data-block]').forEach(s=>s.hidden=index>=0&&Number(s.dataset.block)!==index)
  host.querySelector('.lab-stations')!.classList.toggle('one-group',index>=0)
 }
 host.querySelectorAll<HTMLButtonElement>('[data-group]').forEach(b=>b.onclick=()=>choose(Number(b.dataset.group)))
 choose(selected)
 const results=el('course-home-results');if(results)results.onclick=showLog
}
function closeActive(){
 cleanup?.()
 current?.abort()
 current=undefined
 cleanup=undefined
 host.replaceChildren()
}
let lastRoute:string|undefined
async function open(){
 if(panel.open)panel.close()
 closeActive()
 restart.hidden=true
 restart.onclick=null
 const [,id,mode]=location.hash.split('/')
 const enteredFromCatalog=lastRoute===''||(lastRoute===undefined&&(performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming|undefined)?.type!=='reload')
 lastRoute=id||''
 active=catalog.find(d=>d.id===id)
 workshopSound(active||id==='compare'?'measurement':id==='tide'?'room':'')
 const homeLabel=active||id==='tide'||id==='compare'||id==='show'||id==='studio'?'Выбор практикума':'Метрология'
 el('lab-home').querySelector('span')!.textContent=homeLabel
 el('lab-home').setAttribute('aria-label',homeLabel)
 explore=!!active&&allowExplore(active)&&(mode==='explore'||(exploreFirst(active)&&!mode))
 if(active&&exploreFirst(active)&&!mode)history.replaceState(history.state,'',path(active,true))
 checking=mode==='check'&&!!active&&requiresCheck(active)
 if(active&&((mode==='explore'&&!explore)||(mode==='check'&&!checking)))history.replaceState(history.state,'',path(active))
 if(active)try{sessionStorage.setItem('shikmona.visitor.lesson',location.hash)}catch{}
 el('lab-location').hidden=!active
 el('lab-index').hidden=!!active
 el('lab-explore').hidden=!!active&&!allowExplore(active)
 el('lab-home').setAttribute('aria-current',!id?'page':'false')
 all.hidden=true
 document.body.classList.toggle('in-lesson',!!active)
 window.scrollTo(0,0)
 if(id==='show'||id==='compare'||id==='studio'||id==='tide'){
  const ctl=new AbortController()
  current=ctl
  document.title=(id==='show'?'Демонстрация':id==='studio'?'Осмотр приборов в 3D':id==='tide'?'Приливная станция':'Круглость и биение')+' · Метрология'
  const screen=document.createElement('div')
  screen.innerHTML='<p class="lab-loading" role="status">Готовим демонстрацию…</p>'
  host.replaceChildren(screen)
  try{
   const present=id==='tide'?(await import('./tide')).showTide:id==='studio'?(await import('./studio')).showStudio:id==='show'?(await import('./tour')).showTour:(await import('./compare')).showComparison
   if(ctl.signal.aborted)return
   const close=await present(screen,ctl.signal,reduced)
   if(ctl.signal.aborted)close()
   else cleanup=close
  }catch(err){
   if(ctl.signal.aborted)return
   console.error(err)
   screen.innerHTML='<section class="lab-loading"><h2>3D-показ недоступен</h2><p>Показ требует WebGL 2 и загруженных моделей. В распакованном комплекте Windows откройте «Демонстрация.mp4». Практикумы доступны в режиме схем.</p><a href="#/compare">Круглость и биение · опыт со схемой</a>　<a href="#/">Каталог</a></section>'
  }
  return
 }
 if(!active){
  document.title='Инженерная лаборатория · Метрология'
  home();return
 }
 const def=active,record=journal.get(def)
 const isDemo=explore
 const study=el('lab-study'),research=el('lab-explore')
 if(exploreFirst(def))study.before(research)
 else research.before(study)
 const engine=new AbortController(),signal=engine.signal
 current=engine
 menu.value=def.id
 document.title=def.title+' · Метрология'
 for(const k of ['lab-study','lab-explore'])el(k).setAttribute('aria-pressed',String((k==='lab-explore')===isDemo&&!checking))
 const mountRoot=document.createElement('div')
 mountRoot.className='lab-slot'
 mountRoot.setAttribute('data-lesson',def.id)
 mountRoot.setAttribute('data-course-step',checking?'independent':isDemo?'explore':'guided')
 host.innerHTML='<p class="lab-loading" role="status">Готовим стенд…</p>'
 try{
  if(checking){
   if(record.percent!==100){
    checking=false
    history.replaceState(history.state,'',path(def))
    mountRoot.setAttribute('data-course-step','guided')
    el('lab-study').setAttribute('aria-pressed','true')
   }else{
    const transfer=await import('./transfer')
    if(signal.aborted)return
    host.replaceChildren(mountRoot)
    cleanup=transfer.mountTransfer(mountRoot,{
     id:def.id as OriginalLessonId,saved:structuredClone(record.transfer),signal,
     mastered:!!record.mastery,
     offerRestart:action=>{
      if(signal.aborted)return
      restart.hidden=!action
      restart.onclick=action??null
     },
     save:(value:unknown)=>{if(!signal.aborted)journal.save(def,'transfer',value)},
     log:(event:LabEvent)=>{if(!signal.aborted)journal.log(def,event,'independent')},
     complete:(summary:string)=>{if(!signal.aborted){journal.complete(def,summary);progress();after(def)}}
    })
    after(def);progress()
    return
   }
  }
  restart.onclick=restartLesson
  const module=await def.load()
  if(signal.aborted)return
  host.replaceChildren(mountRoot)
  const ctx:LessonContext={
   id:def.id,mode:isDemo?'explore':'study',reducedMotion:reduced,enteredFromCatalog,signal,
   saved:structuredClone(isDemo?record.sandbox:record.snapshot),
   save:snapshot=>{
    if(signal.aborted)return
    journal.save(def,isDemo?'sandbox':'snapshot',snapshot)
   },
   progress:(p,text)=>{
    if(signal.aborted||isDemo)return
    journal.update(def,p,text);progress();after(def);secondaryActions(def,mountRoot)
   },
   log:event=>{if(!signal.aborted&&!isDemo)journal.log(def,event)},
   navigate:(key,m)=>{
    if(signal.aborted)return
    if(!isDemo&&m!=='explore'&&key!==def.id&&requiresCheck(def)&&journal.get(def).percent===100&&!complete(def)){
     location.hash=verificationPath(def);return
    }
    route(key,key!==def.id&&exploreFirst(idFor(key))?'explore':m)
   }
  }
  const release=await module.mount(mountRoot,ctx)
  if(signal.aborted){release();return}
  cleanup=release
  after(def);progress();secondaryActions(def,mountRoot)
 }catch(err){
  if(signal.aborted)return
  console.error(err)
  host.innerHTML='<div class="lab-loading"><h2>Не удалось открыть урок</h2><p>Проверьте содержимое папки и запустите лабораторию ещё раз.</p><a href="#/">Каталог</a></div>'
 }
}
function secondaryActions(def:LessonDefinition,root:HTMLElement){
 if(explore||!def.page||journal.get(def).percent!==100)return
 for(const selector of ['#ro-next','[data-pl="other"]']){
  const node=root.querySelector<HTMLButtonElement>(selector)
  if(!node)continue
  node.classList.add('course-secondary-control')
  if(!complete(def)){
   node.textContent='К самостоятельной проверке'
   node.onclick=()=>{location.hash=verificationPath(def)}
  }else if(def.id==='flatness'||def.id==='runout'){
   const next=catalog[catalog.indexOf(def)+1]
   if(next)node.onclick=()=>{location.hash=recommendedPath(next)}
  }
 }
}
function showPlan(){
 const ordered=groups.map(g=>'<section class="course-plan"><h3>'+g.name+'</h3><ol>'+g.lessons.map(id=>{
  const d=idFor(id)
  return '<li><a href="'+recommendedPath(d)+'">'+d.title+'</a> <span>'+state(d)+'</span></li>'
 }).join('')+'</ol></section>').join('')
 const rows=topics.map(([page,name])=>{
  const def=catalog.find(d=>d.page===page)
  return '<tr><td>'+page+'</td><td>'+lessonText(String(name))+'</td><td>'+(def?'<a href="'+recommendedPath(def)+'">Открыть ›</a>':page===498?'—':page===508?'<a href="#/position/mmc">Перейти к Ⓜ</a>':'В плане')+'</td></tr>'
 }).join('')
 modal('Карта курса','<p>Свободно выбирайте тему; переход не засчитывает незавершённую работу.</p>'+ordered+
  '<details><summary>Указатель геометрических допусков</summary><p>Страницы 491–510 используются как указатель тем. Задания и размеры заданы отдельно.</p><table><thead><tr><th>Стр.</th><th>Тема</th><th>Доступ</th></tr></thead><tbody>'+rows+'</tbody></table></details>')
}
function download(value:unknown,name:string){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}))
 a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
}
const withStateLock=(action:()=>boolean):Promise<boolean>=>{
 if(navigator.locks?.request)return navigator.locks.request('shikmona-course-state',{mode:'exclusive'},action).catch(()=>false)
 return Promise.resolve(action())
}
function showLog(){
 const record=journal.export(catalog)
 const list=record.records.map(r=>{
  const d=idFor(r.id),passed=complete(d)
  return '<section class="lab-record"><h3><a href="'+recommendedPath(d)+'">'+r.title+'</a><span>'+state(d)+'</span></h3>'+
   '<p dir="auto">'+(esc(r.summary)||'Нет завершённых действий.')+'</p>'+
   (r.mastery?'<p><b>Самостоятельная проверка пройдена.</b> <bdi>'+esc(r.mastery.summary)+'</bdi></p>':r.percent===100&&!passed?'<p>Практикум пройден; самостоятельная проверка ещё не выполнена.</p>':'')+
   (r.retry?'<p><b>Повторная попытка · '+r.retry.percent+'%</b> <bdi>'+esc(r.retry.summary)+'</bdi></p>':'')+
   (r.events.length?'<details><summary>Записи · '+r.events.length+'</summary>'+r.events.map(e=>'<div class="lab-event"><b><bdi>'+esc(e.step)+'</bdi> · '+(titles[e.outcome]??'')+(e.stage==='independent'?' · Самостоятельно':'')+'</b><p dir="auto">'+esc(e.detail)+'</p></div>').join('')+'</details>':'')+'</section>'
 }).join('')
 modal('Журнал занятий','<p>Пройдено '+progress()+' из '+catalog.length+'. Учебный зачёт и самостоятельная проверка учитываются отдельно. Свободные опыты не влияют на зачёт.</p>'+
  '<p>Работа сохраняется только в браузере этого устройства. Файл состояния содержит результаты и незавершённые действия; отчёт содержит только учебные записи.</p>'+
  '<div class="lab-save"><button id="export">Скачать отчёт JSON</button><button id="printLab">Печать / PDF</button></div>'+
  '<details class="course-state"><summary>Перенос и сброс состояния</summary><p>На общем компьютере сохраните файл состояния перед удалением результатов.</p><div class="lab-save"><button id="state-export">Скачать файл состояния</button><button id="state-import">Загрузить файл состояния</button><input id="state-file" type="file" accept=".json,application/json" hidden><button id="state-compact">Сжать сохранения</button><button id="state-reset">Сбросить курс</button></div><p id="state-size"></p><div id="state-message" role="status"></div></details>'+list+'<p>'+tip+'</p>','lab-journal')
 const message=(s:string)=>{const n=el('state-message');if(n)n.textContent=s}
 el('export').onclick=()=>download(record,'metrology-results.json')
 el('printLab').onclick=()=>window.print()
 el('state-export').onclick=()=>download(journal.archive(archiveCatalog),'shikmona-course-state.json')
 const size=()=>{
  const label=el('state-size'),bytes=journal.sizeEstimate()
  if(label)label.textContent='Объём локальных сохранений: '+Math.round(bytes/1024)+' KiB.'+(bytes>2_500_000?' Данные занимают много места. Сохраните резервную копию.':'')
 }
 size()
 el('state-compact').onclick=()=>{
  const result=journal.compactAll(archiveCatalog)
  size();message(result.removed?'Закрытые сеансы объединены без удаления результатов.':'Нет закрытых сеансов для объединения.')
 }
 const file=el('state-file') as HTMLInputElement
 el('state-import').onclick=()=>file.click()
 file.onchange=async()=>{
  const f=file.files?.[0];file.value=''
  if(!f)return
  if(f.size>maxArchiveBytes){message('Файл состояния слишком большой.');return}
  let raw:unknown
  try{raw=JSON.parse(await f.text())}catch{message('Файл не удалось прочитать.');return}
  const verified=validateArchive(raw,archiveCatalog)
  if(!verified){message('Файл состояния несовместим или повреждён. Текущая работа сохранена.');return}
  if(!confirm('Заменить текущее состояние курса загруженным файлом? Сначала можно скачать резервную копию.'))return
  closeActive()
  const ok=await withStateLock(()=>journal.replace(verified,archiveCatalog))
  if(ok){location.hash='#/';location.reload()}else{await open();showLog();message('Не удалось загрузить состояние. Текущая работа сохранена.')}
 }
 el('state-reset').onclick=async()=>{
  if(!confirm('Удалить локальные результаты, незавершённые действия и самостоятельные проверки курса? Другие настройки браузера останутся.'))return
  closeActive()
  const ok=await withStateLock(()=>journal.reset(archiveCatalog))
  if(ok){location.hash='#/';location.reload()}else{await open();showLog();message('Сброс не выполнен. Текущая работа сохранена.')}
 }
}
function help(){
 const sources=active?sourceLinks(active):Object.values(references).map(([title,url])=>'<a target="_blank" rel="noopener noreferrer" href="'+url+'">'+title+' ↗</a>').join('')
 modal('Работа в лаборатории',`<p><b>Занятие.</b> Измерьте величину, введите ответ в миллиметрах, выберите вывод и объясните его. Занятие завершается вопросом на понимание. В отдельных темах действия и единицы отличаются.</p>
 <p><b>Демонстрация.</b> На обложке запустите показ. Поставьте галочку «Паузы для ответа», чтобы остановиться на вопросах. Выбирайте сцену из списка или тяните ползунок. «К опыту» откроет задание по текущей сцене.</p>
 <p><a href="#/studio">Осмотр приборов в 3D</a> позволяет выбрать модель и ракурс. Потяните модель мышью или коснитесь экрана. Кнопка PNG сохраняет вид с текущим поворотом без панелей. Клавиши Page Up и Page Down переключают модели, Esc возвращает панели.</p>
 <p><a href="#/compare">Опыт для класса</a> позволит сравнить круглость и биение на одном валу. В журнал он не входит.</p>
 <p><b>Исследование.</b> Свободно меняйте условия без влияния на зачёт. Положение и состояние приборов хранятся отдельно. В разделе позиционного допуска доступна модель из исходного курса.</p>
 <p>Задачи используют точку или запятую в числах. В 1 мм — 1000 мкм. Для вращения 3D-сцены потяните её мышью. При работе с клавиатурой перемещайтесь клавишей Tab, выбор — Enter или пробел.</p>
 <p><b>Мир.</b> Переключатель в верхней панели лаборатории отключает декоративную мастерскую и звуки окружения. Измерения и прогресс не меняются. Отдельная прогулка по институту остаётся доступной.</p>
 <label><input type="checkbox" id="motion" ${reduced?'checked':''}> Отключить автоматическое движение</label>
 <p>Настройка применится при следующем открытии урока. Работа сохраняется на этом устройстве после закрытия вкладки. Для переноса на другой компьютер скачайте файл состояния из журнала. Повторный замер или сброс показаний не снимает уже полученный зачёт.</p>
 <h3>Материалы преподавателя</h3><p>Методические рекомендации и рабочие листы доступны отдельно.</p><p><a target="_blank" rel="noopener noreferrer" href="./teacher/guide.${document.documentElement.lang}.html">Памятка преподавателю ↗</a><br><a target="_blank" rel="noopener noreferrer" href="./teacher/worksheet.${document.documentElement.lang}.html">Рабочие листы ↗</a></p>
 <h3>Источники и оборудование</h3><div class="lab-links">${sources}</div><p>${tip} Ссылки на открытые публикации требуют интернета. Лаборатория работает локально.</p>`)
 el('motion').onchange=e=>{
  reduced=(e.target as HTMLInputElement).checked
  try{sessionStorage.setItem('lab.motion',reduced?'yes':'no')}catch{}
 }
}
initRoomSound(el('lab-audio') as HTMLButtonElement,el('lab-world') as HTMLButtonElement)
menu.innerHTML=groups.map(({name,lessons})=>'<optgroup label="'+name+'">'+lessons.map(idFor).map(d=>'<option value="'+d.id+'">'+d.title+'</option>').join('')+'</optgroup>').join('')
menu.onchange=()=>route(menu.value as LessonId,exploreFirst(idFor(menu.value as LessonId))||explore?'explore':'study')
function restartLesson(){
 if(!active||checking)return
 const def=active
 const record=journal.get(def)
 const attempt=record.retry??record
 if(attempt.percent<100&&(attempt.percent>0||record.snapshot!=null)){
  const prompt=lessonText('Начать занятие заново? Ответы текущей попытки будут очищены. Журнал и полученный зачёт сохранятся.')
  if(!window.confirm(prompt))return
 }
 closeActive()
 journal.restartLesson(def)
 history.replaceState(history.state,'',path(def))
 void open()
 el('lab-study').focus({preventScroll:true})
}
el('lab-study').onclick=()=>active&&route(active.id)
el('lab-explore').onclick=()=>active&&route(active.id,'explore')
el('lab-index').onclick=showPlan
el('lab-results').onclick=showLog
el('lab-settings').onclick=help
panel.onclick=e=>{if((e.target as Element).closest('a[href^="#/"]'))panel.close()}
window.addEventListener('beforeprint',()=>{
 if(!panel.open||!panel.classList.contains('lab-journal'))return
 document.getElementById('paper-log')?.remove()
 const report=document.createElement('article')
 report.id='paper-log'
 report.innerHTML='<h1>Метрология · Журнал занятий</h1>'+el('lab-content').innerHTML
 report.querySelectorAll('.lab-save,.course-state').forEach(n=>n.remove())
 report.querySelectorAll('details').forEach(d=>d.open=true)
 document.body.append(report)
})
window.addEventListener('afterprint',()=>document.getElementById('paper-log')?.remove())
window.addEventListener('pagehide',e=>{window.dispatchEvent(new Event('shikmona-course-flush'));if(!e.persisted)journal.seal(archiveCatalog)})
window.addEventListener('hashchange',open)
window.addEventListener('storage',e=>{
 if(e.key==='metrology.v2.epoch'){clearCourseSession();location.reload();return}
 if(e.key?.startsWith('metrology.v2.')){
  if(!active&&!location.hash.replace('#/',''))home()
  else if(active)after(active)
  progress()
 }
})
progress()
void open()
