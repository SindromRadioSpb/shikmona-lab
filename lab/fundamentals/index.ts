import type {Mount} from '../core'
import {choices,controls,mm,ids,calculate,axes,stages,valid,accepts,type Inputs,type Task} from './model'
import {lessons,readings,solve} from './lessons'
import {plot} from './plot'
import {sketch} from './sketch'
import {buildStage} from './stage'
import './style.css'

type Data={framing?:'stand'|'measure'|'feature',v:Inputs,preset:number,step:number,first:boolean,answer:string,verdict:string,solved:boolean,good:boolean,diagram:boolean,sketch:boolean}
const esc=(s:string)=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const msg=(s:string,kind='')=>s?'<p class="fu-note '+kind+'" role="status">'+esc(s)+'</p>':''
const button=(id:string,label:string,attrs='')=>'<button type="button" data-fu="'+id+'" '+attrs+'>'+esc(label)+'</button>'

export const mount:Mount=(root,ctx)=>{
 const k=ctx.id as Task
 if(!ids.includes(k))throw Error('Unknown controls')
 const free=ctx.mode==='explore',datum=k==='datums',config=lessons[k],N=config.actions.length
 function fresh(i=0):Data{
  return {v:{...choices[k][i]},preset:i,step:free?(datum?i:N):0,first:free,answer:'',verdict:'',solved:false,good:false,diagram:false,sketch:k==='intro'}
 }
 const validAnswer=(s:Data)=>{
  const a=calculate(k,s.v)
  return accepts(k,s.answer,a.answer)&&(datum||s.verdict===(a.ok?'pass':'fail'))
 }
 function recover(raw:unknown){
  const a=raw as Data|null
  if(!a||!Number.isInteger(a.step)||a.step<0||a.step>N||!Number.isInteger(a.preset)||a.preset< -1||a.preset>=choices[k].length||
   typeof a.verdict!=='string'||typeof a.answer!=='string'||a.answer.length>18||!valid(k,a.v))return fresh()
  if(!free&&(['x','y','d'] as const).some(i=>a.v[i]!==choices[k][0][i]))return fresh()
  const first=free||a.first===true
  const solved=first&&!free&&a.step===N&&a.solved===true&&validAnswer(a)
  return {...a,first,solved,good:solved&&a.good===true,step:first?a.step:0,diagram:a.diagram===true,sketch:a.sketch===true}
 }
 let s=recover(ctx.saved)
 if(ctx.enteredFromCatalog){s.sketch=k==='intro';s.diagram=false;s.framing='stand'}
 let hint='',style='',motion='',busy=false
 let scene:ReturnType<typeof buildStage>|undefined
 root.innerHTML=`<article class="fu">
 <header class="fu-head"><div><div class="fu-over">${config.subtitle}</div><h1>${config.title}</h1></div>
 <div class="fu-frame" aria-label="${datum?'Порядок баз':'Условие на чертеже'}">${config.frame.map(c=>'<span>'+c+'</span>').join('')}</div></header>
 <div class="fu-grid">
  <section class="fu-equip">
   <div class="fu-screen"><div class="fu-canvas"></div><div class="fu-diagram" hidden></div>
   <div class="fu-views">${button('model','Стенд')}${button('measure','К измерению')}${button('feature',({intro:'Контакт',datums:'Опора',concentricity:'Кромка',shaftMMC:'Посадка',lmc:'Стенка'})[k])}${button('draw','Эскиз')}${button('plot','Схема')}${button('home','Сброс вида')}</div>
   <div class="fu-caption"></div></div>
   <div class="fu-under"></div>
   <section class="fu-live"></section>
  </section>
  <section class="fu-study">
   <p class="fu-goal">${config.goal}</p>
   <div class="fu-step"></div>
   <details class="fu-limits"><summary>Условия опыта и ограничения</summary><p>${config.scope}</p></details>
  </section>
 </div></article>`
 const get=(name:string)=>root.querySelector<HTMLElement>('.fu-'+name)!
 const btn=(key:string)=>root.querySelector<HTMLButtonElement>('[data-fu="'+key+'"]')!
 const move=(key:string)=>{const node=btn(key);if(node){node.focus({preventScroll:true});node.scrollIntoView({block:'nearest'})}}
 try{scene=buildStage(get('canvas'),k,ctx.reducedMotion)}catch(err){console.warn("3D unavailable",err);get("canvas").replaceChildren();btn('model').hidden=btn('home').hidden=true}
 const save=()=>ctx.save(structuredClone(s))
 const log=(step:string,detail:string,ok?:boolean)=>ctx.log({step,detail,outcome:ok===undefined?'info':ok?'pass':'retry'})
 function change(){
  save()
  const score=s.good?100:s.solved?85:s.first?20+Math.floor(40*s.step/N):0
  const r=calculate(k,s.v)
  const result=datum?'После A и B остаётся один сдвиг вдоль X.':mm(r.answer,k==='lmc'?4:3)+' мм · '+(r.ok?'в допуске':'вне допуска')
  ctx.progress(score,s.good?result:s.solved?'Объясните результат':!s.first?'Предскажите результат':s.step<N?'Выполнено действий '+s.step+' из '+N:'Проверьте расчёт')
 }
 const explain=(value:string,good:boolean)=>{hint=value;style=good?'ok':'warn'}
 function showModel(newGeometry=false){
  const scheme=s.diagram||s.sketch||!scene
  get('canvas').style.visibility=scheme?'hidden':'visible'
  get('diagram').hidden=!scheme
  btn('home').hidden=scheme
  for(const [key,v] of [['model','stand'],['measure','measure'],['feature','feature']]){
   btn(key).hidden=!scene
   btn(key).setAttribute('aria-pressed',String(!scheme&&(s.framing??'stand')===v))
  }
  btn('draw').setAttribute('aria-pressed',String(s.sketch))
  btn('plot').setAttribute('aria-pressed',String(!s.sketch&&scheme))
  get('caption').innerText=s.sketch?'Учебный эскиз · размеры в мм · без масштаба':scheme?'Схема · размеры в миллиметрах':datum?'Вращайте вид мышью · цветом выделены активные опоры':'Геометрия в масштабе · для малых отклонений откройте схему'
  if(newGeometry)scene?.update(s.v,s.step)
  if(scheme)get('diagram').innerHTML=s.sketch?sketch(k):plot(k,s.v,s.step)
 }
 function controlsPanel(){
  if(!free){get('live').hidden=true;return}
  const choicesHTML=choices[k].map((o,i)=>'<option value="'+i+'" '+(s.preset===i?'selected':'')+'>'+o.name+'</option>').join('')
  get('live').innerHTML='<label class="fu-select">Пример<select aria-label="Выберите пример">'+choicesHTML+(datum?'':'<option value="-1" '+(s.preset===-1?'selected':'')+'>Свои значения</option>')+'</select></label>'+
   controls[k].map(([axis,caption,min,max,step])=>'<label class="fu-slider"><span>'+caption+'<output>'+mm(s.v[axis])+' мм</output></span><input type="range" min="'+min+'" max="'+max+'" step="'+step+'" data-axis="'+axis+'" value="'+s.v[axis]+'"></label>').join('')
 }
 const rows=()=>readings(k,s.v).map(([label,value],i)=>'<div><small>'+label+'</small><b>'+(i<s.step?value:'—')+'</b></div>').join('')
 function panel(){
  get('under').innerHTML='<div class="fu-values">'+rows()+'</div>'+
   (datum?'<section class="fu-test"><b>Проверьте, какие движения остались</b><div>'+axes.map((name,i)=>button('motion'+i,name)).join('')+'</div><p role="status">'+(motion||'Выберите сдвиг или поворот. Оси поворота пересекаются в центре нижней грани.')+'</p></section>':'<p class="fu-units">Отсчёты указаны в мм. Один микрометр равен 0,001 мм.</p>')
  let html=''
  const quiz=(before:boolean)=>{
   const q=before?config.first:config.final
   return '<h2>'+q[0]+'</h2><div class="fu-choices">'+[0,1].map(i=>button((before?'plan':'test')+i,String(q[1+i]))).join('')+'</div>'
  }
  if(!s.first)html=quiz(true)+msg(hint,style)
  else{
   if(!free&&!s.solved){
    html+='<h2>'+(datum?'Установите деталь по порядку A, B, C':'Снимите показания')+'</h2><div class="fu-choices">'
    const order=datum?[2,0,1]:config.actions.map((_,i)=>i)
    for(const i of order)html+=button('do'+i,(i<s.step?'✓ ':'')+config.actions[i],(i<s.step||!datum&&i>s.step?'disabled ':'')+(s.step===i&&!datum?'class="fu-primary"':''))
    html+='</div>'
   }
   if(datum)html+='<p class="fu-context">'+stages[s.step].caption+'</p>'
   if(free&&datum&&s.step>0)html+='<p>Осталось свободных движений <b>'+String(6-stages[s.step].locks.length)+'</b></p>'
   if(s.step===N||free){
    if(s.solved||free){
     if(!datum||s.step===N)html+='<section class="fu-maths"><h2>Разбор</h2>'+solve(k,s.v)+'</section>'
     if(s.good)html+=msg('Урок пройден. '+config.final[4],'ok')+button('repeat','Пройти ещё раз')
     else if(!free)html+=quiz(false)+msg(hint,style)
    }else{
     const check=datum?'':'<select aria-label="Решение" required><option value="">Ваш вывод</option><option value="pass">В допуске</option><option value="fail">Вне допуска</option></select>'
     html+='<form class="fu-answer"><label>'+config.ask+'<input name="answer" inputmode="decimal" autocomplete="off" maxlength="18" value="'+esc(s.answer)+'" required></label>'+check+'<button class="fu-primary" data-fu="grade">Проверить</button></form>'
     if(k==='intro')html+='<p>В выводе учтите и толщину, и форму.</p>'
     html+='<details><summary>Как посчитать?</summary><p>'+({intro:'Вычтите толщину у края из средней толщины и возьмите модуль разности.',datums:'Начните с трёх сдвигов и трёх поворотов. Сколько из них исключают A и B по очереди?',concentricity:'Сложите крайние координаты по каждой оси и разделите на два. Диаметр зоны равен удвоенному расстоянию от A до найденного центра.',shaftMMC:'Диаметр кольца равен сумме максимального диаметра пальца и исходного допуска. Вычтите измеренный диаметр пальца. Сравните полученный запас с удвоенным расстоянием центра от номинала.',lmc:'Вычтите из 6,000 мм сдвиг центра и радиус отверстия. Проверьте размер и условие D + 2|ΔX| ≤ 10,200 мм.'})[k]+'</p></details>'+msg(hint,style)
    }
   }else html+=msg(hint,style)
  }
  get('step').innerHTML=html
  const verdict=root.querySelector<HTMLSelectElement>('.fu-answer select')
  if(verdict)verdict.value=s.verdict
 }
 const refresh=()=>{showModel(true);panel();change()}
 root.oninput=e=>{
  const el=e.target as HTMLInputElement
  if(el.name==='answer'){s.answer=el.value;save();return}
  const axis=el.dataset.axis as keyof Inputs|undefined
  if(!axis||!free)return
  s.v[axis]=Number(el.value)
  s.preset=-1
  root.querySelector<HTMLSelectElement>('.fu-select select')!.value='-1'
  el.closest('label')!.querySelector('output')!.textContent=mm(s.v[axis])+' мм'
  refresh()
 }
 root.onchange=e=>{
  const el=e.target as HTMLSelectElement
  if(el.closest('.fu-answer')&&el.tagName==='SELECT'){s.verdict=el.value;save()}
  if(free&&el.closest('.fu-select')){
   const i=Number(el.value)
   if(i<0){s.preset=-1;save();return}
   s={...fresh(i),diagram:s.diagram,sketch:s.sketch};motion='';controlsPanel();refresh()
   root.querySelector<HTMLSelectElement>('.fu-select select')?.focus({preventScroll:true})
  }
 }
 root.onsubmit=e=>{
  e.preventDefault()
  if(free||s.step!==N||s.solved)return
  const ok=validAnswer(s),a=calculate(k,s.v)
  const message=ok?'Верно. Проверьте ход решения.':!accepts(k,s.answer,a.answer)?
    ({intro:'Что показывает разность высот в середине и у края?',datums:'Упор C пока не учитываем. Сколько движений уже исключили A и B?',concentricity:'Рамка задаёт диаметр. Удвойте расстояние до центра.',shaftMMC:'Нужен доступный диаметр зоны, а не измеренное смещение. Вычтите диаметр пальца из диаметра кольца.',lmc:'До правого края от центра детали 6 мм. Вычтите смещение и половину диаметра.'})[k]:'Число верно. Ещё раз сравните с допуском и проверьте размер.'
  log('Расчёт',config.ask+' '+s.answer+' '+(s.verdict==='pass'?'В допуске':s.verdict==='fail'?'Вне допуска':'')+' · '+message,ok)
  s.solved=ok
  explain(message,ok);panel();change()
  if(ok)move('test0')
  else root.querySelector<HTMLInputElement>('.fu-answer input')?.focus()
 }
 root.onclick=e=>{
  const key=(e.target as HTMLElement).closest('button')?.dataset.fu
  if(!key||key==='grade'||busy)return
  if(key==='home'){scene?.reset();return}
  if(key==='model'||key==='measure'||key==='feature'){
   s.framing=key==='model'?'stand':key;s.diagram=false;s.sketch=false
   scene?.frame(s.framing);showModel();save();return
  }
  if(key==='plot'||key==='draw'){s.diagram=key==='plot';s.sketch=key==='draw';showModel();save();return}
  if(key==='repeat'){s=fresh();motion='';hint='';refresh();move('plan0');return}
  const n=Number(key.at(-1))
  if(key.startsWith('motion')){
   const locked=stages[s.step].locks.includes(n)
   motion=axes[n]+(locked?' исключён опорами.':' возможен.')
   if(!locked)scene?.tryMotion(s.step,n)
   get('test').querySelector('p')!.innerText=motion
   return
  }
  if(key.startsWith('plan')||key.startsWith('test')){
   const before=key.startsWith('plan')
   const q=before?config.first:config.final
   const ok=n===q[3]
   log(before?'Прогноз':'Объяснение',q[0]+' '+q[1+n]+' · '+q[4],ok)
   if(before)s.first=ok;else s.good=ok
   explain(q[4],ok);panel();change()
   if(ok)move(before?'do0':'repeat')
   else btn(key).focus({preventScroll:true})
   return
  }
  if(key.startsWith('do')){
   if(s.step!==n){
    explain('Сначала '+config.actions[s.step]+'. '+stages[s.step].caption,false)
    log('Порядок баз',config.actions[n]+' · '+hint,false)
    panel();move('do'+s.step);return
   }
   const finish=()=>{
    if(ctx.signal.aborted)return
    busy=false
    s.step++;motion='';hint=''
    const r=readings(k,s.v)[n]
    log(config.actions[n],r[0]+' · '+r[1]+(datum?'':' мм'))
    refresh()
    if(s.step<N)move('do'+s.step)
    else root.querySelector<HTMLInputElement>('.fu-answer input')?.focus()
   }
   busy=true
   if(scene&&!s.diagram&&!s.sketch){
    btn(key).disabled=true
    scene.sequence(s.v,s.step,finish)
   }else finish()
  }
 }
 controlsPanel();refresh();scene?.frame(s.framing??'stand')
 return ()=>{root.oninput=root.onchange=root.onclick=root.onsubmit=null;scene?.dispose()}
}
