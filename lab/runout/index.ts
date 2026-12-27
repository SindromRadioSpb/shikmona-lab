import type {Mount} from '../core'
import {createBench} from '../bench/scene'
import {defaults,evaluate,parseAnswer,range,read,reference,stations,trace,type Exercise, type Station} from './physics'
import {accept,fmt,guide,place,records,restore,title,type Camera,type Decision} from './model'
import {axes,chartCursor,legend,sectionDiagram,tracePath} from './illustrations'
import './runout.css'

const ids=['left','center','right']
const cameras:Camera[]=['whole','contact','dial','diagram']
const ease=(t:number)=>{const x=Math.max(0,Math.min(1,t));return x*x*(3-2*x)}
const btn=(key:string,name:string,cls='')=>'<button type="button" id="ro-'+key+'" class="'+cls+'">'+name+'</button>'

export const mount:Mount=(root,ctx)=>{
 const total=ctx.id==='total',study=ctx.mode==='study'
 const s=restore(ctx.saved,total,ctx.mode)
 if(ctx.enteredFromCatalog)s.camera='whole'
 const intro=guide(total)
 let measured=records(s),raf=0,disposed=false,busy:'turn'|'move'|null=null
 let bench:Awaited<ReturnType<typeof createBench>>|undefined
 const reduced=()=>ctx.reducedMotion||matchMedia('(prefers-reduced-motion: reduce)').matches
 const panel=document.createElement('div')
 panel.className='ro'
 root.replaceChildren(panel)
 panel.innerHTML=`
  <div class="ro-head">
   <h1>${title(total)}</h1>
   <span class="ro-cap" id="ro-t"></span>
  </div>
  <div class="ro-layout">
   <div class="ro-equip">
    <div class="ro-stage">
     <div id="ro-viewport"></div>
     <div id="ro-screen" hidden></div>
     <div id="ro-reading"><small>Отсчёт модели, мм</small><b id="ro-needle" aria-live="off"></b></div>
     <div class="ro-loading" id="ro-loading" role="status">Подготовка прибора…</div>
    </div>
    <div class="ro-toolbar">
     <div class="ro-choices" role="group" aria-label="Вид установки">
      ${cameras.map((c,i)=>btn(c,['Общий вид','Точка касания','Циферблат','Сечение'][i])).join('')}
     </div>
     <small id="ro-position"></small>
    </div>
   </div>
   <div class="ro-controls">
    <div class="ro-prompt"><h2>${total?'Сравните три сечения':'Один оборот в одном сечении'}</h2>
     <p>${intro.intro}</p></div>
    <details id="ro-help"><summary>Как читать индикатор?</summary>
     <p>Оправка — стальной стержень Ø20 × 200 мм. Две конические опоры задают идеальную ось вращения. Стрелка отклоняется, когда наконечник поднимается или опускается.</p>
     <p>Один оборот большой стрелки — 1 мм. Деление — 0,01 мм. Цифры рядом с прибором рассчитаны для учебной модели. Они могут лежать между рисками шкалы.</p>
     <p>${intro.why} Биение в этом опыте — размах показаний. Допуск ограничивает его величину. В отличие от расчёта позиции удваивать размах не нужно.</p>
     <p>Базовый отсчёт 0,205 мм получился бы в середине оправки без смещения её центра. Наконечник уже немного утоплен, так что он может двигаться в обе стороны. На графике углы от 0° до 360° относятся к одному обороту.</p>
    </details>
    <div class="ro-config" id="ro-config" ${study?'hidden':''}>
     <div class="ro-variants">${btn('normal','Исходная')}${btn('straight','Без уклона')}${btn('aligned','Без смещения')}</div>
     ${control('e','Эксцентриситет',0,80,5)}
     ${control('rise','Разность радиусов',-100,100,10)}
     ${control('limit','Допуск',10,300,5)}
     <small>Эксцентриситет — расстояние от оси вращения до центра среза. Разность радиусов считаем справа минус слева.</small>
    </div>
    <div class="ro-line"><h3>Положение щупа</h3><small id="ro-count"></small></div>
    <div role="group" class="ro-choices ro-positions" aria-label="Продольная координата щупа">${stations.map((n,i)=>btn(ids[i],place(n)+' мм')).join('')}</div>
    <div class="ro-line"><label for="ro-turn">Угол поворота</label><span id="ro-angle"></span></div>
    <input id="ro-turn" type="range" min="0" max="360" step="1" aria-label="Угол поворота оправки">
    <div class="ro-local" aria-hidden="true"><small>Отсчёт модели, мм</small><b id="ro-local-value"></b></div>
    <div class="ro-commands">${btn('measure','Измерить за оборот','ro-primary')}${btn('reset','Сбросить')}</div>
    <div id="ro-action" role="status"></div>
   </div>
   <div class="ro-graph">
    <div class="ro-line"><h2>Показания за оборот</h2><small>мм</small></div>
    <svg class="ro-plot" viewBox="0 0 600 161" role="img" aria-label="График перемещения наконечника в миллиметрах в зависимости от угла"><g>${axes()}</g><g id="ro-curves"></g><g id="ro-cursor"></g></svg>
    <div id="ro-legend"></div>
    <div class="ro-readings">
     <div><small>Минимум, мм</small><b id="ro-min"></b></div>
     <div><small>Максимум, мм</small><b id="ro-max"></b></div>
     <div><small>Размах, мм</small><b id="ro-delta"></b></div>
    </div>
   </div>
   <div class="ro-verdict">
    <h2 tabindex="-1" id="ro-question">${intro.prompt}</h2>
    <p id="ro-tip">${intro.tip}</p>
    <form id="ro-answerForm">
     <label class="ro-row" for="ro-answer">Размах, мм<input id="ro-answer" type="text" maxlength="20" inputmode="decimal" autocomplete="off" placeholder="0,000"></label>
     <div class="ro-decide" role="group" aria-label="Сравнение с допуском">${btn('pass','В допуске')}${btn('fail','Вне допуска')}</div>
     <button class="ro-primary" type="submit" id="ro-grade">Проверить</button>
    </form>
    <div id="ro-feedback" role="status"></div>
    <div id="ro-transfer" hidden>
     <h3>${intro.transfer}</h3>
     ${intro.choices.map((v,i)=>btn('transfer'+(i+1),v)).join('')}
     <p id="ro-hint" role="status"></p>
    </div>
    <div id="ro-finish" hidden>
      <h3>Сравните два правила</h3>
      <div id="ro-compare"></div>
      <p>${intro.closing}</p>
      ${btn('next',total?'К круговому биению':'К полному биению','ro-primary')}
    </div>
   </div>
  </div>
  <details class="ro-notes"><summary>Условия опыта и ограничения</summary>
   <p>Рабочий участок длиной 160 мм проходит от −80 до +80 мм. За ноль координаты вдоль оси взята середина оправки. Задано ${total?'полное радиальное биение участка':'радиальное биение выбранного сечения'}. Рассматриваем номинально цилиндрическую поверхность с круглыми срезами. Радиус линейно меняется по длине. Центры всех срезов смещены в одну сторону на одинаковую величину.</p>
   <p>На идеальной направляющей между замерами сохраняем общий отсчёт. Приняты точечное касание и идеальная установка между центрами. В такой модели крайние значения по длине находятся на концах участка, средний срез служит проверкой. На реальной детали три среза могут пропустить дефекты, а перестановка стойки — изменить ноль. Результаты относятся только к учебной модели.</p>
   <p>Прототипы оборудования — индикатор Mitutoyo 2046A, стенд Mahr MarStand 818 и цилиндрическая оправка с центровыми отверстиями. Отклонения заданы для обучения.</p>
  </details>`
 function control(id:string,caption:string,min:number,max:number,step:number){
  return `<label for="ro-${id}">${caption}<input id="ro-${id}" type="range" min="${min}" max="${max}" step="${step}"><span id="ro-${id}Value"></span></label>`
 }
 function node<T extends HTMLElement=HTMLElement>(id:string){return panel.querySelector<T>('#ro-'+id)!}
 const input=(id:string)=>node<HTMLInputElement>(id)
 const button=(id:string)=>node<HTMLButtonElement>(id)
 const click=(id:string,f:()=>void)=>button(id).onclick=f
 const mark=(id:string,on:boolean)=>button(id).setAttribute('aria-pressed',String(on))
 const hide=(id:string,yes:boolean)=>node(id).hidden=yes
 const set=(id:string,value:string)=>{const el=node(id);if(el.textContent!==value)el.textContent=value}
 const moveTo=(id:string)=>{const n=node(id);n.focus({preventScroll:true});n.scrollIntoView({block:'nearest',behavior:'instant'})}
 const save=()=>{
  if(!disposed)ctx.save({...s,params:{...s.params},recorded:[...s.recorded]})
 }
 const log=(step:string,detail:string,outcome:'info'|'pass'|'retry')=>ctx.log({step,detail,outcome})
 const available=()=>evaluate(total,s.x,measured)
 const logProgress=()=>{
  if(ctx.mode==='explore')return
  const done=total?s.recorded.length:Number(!!measured[s.x])
  const count=total?3:1
  const pct=s.completed?100:s.verified?80:Math.round(60*done/count)
  const msg=s.completed?'Зачёт · '+fmt(available()!.delta)+' мм':s.verified?'Остался вопрос по результату':done===count?'Сравните размах с допуском':'Сечения '+done+' из '+count
  ctx.progress(pct,msg)
 }
 const profileKeys=[['e','eccentricity'],['rise','rise'],['limit','limit']] as const
 function parameterValues(){
  for(const [id,key] of profileKeys){
   input(id).value=String(s.params[key])
   set(id+'Value',fmt(s.params[key])+' мм')
   input(id).setAttribute('aria-valuetext',fmt(s.params[key])+' мм')
  }
  set('t','Допуск '+fmt(s.params.limit)+' мм')
 }
 function camera(mode:Camera,instant=reduced()){
  s.camera=mode
  const diagram=mode==='diagram'
  for(const k of cameras)mark(k,mode===k)
  hide('screen',!diagram);node('viewport').style.visibility=diagram?'hidden':'visible'
  hide('loading',diagram||!!bench)
  if(diagram)node('screen').innerHTML=sectionDiagram(s.params,s.x,s.deg)
  else bench?.focus(mode,instant)
 }
 function showReading(text:string){
  set('needle',text)
  set('local-value',text)
 }
 const transit=(at:number,lift:number)=>{
  bench?.update(s.params,at,s.deg,lift)
  showReading('—')
  set('position','Щуп отведён')
  if(s.camera==='diagram')node('screen').innerHTML='<div class="ro-crossing">Перемещение щупа</div>'
 }
 function drawing(){
  const current=read(s.params,s.x,s.deg)
  showReading(fmt(current))
  set('angle',s.deg+'°')
  set('position','Сечение '+place(s.x)+' мм')
  input('turn').value=String(s.deg)
  input('turn').setAttribute('aria-valuetext',s.deg+' градусов, отсчёт '+fmt(current)+' мм')
  if(s.camera==='diagram')node('screen').innerHTML=sectionDiagram(s.params,s.x,s.deg)
  else bench?.update(s.params,s.x,s.deg)
  node('cursor').innerHTML=chartCursor(s.x,s.deg,current)
 }
 function curves(){
  let lines=''
  for(const x of stations){
   if(!total&&s.x!==x)continue
   const points=measured[x]
   if(points)lines+=tracePath(points,x)
   else if(s.x===x&&s.pending!==null)lines+=tracePath(trace(s.params,x).slice(0,s.pending+1),x)
  }
  node('curves').innerHTML=lines
  node('legend').innerHTML=legend(total,s.x,measured,s.pending!==null,total||!study||s.verified)
 }
 function feedback(message:string,good=false){
  node('feedback').className=message?(good?'ro-success':'ro-retry'):''
  set('feedback',message)
 }
 function compare(){
  const ring=reference(s.params,false,s.x)
  const all=reference(s.params,true,s.x)
  const limit=s.params.limit
  const row=(name:string,value:number)=>'<div><span>'+name+'</span><b>'+fmt(value)+' мм '+(value<=limit?'≤':'&gt;')+' '+fmt(limit)+'</b></div>'
  node('compare').innerHTML=row('В сечении',ring.delta)+row('Весь участок',all.delta)+
   '<p>В этой модели смещение центра '+fmt(s.params.eccentricity)+' мм. Размах в сечении равен 2 × '+fmt(s.params.eccentricity)+' мм. Разница радиусов на концах добавляет '+fmt(Math.abs(s.params.rise))+' мм к полному биению.</p>'
 }
 function verification(){
  const r=available()
  const can=!!r&&busy===null&&s.pending===null
  input('answer').value=s.answer
  input('answer').disabled=!can||s.verified
  for(const [id,key] of [['pass','pass'],['fail','fail']] as const){
   button(id).disabled=!can||s.verified
   mark(id,s.decision===key)
  }
  button('grade').disabled=!can||s.verified
  hide('answerForm',!study||s.verified)
  hide('transfer',!study||!s.verified||s.completed)
  hide('finish',!can||(!s.completed&&study))
  hide('tip',study?s.verified:can)
  set('min',r?fmt(r.min):'—')
  set('max',r?fmt(r.max):'—')
  set('delta',r&&(!study||s.verified)?fmt(r.delta):'—')
  if(r&&can&&(s.verified||!study)){
   const scope=total?'По всему участку':'В выбранном сечении'
   feedback(scope+' '+fmt(r.max)+' − '+fmt(r.min)+' = '+fmt(r.delta)+' мм. '+(r.delta<=s.params.limit?'В допуске.':'Вне допуска.'),true)
   if(!study||s.completed)compare()
  }
 }
 function render(){
  const r=available()
  parameterValues()
  for(const [j,n] of stations.entries()){
   mark(ids[j],s.x===n)
   button(ids[j]).disabled=busy!==null
   set(ids[j],place(n)+' мм'+(measured[n]?' ✓':''))
  }
  for(const [id] of profileKeys)input(id).disabled=busy!==null
  for(const id of ['normal','straight','aligned'])button(id).disabled=busy!==null
  for(const id of cameras)button(id).disabled=busy==='move'||(id!=='diagram'&&fallback)
  input('turn').disabled=busy!==null||s.pending!==null
  button('measure').disabled=busy==='move'
  const done=total?s.recorded.length:Number(!!r)
  set('count',total?'Измерено '+done+' из 3':'Одно сечение')
  set('measure',busy==='turn'?'Приостановить':s.pending!==null?'Продолжить оборот':measured[s.x]?'Измерить заново':'Измерить за оборот')
  const more=stations.find(n=>!measured[n])
  const watch=matchMedia('(max-width:870px)').matches?'Идёт измерение. Следите за отсчётом под ползунком и за графиком.':'Идёт измерение. Следите за стрелкой и графиком.'
  const hint=busy==='move'?'Щуп отведён. Показания в движении не учитываются.':
   busy==='turn'?watch:
   s.pending!==null?'Оборот не завершён. Продолжите измерение или выберите другой срез.':
   r?(study?(s.completed?'Опыт завершён. Сравните оба правила.':s.verified?'Ответьте на вопрос под расчётом.':'Введите размах в миллиметрах и выберите вывод.'):'Измените только один параметр и повторите опыт.'):
   total&&measured[s.x]&&more!==undefined?'Выберите сечение '+place(more)+' мм и выполните ещё один оборот. Ноль остаётся общим.':intro.action
  set('action',hint)
  drawing()
  curves()
  verification()
 }
 function clearAnswer(){
  s.answer='';s.decision='';s.verified=false;s.completed=false
  set('hint','');feedback('')
 }
 function reset(){
  cancelAnimationFrame(raf)
  busy=null;s.deg=0;s.pending=null;s.recorded=[];measured={}
  clearAnswer();render();save();logProgress()
 }
 function modify(change:Partial<Exercise>){
  if(busy)return
  const {eccentricity,rise}=s.params
  Object.assign(s.params,change)
  if(eccentricity===s.params.eccentricity&&rise===s.params.rise){
   render();save()
  }else reset()
 }
 function chooseStation(target:Station){
  if(busy||target===s.x)return
  const trigger=button(ids[stations.indexOf(target)])
  const focused=document.activeElement===trigger
  const from=s.x
  s.pending=null
  if(!total||!available())clearAnswer()
  busy='move';render();save()
  const start=performance.now()
  function tick(now:number){
   if(disposed)return
   const t=reduced()?1:Math.min(1,(now-start)/960)
   if(t<1){
    transit(from+(target-from)*ease((t-.21)/.58),ease(t/.21)*ease((1-t)/.21))
    raf=requestAnimationFrame(tick)
   }else{
    s.x=target;busy=null;render();save();logProgress()
    if(focused&&document.activeElement===document.body)trigger.focus()
   }
  }
  tick(start)
 }
 function measure(){
  if(busy==='move')return
  if(busy==='turn'){
   cancelAnimationFrame(raf);busy=null;render();save();return
  }
  const from=s.pending??0
  if(s.pending===null){
   clearAnswer();s.recorded=s.recorded.filter(n=>n!==s.x)
   delete measured[s.x]
  }
  const samples=trace(s.params,s.x)
  busy='turn';s.deg=from;s.pending=from;render();save();logProgress()
  const start=performance.now()
  let savedAt=from
  function tick(now:number){
   if(disposed)return
   const angle=reduced()?360:Math.min(360,from+Math.floor(Math.max(now-start,0)*360/2600))
   s.deg=angle
   if(angle===360){
    s.pending=null;busy=null
    measured[s.x]=samples;s.recorded.push(s.x)
    const round=range(samples)
    render();save();logProgress()
    log('Оборот '+place(s.x)+' мм','Минимум '+fmt(round.min)+' мм, максимум '+fmt(round.max)+' мм.','info')
    return
   }
   s.pending=angle;drawing()
   curves()
   if(angle-savedAt>=30){savedAt=angle;save()}
   raf=requestAnimationFrame(tick)
  }
  tick(start)
 }
 function grade(){
  const r=available()
  if(!r||busy||s.pending!==null||s.verified)return
  const given=parseAnswer(s.answer)
  if(accept(s.answer,s.decision,r.delta,s.params.limit)){
   s.verified=true
   render();save();logProgress()
   log('Сравнение с допуском',fmt(r.max)+' − '+fmt(r.min)+' = '+fmt(r.delta)+' мм. '+(r.delta<=s.params.limit?'В допуске.':'Вне допуска.'),'pass')
   moveTo('transfer1');return
  }
  const close=(n:number)=>Math.abs(n-given)<1e-6
  let hint='Из '+fmt(r.max)+' вычтите '+fmt(r.min)+' мм. Можно ввести число с запятой или точкой.'
  if(!Number.isFinite(given))hint='Введите неотрицательное число в мм, например 0,045.'
  else if(close(r.delta))hint=s.decision?'Размах верен. При равенстве допуску граница входит в зону. Сравните с '+fmt(s.params.limit)+' мм.':'Размах верен. Теперь выберите вывод.'
  else if(total&&close(2*s.params.eccentricity))hint='Это размах одного сечения. Возьмите наивысшую точку верхней кривой и самую низкую точку нижней.'
  else if(close(r.delta/2))hint='Получилась половина размаха. Разность показаний уже даёт биение, делить её не нужно.'
  else if(close(r.delta*2))hint='Удвоение здесь лишнее. Размах уже равен искомому биению.'
  else if(close(r.max))hint='Самый большой отсчёт включает начальное смещение индикатора. Вычтите самый маленький отсчёт.'
  feedback(hint);save()
  log('Проверка ответа',(s.answer.trim().slice(0,20)||'Пустой ответ')+' мм. '+hint,'retry')
  if(!close(r.delta))input('answer').select()
  else moveTo('pass')
 }
 function transfer(n:number){
  if(!s.verified||s.completed)return
  const ok=n===intro.right
  log('Проверка понимания',intro.choices[n-1]+'. '+(ok?intro.closing:intro.retry),ok?'pass':'retry')
  if(!ok){set('hint',intro.retry);return}
  s.completed=true;render();save();logProgress()
  moveTo('next')
 }
 let fallback=false
 for(const [j,x] of stations.entries())click(ids[j],()=>chooseStation(x))
 for(const mode of cameras)click(mode,()=>{camera(mode);drawing();save()})
 input('turn').oninput=()=>{s.deg=Number(input('turn').value);drawing();save()}
 click('measure',measure)
 click('reset',()=>{reset();log('Сброс','Отсчёты удалены. Параметры оправки сохранены.','info')})
 for(const [id,key] of profileKeys)input(id).oninput=()=>modify({[key]:Number(input(id).value)})
 click('normal',()=>modify(defaults))
 click('straight',()=>modify({...defaults,rise:0}))
 click('aligned',()=>modify({...defaults,eccentricity:0}))
 input('answer').oninput=()=>{s.answer=input('answer').value;save()}
 for(const id of ['pass','fail'] as Decision[])click(id,()=>{
  s.decision=id;mark('pass',id==='pass');mark('fail',id==='fail');save()
 })
 node('answerForm').onsubmit=e=>{e.preventDefault();grade()}
 click('transfer1',()=>transfer(1));click('transfer2',()=>transfer(2))
 click('next',()=>ctx.navigate(total?'runout':'total',ctx.mode))
 const onHide=()=>{if(document.hidden){if(busy==='turn')measure();else save()}}
 document.addEventListener('visibilitychange',onHide)
 window.addEventListener('pagehide',save)
 function dispose(){
  if(disposed)return
  cancelAnimationFrame(raf)
  document.removeEventListener('visibilitychange',onHide)
  window.removeEventListener('pagehide',save)
  bench?.dispose()
  disposed=true
  panel.remove()
 }
 ctx.signal.addEventListener('abort',dispose,{once:true})
 camera(s.camera,true);render();logProgress()
 createBench(node('viewport')).then(model=>{
  if(disposed){model.dispose();return}
  bench=model;camera(s.camera,true);drawing()
 }).catch(()=>{
  if(disposed)return
  fallback=true;camera('diagram');render()
  set('position','Схема · 3D недоступно')
 })
 return dispose
}
