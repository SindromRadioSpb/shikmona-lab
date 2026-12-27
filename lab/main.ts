import '@fontsource-variable/manrope'
import './shell.css'
import {catalog,references} from './catalog'
import {Journal} from './journal'
import type {LessonContext,LessonDefinition,Dispose,LessonId} from './core'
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
const motion=matchMedia('(prefers-reduced-motion: reduce)')
const esc=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const journal=new Journal(s=>{el('lab-note').hidden=false;el('lab-note').innerText=s})
const idFor=(id:LessonId)=>catalog.find(d=>d.id===id)!
const path=(d:LessonDefinition,explore=false)=>'#/'+d.id+(explore?'/explore':'')
let active:LessonDefinition|undefined
let cleanup:Dispose|undefined
let current:AbortController|undefined
let explore=false
let reduced=motion.matches
try{const v=sessionStorage.getItem('lab.motion');if(v)reduced=v==='yes'}catch{}
const tip='Учебная модель. Размеры и допущения разбираются в каждом опыте. Для производственной приёмки требуется отдельная проверка.'
const titles={pass:'Верно',retry:'Повторить',info:'Наблюдение'}
function state(d:LessonDefinition){
 const r=journal.get(d)
 return r.percent===100?'Пройдено':r.percent?r.percent+'%':r.events.length?'Начато':'Начать'
}
function progress(){
 const n=catalog.filter(d=>journal.get(d).percent===100).length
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
 const n=catalog.indexOf(d)
 const r=journal.get(d)
 const to=catalog[n+1]
 const passed=!explore&&r.percent===100&&!r.retry
 const localNext=passed&&(d.id==='runout'||d.id==='flatness')
 all.hidden=false
 all.innerHTML='<span>'+(explore?'Свободный опыт. Учебный результат сохранён отдельно.':r.retry?'<b>Зачёт сохранён.</b> Повтор · '+r.retry.percent+'% · '+esc(r.retry.summary):passed?'<b>Урок пройден. '+esc(r.summary)+'</b><br>'+bridges[d.id]+(['roundness','runout','total'].includes(d.id)?' <a class="relatedLab" href="#/compare">Сравнить круглость и биение</a>':''):'Учебная модель · '+(n+1)+' из '+catalog.length)+'</span>'+
  (explore?'<a href="'+path(d)+'">Вернуться к заданию</a>':to&&!localNext?'<a href="'+path(to)+'">Далее · '+to.title+' ›</a>':'<a href="#/">Вернуться к каталогу</a>')
}
function route(id:LessonId,mode:'study'|'explore'='study'){
 const next=path(idFor(id),mode==='explore')
 if(location.hash!==next)location.hash=next
}
function home(){
 const done=progress()
 const resume=catalog.find(d=>journal.get(d).percent>0&&journal.get(d).percent<100)??catalog.find(d=>journal.get(d).percent<100)
 const group=(name:string,img:string,ids:LessonId[],index:number)=>`<section class="station" data-block="${index}">
 <div class="stationPhoto"><img src="${img}" alt=""></div>
 <div class="stationBody"><h2>${name}</h2>${ids.map(id=>{
 const d=idFor(id)
 return `<div class="lab-item"><a class="lessonRow" href="${path(d)}"><div><b>${d.title}</b><p>${d.objective}</p></div><span>${state(d)} ›</span></a><a class="lab-direct" href="${path(d,true)}" aria-label="Исследовать модель · ${d.title}">Исследовать модель ↗</a></div>`
 }).join('')}</div></section>`
 host.innerHTML=`<div class="lab-catalog">
  <section class="lab-hero">
    <a id="lab-show" href="#/show"><span>▶</span> Демонстрация · 44 с</a>
    <img src="${hero}" alt="Стрелочный индикатор с наконечником у поверхности стальной оправки">
    <div class="lab-lead">
     <a class="studio-open" href="#/studio"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m4 7 8-4 8 4v10l-8 4-8-4Z M4 7l8 4 8-4m-8 4v10"/></svg>Осмотр приборов в 3D →</a>
     <h1>Допуски формы<br>и расположения</h1>
     <p>Вращайте вал, перемещайте щуп и проверяйте свои выводы по показаниям приборов.</p>
     <div class="lab-primary-actions"><a class="primaryLab" href="${path(resume??catalog[0])}">${done===catalog.length?'К первому занятию':done||resume&&journal.get(resume).percent?'Продолжить занятие':'Начать с основ'} →</a>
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
}
function closeActive(){
 current?.abort()
 current=undefined
 cleanup?.()
 cleanup=undefined
 host.replaceChildren()
}
let lastRoute:string|undefined
async function open(){
 if(panel.open)panel.close()
 closeActive()
 const [,id,mode]=location.hash.split('/')
 const enteredFromCatalog=lastRoute===''||(lastRoute===undefined&&(performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming|undefined)?.type!=='reload')
 lastRoute=id||''
 active=catalog.find(d=>d.id===id)
 workshopSound(active||id==='compare'?'measurement':id==='tide'?'room':'')
 const homeLabel=active||id==='tide'||id==='compare'||id==='show'||id==='studio'?'Выбор практикума':'Метрология'
 el('lab-home').querySelector('span')!.textContent=homeLabel
 el('lab-home').setAttribute('aria-label',homeLabel)
 explore=mode==='explore'
 el('lab-location').hidden=!active
 el('lab-index').hidden=!!active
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
 const engine=new AbortController(),signal=engine.signal
 current=engine
 menu.value=def.id
 document.title=def.title+' · Метрология'
 for(const k of ['lab-study','lab-explore'])el(k).setAttribute('aria-pressed',String((k==='lab-explore')===isDemo))
 const mountRoot=document.createElement('div')
 mountRoot.className='lab-slot'
 mountRoot.setAttribute('data-lesson',def.id)
 host.innerHTML='<p class="lab-loading" role="status">Готовим стенд…</p>'
 try{
  const module=await def.load()
  if(signal.aborted)return
  host.replaceChildren(mountRoot)
  const ctx:LessonContext={
   id:def.id,mode:isDemo?'explore':'study',reducedMotion:reduced,enteredFromCatalog,signal,
   saved:structuredClone(isDemo?record.sandbox:record.snapshot),
   save:snapshot=>{
    if(signal.aborted)return
    if(isDemo)record.sandbox=snapshot
    else record.snapshot=snapshot
    journal.write(def)
   },
   progress:(p,text)=>{
    if(signal.aborted||isDemo)return
    journal.update(def,p,text);progress();after(def)
   },
   log:event=>{if(!signal.aborted&&!isDemo)journal.log(def,event)},
   navigate:(key,m)=>{if(!signal.aborted)route(key,m)}
  }
  const release=await module.mount(mountRoot,ctx)
  if(signal.aborted){release();return}
  cleanup=release
  after(def);progress()
 }catch(err){
  if(signal.aborted)return
  console.error(err)
  host.innerHTML='<div class="lab-loading"><h2>Не удалось открыть урок</h2><p>Проверьте содержимое папки и запустите лабораторию ещё раз.</p><a href="#/">Каталог</a></div>'
 }
}
function showPlan(){
 const rows=topics.map(([page,name])=>{
  const def=catalog.find(d=>d.page===page)
  return `<tr><td>${page}</td><td>${lessonText(String(name))}</td><td>${def?'<a href="'+path(def)+'">Открыть ›</a>':page===498?'—':page===508?'<a href="#/position/mmc">Перейти к Ⓜ</a>':'В плане'}</td></tr>`
 }).join('')
 modal('Карта курса','<p>Страницы 491–510 используются как указатель тем. Задания и размеры заданы отдельно. Доступные практикумы отмечены ссылками.</p><table><thead><tr><th>Стр.</th><th>Тема</th><th>Доступ</th></tr></thead><tbody>'+rows+'</tbody></table>')
}
function showLog(){
 const record=journal.export(catalog)
 const list=record.records.map(r=>`<section class="lab-record">
 <h3><a href="#/${r.id}">${r.title}</a><span dir="ltr" style="unicode-bidi:isolate">${r.percent}%</span></h3>
 <p dir="auto">${esc(r.summary)||'Нет завершённых действий.'}</p>
 ${r.retry?'<p><b>Повторная попытка · '+r.retry.percent+'%</b> <bdi>'+esc(r.retry.summary)+'</bdi></p>':''}
 ${r.events.length?'<details><summary>Записи · '+r.events.length+'</summary>'+r.events.map(e=>'<div class="lab-event"><b><bdi>'+esc(e.step)+'</bdi> · '+(titles[e.outcome]??'')+'</b><p dir="auto">'+esc(e.detail)+'</p></div>').join('')+'</details>':''}</section>`).join('')
 modal('Журнал занятий','<p>Пройдено '+progress()+' из '+catalog.length+'. Зачёт сохраняется при повторе. Свободные опыты в журнал не входят. Результаты хранятся в текущей вкладке.</p><div class="lab-save"><button id="export">Скачать JSON</button><button id="printLab">Печать / PDF</button></div>'+list+'<p>'+tip+'</p>','lab-journal')
 el('export').onclick=()=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(record,null,2)],{type:'application/json'}))
  a.download='metrology-results.json'
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
 }
 el('printLab').onclick=()=>{
  window.print()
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
 <label><input type="checkbox" id="motion" ${reduced?'checked':''}> Отключить автоматическое движение</label>
 <p>Настройка применится при следующем открытии урока. Обычное обновление страницы восстанавливает последнее сохранённое состояние. Перед закрытием вкладки сохраните журнал. Повторный замер или сброс показаний не снимает уже полученный зачёт.</p>
 <h3>Источники и оборудование</h3><div class="lab-links">${sources}</div><p>${tip} Ссылки на открытые публикации требуют интернета. Лаборатория работает локально.</p>`)
 el('motion').onchange=e=>{
  reduced=(e.target as HTMLInputElement).checked
  try{sessionStorage.setItem('lab.motion',reduced?'yes':'no')}catch{}
 }
}
initRoomSound(el('lab-audio') as HTMLButtonElement)
menu.innerHTML=groups.map(({name,lessons})=>'<optgroup label="'+name+'">'+lessons.map(idFor).map(d=>'<option value="'+d.id+'">'+d.title+'</option>').join('')+'</optgroup>').join('')
menu.onchange=()=>route(menu.value as LessonId,explore?'explore':'study')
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
 report.querySelector('.lab-save')?.remove()
 report.querySelectorAll('details').forEach(d=>d.open=true)
 document.body.append(report)
})
window.addEventListener('afterprint',()=>document.getElementById('paper-log')?.remove())
window.addEventListener('hashchange',open)
progress()
void open()
