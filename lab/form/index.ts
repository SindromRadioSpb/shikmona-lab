import type {Mount} from '../core'
import {answerValue,correct,end,fmt,levels,ready,required,restore,result,value,type Kind,type Step,type View} from './physics'
import {diagram,profile} from './diagram'
import {movement} from './motion'
import {explanation,lessons,preset,sequence} from './lessons'
import './style.css'

const views:View[]=['station','detail','contact','section']
const btn=(key:string,label:string,accent=false)=>'<button type="button" id="fo-'+key+'"'+(accent?' class="fo-main"':'')+'>'+label+'</button>'
const row=(key:string,label:string,min:number,max:number)=>`<label class="fo-range"><span>${label}</span><b id="fo-${key}-out"></b><input id="fo-${key}" type="range" min="${min}" max="${max}" step="5"></label>`
export const mount:Mount=(root,ctx)=>{
 const id=ctx.id as Kind
 const straight=id==='straightness',round=id==='roundness',cyl=id==='cylindricity',study=ctx.mode==='study'
 const lesson=lessons[id],s=restore(ctx.saved,id,study)
 if(ctx.enteredFromCatalog)s.view='station'
 const panel=document.createElement('article')
 panel.className='fo';root.replaceChildren(panel)
 const variable=straight?'Высота':'Радиус'
 const symbol=straight?'<path d="M4 12H28"/>':'<circle cx="16" cy="12" r="8"/>'+
  (cyl?'<path d="M2.73 22L11.73 2M20.27 22L29.27 2"/>':'')
 panel.innerHTML=`
 <div class="fo-header"><h1>${lesson.title}</h1>
  <div class="fo-spec"><small>Допуск, мм</small><span class="fo-frame">
   <svg viewBox="0 0 32 24" width="32" height="24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">${symbol}</svg>
   <span id="fo-tolerance"></span>
  </span></div>
 </div>
 <div class="fo-grid">
 <div class="fo-equipment">
  <div class="fo-stage">
   <div id="fo-canvas"></div><div id="fo-sectionView"></div>
   <div class="fo-display" id="fo-display"><small id="fo-label"></small><strong id="fo-value"></strong></div>
  </div>
  <div class="fo-bar">
   <div role="group" class="fo-options" aria-label="Вид прибора">${views.map((k,i)=>btn(k,['Стенд','Перейти к измерению','Контакт','Разрез'][i])).join('')}</div>
   <small id="fo-scale"></small>
  </div>
 </div>
 <div class="fo-panel">
  <h2>${lesson.prompt}</h2><p>${lesson.intro}</p>
  <details><summary>Что измеряет щуп?</summary>
   <p>${straight?'Маленький шарик повторяет неровности вдоль линии. Прибор отсчитывает высоту в каждой точке. Высота всего бруска в расчёте сократится.':'Красный шарик касается боковой поверхности. Стол поворачивает деталь. После настройки прибор показывает расстояние от центра до точки касания, то есть радиус.'}</p>
   <p>${cyl?'Здесь срезы соосны. Щуп переставляется на 10, 50 и 90 мм от стола.':'В этой модели настройка определена симметрией профиля.'} Для допуска формы внешняя база не нужна. Условие выполнено, если ширина самой узкой подходящей зоны не превышает допуска.</p>
   <p>Вращайте стенд мышью или стрелками клавиатуры. Колесо и клавиши + и − меняют масштаб. Повторный выбор вида возвращает камеру.</p>
  </details>
  ${study?'':`<div class="fo-config">
   <div class="fo-options">${['Исходная',lesson.perfect,lesson.sample].map((x,i)=>btn('preset'+i,x)).join('')}</div>
   ${row('amp',lesson.amp,straight?-80:0,80)}${row('bias',lesson.bias,-100,100)}${row('limit','Допуск',10,200)}
   <small>${lesson.description}</small></div>`}
  <div class="fo-heading"><h3 id="fo-step"></h3><small id="fo-count"></small></div>
  <div id="fo-guidance" role="status"></div>
  ${cyl?`<div class="fo-options fo-levels" role="group" aria-label="Высота щупа от стола">${levels.map((n,i)=>btn('level'+i,n+' мм')).join('')}</div>`:''}
  <label class="fo-range" id="fo-lane"><span>${straight?'Путь щупа':'Угол стола'}</span><b id="fo-cursor"></b><input type="range" id="fo-at" min="0" step="1" max="${end(id)}"></label>
  <div class="fo-local" aria-hidden="true"><small>${variable}, мм</small><b id="fo-local-value"></b></div>
  <div class="fo-actions">${btn('start','Измерить',true)}${btn('reset','Сбросить')}</div>
 </div>
 <div class="fo-chart">
  <div class="fo-heading"><h2>${straight?'Профиль дорожки':'Радиус за оборот'}</h2><small>${straight?'Высота и путь':'Радиус'}, мм</small></div>
  <div id="fo-plot"></div>
  ${cyl?`<div class="fo-key">${levels.map((n,i)=>'<span>'+n+' мм · <b id="fo-r'+i+'"></b></span>').join('')}</div>`:''}
  <div class="fo-stats">${['Минимум','Максимум','Ширина зоны'].map((n,i)=>'<div><small>'+n+', мм</small><strong id="fo-stat'+i+'"></strong></div>').join('')}</div>
 </div>
 <div class="fo-answer">
  <h2>Укладывается ли ${straight?'линия':round?'контур':'поверхность'} в допуск?</h2>
  <p>${straight?'Вычтите из наибольшей высоты наименьшую. Здесь это расстояние между двумя прямыми.':cyl?'Возьмите самый большой и самый маленький радиус по всем поясам. Вычтите меньший из большего.':'Вычтите наименьший радиус из наибольшего. Ширину кольца измеряют вдоль радиуса.'}</p>
  <div class="fo-formula">Δ = ${straight?'H':'R'}<sub>макс</sub> − ${straight?'H':'R'}<sub>мин</sub></div>
  <form id="fo-form" ${study?'':'hidden'}>
   <label>Δ, мм<input id="fo-answer" inputmode="decimal" autocomplete="off" maxlength="18" placeholder="0,000"></label>
   <div class="fo-options" role="group" aria-label="Сравнение с допуском">${btn('in','В допуске')}${btn('out','Вне допуска')}</div>
   <button type="submit" class="fo-main" id="fo-check">Проверить</button>
  </form>
  <p role="status" id="fo-feedback"></p>
  <div id="fo-question" hidden><h3>${lesson.question}</h3>${lesson.choices.map((choice,i)=>btn('choice'+i,choice)).join('')}<p id="fo-retry" role="status"></p></div>
  <div id="fo-finish" hidden><p id="fo-calculation"></p><p>${lesson.conclusion}</p>
   ${btn('next',study?'Исследовать модель':'Сравнить · '+lessons[sequence[id]].title,true)}
  </div>
 </div>
 </div>
 <details class="fo-notes"><summary>Почему этих измерений достаточно в модели?</summary>
  <p>${lesson.limits}</p>
   <p>Числа относятся к точкам на поверхности. Радиус красного шарика к ним прибавлять не нужно. Мы ищем самую узкую зону для заданной формы. На реальном приборе важны также частота отсчётов, размер наконечника, фильтрация и точность установки.</p>
  <p>${straight?'Стенд схематически показывает линейный измеритель профиля.':'Компоновка учебного кругломера основана на Mitutoyo ROUNDTEST RA-120. Размеры детали и числа для опыта заданы отдельно.'} На 3D-модели отклонения увеличены в 40 раз. В разрезе для наглядности масштаб отклонений условный. Числа всегда указаны в действительных размерах. Зелёную зону в разрезе строим от нижней границы профиля.</p>
 </details>`
 const $=<T extends HTMLElement=HTMLElement>(k:string)=>panel.querySelector<T>('#fo-'+k)!
 const button=(k:string)=>$<HTMLButtonElement>(k)
 const input=(k:string)=>$<HTMLInputElement>(k)
 const set=(k:string,v:string)=>{if($(k).textContent!==v)$(k).textContent=v}
 const press=(k:string,on:boolean)=>button(k).setAttribute('aria-pressed',String(on))
 const bind=(k:string,fn:()=>void)=>button(k).onclick=fn
 const hide=(k:string,on:boolean)=>$(k).hidden=on
 let bench:Awaited<ReturnType<typeof import('./station').instrument>>|undefined
 let moving=false,running=false,disposed=false,raf=0,fallback=false
 const save=()=>{if(!disposed)ctx.save({...s,params:{...s.params},turns:[...s.turns]})}
 const log=(step:string,detail:string,outcome:'pass'|'retry'|'info'='info')=>ctx.log({step,detail,outcome})
 const progress=()=>{
  if(!study)return
  const count=s.turns.length
  const pct=s.passed?100:s.verified?80:ready(s)?60:cyl?count*20:s.aligned?20:0
  ctx.progress(pct,s.passed?lesson.title+' · Δ = '+fmt(result(s)!.width)+' мм':s.verified?'Ответьте на вопрос о форме':ready(s)?'Сравните результат с допуском':cyl?'Снято поясов '+count+' из 3':s.aligned?lesson.done:lesson.guide)
 }
 const feedback=(text='',success=false)=>{
  set('feedback',text);$('feedback').className=success?'fo-ok':'fo-warn'
 }
 const clear=()=>{
  s.verified=s.passed=false;s.answer='';s.decision='';feedback();set('retry','')
 }
 const projection=()=>{
  const section=s.view==='section'||!bench
  hide('sectionView',!section);$('canvas').style.visibility=section?'hidden':'visible'
  for(const k of views){
   press(k,k===s.view);button(k).disabled=k!=='section'&&fallback
  }
  set('scale',fallback?'Резервная схема · 3D недоступно':!bench&&s.view!=='section'?'Загружается 3D…':section?'Масштаб условный':'Отклонения ×40')
 }
 function showReading(text:string){
  set('value',text)
  set('local-value',text)
 }
 function frame(){
  const reading=s.aligned?value(s.id,s.params,s.at,s.station):s.params.bias
  set('label',(s.aligned?variable:straight?'Перепад':'Смещение')+', мм')
  showReading(fmt(reading))
  set('cursor',s.at+(straight?' мм':'°'))
  input('at').value=String(s.at);input('at').setAttribute('aria-valuetext',$('cursor').textContent+', '+variable.toLowerCase()+' '+fmt(reading)+' мм')
  if(s.view==='section'||!bench)$('sectionView').innerHTML=diagram(s)
  bench?.update(s)
  $('plot').innerHTML=profile(s)
 }
 function refresh(){
  projection()
  set('tolerance',fmt(s.params.limit))
  if(!study)for(const key of ['amp','bias','limit'] as const){
   input(key).value=String(s.params[key]);set(key+'-out',fmt(s.params[key])+' мм')
   input(key).setAttribute('aria-valuetext',fmt(s.params[key])+' мм')
  }
  const readyNow=ready(s)
  const next=required(id).find(n=>!s.turns.includes(n))
  set('step',!s.aligned?'Настройка':readyNow?'Измерение завершено':cyl?'Высота щупа':'Измерение')
  set('count',cyl?'Поясов '+s.turns.length+' из 3':s.aligned?'Установлено':'')
  const watch=matchMedia('(max-width:870px)').matches?'Следите за показаниями под ползунком и за графиком.':'Следите за красным щупом и графиком.'
  set('guidance',running?watch:s.partial?'Измерение приостановлено. Продолжите с текущей точки.':
   readyNow?(s.passed?'Опыт завершён. Вывод приведён под расчётом.':s.verified?'Объясните вывод под расчётом.':study?'Введите ширину зоны и выберите вывод.':'Измените допуск и проследите, как меняется вывод.'):
   cyl&&next!==undefined&&s.turns.includes(s.station)?'Выберите высоту '+levels[next]+' мм и запишите ещё один оборот.':s.aligned&&!cyl?lesson.done:lesson.guide)
  for(const [i,n] of levels.entries())if(cyl){
   const j=i as Step
   press('level'+i,i===s.station)
   const measured=s.turns.includes(j)
   set('level'+i,n+' мм'+(measured?' ✓':''));button('level'+i).disabled=running
   set('r'+i,measured?fmt(value(id,s.params,0,j)):'—')
  }
  hide('lane',!s.aligned)
  input('at').disabled=s.partial
  set('start',!s.aligned?lesson.setup:running?'Приостановить':s.partial?'Продолжить':s.turns.includes(s.station)?'Повторить замер':straight?'Провести щуп':'Записать оборот')
  frame()
  const r=result(s)
  hide('form',!study||s.verified)
  input('answer').value=s.answer;input('answer').disabled=!r
  for(const k of ['in','out']){press(k,s.decision===k);button(k).disabled=!r}
  button('check').disabled=!r
  hide('question',!s.verified||s.passed)
  hide('finish',!r||(study&&!s.passed))
  set('stat0',r?fmt(r.low):'—');set('stat1',r?fmt(r.high):'—')
  set('stat2',r&&(!study||s.verified)?fmt(r.width):'—')
  $('stat2').classList.toggle('fo-outside',!!r&&(!study||s.verified)&&r.width>s.params.limit)
  if(r&&(!study||s.verified)){
   const ok=r.width<=s.params.limit
   feedback((study?'Ответ верный. ':'')+'Δ = '+fmt(r.high)+' − '+fmt(r.low)+' = '+fmt(r.width)+' мм. '+fmt(r.width)+(ok?' ≤ ':' > ')+fmt(s.params.limit)+' мм. ',true)
   const verdict=document.createElement('strong')
   verdict.textContent=ok?'В допуске.':'Вне допуска.'
   verdict.classList.toggle('fo-outside',!ok)
   $('feedback').append(verdict)
   set('calculation',explanation(s))
  }
 }
 const update=()=>{refresh();save();progress()}
 function reset(){
  cancelAnimationFrame(raf);moving=false;lockMotion(false);running=false;s.at=0;s.partial=false;s.station=cyl?0:1;s.turns=[]
  s.aligned=cyl;clear();update()
 }
 const reduced=()=>ctx.reducedMotion||matchMedia('(prefers-reduced-motion: reduce)').matches
 function lockMotion(lock:boolean){
  for(const el of panel.querySelectorAll<HTMLInputElement|HTMLButtonElement>('.fo-panel button,.fo-panel input,.fo-answer button,.fo-answer input,.fo-bar button'))el.disabled=lock
 }
 function travel(target?:Step){
  if(moving||running)return
  const trigger=button(target===undefined?'start':'level'+target)
  const focused=document.activeElement===trigger
  const start=performance.now()
  const done=()=>{
   if(target===undefined){s.aligned=true;log('Настройка',lesson.done)}
   else{s.station=target;s.partial=false;s.at=0}
   moving=false;lockMotion(false);update()
   if(focused&&document.activeElement===document.body)trigger.focus()
  }
  if(reduced()||!bench||s.view==='section'){done();return}
  moving=true;lockMotion(true)
  set('guidance',target===undefined?'Настраиваем прибор и подводим щуп.':'Переставляем щуп. Отсчёт во время движения не учитывается.')
  showReading('—')
  const animate=(now:number)=>{
   if(disposed)return
   const t=(now-start)/900
   if(t>=1){done();return}
   bench?.update(s,movement(s.station,target,t))
   raf=requestAnimationFrame(animate)
  }
  animate(start)
 }
 function record(){
  if(!s.aligned){travel();return}
  if(running){
   cancelAnimationFrame(raf);running=false;update();return
  }
  if(!s.partial){
   s.turns=s.turns.filter(n=>n!==s.station);s.at=0;clear()
  }
  running=true;s.partial=true;update()
  const start=performance.now(),at=s.at,max=end(id)
  let checkpoint=at
  function tick(now:number){
   if(disposed)return
   s.at=reduced()?max:
    Math.min(max,at+Math.floor(Math.max(now-start,0)*max/2800))
   if(s.at===max){
    running=s.partial=false;s.turns.push(s.station);update()
    log(straight?'Профиль линии':'Срез на высоте '+levels[s.station]+' мм',straight?'Пройдено 100 мм.':cyl?'Радиус '+fmt(value(id,s.params,0,s.station))+' мм.':'Снят полный оборот.')
   }else{
    frame()
    if(s.at-checkpoint>max/12){save();checkpoint=s.at}
    raf=requestAnimationFrame(tick)
   }
  }
  tick(start)
 }
 function grade(){
  const r=result(s)
  if(!r||s.verified)return
  if(correct(s)){
   s.verified=true;update()
   log('Расчёт', $('feedback').innerText,'pass')
   button('choice0').focus()
   return
  }
  const given=answerValue(s.answer)
  const near=(n:number)=>Math.abs(given-n)<1e-6
  const tip=!Number.isFinite(given)?'Введите ширину зоны в миллиметрах. Разрешены точка и запятая.':
   near(r.width)?(!s.decision?'Ширина верна. Выберите вывод.':'Сравните с допуском. Равенство на границе допускается.'):
   near(r.width*2)?'Разность уже даёт ширину. Её не нужно удваивать.':
   cyl&&near(0)?'У одного пояса радиус не меняется. Учтите все три пояса.':
   round&&near(s.params.amp)?'Это изменение от среднего до вершины. Учтите путь до впадины.':
   !cyl&&near(Math.abs(s.params.bias))?'Это смещение при установке. Мы уже его устранили.':
   'Проверьте разность '+fmt(r.high)+' − '+fmt(r.low)+' мм.'
  feedback(tip);log('Расчёт',tip,'retry');save()
  if(!near(r.width))input('answer').select()
 }
 bind('start',record);bind('reset',reset)
 for(const view of views)bind(view,()=>{
  if(s.view===view&&view!=='section')bench?.home()
  s.view=view;projection();frame();save()
 })
 input('at').oninput=()=>{s.at=+input('at').value;frame();save()}
 if(cyl)for(const n of required(id))bind('level'+n,()=>{
  if(running||n===s.station)return
  travel(n)
 })
 if(!study){
  for(const key of ['amp','bias','limit'] as const)input(key).oninput=()=>{
   s.params[key]=+input(key).value
   if(key==='limit')update()
   else reset()
  }
  for(let i=0;i<3;i++)bind('preset'+i,()=>{s.params=preset(id,i);reset()})
 }
 input('answer').oninput=()=>{s.answer=input('answer').value;save()}
 for(const choice of ['in','out'] as const)bind(choice,()=>{
  s.decision=choice;press('in',choice==='in');press('out',choice==='out');save()
 })
 $('form').onsubmit=e=>{e.preventDefault();grade()}
 for(const i of [0,1] as const)bind('choice'+i,()=>{
  if(!s.verified||s.passed)return
  const passed=i===lesson.right
  log('Проверка понимания',lesson.choices[i]+'. '+(passed?lesson.conclusion:lesson.hint),passed?'pass':'retry')
  if(!passed){set('retry',lesson.hint);return}
  s.passed=true;update();button('next').focus()
 })
 bind('next',()=>ctx.navigate(study?id:sequence[id],'explore'))
 const pause=()=>{if(document.hidden&&running)record()}
 document.addEventListener('visibilitychange',pause)
 window.addEventListener('pagehide',save)
 const dispose=()=>{
  if(disposed)return
  disposed=true;cancelAnimationFrame(raf)
  document.removeEventListener('visibilitychange',pause)
  window.removeEventListener('pagehide',save)
  bench?.dispose();panel.remove()
 }
 ctx.signal.addEventListener('abort',dispose,{once:true})
 refresh();progress()
 import('./station').then(({instrument})=>disposed?undefined:instrument($('canvas'),s)).then(device=>{
  if(!device)return
  if(disposed){device.dispose();return}
  bench=device;projection();frame()
 }).catch(()=>{
  if(disposed)return
  fallback=true;s.view='section';projection();frame()
 })
 return dispose
}
