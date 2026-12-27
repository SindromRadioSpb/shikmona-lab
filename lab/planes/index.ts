import type {Mount} from '../core'
import {contact,evaluate,height,mm,points,path,required,scenarios,tolerance,zone,accepts,type Method,type Contact} from './model'
import {buildBench,type Angle,type Position} from './bench'
import './planes.css'

interface State {
 version:1; scenario:number; mask:number; selected:number; positioned:boolean
 fitted:boolean; solved:boolean; passed:boolean
 draft:string;decision:string
}
function initial(explore:boolean,index=0):State{
 return {version:1,scenario:index,mask:0,selected:0,positioned:explore,fitted:false,solved:false,passed:false,draft:'',decision:''}
}
function restored(saved:unknown,explore:boolean){
 const blank=initial(explore)
 if(!saved||typeof saved!=='object')return blank
 const s=saved as State
 if(s.version!==1||!Number.isInteger(s.scenario)||s.scenario<0||s.scenario>=(explore?scenarios.length:1))return blank
 const n=required(s.scenario)
 if(!Number.isInteger(s.mask)||s.mask<0||s.mask>=(1<<n)||!Number.isInteger(s.selected)||s.selected<0||s.selected>=n)return blank
 const fitted=s.fitted===true&&s.mask===(1<<n)-1
 const solved=fitted&&s.solved===true
 if(!explore&&s.positioned!==true)return blank
 const draft=typeof s.draft==='string'?s.draft.slice(0,15):''
 const decision=s.decision==='pass'||s.decision==='fail'?s.decision:''
 return {...blank,scenario:s.scenario,mask:s.mask,selected:s.selected,positioned:true,fitted,solved,passed:solved&&s.passed===true,draft,decision}
}
const coord=(n:number)=>(n>0?'+':'')+n
const labels=(n:number)=>n===9?'10 · между узлами':'Точка '+(n+1)
const poly=(id:number,y:number)=>[-40,-20,0,20,40].map(x=>({x,y,h:height(id,x,y)}))
const body=(a:string)=>'<div class="pl-note">'+a+'</div>'
const button=(id:string,label:string,css='',disabled=false)=>'<button type="button" class="'+css+'" data-pl="'+id+'" '+(disabled?'disabled':'')+'>'+label+'</button>'

function sketch(s:State,method:Method,y:number,mask=s.mask){
 const answer=s.fitted?evaluate(method,s.scenario,mask):null
 const p=poly(s.scenario,y)
 const X=(x:number)=>306+5.4*x
 const scope=answer?[answer.low(-40,y),answer.low(40,y),answer.high(-40,y),answer.high(40,y)]:[]
 const range=Math.max(66,...p.map(v=>Math.abs(v.h)),...scope.map(Math.abs))
 const Y=(h:number)=>106-h*66/range
 const bands=(f:(x:number,y:number)=>number)=>[X(-40)+','+Y(f(-40,y)),X(40)+','+Y(f(40,y))]
 const xz=(c:Contact)=>X(c.x)+','+Y(c.h)
 let lines=''
 if(answer){
  const bottom=bands(answer.low),top=bands(answer.high)
  lines+='<polygon points="'+[...bottom,...top.slice().reverse()].join(' ')+'" fill="#9478dc3a" stroke="none"/>'
  for(const v of [top,bottom])lines+='<polyline points="'+v.join(' ')+'" stroke="#734da6" stroke-width="2.6" stroke-dasharray="7 4"/>'
 }
 const ids=points.map((p,i)=>p.y===y&&i<required(s.scenario)?i:-1).filter(n=>n>=0)
 return `<svg viewBox="0 0 626 218" class="pl-plot" role="img" aria-label="Сечение по X при Y = ${y} мм. Неровности показаны с увеличением.">
  <path d="M90 187V42H522V187" fill="none" stroke="#dae4e5" stroke-dasharray="4 5"/>
  <path d="M63 106H546" stroke="#8ba0a9" stroke-dasharray="5 4"/>
  <path d="M90 187L${p.map(xz).join('L')}L522 187Z" fill="#dae4ed" opacity=".65"/>
  ${lines}
  <polyline points="${p.map(xz).join(' ')}" stroke="#31577c" fill="none" stroke-width="2.6"/>
  <path d="M60 187H551" stroke="#243c50" stroke-width="3"/>
  <text x="33" y="192" text-anchor="middle">${method==='flatness'?'Стол':'A'}</text>
  <text x="12" y="23">ΔZ, мм</text>
  <text x="44" y="111" text-anchor="middle">0</text>
  ${ids.map(n=>{
   const v=contact(s.scenario,n),u=X(v.x),pos=Y(v.h)
   const anchor=v.x===-40?'end':v.x===40?'start':'middle'
   const tx=v.x===-40?u-10:v.x===40?u+10:u
   const ty=Math.abs(v.x)===40&&Math.abs(pos-106)>20?pos+5:pos<72?pos+26:pos-14
   return '<circle cx="'+u+'" cy="'+pos+'" r="5.3" fill="'+(mask&(1<<n)?'#b74f12':'white')+'" stroke="#31577c"/>'+
   (n===s.selected?'<circle cx="'+u+'" cy="'+pos+'" r="9" fill="none" stroke="#c44411" stroke-width="2"/>':'')+
   '<text x="'+tx+'" y="'+ty+'" text-anchor="'+anchor+'">'+(mask&(1<<n)?mm(v.h):'№ '+(n+1))+'</text>'
  }).join('')}
  ${[-40,0,40].map(x=>'<text x="'+X(x)+'" y="211" text-anchor="middle">'+coord(x)+'</text>').join('')}
  <text x="562" y="210">X, мм</text>
 </svg>`
}
function fallback(index:number,selected:number,mask:number){
 return `<svg class="pl-fallback" viewBox="0 0 480 320" role="img" aria-label="Вид пластины сверху">
 <rect x="25" y="21" width="430" height="272" fill="#c3d3dd" stroke="#365970" rx="5"/>
 <path d="M68 70H412M68 157H412M68 244H412M68 70V244M240 70V244M412 70V244" fill="none" stroke="#456178" stroke-dasharray="5 5"/>
 ${points.slice(0,required(index)).map((pt,j)=>{
  const x=240+pt.x*4.3,y=157-pt.y*4.35
  return '<g data-mark="'+j+'" style="cursor:pointer"><circle cx="'+x+'" cy="'+y+'" r="16" fill="'+(j===selected?'#bf4b12':mask&(1<<j)?'#007459':'#214763')+'"/><text x="'+x+'" y="'+(y+5)+'" text-anchor="middle" fill="white">'+(j+1)+'</text></g>'
 }).join('')}
 </svg>`
}

export const mount:Mount=(root,ctx)=>{
 const flat=ctx.id==='flatness',method:Method=flat?'flatness':'parallelism'
 const title=flat?'Плоскостность':'Параллельность'
 const explore=ctx.mode==='explore'
 const other=flat?'parallelism':'flatness'
 const question=flat?'Как проверять форму без привязки к столу?':'Как проверить параллельность основанию?'
 const lesson=flat?
 'Представьте две стеклянные пластины по обе стороны верхней поверхности. Их можно наклонять вместе, сохраняя параллельность друг другу. Ищем самый узкий слой, в который попадут все точки.':
 'У этой детали нижняя грань задаёт базу A. Две границы можно сдвигать вверх и вниз, но обе должны оставаться параллельными A. Поэтому в результат входит и наклон верха.'
 let s=restored(ctx.saved,explore)
 const savedView=ctx.enteredFromCatalog?'full':(ctx.saved as {view?:string}|undefined)?.view
 let camera:Angle=savedView==='contact'||savedView==='part'?savedView:'full'
 function parked():Position{
  const p=contact(s.scenario,s.selected)
  const held=camera==='contact'&&!!(s.mask&(1<<s.selected))
  return {x:p.x,y:p.y,z:held?10+p.h/1000:19}
 }
 let tip=parked()
 const remember=()=>ctx.save({...s,view:camera})
 let hint='',animation=0,busy=false,disposed=false
 root.innerHTML=`<div class="pl-root">
 <div class="pl-top"><div><div class="pl-overline">Измерение поверхности · КИМ</div><h1>${title}</h1></div>
 <div class="pl-chip"><svg width="28" height="24" viewBox="0 0 28 24" aria-hidden="true"><path d="${flat?'M2 18L8 6H26L20 18Z':'M6 21L14 3 M14 21L22 3'}" stroke="currentColor" stroke-width="2" fill="none"/></svg><span>0,060</span>${flat?'':'<span>A</span>'}</div></div>
 <div class="pl-panes">
  <div class="pl-visual">
   <div class="pl-machine">
    <div class="pl-viewport"></div>
    <div class="pl-viewbar">${button('full','Стенд')}${button('part','К измерению')}${button('contact','Контакт')}</div>
    <output class="pl-display" aria-live="off"></output>
    <div class="pl-status"></div>
   </div>
   <div class="pl-section"><div class="pl-line"><b class="pl-cut"></b><small>Неровности увеличены</small></div>
    <div class="pl-diagram"></div><div class="pl-legend"></div>
   </div>
  </div>
  <div class="pl-tasks">
   <div class="pl-content"></div>
   <div class="pl-feedback" role="status"></div>
   <details class="pl-theory"><summary>Что именно измеряем?</summary><p>Координатно-измерительная машина (КИМ) опускает щуп на верх детали. Показания уже приведены к поверхности с учётом радиуса шарика. Результат в узле — высота минус 10 мм. Например, −0,050 означает высоту 9,950 мм.</p>
   <p>«Контакт» приближает щуп. После замера он задерживается на последней точке. Для повторного осмотра выберите измеренную точку в таблице. Перед переездом к новому измерению шарик поднимется.</p>
   <p>Стальная пластина 100 × 60 × 10 мм. Изучаем участок 80 × 40 мм без кромок. Начало X и Y — середина детали. Нижняя грань идеальна и совпадает с плоскостью стола. ${flat?'При контроле плоскостности стол задаёт отсчёт высот, но не ориентацию зоны.':'Для параллельности эта грань задаёт базу A.'}</p>
   <p>Здесь известна учебная поверхность из плоских участков. Экстремумы линейных отклонений находятся в их вершинах. Мы проверяем эти вершины. В реальной детали между любыми точками возможны невидимые дефекты. Измерительная неопределённость не моделируется.</p></details>
   <div class="pl-bottom">${button('reset','Сначала')}${button('mode',explore?'К заданию':'Изменить деталь')}</div>
  </div>
 </div></div>`
 const el=(name:string)=>root.querySelector<HTMLElement>('.pl-'+name)!
 const find=(key:string)=>root.querySelector<HTMLButtonElement>('[data-pl="'+key+'"]')
 const viewport=el('viewport')
 let bench:ReturnType<typeof buildBench>|undefined
 function pick(index:number){
  if(busy||disposed)return
  const point=find('p'+index)
  if(point)point.click()
  else{
   message(s.positioned?'Сначала измерьте девять основных точек.':'Сначала выберите направление границ допуска.')
   reveal()
  }
 }
 try{bench=buildBench(viewport,pick);bench.update(s.scenario,s.selected,s.mask,tip);bench.focus(camera)}
 catch{
  viewport.replaceChildren();el('viewbar').hidden=true
  viewport.onclick=e=>{
   const index=(e.target as Element).closest('[data-mark]')?.getAttribute('data-mark')
   if(index)pick(Number(index))
  }
 }

 function save(){
  if(disposed)return
  remember()
  if(explore)return
  const n=points.slice(0,9).filter((p,i)=>s.mask&(1<<i)).length
  const z=evaluate(method,s.scenario,s.mask)
  const progress=s.passed?100:s.solved?90:s.fitted?80:s.positioned?10+Math.floor(60*n/9):0
  ctx.progress(progress,s.passed&&z?mm(z.distance,4)+' мм · '+(z.inside?'в допуске':'вне допуска'):s.solved?'Объясните роль выборки':s.fitted?'Проверьте расчёт':s.positioned?'Измерено '+n+' из 9':'Выберите направление зоны')
 }
 function message(text:string,outcome:'retry'|'pass'|'info'='info'){
  hint=text;el('feedback').textContent=hint;el('feedback').dataset.kind=outcome
 }
 function log(step:string,detail:string,outcome:'retry'|'pass'|'info'){
  ctx.log({step,detail,outcome})
 }
 function draw(){
  if(bench)bench.update(s.scenario,s.selected,s.mask,tip)
  else viewport.innerHTML=fallback(s.scenario,s.selected,s.mask)
 }
 function info(){
  const p=contact(s.scenario,s.selected),measured=!!(s.mask&(1<<s.selected))
  el('display').innerHTML='<small>ΔZ, мм</small><b>'+(measured?mm(p.h):'—')+'</b>'
  el('status').textContent=labels(s.selected)+' · X '+coord(p.x)+' · Y '+coord(p.y)+' мм'
  el('cut').textContent='Сечение Y = '+coord(p.y)+' мм'
  el('diagram').innerHTML=sketch(s,method,p.y)
  el('legend').innerHTML='<span>Верх детали</span><span>Нижняя грань'+(flat?'':' · база A')+'</span>'+(s.fitted?'<span>Границы слоя</span>':'')
  if(camera==='contact'&&!busy)el('status').textContent+=measured?' · касание':' · щуп поднят'
  for(const id of ['part','full','contact'])find(id)?.setAttribute('aria-pressed',String(id===camera))
 }
 function focus(id:string){
  const b=find(id)
  if(b){b.focus({preventScroll:true});b.scrollIntoView({block:'nearest'})}
 }
 function reveal(){
  if(!hint)return
  el('feedback').scrollIntoView({block:'nearest'})
 }
 function reset(index:number){
  window.cancelAnimationFrame(animation)
  busy=false;tip={x:-40,y:20,z:19};s=initial(explore,index)
  message('');render();save();log('Установка',scenarios[index].label+' · новые измерения','info')
 }

 function render(){
  if(disposed)return
  info();draw()
  const content=el('content')
  let html=explore?'<h2>Вариант поверхности</h2><select class="pl-select" aria-label="Вариант поверхности">'+scenarios.map((a,i)=>'<option value="'+i+'" '+(i===s.scenario?'selected':'')+'>'+a.label+'</option>').join('')+'</select>':''
  html+='<p class="pl-intro">'+lesson+'</p>'
  if(!s.positioned){
   html+='<h2>'+question+'</h2><p>Сначала выберите, как расположить границы допуска. Расстояние между ними не должно превышать <b>0,060 мм</b>.</p>'+
    '<div class="pl-start">'+button('free','Разрешить наклон обеих границ')+button('fixed','Держать их параллельно базе A')+'</div>'
  }else{
   const n=required(s.scenario),done=points.slice(0,n).filter((p,i)=>s.mask&(1<<i)).length
   html+='<div class="pl-line"><h2>Измерьте высоты</h2><b>'+done+' из '+n+'</b></div>'+
   '<p>Нажмите номер на пластине, выберите ячейку или запустите обход. В таблице ΔZ — разница с высотой 10 мм. Ноль один для всех точек.</p>'
   html+='<div class="pl-grid">'+points.slice(0,9).map((pt,i)=>{
    const has=!!(s.mask&(1<<i))
    const value=has?mm(height(s.scenario,pt.x,pt.y)):'—'
    return '<button type="button" data-pl="p'+i+'" aria-label="Точка '+(i+1)+', ΔZ '+value+' мм" aria-pressed="'+(s.selected===i)+'" class="'+(has?'read':'')+'" '+(busy?'disabled':'')+'><span>'+(i+1)+'</span><b>'+value+'</b></button>'
   }).join('')+'</div>'
   if(done<9)html+=button('scan',busy?'Идёт обход…':'Измерить по сетке','go',busy)
   if(done===9&&n===10){
    const grid=zone(method,points.slice(0,9).map((pt,i)=>contact(s.scenario,i)))
    html+='<div class="pl-info">По девяти точкам получилось '+mm(grid.distance,4)+' мм. Между узлами есть выступ. Для вывода необходима ещё одна точка.</div>'+button('p9','Измерить между узлами','go',busy)
   }
   if(done===10)html+=button('p9','Точка 10 · '+mm(contact(3,9).h)+' мм','',busy)
   html+=button('fit',flat?'Найти самый узкий слой':'Построить слой параллельно A','fitBtn',busy||s.fitted)
   if(s.fitted){
    const answer=evaluate(method,s.scenario,s.mask)!
    const isHidden=s.scenario===3
    const z=points.slice(0,n).map((pt,i)=>contact(s.scenario,i).h)
    const lo=Math.min(...z),hi=Math.max(...z)
    const result=mm(answer.distance,4)
    if(flat){
     html+='<h2>Отделите форму от наклона</h2>'
     if(!isHidden)html+='<p>Углы лежат на одной плоскости. В её центре ожидаем среднее высот противоположных углов.</p>'+
      body('('+mm(z[0])+' + '+mm(z[8])+') / 2 = '+mm((z[0]+z[8])/2)+' мм')+
      '<p>Вычтите это среднее из высоты точки 5. Для этой модели с вершиной в центре получите ширину слоя с точностью до четырёх знаков.</p>'
     else html+='<p>Дополнительная точка выше прежнего слоя. При новом поиске наименьшей ширины по десяти точкам получаем '+result+' мм.</p>'
     html+='<details><summary>Почему можно вычитать наклон?</summary><p>Взаимный наклон границ равен нулю, но весь слой разрешено повернуть. Для сетки ищем минимум размаха проекций точек на единичную нормаль. Это перпендикулярное расстояние. Простая разность высот вдоль вертикали в общем случае отличается.</p>'+
     '<p>Для этой детали ширина вдоль вертикали у найденных границ равна '+mm(answer.high(0,0)-answer.low(0,0),6)+' мм. Перпендикулярно границам — '+mm(answer.distance,8)+' мм. Для другого профиля среднее углов может не подойти.</p></details>'
    }else{
     html+='<h2>Сохраните направление базы</h2><p>Не убирайте наклон детали. Из наибольшей высоты вычтите наименьшую, учитывая знак.</p>'+
      body(mm(hi)+' − '+(lo<0?'('+mm(lo)+')':mm(lo))+' мм')
    }
    if(explore||s.solved){
     if(flat&&!isHidden)html+=body(mm(z[4])+' − '+mm((z[0]+z[8])/2)+' ≈ '+result+' мм')
     html+='<div class="pl-result '+(answer.inside?'in':'out')+'"><b>'+result+' '+(answer.inside?'≤':'&gt;')+' '+mm(tolerance)+' мм</b><span>'+(answer.inside?'В допуске':'Вне допуска')+'</span></div>'
     const second=evaluate(other,s.scenario,s.mask)!
     html+='<p>На той же сетке '+(flat?'отклонение от параллельности относительно A':'отклонение от плоскостности')+' — '+mm(second.distance,4)+' мм.</p>'
     if(explore)html+=button('other','Другой метод · '+(flat?'Параллельность':'Плоскостность'),'go')
     else if(!s.passed)html+='<h2>Можно ли перенести вывод на любую деталь?</h2><div class="pl-start">'+button('yes','Да, всегда достаточно 9 точек')+button('no','Нет, между точками возможен дефект')+'</div>'
     else html+='<div class="pl-success">Урок пройден. Для реальной поверхности объём измерений обосновывают отдельно.</div>'+button('other',flat?'Далее · Параллельность':'Сравнить с плоскостностью','go')
    }else{
     html+='<form class="pl-answer"><label>Ширина слоя, мм<input type="text" maxlength="15" inputmode="decimal" aria-label="Ширина слоя, мм" placeholder="0,0000" autocomplete="off"/></label><label>Ваш вывод<select aria-label="Ваш вывод"><option value="">Выберите</option><option value="pass">В допуске</option><option value="fail">Вне допуска</option></select></label>'+
     '<small>Вводите с запятой или точкой. Сравните с 0,060 мм. Граница входит в зону.</small><button type="submit" class="go" data-pl="grade">Проверить</button></form>'
    }
   }
  }
  content.innerHTML=html
  if(explore)(el('select') as HTMLSelectElement).onchange=e=>reset(Number((e.target as HTMLSelectElement).value))
  const form=root.querySelector<HTMLFormElement>('.pl-answer')
  if(form){
   const input=form.querySelector('input')!,choice=form.querySelector('select')!
   input.value=s.draft;choice.value=s.decision
   input.oninput=()=>{s.draft=input.value;remember()}
   choice.onchange=()=>{s.decision=choice.value;remember()}
  }
  if(form)form.onsubmit=e=>{
   e.preventDefault()
   const input=form.querySelector('input')!,decision=form.querySelector('select')!.value
   const answer=evaluate(method,s.scenario,s.mask)
   if(!answer||busy)return
   const valid=accepts(input.value,answer.distance)
   const pass=valid&&decision===(answer.inside?'pass':'fail')
   const tip=!valid?(flat?'Сравните точку 5 с плоскостью через углы. Общий перепад включает наклон.':'Сравните точки 1 и 3. Вычитание отрицательного числа даёт прибавку.'):
    !decision?'Выберите вывод.':!pass?'Сравните ширину слоя с 0,060 мм. Равенство допускается.':'Расчёт и вывод верны.'
   message(tip,pass?'pass':'retry')
   log('Проверка',mm(answer.distance,4)+' мм · '+tip,pass?'pass':'retry')
   if(pass){s.solved=true;render();save();focus('yes')}
   else reveal()
  }
 }
 const ease=(v:number)=>{const n=Math.max(0,Math.min(1,v));return n*n*(3-2*n)}
 function scan(ids:number[]){
  if(busy||!ids.length)return
  busy=true
  const full=ids.length>1
  message(full?'Щуп поднимается перед каждым переходом.':'Измеряем точку…')
  function step(){
   if(disposed)return
   const i=ids.shift()!
   s.selected=i
   const p=contact(s.scenario,i)
   const start=performance.now(),from={...tip}
   const tick=(now:number)=>{
    if(disposed)return
    // Retract first if the macro view was holding the previous contact.
    const raise=from.z<18.999?280:0
    const dt=Math.max(0,now-start)
    const t=ctx.reducedMotion?1:Math.max(0,Math.min(1,(dt-raise)/(full?635:970)))
    const k=ease(t/.39),hold=camera==='contact'&&ids.length===0
    const safe=raise&&!ctx.reducedMotion?from.z+(19-from.z)*ease(dt/raise):19
    tip={x:from.x+(p.x-from.x)*k,y:from.y+(p.y-from.y)*k,z:safe-(9-p.h/1000)*ease((t-.39)/.25)*(hold?1:ease((1-t)/.23))}
    const before=s.mask
    if(t>=.64)s.mask|=1<<i
    if(before!==s.mask){render();save()}
    else draw()
    if(t<1){animation=requestAnimationFrame(tick);return}
    if(ids.length){step();return}
    busy=false;render();save()
    const n=required(s.scenario)
    const count=points.slice(0,n).filter((a,j)=>s.mask&(1<<j)).length
    const msg=count===n?'Все точки измерены. Теперь постройте границы слоя.':'Измерено '+count+' из '+n+'. Нужны остальные точки.'
    message(msg)
    const recorded=points.slice(0,n).flatMap((_,j)=>s.mask&(1<<j)?[(j+1)+' = '+mm(contact(s.scenario,j).h)]:[]).join(', ')
    log('Измерение',scenarios[s.scenario].label+' · ΔZ в мм · '+recorded,'info')
    if(count===n)focus('fit')
   }
   render()
   if(ctx.reducedMotion)tick(start)
   else animation=requestAnimationFrame(tick)
  }
  step()
 }
 function handler(e:Event){
  const target=(e.target as Element)?.closest<HTMLElement>('[data-pl]')
  if(!target||!root.contains(target))return
  const k=target.dataset.pl!
  if(k==='part'||k==='full'||k==='contact'){
   camera=k
   if(!busy)tip=parked()
   draw();bench?.focus(k,!ctx.reducedMotion);info();remember();return
  }
  if(k==='reset'){reset(s.scenario);return}
  if(k==='mode'||k==='other'){
   ctx.navigate(k==='mode'?method:other,k==='mode'?(explore?'study':'explore'):ctx.mode);return
  }
  if(busy)return
  if(k==='free'||k==='fixed'){
   const correct=k===(flat?'free':'fixed')
   const msg=correct?'Верно. Измерьте узлы по очереди или нажмите «Измерить по сетке».':flat?'Для плоскостности разрешён общий наклон слоя.':'База A задаёт направление обеих границ.'
   message(msg,correct?'pass':'retry')
   log('Ориентация зоны',msg,correct?'pass':'retry')
   if(correct){s.positioned=true;render();save();focus('p0')}
   else reveal()
  }
  if(k==='scan')scan(path.filter(i=>!(s.mask&(1<<i))))
  if(/^p[0-9]$/.test(k)){
   const i=+k[1]
   if(s.mask&(1<<i)){
    s.selected=i
    tip=parked()
    render();save();find(k)?.focus({preventScroll:true})
   }else scan([i])
  }
  if(k==='fit'){
   if(!evaluate(method,s.scenario,s.mask)){
    message('Измерений недостаточно. Один высокий участок между точками может изменить вывод.','retry')
    log('Неполная сетка',hint,'retry');reveal();return
   }
   s.fitted=true;s.selected=s.scenario===3?9:4
   tip=parked()
   message('Фиолетовый слой охватывает все измеренные точки. Сравните его ширину с допуском 0,060 мм. На рисунке показан один срез.')
   log('Построение зоны',scenarios[s.scenario].label+' · '+mm(evaluate(method,s.scenario,s.mask)!.distance,4)+' мм','info')
   render();save()
   if(explore)focus('other')
   else root.querySelector<HTMLInputElement>('.pl-answer input')?.focus()
  }
  if(k==='yes'||k==='no'){
   if(k==='no'){
    s.passed=true;message('Верно. В исследовании можно проверить пример со скрытым выступом.','pass')
    render();save();focus('other')
   }else{message('Сетка показывает только проверенные места. Что произойдёт при выступе между узлами?','retry');reveal()}
   log('Граница применимости',hint,s.passed?'pass':'retry')
  }
 }
 const dispose=()=>{
  if(disposed)return
  disposed=true;cancelAnimationFrame(animation);root.removeEventListener('click',handler)
  ctx.signal.removeEventListener('abort',dispose)
  bench?.dispose();root.replaceChildren()
 }
 ctx.signal.addEventListener('abort',dispose,{once:true})
 root.addEventListener('click',handler)
 render();save()
 return dispose
}
