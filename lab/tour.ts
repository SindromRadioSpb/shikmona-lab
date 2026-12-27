import {displayFixed} from './decimal'
import {createBench} from './bench/scene'
import {buildBench} from './planes/bench'
import {defaults,read,reference} from './runout/physics'
import {contact,path,evaluate} from './planes/model'
import './planes/planes.css'
import './tour.css'
const duration=44
const clamp=(v:number)=>Math.min(1,Math.max(0,v))
const smooth=(v:number)=>clamp(v)**2*(3-2*clamp(v))
const num=(n:number)=>displayFixed(n/1000,3)
const one=reference(defaults,false,-80),all=reference(defaults,true,-80)
const flat=evaluate('flatness',0,511)!,parallel=evaluate('parallelism',0,511)!
export const shots=[
 [0,'Оправка между центрами','Изменится ли результат, если переставить индикатор вдоль одной и той же детали?'],
 [4,'Точка контакта','Наконечник касается вала. Его ход очень мал. Следите за стрелкой при вращении вала.'],
 [8,'Одна окружность','В одном сечении вычитаем наименьшее показание из наибольшего.'],
 [12,'Весь участок','При переносе поднимаем щуп. Ноль остаётся общим. Каким будет размах на всём участке?'],
 [20,'Два разных вывода',`Общий максимум минус общий минимум. ${num(all.max)} − ${num(all.min)} = ${num(all.delta)} мм.`],
 [23,'Как измерить плоскость?','Возьмём другую деталь. Щуп координатной машины измеряет девять высот.'],
 [27,'Сетка касаний','На поверхности есть наклон и небольшая выпуклость. Как отделить одно от другого?'],
 [33,'Плоскостность','Ищем самый узкий слой для девяти точек. Что изменится, если запретить наклон границ?'],
 [38,'Параллельность','Нижняя грань задаёт базу A. Обе границы параллельны ей. Какая оценка получилась по тем же точкам?']
] as const
function band(t:number){
 const f=smooth((t-38)/1.15)
 const lo=(v:number)=>flat.low(v,0)*(1-f)+parallel.low(v,0)*f
 const hi=(v:number)=>flat.high(v,0)*(1-f)+parallel.high(v,0)*f
 const Y=(v:number)=>134-v*1.16,X=(x:number)=>224+x*4.4
 return `<svg viewBox="0 0 448 262" aria-label="Две границы слоя и профиль по центру измеренного участка">
  <path d="M18 227H428" stroke="#223943" stroke-width="3"/>
  <polygon points="${X(-40)},${Y(lo(-40))} ${X(40)},${Y(lo(40))} ${X(40)},${Y(hi(40))} ${X(-40)},${Y(hi(-40))}" fill="#559d881f" stroke="#007060" stroke-width="2" stroke-dasharray="6 4"/>
  <path d="M48 ${Y(-50)}L224 ${Y(30)}L400 ${Y(50)}" stroke="#354c63" stroke-width="3" fill="none"/>
  ${[3,4,5].map(i=>{const p=contact(0,i);return '<circle cx="'+X(p.x)+'" cy="'+Y(p.h)+'" r="6" fill="#d16c26"/>'}).join('')}
  <text x="224" y="29">Средний ряд · высоты увеличены</text><text x="224" y="254">${t<38?'Нижняя грань':'База A'}</text>
 </svg>`
}
export async function showTour(root:HTMLElement,signal:AbortSignal,reduced:boolean){
 root.innerHTML=`<article class="director">
  <div class="dir-top"><b id="scene-title"></b><span>Допуски формы и расположения</span></div>
  <div class="dir-frame"><div class="dir-stage"><div id="shaft-scene"></div><div id="surface-scene"></div></div><div id="scene-info"></div></div>
  <div id="scene-line"></div>
  <nav class="dir-nav" aria-label="Управление показом">
  <button id="play-scene">Смотреть</button><output id="scene-clock"></output>
  <input type="range" min="0" max="${duration}" step=".01" id="scene-time" aria-label="Время показа">
  <select id="shot" aria-label="Выбрать сцену">${shots.map(([at,title])=>'<option value="'+at+'">'+title+'</option>').join('')}</select>
  <label><input type="checkbox" id="discuss">Паузы для ответа</label><a id="lesson-link" href="#/runout">К опыту</a>
  </nav></article>`
 const get=(id:string)=>root.querySelector<HTMLElement>('#'+id)!
 const slider=get('scene-time') as HTMLInputElement,select=get('shot') as HTMLSelectElement
 const ask=get('discuss') as HTMLInputElement,play=get('play-scene')
 const shaft=get('shaft-scene'),plate=get('surface-scene')
 const bench=await createBench(shaft)
 if(signal.aborted){bench.dispose();return ()=>{}}
 let grid:ReturnType<typeof buildBench>
 try{grid=buildBench(plate)}catch(err){bench.dispose();throw err}
 let time=0,playing=false,raf=0,start=0,previous=-1,held=-1
 const data=(label:string,v:string)=>'<div><small>'+label+'</small><strong>'+v+'</strong></div>'
 function draw(t:number){
  time=Math.max(0,Math.min(t,duration))
  const i=shots.filter(s=>s[0]<=time+1e-7).length-1
  const [at,title,line]=shots[i]
  if(previous!==i){
   get('scene-title').innerText=title
   get('scene-line').innerText=line
   select.value=String(at)
   get('lesson-link').setAttribute('href','#/'+(i<3?'runout':i<5?'total':i<8?'flatness':'parallelism'))
   previous=i
  }
  slider.value=String(time)
  get('scene-clock').innerText='0:'+String(Math.floor(time)).padStart(2,'0')+' / 0:44'
  const still=t<2.25?0:t>=9.5&&t<11.78?1:t>=20&&t<23?2:t>=23&&t<23.6?3:t>=33&&t<38?4:t>=39.15?5:-1
  if(still>=0&&still===held)return
  held=still
  const info=get('scene-info')
  shaft.style.visibility=t<23?'visible':'hidden'
  plate.style.visibility=t>=23?'visible':'hidden'
  if(t<23){
   const sweep=(at:number)=>clamp((t-at)/1.85)
   const moving=(at:number)=>smooth((t-at)/1.3)
   const lift=(at:number)=>smooth((t-at+.42)/.42)*(1-smooth((t-at-1.3)/.42))
   const travel=Math.max(lift(12.2),lift(16.3))
   const x=-80+80*moving(12.2)+80*moving(16.3)
   const deg=360*(clamp((t-5.2)/4.2)+sweep(13.95)+sweep(18.1))
   bench.update(defaults,x,deg,travel)
   if(t<5.2)bench.shot('whole','contact',(t-2.25)/2.9)
   else if(t<12)bench.shot('contact','dial',(t-5.65)/2)
   else bench.shot('dial','whole',(t-12)/1.75)
   if(t<4)info.innerHTML=data('Стальная оправка','Ø20 × 200 мм')+data('Допуск','0,080 мм')
   else if(t<9.5)info.innerHTML=data('Показание модели',num(read(defaults,x,deg))+' мм')+data('Угол',Math.round(deg)+'°')+data('Цена деления индикатора','0,01 мм')
   else if(t<11.78)info.innerHTML=data('Максимум минус минимум, мм',num(one.max)+' − '+num(one.min))+data('Размах в сечении',num(one.delta)+' мм')
   else if(t<20)info.innerHTML=data('Координата вдоль оси',Math.round(x)+' мм')+data('Показание модели',travel>.001?'Подъём щупа':num(read(defaults,x,deg))+' мм')
   else info.innerHTML=data('Сечение · в допуске, мм',num(one.delta)+' ≤ 0,080')+data('Участок 160 мм · вне допуска, мм',num(all.delta)+' > 0,080')+data('В этой модели радиус меняется линейно, а смещение центра постоянно.','')
  }else{
   // The real scan pauses at point 5 while the camera shows the ruby.
   // Time and measured shape are shared by seeking, live playback and FFmpeg.
   const contactTime=25+4.68*6.6/9
   const u=clamp((t-25-1.1*clamp((t-contactTime)/1.1))/6.6)*9
   const j=Math.min(8,Math.floor(u)),prev=contact(0,path[Math.max(0,j-1)]),point=contact(0,path[j])
   const q=u-j,k=smooth(q/.35)
   const tip={x:prev.x+(point.x-prev.x)*k,y:prev.y+(point.y-prev.y)*k,z:19-(9-point.h/1000)*smooth((q-.37)/.26)*smooth((1-q)/.24)}
   const n=Math.min(9,j+(q>.625?1:0))
   grid.update(0,path[j],path.slice(0,n).reduce((s,id)=>s|(1<<id),0),tip)
   if(t<27.25)grid.shot(clamp((t-23.6)/2.2))
   else grid.shot(clamp((t-27.25)/1.14)*(1-clamp((t-29.53)/1.12)),'part','contact')
   info.innerHTML=t<33?data('Сетка','3 × 3')+data('Измерено',n+' из 9')+data('Допуск','0,060 мм'):
    band(t)+(t>=38&&t<39.15?data('Ориентация меняется','Выравниваем по базе A'):data(t<38?'Границы свободны':'Ориентация задана',num(t<38?flat.distance:parallel.distance)+(t<38?' ≤ ':' > ')+'0,060 мм'))
  }
 }
 function stop(){held=-1;cancelAnimationFrame(raf);playing=false;play.innerText=time>=duration?'Сначала':'Смотреть'}
 function tick(now:number){
  const next=Math.max(time,Math.min(duration,(now-start)/1000))
  const pause=ask.checked?[3.85,17.8,32.9,37.5].find(n=>time+1e-6<n&&n<=next):undefined
  draw(pause??next)
  if(pause!==undefined||time>=duration)stop()
  else raf=requestAnimationFrame(tick)
 }
 play.onclick=()=>{
  if(playing){stop();return}
  if(time>=duration)draw(0)
  playing=true;play.innerText='Пауза';start=performance.now()-1000*time
  raf=requestAnimationFrame(tick)
 }
 slider.oninput=()=>{draw(+slider.value);stop()}
 select.onchange=()=>{draw(+select.value===38?39.2:+select.value);stop()}
 for(const action of ['pointerdown','wheel','keydown'])root.querySelector('.dir-stage')!.addEventListener(action,stop,{signal})
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()},{signal})
 draw(0)
 if(location.search.includes('render'))Object.assign(window,{labFrame:draw})
 else if(!reduced)play.click()
 return ()=>{stop();bench.dispose();grid.dispose()}
}
