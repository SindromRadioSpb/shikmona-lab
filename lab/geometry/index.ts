import type {Mount} from '../core'
import {buildBench} from './bench'
import {lessons,calculations} from './lessons'
import {section,deviations} from './plot'
import {ids,isOriented,isProfile,model,complete,validConfig,presets,mm,accepts,type Config,type Id,type P,type Touch} from './model'
import './geometry.css'

interface State {
 version:1
 c:Config
 chosen:boolean
 selected:number
 mask:number
 graded:boolean
 passed:boolean
 answer:string
 decision:string
 diagram:boolean
 wide?:boolean
 macro?:boolean
}
function initial(id:Id,explore:boolean,c=presets(id)[0].config):State{
 return {version:1,c,chosen:explore,selected:0,mask:explore?model(id,c).mask:0,graded:false,passed:false,answer:'',decision:'',wide:true,diagram:false}
}
function restore(id:Id,explore:boolean,obj:unknown):State{
 const blank=initial(id,explore)
 if(!obj||typeof obj!=='object')return blank
 const t=obj as State
 if(t.version!==1||!validConfig(t.c))return blank
 const c=explore?{shift:t.c.shift,slope:t.c.slope,bow:t.c.bow}:blank.c
 const m=model(id,c)
 if(!Number.isInteger(t.mask)||t.mask<0||t.mask>m.mask||!Number.isInteger(t.selected)||t.selected<0||t.selected>=m.contacts.length)return blank
 const chosen=explore||t.chosen===true
 const answer=typeof t.answer==='string'?t.answer.slice(0,14):''
 const decision=t.decision==='pass'||t.decision==='fail'?t.decision:''
 const graded=!explore&&chosen&&complete(m,t.mask)&&t.graded===true&&accepts(answer,m.width)&&decision===(m.pass?'pass':'fail')
 return {...blank,c,chosen,selected:t.selected,mask:chosen?t.mask:0,graded,passed:graded&&t.passed===true,answer,decision,diagram:t.diagram===true,wide:t.wide===true,macro:t.macro===true&&!t.diagram}
}
const offset=(t:Touch,d:number):P=>[t.point[0]+t.normal[0]*d,t.point[1],t.point[2]+t.normal[2]*d]
const above=(t:Touch):P=>[offset(t,3)[0],t.point[1],48]
const lerp=(p:P,q:P,t:number):P=>{
 const f=Math.max(0,Math.min(1,t)),a=f*f*(3-2*f)
 return [p[0]+(q[0]-p[0])*a,p[1]+(q[1]-p[1])*a,p[2]+(q[2]-p[2])*a]
}
const button=(name:string,title:string,css='')=>'<button type="button" data-gm="'+name+'" class="'+css+'">'+title+'</button>'
function question(id:Id,final:boolean){
 const [q,right,wrong]=lessons[id][final?'final':'initial']
 const a=button(final?'finish':'choose',right),b=button(final?'repeat':'retry',wrong)
 return '<h2>'+q+'</h2><div class="gm-choice">'+((ids.indexOf(id)%2===0)!==final?a+b:b+a)+'</div>'
}
const source=(link:string,title:string)=>'<a href="'+link+'" target="_blank" rel="noopener noreferrer">'+title+' ↗</a>'
function reference(id:Id){
 return isProfile(id)?source('https://www.iso.org/standard/63218.html','ISO 1660 · профили'):id==='symmetry'?
 source('https://www.keyence.com/ss/products/measure-sys/gd-and-t/location-tolerance/symmetry.jsp','KEYENCE · симметричность'):
 source('https://www.keyence.com/ss/products/measure-sys/gd-and-t/type/orientation-tolerance.jsp','KEYENCE · ориентация')
}
const settings=(id:Id)=>{
 const names:[keyof Config,string][]=[
  ['shift',id==='symmetry'?'Смещение паза':isProfile(id)?'Изменение радиуса':'Общий сдвиг'],
  ['slope',id==='symmetry'?'Увод к торцу':isProfile(id)?'Разница по дуге / 2':'Перепад крайних точек / 2'],
  ['bow',id==='symmetry'?'Изменение полуширины':isProfile(id)?'Перепад по глубине / 2':'Выступ в центре']
 ]
 return '<label>Вариант детали<select class="gm-preset">'+presets(id).map((p,i)=>'<option value="'+i+'">'+p.title+'</option>').join('')+'<option value="custom">Свои параметры</option></select></label>'+
 names.map(([key,name])=>'<label><span>'+name+'<output data-output="'+key+'"></output></span><input type="range" min="-60" max="60" step="5" data-slider="'+key+'" aria-label="'+name+'"/></label>').join('')+
 '<small>При изменении ползунка КИМ сразу пересчитывает все отсчёты. '+(id==='profileLine'?'Перепад по глубине меняет соседние сечения. Средний срез сохраняется.':'Положительный перепад означает рост к последней точке.')+'</small>'
}
export const mount:Mount=(root,ctx)=>{
 const id=ctx.id as Id
 if(!ids.includes(id))throw Error('Неизвестная деталь')
 const lesson=lessons[id],explore=ctx.mode==='explore'
 let s=restore(id,explore,ctx.saved),m=model(id,s.c)
 if(ctx.enteredFromCatalog){s.wide=true;s.diagram=false;s.macro=false}
 let disposed=false,busy=false,raf=0,tip=offset(m.contacts[s.selected],s.mask&(1<<s.selected)?1:3)
 const css='gm-root'
 root.innerHTML='<div class="'+css+'"><header class="gm-heading"><div><small>Контактная КИМ · '+(isProfile(id)?'Гребень':id==='symmetry'?'Паз':'Упор')+'</small><h1>'+lesson.title+'</h1></div>'+
 '<div class="gm-chip" aria-label="Допуск 0,060 мм, базы '+lesson.datums.join(', ')+'"><svg width="28" height="24" viewBox="0 0 28 24" aria-hidden="true"><path d="'+lesson.symbol+'" fill="none" stroke="currentColor" stroke-width="2"/></svg><span>0,060</span>'+lesson.datums.map(a=>'<span>'+a+'</span>').join('')+'</div></header>'+
 '<div class="gm-layout"><div class="gm-left"><div class="gm-view"><div class="gm-stage"></div><div class="gm-cut"></div><div class="gm-switch">'+button('wide','Стенд')+button('home','К измерению')+button('macro','Контакт')+button('section','Разрез')+'</div><output class="gm-display" aria-live="off"></output><div class="gm-position"></div></div>'+
 '<div class="gm-chart"><div class="gm-between"><b>'+lesson.diagram+'</b><small>Отклонения увеличены</small></div><div class="gm-scroll"></div><div class="gm-legend"></div></div></div>'+
 '<div class="gm-right"><div class="gm-controls" '+(explore?'':'hidden')+'>'+(explore?settings(id):'')+'</div><div class="gm-steps"></div><div role="status" class="gm-feedback"></div>'+
 '<details class="gm-more"><summary>Чертёж и условия измерения</summary><p>'+lesson.detail+'</p><p>Координатно-измерительная машина (КИМ) касается детали шариком Ø2 мм. Показания приведены к поверхности. Допуск T = 0,060 мм относится к указанному участку. Размеры в миллиметрах, 0,001 мм = 1 мкм.</p>'+
 '<p>Здесь заранее известна форма между измерениями. Для реальной детали число точек и неопределённость измерений обосновывают отдельно.</p>'+reference(id)+'</details>'+
 '<div class="gm-bottom">'+button('reset',explore?'Сбросить':'Сначала')+button('mode',explore?'К заданию':'Изменить деталь')+'</div></div></div></div>'
 const el=<T extends HTMLElement=HTMLElement>(key:string)=>root.querySelector<T>('.gm-'+key)!
 const find=(key:string)=>root.querySelector<HTMLButtonElement>('[data-gm="'+key+'"]')
 const focus=(k:string)=>{const n=find(k);if(n){n.focus({preventScroll:true});n.scrollIntoView({block:'nearest'})}}
 const stage=el('stage')
 let bench:ReturnType<typeof buildBench>|undefined
 try{bench=buildBench(stage,id,s.c,m,i=>{
  if(!s.chosen){message('Сначала выберите, как проверять деталь.','info');return}
  find('p'+i)?.click()
 })}
 catch{stage.replaceChildren();el('switch').hidden=true}
 const note=el('feedback')
 function message(text:string,state:'info'|'pass'|'retry'='info',reveal=false){
  note.textContent=text;note.dataset.status=state
  if(reveal)note.scrollIntoView({block:'nearest'})
 }
 function count(){return m.contacts.filter((_,i)=>s.mask&(1<<i)).length}
 function save(){
  if(disposed)return
  ctx.save(s)
  if(explore)return
  const percent=s.passed?100:s.graded?90:s.chosen?10+Math.floor(65*count()/m.contacts.length):0
  const summary=s.passed?mm(m.width)+' мм · '+(m.pass?'в допуске':'вне допуска'):s.graded?'Объясните результат':complete(m,s.mask)?'Вычислите ширину':s.chosen?'Измерено '+count()+' из '+m.contacts.length:'Выберите способ контроля'
  ctx.progress(percent,summary)
 }
 function visual(){
  const diagram=s.diagram||!bench
  stage.style.visibility=diagram?'hidden':'visible'
  el('cut').hidden=!diagram
  if(diagram)el('cut').innerHTML=section(id,s.c,m,s.selected)
  bench?.update(s.c,m,s.selected,s.mask,tip)
  find('wide')?.setAttribute('aria-pressed',String(!diagram&&!!s.wide))
  find('home')?.setAttribute('aria-pressed',String(!diagram&&!s.macro&&!s.wide))
  find('macro')?.setAttribute('aria-pressed',String(!diagram&&s.macro===true))
  find('section')?.setAttribute('aria-pressed',String(diagram))
  const hit=m.contacts[s.selected]
  el('display').innerHTML='<small>'+hit.key+', мм</small><b>'+((s.mask&(1<<s.selected))?mm(hit.reading):'—')+'</b>'
  el('position').textContent='№ '+(s.selected+1)+' · '+hit.caption
  el('scroll').innerHTML=deviations(id,m,s.mask,s.selected)
  el('legend').innerHTML=(isOriented(id)&&!complete(m,s.mask)?'Положение зоны найдём после измерений.':'<span>Поле допуска 0,060 мм</span>')+'<span>× за границей</span>'
 }
 function controls(){
  if(!explore)return
  const preset=presets(id).findIndex(({config:c})=>c.shift===s.c.shift&&c.slope===s.c.slope&&c.bow===s.c.bow)
  el<HTMLSelectElement>('preset').value=preset===-1?'custom':String(preset)
  root.querySelectorAll<HTMLInputElement>('[data-slider]').forEach(input=>{
   const key=input.dataset.slider as keyof Config
   input.value=String(s.c[key])
   input.setAttribute('aria-valuetext',mm(s.c[key])+' мм')
   root.querySelector<HTMLOutputElement>('[data-output="'+key+'"]')!.value=mm(s.c[key])+' мм'
  })
 }
 function grid(){
  const items=m.contacts.map((hit,i)=>{
   const done=Boolean(s.mask&(1<<i))
   return '<button type="button" class="gm-point" data-gm="p'+i+'" data-done="'+done+'" aria-pressed="'+(i===s.selected)+'" aria-label="Точка '+(i+1)+', '+hit.caption+', '+hit.key+' '+(done?mm(hit.reading)+' мм':'без отсчёта')+'" '+(busy?'disabled':'')+'><span>'+(i+1)+'</span><b>'+(done?mm(hit.reading):'—')+'</b></button>'
  })
  let html='<div class="gm-between"><h2>'+('Измерения')+'</h2><b>'+count()+' из '+items.length+'</b></div><p>'+lesson.assignment+'</p>'
  const cols=id==='symmetry'?2:3
  const header=id==='symmetry'?'Слева и справа · X, мм':isProfile(id)?'Радиусы R, мм':id==='angularity'?'Отклонения d, мм':'Координаты X, мм'
  html+='<small>'+header+'</small>'
  for(let j=0;j<items.length;j+=cols){
   if(items.length>3)html+='<small class="gm-depth">Y = '+(5+15*j/cols)+' мм</small>'
   html+='<div class="gm-grid gm-cols'+cols+'">'+items.slice(j,j+cols).join('')+'</div>'
  }
  if(!complete(m,s.mask)||explore)html+='<button type="button" data-gm="scan" class="gm-go" '+(busy?'disabled':'')+'>'+(busy?'Измеряем…':complete(m,s.mask)?'Повторить обход':'Измерить все точки')+'</button>'
  return html
 }
 function summary(){
  const compare=mm(m.width)+(m.pass?' ≤ ':' &gt; ')+'0,060 мм'
  let html='<div class="gm-result '+(m.pass?'good':'bad')+'"><b>'+compare+'</b><span>'+(m.pass?'В допуске':'Вне допуска')+'</span></div>'
  if(isProfile(id)){
   const narrow=id==='profileLine'
   const second=model(narrow?'profileSurface':'profileLine',s.c)
   html+='<p>Для сравнения, '+(narrow?'по всей поверхности':'в центральном срезе')+' той же модели E = '+mm(second.width)+' мм. '+(second.pass?'Условие выполнено.':'Допуск превышен.')+'</p>'
  }
  if(!explore&&!s.passed)html+=question(id,true)
  if(s.passed)html+='<p class="gm-complete">Урок пройден. '+lesson.final[3]+'</p>'
  return html
 }
 function render(){
  if(disposed)return
  controls();visual()
  let html='<p class="gm-intro">'+lesson.intro+'</p>'
  if(!s.chosen){
   html+='<p>В рамке чертежа указан допуск T = 0,060 мм. '+(isOriented(id)?'Выясним, какое расстояние нужно сравнить с T.':'Половина ширины зоны равна 0,030 мм. Столько разрешено в каждую сторону.')+'</p>'+question(id,false)
  }else{
   html+=grid()
   if(complete(m,s.mask)&&!busy){
    const solved=explore||s.graded
    html+='<h2>Ширина слоя E</h2>'+calculations(id,m,s.selected,solved)
    if(solved)html+=summary()
    else html+='<form class="gm-answer"><label>Ширина E, мм<input type="text" inputmode="decimal" autocomplete="off" maxlength="14" placeholder="0,000"/></label><label>Ваш вывод<select><option value="">Выберите</option><option value="pass">В допуске</option><option value="fail">Вне допуска</option></select></label><small>Сравните E с 0,060 мм. Равенство допустимо. В числе используйте запятую или точку.</small><button type="submit" data-gm="grade" class="gm-go">Проверить</button></form>'
   }
  }
  el('steps').innerHTML=html
  const form=el<HTMLFormElement>('answer')
  if(!form)return
  const input=form.querySelector('input')!,decision=form.querySelector('select')!
  input.value=s.answer;decision.value=s.decision
  input.oninput=()=>{s.answer=input.value;ctx.save(s)}
  decision.onchange=()=>{s.decision=decision.value;ctx.save(s)}
  form.onsubmit=e=>{
   e.preventDefault()
   if(!complete(m,s.mask)||busy)return
   s.answer=input.value;s.decision=decision.value
   const valid=accepts(s.answer,m.width)
   const solved=valid&&s.decision===(m.pass?'pass':'fail')
   const tip=!s.answer.trim()?'Введите ширину слоя.':!valid?(isOriented(id)?'Вычтите наименьшее отклонение из наибольшего, сохраняя знаки.':'Найдите самое большое расстояние от середины зоны и умножьте на два.') :!s.decision?'Выберите вывод.':!solved?'Ещё раз сравните E с 0,060 мм.':'Верно. Осталось объяснить результат.'
   ctx.log({step:'Расчёт ширины',detail:tip,outcome:solved?'pass':'retry'})
   if(solved){s.graded=true;render();focus(ids.indexOf(id)%2===0?'repeat':'finish')}
   message(tip,solved?'pass':'retry',!solved);save()
  }
 }

 function sample(queue:number[]){
  if(!s.chosen||busy||!queue.length)return
  const multi=queue.length>1
  busy=true;message('')
  function next(){
   const old=m.contacts[s.selected],first=tip
   const i=queue.shift()!,hit=m.contacts[i]
   const steps=[first,offset(old,3),above(old),above(hit),offset(hit,3),offset(hit,1)]
   s.selected=i;render()
   const start=performance.now()
   function frame(now:number){
    if(disposed)return
    const elapsed=ctx.reducedMotion||s.diagram||!bench?1:Math.min(1,(now-start)/(multi?830:1130))
    const q=Math.max(0,elapsed*5),a=Math.min(4,Math.floor(q))
    tip=lerp(steps[a],steps[a+1],q-a)
    bench?.move(tip)
    if(elapsed<1){raf=requestAnimationFrame(frame);return}
    s.mask|=1<<i
    save()
    if(queue.length){next();return}
    busy=false;render()
    const report=m.contacts.flatMap((t,j)=>s.mask&(1<<j)?['№ '+(j+1)+' '+t.key+' = '+mm(t.reading)]:[]).join(', ')
    ctx.log({step:'КИМ · отсчёты в мм',detail:report,outcome:'info'})
    if(complete(m,s.mask)&&!explore){
     const field=root.querySelector<HTMLInputElement>('.gm-answer input')
     field?.focus({preventScroll:true})
     root.querySelector('.gm-work')?.scrollIntoView({block:'nearest'})
    }else find('p'+i)?.focus({preventScroll:true})
   }
   if(ctx.reducedMotion||s.diagram||!bench)frame(start)
   else raf=requestAnimationFrame(frame)
  }
  next()
 }
 function change(c:Config,reset=false){
  cancelAnimationFrame(raf);busy=false
  const index=s.selected,diagram=s.diagram,macro=s.macro,wide=s.wide
  s=initial(id,explore,c)
  if(!reset){s.selected=index;s.diagram=diagram;s.macro=macro;s.wide=wide}
  m=model(id,c);tip=offset(m.contacts[s.selected],s.mask?1:3)
  if(reset)bench?.setFocus(false,false,true)
  message('');render();save()
 }
 if(explore){
  el<HTMLSelectElement>('preset').onchange=e=>{
   const key=(e.target as HTMLSelectElement).value
   if(key!=='custom')change(presets(id)[Number(key)].config)
   else root.querySelector<HTMLInputElement>('[data-slider]')?.focus()
  }
  root.querySelectorAll<HTMLInputElement>('[data-slider]').forEach(input=>{
   input.oninput=()=>change({...s.c,[input.dataset.slider!]:Number(input.value)})
  })
 }
 function handler(e:Event){
  const target=(e.target as Element).closest<HTMLElement>('[data-gm]')
  if(!target||!root.contains(target))return
  const k=target.dataset.gm!
  if(k==='wide'||k==='home'||k==='section'||k==='macro'){
   s.diagram=k==='section';s.macro=k==='macro';s.wide=k==='wide'
   if(!s.diagram)bench?.setFocus(s.macro,!ctx.reducedMotion,!!s.wide)
   visual();save();return
  }
  if(k==='reset'){change(presets(id)[0].config,true);return}
  if(k==='mode'){ctx.navigate(id,explore?'study':'explore');return}
  if(busy)return
  if(k==='choose'||k==='retry'||k==='finish'||k==='repeat'){
   const final=k==='finish'||k==='repeat'
   const ok=k==='choose'||k==='finish'
   const text=lesson[final?'final':'initial'][3]
   if(final&&(!s.graded||!complete(m,s.mask)))return
   ctx.log({step:final?'Объяснение':'Подготовка',detail:text,outcome:ok?'pass':'retry'})
   if(ok){
    if(final)s.passed=true
    else s.chosen=true
    render();save()
    message(final?'Зачёт · '+mm(m.width)+' мм':'Выберите номер на детали или запустите обход.','pass')
    if(!final)focus('p0')
    else el('complete').scrollIntoView({block:'nearest'})
   }else message(text,'retry',true)
   return
  }
  if(k==='scan'){
   const all=complete(m,s.mask)
   if(all&&explore)s.mask=0
   sample(m.contacts.map((_,i)=>i).filter(i=>!(s.mask&(1<<i))))
   return
  }
  if(/^p[0-9]$/.test(k)){
   const i=Number(k[1])
   if(s.mask&(1<<i)){
    s.selected=i;tip=offset(m.contacts[i],1)
    render();save();find(k)?.focus({preventScroll:true})
   }else sample([i])
  }
 }
 function dispose(){
  if(disposed)return
  disposed=true;cancelAnimationFrame(raf)
  ctx.signal.removeEventListener('abort',dispose)
  root.removeEventListener('click',handler)
  bench?.dispose();root.replaceChildren()
 }
 root.addEventListener('click',handler)
 ctx.signal.addEventListener('abort',dispose,{once:true})
 render();save()
 if(s.macro||s.wide)bench?.setFocus(!!s.macro,false,!!s.wide)
 return dispose
}
