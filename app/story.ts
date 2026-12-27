import katex from 'katex'
import {axis,examples,fmt,g,plate,points,smooth} from './model'
import {fit,gauge,holes,sampleSection} from './workshop'
import {initialHoles,inspect,virtual,sampleProfile} from './limits'
import {formPlot,tolerancePlot} from './advancedFigures'
import {drawing,plot,profile} from './diagram'
import type {viewer,Fixture} from './view'
import './story.css'

const radius=g.T/2, h=plate.depth
const center=points[3], a=holes[3], tilt=holes[2]
const exact=(n:number)=>fmt(n).replace(',','{,}')
const distance=(v:number[])=>axis(v,0).cut
const equation=(v:number[])=>katex.renderToString('E=2\\sqrt{'+exact(v[0]/1000)+'^2+'+exact(v[1]/1000)+'^2}')
const coords=sampleSection(3,2)
const measured=gauge(9980,0)!
const fixed=fit(60)
const size=fmt(g.T)
const read=(v:number[])=>distance(v).display
const point=(v:number[])=>'('+v.map(n=>fmt(n)).join('; ')+')'
const label=(title:string,value:string)=>'<div class="stat"><span>'+title+'</span><b>'+value+'</b></div>'
const focus=(s:string)=>'<strong>'+s+'</strong>'
const chip=(pass:boolean,s:string)=>'<b class="choice '+(pass?'good':'bad')+'">'+s+'</b>'
const verdict=(v:number[])=>chip(distance(v).state!==2,distance(v).label)
const xy=point(center.map((c,i)=>c+a[i]/1000))
const form={amp:40,waves:3,angle:0}
const extra=initialHoles()
const sizeLimit=fmt(virtual/1000)
const question='Сможет ли пластина сесть на четыре штифта?'
const script=[
 [0,0,'Сборка','Посадка на штифты',question,
  label('Диаметр отверстия','10,000 мм')+label('Диаметр штифта','9,900 мм')+label('Зазор с одной стороны','(10,000 − 9,900) / 2')+focus('0,050 мм')],
 [3,0,'Сборка','Сдвиг меньше зазора','Сдвиг 0,040 мм меньше зазора. С одной стороны остаётся 0,010 мм.',
  label('Сдвиг H4','0,040 мм')+label('Зазор','0,050 мм')+chip(true,'Пластина села')],
 [6,0,'Сборка','Диаметр тот же. А центр?','Сдвинем только H4 на 0,060 мм. Хватит ли прежнего зазора?',
  label('Сдвиг H4','0,060 мм')+label('Зазор','0,050 мм')+focus('Сравните числа')],
 [9,0,'Сборка','Кромка мешает сборке','Штифт упёрся в пластину. Чтобы проверить положение по чертежу, нужно задать начало отсчёта.',
  label('Перекрытие',fmt(-fixed.reserve/1000)+' мм')+chip(false,'Сборка остановлена')],
 [12,1,'Базы','Откуда вести отсчёт?','Три контакта задают первичную базу A. От неё отсчитываем X.',
  label('A · три контакта','Остаются 3 движения')+focus('6 → 3')],
 [15,1,'Базы','Последовательность A, B, C','Две опоры задают B, последняя — C. Теперь X, Y и глубину измеряем от одних и тех же плоскостей.',
  label('B · два контакта','Отсчёт по Y')+label('C · один контакт','Отсчёт глубины')+focus('3 → 1 → 0')],
 [19,2,'Чертёж','Два разных диаметра','Ø10 относится к отверстию. Ø'+fmt(g.T,1)+' в рамке задаёт диаметр зоны, внутри которой должна остаться ось.',
  label('Размер отверстия','Ø10 ± 0,1 мм')+label('Зона положения','Ø'+size+' мм')+label('Центр H4 по чертежу',point(center)+' мм')],
 [24,2,'Зона','Из чертежа в объём','Мысленно продлим центр H4 через всю толщину пластины. Получим заданную ось.',
  label('H4 · по чертежу','X₀ = 40, Y₀ = 40')+label('В учебной модели','Толщина '+h+' мм')],
 [27,2,'Зона','Ось внутри цилиндра','Синяя линия — заданная ось. Оранжевая — ось отверстия. Сравним их в поперечном сечении.',
  label('Радиус зоны',fmt(radius)+' мм')+label('Фактический центр',xy)+focus('Зона и сдвиг ×30')],
 [32,2,'Расчёт','Расстояние между центрами','Разности координат образуют катеты. Расстояние между центрами находим по теореме Пифагора.',
  label('ΔX = X − X₀',fmt(a[0]/1000)+' мм')+label('ΔY = Y − Y₀',fmt(a[1]/1000)+' мм')+label('Расстояние r',fmt(distance(a).e/2,5)+' мм')],
 [36,2,'Расчёт','Зачем умножать на два?','С диаметром зоны сравнивают удвоенное расстояние. Для H4 оно равно примерно '+read(a)+' мм.',
  equation(a)+label('E = 2r',read(a)+' мм')+verdict(a)],
 [40,2,'Граница','Достаточно ли двух проверок?','Оба смещения по 0,080 мм. Точка внутри квадрата. Попадёт ли она внутрь круга?',
  label('Сдвиг по X и Y','По 0,080 мм')+label('Радиус круга',fmt(radius)+' мм')],
 [43,2,'Граница','Сравниваем с кругом','Общее отклонение превышает допуск. Проверять X и Y по отдельности недостаточно.',
  equation(examples[3])+label('E',read(examples[3])+' мм')+verdict(examples[3])],
 [46,3,'КИМ','Как прибор находит центр?','Координатно-измерительная машина подводит щуп к H4. Между отверстиями наконечник поднят.',
  label('Измеряем H4','Глубина 2 мм')+label('Щуп','Рубиновый шарик')],
 [50,3,'КИМ','Касания противоположных стенок','Прибор учитывает радиус шарика. Координата центра — полусумма двух противоположных отсчётов.',
  label('Левая стенка X−',fmt(coords[0])+' мм')+label('Правая стенка X+',fmt(coords[1])+' мм')+focus('X = '+fmt((coords[0]+coords[1])/2))],
 [55,3,'КИМ','Контакт крупным планом','Наконечник касается стенки отверстия.',label('H4','Правое касание')],
 [57,3,'Наклон','Если ось наклонена','Теперь H3. На входе отклонение в пределах допуска. Достаточно ли этого для всей оси?',
  label('Вход H3',read(tilt)+' мм')+label('Толщина',h+' мм')],
 [61,3,'Наклон','Проверяем оба конца','У выхода ось покидает цилиндр. Одно сечение внутри зоны ещё не доказывает соответствие всей оси.',
  label('Вход',read(tilt)+' мм')+label('Выход',axis(tilt,h).cut.display+' мм')+chip(false,'Ось вне зоны')],
 [66,4,'Высотомер','Вставляем измерительный штифт','Вернёмся к H4. Съёмный штифт даёт поверхность для касания. Здесь он установлен по центру.',
  label('Отверстие','Ø10,000 мм')+label('Измерительный штифт','Ø9,980 мм')+label('Радиус штифта','4,990 мм')],
 [70,4,'Высотомер','Высота центра от базы A','Щуп касается верхней точки. Чтобы получить X, вычитаем из высоты радиус штифта.',
  label('Показание L',fmt(measured.readings[0])+' мм')+label('X = L − d/2','45,050 − 4,990')+focus('X = '+fmt(measured.centers[0]))],
 [74,4,'Высотомер','Меняем установку','Отводим щуп. Поворачиваем пластину на 90° и ставим на грань B, чтобы измерить Y.',
  label('X уже найден',fmt(measured.centers[0])+' мм')+focus('A → B')],
 [78,4,'Высотомер','Высота центра от базы B','При центрировании оба метода дали один центр. Из-за люфта центр штифта может отличаться от центра отверстия.',
  label('Y = L − d/2','45,030 − 4,990')+focus('Y = '+fmt(measured.centers[1]))+label('Возможный сдвиг',fmt(measured.play/1000)+' мм')],
 [82,7,'Максимум материала','Когда металла больше?', 'У отверстия максимум материала соответствует наименьшему диаметру. Только на новом листе у допуска стоит знак Ⓜ.',
  label('Отдельный чертёж','⌖  Ø0,2 Ⓜ  A B C')+label('Пределы размера','9,900 … 10,100 мм')+focus('Минимум Ø9,900')],
 [87,7,'Максимум материала','Один центр, две рамки','Смещения по X и Y равны 0,080 мм. Без Ⓜ допустимы только 0,200 мм. Изменение диаметра не поможет.',
  label('Диаметр H4','10,000 мм')+label('E',inspect(extra[3]).position.display+' мм')+chip(false,'Без Ⓜ — вне зоны')],
 [91,7,'Максимум материала','Дополнительный допуск','Для идеального отверстия Ø10,000 с Ⓜ добавляем 0,100 мм. Проверка размера остаётся обязательной.',
  label('Добавка','10,000 − 9,900')+label('Предел E','0,200 + 0,100')+focus('Ø0,300 мм')+chip(true,'С Ⓜ — внутри')],
 [96,8,'Калибр','Четыре штифта одновременно','Для учебного калибра вычитаем допуск из наименьшего диаметра отверстия. Проверяем сразу четыре места.',
  label('Виртуальная граница','9,900 − 0,200')+focus('Ø'+sizeLimit+' мм')+label('Четыре штифта','В заданных центрах')],
 [101,8,'Калибр','Если штифты прошли','Увеличим одно отверстие до 10,120 мм. Калибр проходит, но отверстие слишком большое.',
  label('Верхний предел','10,100 мм')+label('Измерено','10,120 мм')+chip(false,'Размер превышен')],
 [105,9,'Форма','Что пропустили четыре точки?','В новом примере стенка волнистая. Четыре оранжевые точки могут почти идеально лечь на окружность.',
  label('Амплитуда','0,040 мм')+label('По 4 точкам','E ≈ '+fmt(sampleProfile(form,4).e,4)+' мм')+focus('Форма увеличена')],
 [110,9,'Форма','Тот же контур, 32 точки','Больше точек выявило волны. Оценка центра изменилась. Даже 32 точки не гарантируют обнаружения любого дефекта.',
  label('По 32 точкам','E ≈ '+fmt(sampleProfile(form,32).e,4)+' мм')+label('По 4 точкам','E ≈ '+fmt(sampleProfile(form,4).e,4)+' мм')+focus('Форма увеличена')],
 [115,5,'Зачёт','Новая деталь. Проверьте H2','Если центр попал точно на границу, что можно сказать об оси? Подумайте, известен ли её наклон.',
  label('По чертежу',point(points[1]))+label('В одном сечении','(40,080; 10,060)')+label('Зона','Ø'+size+' мм')],
 [120,6,'Вывод','Вернёмся к первой пластине','Правильного диаметра недостаточно. Для сборки важен зазор, для положения — вся ось внутри зоны.',
  label('Сдвиг H4','0,060 мм')+label('Отклонение оси','E = '+fixed.position.display+' мм')+chip(true,'В допуске')+chip(false,'Зазора не хватает')]
] as const

export const timeline=script.map(([time,part,title,heading,line,notes])=>({time,part,title,heading,line,notes}))
export const duration=125
export const breaks=[8.8,42.8,60.8,104.8,119.8]
export const atTime=(t:number)=>timeline.filter(c=>c.time<=t).length-1
type View=ReturnType<typeof viewer>

const q=(id:string)=>document.getElementById(id)!
export function stage(view:View|undefined,record:boolean){
 const space=q('space'),frame=document.createElement('div')
 frame.id='stageFilm'
 frame.innerHTML='<div class="sceneTop"><b id="sceneName"></b><span id="sceneNumber"></span></div><div id="visual"><div id="figure"></div></div><div id="facts"></div><div id="subtitle"></div>'
 q('labels').hidden=true
 frame.querySelector('#visual')!.append(space)
 document.body.className='screening'+(record?' recording':'')
 document.body.replaceChildren(frame)
 const svg=q('figure')
 let last=-1
 return (sec:number)=>{
  const t=Math.max(0,Math.min(sec,duration))
  const i=atTime(t),c=timeline[i]
  const changed=i!==last
  if(changed){
   q('sceneName').innerText=c.heading
   q('sceneNumber').innerText='Позиционный допуск    /    '+c.title
   q('facts').innerHTML=c.notes
   q('subtitle').innerText=c.line
   last=i
  }
  function figure(html:string){
   space.hidden=true;svg.hidden=false
   if(svg.innerHTML!==html)svg.innerHTML=html
  }
  function shot(az:number,angle:number,zoom:number,target:number[],fixture?:Fixture,params=a,ghost=false,touch:number|null=null){
   if(!view){figure(drawing(3,-1));return}
   space.hidden=false;svg.hidden=true
   view.direct(az,angle,zoom,target)
   view.update(3,params,g.diameter,ghost,-1,null,touch,fixture)
  }
  const sweep=(start:number,len:number)=>smooth((t-start)/len)
  if(t<12||t>=120){
   const blocked=t>=6
   const slide=t>=120?1:blocked?sweep(7.9,1.5):sweep(2.4,1.6)*(1-sweep(5,1))
   const gap=20-(blocked?8:20)*slide
   shot(.5+.24*sweep(0,6),1.02,.75,[0,0,-12+6*slide],{kind:'pins',gap},[blocked?60:40,0])
  }else if(t<19){
   const count=sweep(12.7,1.2)+sweep(15,1.2)+sweep(16.9,1.1)
   shot(-.55-.38*sweep(12,7),1.04,.72,[0,0,-7],{kind:'bases',count},[0,0])
  }else if(t<24)figure(drawing(3,-1))
  else if(t<32){
   const u=sweep(24.25,4.55),v=sweep(28.2,3.65)
   shot(.002+.55*u-.85*v,.003+.86*u-.84*v,1.00+2.65*u+2.25*v,[15*u,15*u,-4+v*3.8],undefined,a,t>=27)
  }else if(t<46)figure(plot(t<40?a:examples[3],0,50))
  else if(t<57){
   const u=sweep(47,3.6)
   const motion=t<50.6?null:t<55?Math.min(3.999,(t-50.6)/1.1):1.25+.26*sweep(55,1.4)
   shot(.44-.09*u,1.17-.6*u,.253*Math.pow(14.5,u),[15*u,15*u,53-54*u],{kind:'cmm',depth:2},a,false,motion)
  }else if(t<66)figure(profile(tilt,Math.round(1000*h*sweep(58.6,4.2))/1000))
  else if(t<82){
   const rotate=t>=74&&t<77
   const state={pin:9980,shift:0,side:t>=77?1:0,mounted:t>=66.6,zero:(t>=71.3&&t<74)||t>=79,
    insert:sweep(66.6,2.2),turn:rotate?(t-74)/3:undefined,
    lower:t<74?sweep(70,1.3):t>=77?sweep(77.6,1.4):undefined}
   shot(.46-.28*sweep(66,6),1.29,.516,[9,-6,31],{kind:'height',state})
  }else if(t<87)figure(drawing(3,-1,true))
  else if(t<96)figure(tolerancePlot(extra[3],t>=91))
  else if(t<105){
   const data=initialHoles()
   if(t>=101)data[3].d=10120
   const down=sweep(96.8,2.2)*(1-sweep(100,1))+sweep(101.5,1.7)
   shot(.68,1.03,.76,[0,0,-12+6*down],{kind:'pins',gap:20*(1-down),pattern:data},[80,80])
  }else if(t<110)figure(formPlot(form,4,4,true))
  else if(t<115)figure(formPlot(form,32,32,true))
  else figure(drawing(1,-1))
  const edge=[12,19,24,32,40,46,57,66,82,87,91,96,105,110,115,120].reduce((v,b)=>Math.min(v,Math.abs(t-b)),1)
  q('visual').style.opacity=String(.48+.52*smooth(edge/.24))
 }
}
export function player(view:View|undefined){
 const url=new URLSearchParams(location.search)
 const embedded=parent!==window
 const reduced=url.has('still')||matchMedia('(prefers-reduced-motion: reduce)').matches
 const record=url.has('record')
 const draw=stage(view,record)
 const start=Math.max(0,Math.min(duration,Number(url.get('show'))||0))
 if(record){
  draw(0)
  Object.assign(window,{showFrame:draw,filmData:timeline.map(({time,line})=>({time,line})),duration})
  return
 }
 const bar=document.createElement('div')
 bar.id='filmControls'
 bar.innerHTML='<div class="playerRow"><button id="filmPlay" class="primary">Смотреть</button><button id="earlier" aria-label="Предыдущая сцена">‹</button><select id="filmSelect" aria-label="Сцена"></select><button id="later" aria-label="Следующая сцена">›</button><button id="practice">К заданию</button></div>'+
 '<div class="playerRow"><input type="range" id="filmSeek" min="0" max="'+duration+'" step=".01" aria-label="Время показа"><output id="filmTime"></output><label><input id="questions" type="checkbox">Паузы для ответа</label><select id="pace" aria-label="Скорость показа"><option value=".5">×0,5</option><option value="1" selected>×1</option><option value="1.5">×1,5</option></select></div><div role="status" id="prompt"></div>'
 document.body.append(bar)
 const select=q('filmSelect') as HTMLSelectElement,seek=q('filmSeek') as HTMLInputElement
 const pauses=q('questions') as HTMLInputElement
 const pace=q('pace') as HTMLSelectElement
 const play=q('filmPlay')
 select.innerHTML=timeline.map((c,i)=>'<option value="'+i+'">'+c.heading+'</option>').join('')
 let time=start,raf=0,was=0,running=false
 const clock=(t:number)=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
 function stop(){
  cancelAnimationFrame(raf);running=false
  play.innerText=time>=duration?'Сначала':'Смотреть'
 }
 function seekTo(n:number){
  time=Math.min(duration,Math.max(0,n))
  const i=atTime(time)
  select.value=String(i);seek.value=String(time)
  q('filmTime').innerText=clock(time)+' / '+clock(duration)
  q('prompt').innerText=''
  draw(time)
  if(!running||time===duration)stop()
 }
 function tick(now:number){
  const end=time+(now-was)*Number(pace.value)/1000
  const limit=pauses.checked?breaks.find(t=>t>time&&t<=end):undefined
  was=now
  seekTo(limit??end)
  if(limit!==undefined){
   stop()
   q('prompt').innerText='Пауза для ответа. Обсудите вопрос и нажмите «Смотреть».'
  }
  if(running)raf=requestAnimationFrame(tick)
 }
 function toggle(){
  if(running){stop();return}
  if(time===duration)seekTo(0)
  was=performance.now();running=true;play.innerText='Пауза';raf=requestAnimationFrame(tick)
 }
 const jump=(i:number)=>{stop();seekTo(timeline[Math.max(0,Math.min(timeline.length-1,i))].time)}
 select.onchange=()=>jump(+select.value)
 q('earlier').onclick=()=>jump(atTime(time)-1)
 q('later').onclick=()=>jump(atTime(time)+1)
 play.onclick=toggle
 seek.oninput=()=>{stop();seekTo(+seek.value)}
 q('practice').onclick=()=>{
  stop()
  const part=timeline[atTime(time)].part
  if(embedded)parent.postMessage({type:'take-part',part},location.origin)
  else location.assign('?part='+['assembly','bases','theory','cmm','gauge','exam','report','mmc','caliber','form'][part])
 }
 if(embedded){
  const exit=document.createElement('button')
  exit.id='dismiss';exit.innerText='Закрыть'
  exit.onclick=()=>parent.postMessage({type:'leave-show'},location.origin)
  q('practice').after(exit)
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&embedded){q('dismiss').click();return}
  if(e.target!==document.body)return
  if(e.key===' '){e.preventDefault();toggle()}
  if(e.key==='ArrowRight')jump(atTime(time)+1)
  if(e.key==='ArrowLeft')jump(atTime(time)-1)
 })
 q('space').addEventListener('pointerdown',stop)
 q('space').addEventListener('wheel',stop)
 q('space').addEventListener('keydown',stop)
 seekTo(start)
 if(!reduced&&embedded)toggle()
}
