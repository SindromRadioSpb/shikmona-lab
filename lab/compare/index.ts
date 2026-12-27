import type {createBench} from '../bench/scene'
import {defaults,range,trace} from '../runout/physics'
import {connectSection,diagram} from './section'
import './style.css'

type Bench=Awaited<ReturnType<typeof createBench>>
type Camera='whole'|'dial'|'contact'
const initial=50, limit=defaults.limit
const cameras:Camera[]=['whole','contact','dial']

function canRender3D(){
 // The WebGL type still exists when a school browser disables GPU contexts.
 const test=document.createElement('canvas')
 test.width=test.height=1
 const gl=test.getContext('webgl2')
 if(!gl)return false
 gl.getExtension('WEBGL_lose_context')?.loseContext()
 return true
}

export type RoomIntegration={
 viewport:HTMLElement
 make:(el:HTMLElement)=>Promise<Bench>
 reading:(value:number,angle:number,initial:number)=>void
 camera:(key:Camera)=>void
 approach:()=>void
 outcome:(r:{min:number,max:number,delta:number})=>void
 drawing:HTMLElement
 transport:HTMLElement
 unavailable:()=>void
}
export async function showComparison(root:HTMLElement,signal:AbortSignal,reduced:boolean,room?:RoomIntegration):Promise<()=>void>{
 if(signal.aborted)return ()=>{}
 root.innerHTML=`<article class="comparison">
  <header><h1>Круглость и биение</h1>
   <nav aria-label="Связанные занятия"><a href="#/roundness">494 · Круглость</a><a href="#/runout">503 · Радиальное биение</a></nav>
  </header>
  <div class="cp-view">
   <div class="cp-rig">
    <div id="cp-viewport"></div>
    <span id="cp-loading" role="status">Готовим стенд…</span>
    <div id="cp-cameras" role="group" aria-label="Вид стенда" hidden>
     ${cameras.map((key,i)=>'<button id="cp-'+key+'">'+['Общий вид','Точка касания','Циферблат'][i]+'</button>').join('')}
    </div>
   </div>
   <div class="cp-drawing">
    ${diagram()}
    <div class="cp-key">
     <div role="group" id="cp-center-mode" aria-label="Центр границ на схеме">
      <button id="cp-free">По контуру</button><button id="cp-fixed">По оси</button>
     </div>
     <label class="cp-enlarge"><input type="checkbox" id="cp-zoom" checked> Смещение на схеме ×50</label>
    </div>
   </div>
  </div>
  <p id="cp-story" role="status"></p>
  <div class="cp-actions">
   <button id="cp-play">Один оборот</button>
   <label class="cp-range">Поворот вала <b id="cp-angle"></b><input id="cp-turn" type="range" min="0" max="360" step="1" aria-label="Угол поворота вала"></label>
   <label class="cp-hold"><input type="checkbox" id="cp-hold"> Пауза на 180°</label>
   <label class="cp-range">Смещение центра <b id="cp-e"></b><input id="cp-offset" type="range" min="0" max="80" step="5" aria-label="Смещение центра в микрометрах"></label>
   <button id="cp-align">Совместить центры</button>
   <button id="cp-reset">Сбросить</button>
  </div>
  <div class="cp-results">
   <section><h2>Отклонение от круглости <b>0 мкм</b></h2><p>Центр выбираем по контуру. От него до любой точки окружности одно и то же расстояние.</p></section>
   <section><h2>Радиальное биение <b id="cp-runout"></b></h2><p id="cp-why"></p></section>
  </div>
  <details><summary>Как устроен опыт</summary>
   <p>Два опорных центра задают базовую ось вращения. Смотрим на один поперечный срез в середине вала диаметром 20 мм. Зелёная метка на ободе вращается вместе с валом. Крест остаётся на оси.</p>
   <p>При проверке круглости ищем две окружности с общим центром, между которыми помещается контур. У идеального круга они совпадают. При проверке биения центр окружностей задан базовой осью.</p>
   <p>Микрометр (мкм) — тысячная доля миллиметра. Одно деление индикатора равно 10 мкм. В начале щуп уже поджат. При совпадении центров он показывает 205 мкм. Цифры на графике рассчитаны для идеального точечного щупа и округлены до 1 мкм.</p>
   <p>При увеличении на схеме меняется только смещение круга и связанный с ним ход щупа. 3D-стенд, график и расчёт сохраняют заданное смещение. Опыт не влияет на журнал.</p>
  </details>
 </article>`
 const elements=new Map(Array.from(root.querySelectorAll<HTMLElement>('[id^="cp-"]'),el=>[el.id.slice(3),el] as const))
 const get=(id:string)=>elements.get(id)!
 const input=(id:string)=>get(id) as HTMLInputElement
 const slider=input('turn'),offset=input('offset'),hold=input('hold'),zoom=input('zoom')
 const viewport=room?.viewport??get('viewport'),play=get('play'),story=get('story'),result=get('runout'),why=get('why')
 const section=connectSection(root)
 if(room){
  room.drawing.append(root.querySelector('.cp-drawing')!)
  room.transport.append(root.querySelector('.cp-actions')!)
  root.classList.add('in-room')
 }
 const part={eccentricity:initial,rise:0}
 let series=trace(part,0),bench:Bench|undefined,disposed=false
 let demonstrated=false
 let angle=0,playing=false,frame=0,started=0,manual=false
 let camera:Camera='whole',datum=false
 function focus(key:Camera,instant=false){
  camera=key
  room?.camera(key)
  for(const id of cameras)get(id).setAttribute('aria-pressed',String(id===key))
  bench?.focus(key,reduced||instant)
 }
 function caption(){
  const e=part.eccentricity
  if(angle===0)return e===0?'Центр круга совпал с осью вращения. Как поведёт себя стрелка?':
   'Сечение — идеальный круг. Его центр смещён. Будет ли двигаться стрелка?'
  if(angle<90)return e?'Следите за щупом. Круг поворачивается, а ось под щупом остаётся на месте.':
   'Центры совпадают. Метка на краю движется, а щуп остаётся на месте.'
  if(angle<180)return e?'Зелёная точка опускается ниже креста. Что произойдёт с отсчётом?':'Сравните высоту щупа сейчас и в начале оборота.'
  if(angle===180)return e?`Пол-оборота. Было ${series[0]} мкм, стало ${series[180]} мкм. Какова разница?`:'Пол-оборота. Отсчёт такой же, как в начале.'
  if(angle<360)return e?'Щуп снова поднимается. Сечение при этом остаётся круглым.':'Отсчёт постоянный. Какой размах получится за оборот?'
  if(!e)return 'Центры совпали. Биение исчезло, а форма сечения осталась прежней.'
  return datum?'У этого круга биение вдвое больше смещения центра. Совместите центры и сравните.':
   'Центр выбран по контуру. Обе границы совпали с окружностью. Проверьте «По оси».'
 }
 function draw(next:number){
  const ended=next===360&&angle<360
  if(ended){datum=true;demonstrated=true}
  angle=next
  slider.value=String(angle)
  get('angle').textContent=angle+'°'
  get('free').setAttribute('aria-pressed',String(!datum))
  get('fixed').setAttribute('aria-pressed',String(datum))
  section(part,series,angle,zoom.checked?50:1,datum)
  bench?.update(part,0,angle)
  room?.reading(series[angle],angle,series[0])
  const text=caption()
  if(story.textContent!==text)story.textContent=text
  const complete=angle===360
  if(complete){
   const {min,max,delta}=range(series)
   const grade=delta>limit?'вне допуска':delta===limit?'на границе допуска':'в допуске'
   result.textContent=delta+' мкм'
   result.classList.toggle('cp-fail',delta>limit)
   if(ended)room?.outcome({min,max,delta})
   why.textContent=`${max} − ${min} = ${delta} мкм. При допуске ${limit} мкм сечение ${grade}.`
  }else if(result.textContent!=='? мкм'){
   result.textContent='? мкм'
   result.classList.remove('cp-fail')
   why.textContent=`Ось задают опоры. За полный оборот найдём разность наибольшего и наименьшего отсчётов. Допуск ${limit} мкм.`
  }
 }
 function stop(){
  playing=false
  cancelAnimationFrame(frame)
  play.textContent=angle===360?'Ещё оборот':angle?'Продолжить':'Один оборот'
 }
 function tick(now:number){
  const next=Math.min(360,Math.max(angle,Math.floor((now-started)*.045)))
  const pause=hold.checked&&angle<180&&next>=180
  const target=pause?180:next
  if(!manual&&!reduced&&(!room||!demonstrated)){
   if(room){
    if(angle<34&&target>=34){room.approach();focus('whole')}
    if(angle<78&&target>=78)focus('contact')
    if(angle<132&&target>=132)focus('dial')
   }else{
    if(angle<10&&target>=10)focus('contact')
    if(angle<85&&target>=85)focus('dial')
   }
  }
  if(target!==angle)draw(target)
  if(pause||angle===360)stop()
  else frame=requestAnimationFrame(tick)
 }
 function setOffset(value:number){
  part.eccentricity=value
  series=trace(part,0)
  offset.value=String(value)
  offset.setAttribute('aria-valuetext',value+' мкм')
  get('e').textContent=value+' мкм'
  draw(angle)
  stop()
 }
 play.onclick=()=>{
  if(playing){stop();return}
  if(angle===360)draw(0)
  playing=true
  play.textContent='Пауза'
  started=performance.now()-angle/.045
  frame=requestAnimationFrame(tick)
 }
 slider.oninput=()=>{draw(+slider.value);stop()}
 offset.oninput=()=>setOffset(+offset.value)
 zoom.onchange=()=>draw(angle)
 function bounds(fixed:boolean){
  stop()
  datum=fixed
  draw(angle)
  story.textContent=!part.eccentricity?'Оба способа дают один центр. В этой модели обе границы совпадают.':
   fixed?'Для биения центр задаёт ось. Синяя полоса охватывает весь контур.':
    'Для круглости подбираем центр по контуру. Обе окружности слились в одну линию.'
 }
 get('free').onclick=()=>bounds(false)
 get('fixed').onclick=()=>bounds(true)
 get('align').onclick=()=>setOffset(0)
 get('reset').onclick=()=>{
  angle=0;manual=false;datum=false;demonstrated=false;hold.checked=false;zoom.checked=true
  setOffset(initial)
  focus('whole',true)
 }
 for(const key of cameras)get(key).onclick=()=>{manual=true;focus(key)}
 for(const event of ['pointerdown','wheel','keydown'])viewport.addEventListener(event,()=>{manual=true;stop()},{signal})
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()},{signal})
 function close(){
  if(disposed)return
  disposed=true
  stop()
  bench?.dispose()
 }
 signal.addEventListener('abort',close,{once:true})
 setOffset(initial)
 // Start with a working diagram even when WebGL or a model asset is unavailable.
 function fallback(){
  if(disposed)return
  bench?.dispose()
  bench=undefined
  room?.unavailable()
  root.querySelector('.comparison')!.classList.add('cp-flat')
  get('cameras').hidden=true
  get('loading').hidden=false
  get('loading').textContent='3D-стенд недоступен. Проведите опыт на схеме.'
 }
 async function mountBench(){
  if(!canRender3D())return fallback()
  const {createBench}=await import('../bench/scene')
  if(disposed)return
  const rig=await (room?room.make(viewport):createBench(viewport))
  if(disposed){rig.dispose();return}
  bench=rig
  rig.update(part,0,angle)
  focus(camera,true)
  get('cameras').hidden=false
  get('loading').hidden=true
  viewport.querySelector('canvas')?.addEventListener('webglcontextlost',fallback,{signal})
 }
 void mountBench().catch(fallback)
 return close
}
