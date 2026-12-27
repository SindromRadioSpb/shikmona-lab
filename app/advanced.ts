import {fmt,g} from './model'
import {drawing} from './diagram'
import {mmFigure,formFigure} from './advancedFigures'
import {initialHoles,inspect,pattern,minD,maxD,basic,virtual,sampleProfile} from './limits'
import type {viewer} from './view'
import './advanced.css'

export const mm=(n:number)=>fmt(n/1000)
export const sections=[0,1,2,3,4,7,8,9,5,6]
export const links=['assembly','bases','theory','cmm','gauge','exam','report','mmc','caliber','form']
const $=(id:string)=>document.getElementById(id)!
const field=(id:string)=>$(id) as HTMLInputElement
const bind=(id:string,fn:()=>void)=>$(id).onclick=fn
const button=(id:string,s:string)=>'<button id="'+id+'">'+s+'</button>'
const mark=(id:string,on:boolean)=>$(id).setAttribute('aria-pressed',String(on))
const tag=(ok:boolean,s:string)=>'<b class="flag '+(ok?'pass':'fail')+'">'+s+'</b>'
const presets=[9900,9950,10000,10050,10100]
const numberControl=(i:string,label:string,lo:number,hi:number)=>`<div class="adjust"><label for="slide${i}">${label}</label><input type="range" id="slide${i}" min="${lo}" max="${hi}" step="1"><input id="num${i}" aria-label="${label}, мм" inputmode="decimal"></div>`
export function newExperiments(){
 return {holes:initialHoles(),id:3,profile:{amp:40,waves:3,angle:0},answers:[false,false,false],observed:[false,false,false],tested:false,sampled:false,oral:0}
}
type Experiments=ReturnType<typeof newExperiments>
export function loadExperiments(data:Experiments|undefined){
 const fresh=newExperiments()
 if(!data||!Array.isArray(data.holes)||data.holes.length!==4)return fresh
 const integer=(x:number,lo:number,hi:number)=>Number.isInteger(x)&&x>=lo&&x<=hi
 if(!data.holes.every(h=>h&&integer(h.x,-200,200)&&integer(h.y,-200,200)&&integer(h.d,9800,10200)))return fresh
 if(!integer(data.id,0,3)||!integer(data.oral,0,3)||!data.profile||!integer(data.profile.amp,0,80)||
 !integer(data.profile.waves,2,6)||!integer(data.profile.angle,0,90))return fresh
 if(![data.answers,data.observed].every(a=>Array.isArray(a)&&a.length===3&&a.every(v=>typeof v==='boolean')))return fresh
 return data
}
type Hooks={
 view?:ReturnType<typeof viewer>
 art:(html:string)=>void
 use3D:()=>void
 explain:(title:string,note:string)=>void
 animate:(ms:number,draw:(t:number)=>void,done:()=>void)=>void
 cancel:()=>void
 nav:(i:number)=>void
 save:()=>void
 task:(s:string,b:string,fn:()=>void)=>void
 checkpoint:(title:string,options:string[],right:number,why:string,hint:string,pass:()=>void)=>void
 log:(method:string,source:string,response:string,feedback:string)=>void
}
export function extraLab(part:number,s:Experiments,h:Hooks){
 const work=$('work'),view=h.view
 const idx=part-7
 let page=part===7?'compare':part===8&&view?'rig':'form'
 const next=()=>h.task(['Проверим четыре отверстия вместе.','Что изменится при неровной стенке?','Три опыта завершены. Проверьте себя на новой детали.'][idx],['К калибру ›','К форме ›','К зачёту ›'][idx],()=>h.nav([8,9,5][idx]))
 const check=()=>{
  if(s.answers[idx]){next();return}
  const done=()=>{s.answers[idx]=true;next()}
  if(idx===0)h.checkpoint('У отверстия Ø10,050 стоит Ⓜ, исходный допуск Ø0,200. Какой предел E получится?',
   ['0,150 мм','0,350 мм','0,200 мм'],1,'Да. 0,200 + (10,050 − 9,900) = 0,350 мм.',
   'Вычтите наименьший разрешённый диаметр из 10,050. Добавьте эту разность к 0,200.',done)
  if(idx===1)h.checkpoint('Все штифты вошли, но у H4 диаметр 10,120 мм. Какой вывод верен?',
   ['Размер не соответствует','Все требования выполнены','Сместим калибр'],0,'Да. Калибр не выявляет чрезмерно большое отверстие.','Верхний предел размера 10,100 мм. Сравните его с 10,120.',done)
  if(idx===2)h.checkpoint('Четыре точки легли почти на окружность. Что мы узнали?',
   ['Вся стенка круглая','32 точки всегда достаточны','Между точками возможны отклонения'],2,'Да. Нужно учитывать форму и места касаний, а не только их число.','Закройте контур и сравните наборы точек. Щуп не касался промежутков между ними.',done)
 }
 const footer=()=>{
  if(s.observed[idx]&&(idx!==1||s.tested)&&(idx!==2||s.sampled))check()
  else if(idx===0)h.task('Измените диаметр H4 и сравните обе зоны.', 'Попробовать Ø9,900',()=> $('preset9900').click())
  else if(idx===1)h.task('Проверьте все четыре отверстия одновременно.','Опустить калибр',()=>$('testFit').click())
  else h.task('Сравните два набора на одной стенке.','Измерить',()=>$('scan').click())
 }
 if(part===9){formLab(s,h,footer);return}
 const isGauge=part===8
 const headline=isGauge?'Функциональный калибр':'Максимум материала'
 const sheet=()=>'<div class="mmSheet" aria-label="Положение с требованием максимума материала"><span>⌖</span><span>Ø'+mm(basic)+' Ⓜ</span><span>A</span><span>B</span><span>C</span></div>'
 h.explain(isGauge?'Калибр проверяет одновременное прохождение':'Чем меньше отверстие, тем больше металла',
  isGauge?'Положение калибра задано базами A, B, C. Все четыре штифта должны войти без бокового сдвига. Действительный размер каждого отверстия проверяем отдельно.':
  'В первом чертеже увеличение D не меняет зону положения. На новом листе Ⓜ связывает размер и положение. Здесь рассматриваем только идеальные параллельные цилиндры.')
 work.innerHTML='<h2>'+headline+'</h2>'+sheet()+
  (isGauge?'<p>Условный диаметр штифта равен виртуальному размеру отверстия. Это другой прибор, чем основание со штифтами Ø9,900 в сборке.</p><div class="rule">'+mm(minD)+' − '+mm(basic)+' = Ø'+mm(virtual)+' мм</div>':
  '<p><b>Опыт 7.</b> Для отверстия максимум материала (MMC) достигается при Ø'+mm(minD)+'. Знак Ⓜ задаёт требование максимума материала (MMR). Меняйте D при неизменном центре.</p>')+
  '<div class="choices">'+s.holes.map((_,i)=>button('mmHole'+i,'H'+(i+1))).join('')+'</div>'+
  numberControl('D','Диаметр D',9800,10200)+
  '<div class="quick">'+presets.map(d=>button('preset'+d,fmt(d/1000,2))).join('')+'</div>'+
  numberControl('X','ΔX',-200,200)+numberControl('Y','ΔY',-200,200)+
  '<small>Размер и смещения в мм. Шаг 0,001.</small><div id="mmCalc"></div>'+
  (isGauge?'<div class="choices">'+button('allFit','Все входят')+button('jam','Помеха')+button('large','Слишком велико')+'</div><button id="testFit" class="primary">Проверить калибром</button>':
  '<div class="choices">'+button('sheet','Чертёж Ⓜ')+button('contrast','Сравнить зоны')+button('restoreHoles','Исходные')+'</div>')+
  '<div id="response" role="status"></div>'
 const testResult=()=>{
  const p=pattern(s.holes)
  const bad=p.rows.flatMap((r,i)=>!r.passes?['H'+(i+1)]:[])
  const sizes=p.rows.flatMap((r,i)=>!r.valid?['H'+(i+1)]:[])
  return (p.passes?'Все четыре штифта вошли.':'Помеха у '+bad.join(', ')+'.')+' '+(p.valid?'Все размеры в пределах.':'Размер вне допуска у '+sizes.join(', ')+'.')+' '+(p.ok?'Оба условия выполнены.':'Требование не выполнено.')
 }
 const rig=(t:number)=>{
  const hole=s.holes[s.id],p=pattern(s.holes)
  view?.update(s.id,[hole.x,hole.y],hole.d/1000,false,-1,null,null,{kind:'pins',gap:20-(p.passes?20:8)*t,pattern:s.holes})
 }
 function table(){
  const result=pattern(s.holes)
  return '<section class="mmTable"><table><thead><tr><th>№</th><th>D, мм</th><th>E, мм</th><th>Штифт</th><th>Размер</th></tr></thead><tbody>'+
   result.rows.map((v,i)=>'<tr class="'+(i===s.id?'chosenRow':'')+'"><td>H'+(i+1)+'</td><td>'+mm(s.holes[i].d)+'</td><td>'+v.position.display+'</td><td>'+tag(v.passes,v.passes?'Войдёт':'Помеха')+'</td><td>'+tag(v.valid,v.valid?'Норма':'Вне')+'</td></tr>').join('')+'</tbody></table></section>'
 }
 function render(){
  const item=s.holes[s.id],r=inspect(item)
  s.holes.forEach((_,i)=>mark('mmHole'+i,i===s.id))
  presets.forEach(d=>mark('preset'+d,item.d===d))
  for(const [key,v] of [['D',item.d],['X',item.x],['Y',item.y]] as const){
   field('slide'+key).value=String(v);field('num'+key).value=mm(v)
  }
  const plus=mm(r.allowance)
  $('mmCalc').innerHTML=(r.valid?'<div>Добавка = <bdi dir="ltr">'+mm(item.d)+' − '+mm(minD)+' = <b>'+plus+'</b></bdi></div>'+
   '<div>Предел E = <bdi dir="ltr">'+mm(basic)+' + '+plus+' = <b>'+mm(r.limit)+' мм</b></bdi></div>'+
   '<div><bdi dir="ltr">E = '+r.position.display+' мм</bdi>　'+tag(r.ok,r.position.label)+'</div>':
   tag(false,'Размер вне '+mm(minD)+' … '+mm(maxD)+' мм')+'<p>Сначала исправьте размер. Добавка не может устранить нарушение размера.</p>')
  if(isGauge){
   $('extraTable').innerHTML=table()
   if(view){h.use3D();rig(s.tested?1:0)}
   else h.art(drawing(s.id,-1,true))
   $('response').innerText=s.tested?testResult():'Выберите случай или задайте свои значения.'
  }else{
   mark('sheet',page==='drawing');mark('contrast',page==='compare')
   h.art(page==='drawing'?drawing(s.id,-1,true):mmFigure(item))
   $('response').innerText=page==='drawing'?'На отдельном чертеже знак Ⓜ стоит после допуска положения.':'Оранжевая точка — один и тот же центр. Зелёное кольцо показывает прибавку к зоне.'
  }
  h.save()
 }
 function changed(){
  h.cancel()
  if(isGauge)field('testFit').disabled=false
  s.tested=false
  if(isGauge){work.querySelector('.checkpoint')?.remove();footer()}
  if(!isGauge&&!s.observed[0]){s.observed[0]=true;footer()}
  render()
 }
 if(isGauge)view?.setup(false)
 s.holes.forEach((_,i)=>bind('mmHole'+i,()=>{h.cancel();s.id=i;render();if(isGauge)field('testFit').disabled=false}))
 for(const [key,prop] of [['D','d'],['X','x'],['Y','y']] as const){
  const range=field('slide'+key),num=field('num'+key)
  range.oninput=()=>{s.holes[s.id][prop]=+range.value;changed()}
  num.onchange=()=>{
   const v=Math.round(1000*Number(num.value.replace(',','.')))
   if(num.value.trim()&&Number.isFinite(v)&&v>=+range.min&&v<=+range.max){s.holes[s.id][prop]=v;changed()}
   else{render();$('response').innerText='Введите от '+mm(+range.min)+' до '+mm(+range.max)+' мм.'}
  }
  num.onkeydown=e=>{if(e.key==='Enter')num.blur()}
 }
 presets.forEach(d=>bind('preset'+d,()=>{s.holes[s.id].d=d;changed()}))
 if(!isGauge){
  bind('sheet',()=>{page='drawing';render()})
  bind('contrast',()=>{page='compare';render()})
  bind('restoreHoles',()=>{s.id=3;s.holes=initialHoles();changed()})
 }else{
  for(const id of ['allFit','jam','large'])bind(id,()=>{
   s.holes=initialHoles();s.id=3
   if(id==='jam')s.holes[3].d=minD
   if(id==='large')s.holes[3].d=maxD+20
   changed()
  })
  bind('testFit',()=>{
   field('testFit').disabled=true
   $('response').innerText='Проверяем четыре отверстия…'
   h.animate(1350,t=>rig(t*t*(3-2*t)),()=>{
    s.tested=true;s.observed[1]=true
    field('testFit').disabled=false;render()
    h.log('Калибр',s.holes.map((b,i)=>'H'+(i+1)+' Ø'+mm(b.d)+' E='+inspect(b).position.display).join(', '),'Ø'+mm(virtual),testResult())
    footer()
    $('response').scrollIntoView({block:'nearest'})
   })
  })
 }
 render();footer()
}
function formLab(s:Experiments,h:Hooks,footer:()=>void){
 const work=$('work')
 let outline=true
 const model=s.profile
 const coord=(v:number)=>fmt(Math.abs(v)<.00005?0:v,4)
 h.explain('Почему число точек меняет ответ?','Это отдельное сечение с волнистой стенкой. Зелёным показана модель стенки, оранжевым — контакты. Синий пунктир — окружность по отсчётам. Радиальные отклонения увеличены.')
 work.innerHTML='<h2>Форма отверстия</h2>'+
  '<p>Пусть центр, от которого построен контур, смещён по X на 0,080 мм. У правильного круга E = 0,160 мм. Добавим несколько плавных волн.</p>'+
  '<div class="choices">'+button('perfect','Круг')+button('threeWake','3 волны')+button('fourWake','4 волны')+'</div>'+
  '<label>Амплитуда<input type="range" id="amp" min="0" max="80" step="1"><output id="amplitude"></output></label>'+
  '<label>Поворот<input type="range" id="angle" min="0" max="90" step="1"><output id="degrees"></output></label>'+
  '<p>Амплитуда — наибольшая добавка к радиусу. Поверните профиль относительно мест касания. Сравните оба набора на одной стенке.</p>'+
  '<div class="choices"><button id="scan" class="primary">Снять 4 и 32 точки</button>'+button('outline','Скрыть стенку')+'</div>'+
  '<div id="scanResult"></div><details class="derivation"><summary>Как получены числа?</summary>'+
  '<p>Шаг по окружности равен 360° / n. Для четырёх точек это 90°, для 32 — 11,25°. Мы подбираем окружность алгебраическим методом наименьших квадратов. При равномерных точках на правильном круге её центр совпадает с заданным.</p>'+
  '<p>Размах — разность самого большого и самого маленького расстояния от найденного центра до точек. Это характеристика выборки. Она не заменяет нормативный контроль круглости.</p>'+
  '<p>Здесь сравниваем только оценки одного сечения. Формулу дополнительного допуска из опыта с идеальными цилиндрами к неровной стенке не применяем.</p></details>'
 function draw(n:number){h.art(formFigure(model,n,outline))}
 function render(){
  field('amp').value=String(model.amp)
  field('angle').value=String(model.angle)
  $('amplitude').innerText=mm(model.amp)+' мм'
  $('degrees').innerText=model.angle+'°'
  mark('perfect',model.amp===0)
  mark('threeWake',model.amp>0&&model.waves===3)
  mark('fourWake',model.amp>0&&model.waves===4)
  draw(s.sampled?36:0)
  if(s.sampled){
   const a=sampleProfile(model,4),b=sampleProfile(model,32)
   const delta=Math.abs(a.e-b.e)
   const side=(v:typeof a)=>v.e<=g.T?'≤':'&gt;'
   $('scanResult').innerHTML='<div class="rule">4 точки · <bdi dir="ltr">'+fmt(a.e,4)+' '+side(a)+' '+fmt(g.T)+'</bdi><br>32 точки · <bdi dir="ltr">'+fmt(b.e,4)+' '+side(b)+' '+fmt(g.T)+'</bdi></div>'+
    '<p>Центр по 4 точкам ('+coord(a.cx)+'; '+coord(a.cy)+'), по 32 точкам ('+coord(b.cx)+'; '+coord(b.cy)+'). Координаты в мм от заданного центра зоны.</p>'+
    '<p>'+(model.amp===0?'Обе выборки восстановили один и тот же круг. Задайте три волны и повторите.':
     delta>.0001?'Две оценки E различаются на '+fmt(delta,4)+' мм. Между четырьмя точками остались незамеченные участки.':
     'Оценки E совпали с точностью показа. Сравните размах остатков. Даже совпадение центров не доказывает круглость стенки.')+'</p>'
  }else $('scanResult').innerHTML='<p>Нажмите «Снять 4 и 32 точки». Изменение профиля отменяет старые отсчёты.</p>'
  h.save()
 }
 function changed(){h.cancel();s.sampled=false;field('scan').disabled=false;work.querySelector('.checkpoint')?.remove();render();footer()}
 bind('perfect',()=>{model.amp=0;changed()})
 for(const [id,n] of [['threeWake',3],['fourWake',4]] as const)bind(id,()=>{
  model.waves=n;model.amp=40;model.angle=0;changed()
 })
 for(const k of ['amp','angle'] as const)field(k).oninput=()=>{model[k]=+field(k).value;changed()}
 bind('outline',()=>{
  outline=!outline;$('outline').innerText=outline?'Скрыть стенку':'Показать стенку'
  if(!field('scan').disabled)render()
 })
 bind('scan',()=>{
  field('scan').disabled=true;s.sampled=false;h.save()
  $('scanResult').innerText='Щуп обходит контур…'
  let previous=-1
  h.animate(1900,t=>{
   const n=Math.floor(36*t)
   if(previous!==n){previous=n;draw(n)}
  },()=>{
   field('scan').disabled=false;s.sampled=true
   if(model.amp>0)s.observed[2]=true
   render()
   const a=sampleProfile(model,4),b=sampleProfile(model,32)
   h.log('Форма',model.waves+' волны, '+mm(model.amp)+' мм, '+model.angle+'°','E₄ = '+fmt(a.e,4)+' / E₃₂ = '+fmt(b.e,4),'Размах '+fmt(a.span,4)+' / '+fmt(b.span,4)+' мм')
   if(!s.observed[2])h.task('Теперь измените форму стенки.','Три волны',()=>{$('threeWake').click();footer()})
   else footer()
  })
 })
 render();footer()
}

export function extraReport(s:Experiments){
 const data=pattern(s.holes)
 const a=sampleProfile(s.profile,4),b=sampleProfile(s.profile,32)
 return '<h3>Отдельный лист Ⓜ · учебный калибр Ø'+mm(virtual)+'</h3>'+
 '<p>Результаты относятся к отдельным идеальным отверстиям с параллельными осями. КИМ выше относится к основному чертежу без Ⓜ.</p>'+
 (!s.observed[0]&&!s.observed[1]?'<p>Опыты ещё не выполнены.</p>':
 '<table><thead><tr><th>№</th><th>D</th><th>Добавка</th><th>Предел E</th><th>E</th><th>Вывод</th></tr></thead><tbody>'+
 data.rows.map((r,i)=>'<tr><td>H'+(i+1)+'</td><td>'+mm(s.holes[i].d)+'</td><td>'+(r.valid?mm(r.allowance):'—')+'</td><td>'+(r.valid?mm(r.limit):'—')+'</td><td>'+r.position.display+'</td><td>'+(!r.valid?'Нарушен размер':r.position.label)+'</td></tr>').join('')+
 '</tbody></table><p>'+(s.tested?(data.passes?'Калибр прошёл. ':'Калибр не прошёл. ')+(data.valid?'Размеры в пределах.':'Нарушен размер.'):'Нет проверки калибром для текущих значений.')+'</p>')+
 '<h3>Форма и число касаний</h3><p>'+(s.sampled?'Амплитуда '+mm(s.profile.amp)+' мм, поворот '+s.profile.angle+'°. Оценки E по 4 и 32 точкам — '+fmt(a.e,4)+' и '+fmt(b.e,4)+' мм.':'Для текущего профиля нет измерения.')+'</p>'
}
