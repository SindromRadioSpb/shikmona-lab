import './style.css'
import {roomVolume,setRoomVolume,workshopSound} from './roomSound'
import {catalog} from '../catalog'
import {viewpoints,shot} from './harbor/viewpoints'
import type {Landmark,SiteView} from './exterior'
import referencePools from './harbor/reference-pools.jpg'
import referenceRoof from './harbor/reference-aerial.jpg'
import hall from './assets/sea.jpg'
import bench from './assets/sea-bench.jpg'
import institute from './assets/sea-detail.jpg'

type Reference={image:string,credit:string,url:string}
// Only the requested still is fetched. These frames are captured by Chrome
// from the same cameras in the production bundle, with the controls hidden.
const previews=import.meta.glob('./harbor/preview/*.webp',{eager:true,query:'?url',import:'default'}) as Record<string,string>
const fieldImages=import.meta.glob('./harbor/selected/view-*.jpg',{eager:true,query:'?url',import:'default'}) as Record<string,string>
function field(file:string,number:number):Reference{
 const image=fieldImages['./harbor/selected/view-'+file+'.jpg']
 return {image,credit:'Избранное №'+number+' · '+file+'.jpg',url:image}
}
const references:Partial<Record<Landmark,Reference[]>>={
 swash:[field('143',18),field('162',23)],
 strand:[field('162',23),field('140_panorama',20),field('143',18)],
 lane:[field('106',15),field('031',6)],
 pools:[{image:referencePools,credit:'Ор Бялик, 2025 · CC0',url:shot('pools').source!},field('143',18),field('162',23)],
 facade:[field('006',3),field('001',2),field('046',9),field('041',8),field('095',13)],
 gallery:[field('031',6),field('026',5),field('106',15),field('150_panorama',20)],
 rear:[field('125',16),field('102',14)],tower:[field('031',6),field('006',3),field('046',9)],
 district:[field('085',12),field('047',10)],
 headland:[field('065',11),field('047',10)],hillside:[field('085',12),field('047',10)],
 yard:[field('037',7),field('125',16),field('162',23)],piers:[field('144',19),field('006',3)],
 boulders:[field('022',4),field('140_panorama',17),field('143',18)],passage:[field('152_panorama',21),field('144',19)],
 sea:[field('028',1),field('143',18)],slip:[field('153_panorama',22),field('162',23)],
 aerial:[{image:referenceRoof,credit:'Элдар Эльдади, 2021 · CC BY-SA 4.0',url:shot('aerial').source!},field('065',11)]
}
const shots:Record<SiteView,{name:string,poster:string,notes:string}>={
 room:{name:'Зал',poster:hall,notes:'Интерьер мастерской — художественная реконструкция. За окном виден институт у Тель-Шикмоны.'},
 bench:{name:'Верстак',poster:bench,notes:'Приблизьте наконечник и поверните вал, чтобы проследить движение стрелки.'},
 detail:{name:'Институт',poster:institute,notes:'Вид от окна. Колесо или кнопки масштаба приближают фасад.'},
 orbit:{name:'Прогулка',poster:institute,notes:'Перетаскивайте изображение, чтобы осмотреться, и двигайтесь по площадке.'}
}
export async function showTide(host:HTMLElement,signal:AbortSignal,reduced:boolean){
 const locationKey=location.hash.split('/')[2] as SiteView
 let mode:SiteView=Object.hasOwn(shots,locationKey)?locationKey:'room',paused=reduced,rotating=false
 const hashParts=location.hash.split('/')
 let selected:Landmark=Object.hasOwn(viewpoints,hashParts[3])?hashParts[3] as Landmark:'passage'
 let day=true
 try{day=localStorage.getItem('marine.daylight')!=='off'}catch{}
 let sunset=mode==='orbit'&&hashParts.includes('sunset')
 if(mode==='orbit'&&(hashParts.includes('day')||sunset))day=true
 if(mode==='orbit'&&hashParts.includes('rain'))day=false
 let lampOn=true,observing=hashParts.includes('photo')||!['passage','yard','gallery','lane','strand','promenade','survey'].includes(selected)&&!(selected==='facade'&&hashParts.includes('walk'))||!!hashParts[3]&&selected!=='passage'&&!hashParts.includes('walk')
 let resumeInitial=!hashParts[3]||performance.getEntriesByType('navigation').some(e=>(e as PerformanceNavigationTiming).type==='reload')&&!observing
 const preview=()=>mode==='orbit'?
  previews['./harbor/preview/'+(sunset?'sunset':day?'day':'rain')+'-'+(observing?'observe':'walk')+'-'+selected+'.webp']??institute:shots[mode].poster
 let app:Awaited<ReturnType<typeof import('./exterior').openSiteView>>=null
 host.innerHTML=`<article class="tide"><header class="tide-head"><div><small>Шикмона · Хайфа</small><h1>Приливная станция</h1></div><a id="visitor-lesson" hidden>Вернуться к занятию</a></header>
 <section class="tide-scene harbor-stage"><img id="harbor-poster" fetchpriority="high" src="${preview()}" alt=""><div id="harbor-live"></div>
 <nav class="tide-view" aria-label="Расположение камеры">${Object.entries(shots).map(([key,s])=>'<button data-view="'+key+'">'+s.name+'</button>').join('')}</nav>
 <span id="harbor-load" role="status">Готовим трёхмерную сцену…</span>
 <div id="visitor-pad" hidden aria-label="Управление движением"><button data-move="w" aria-label="Вперёд">↑</button><button data-move="a" aria-label="Влево">←</button><button data-move="s" aria-label="Назад">↓</button><button data-move="d" aria-label="Вправо">→</button></div>
 <div id="visitor-actions" hidden><button id="visitor-jump" aria-label="Прыжок">⤒</button></div>
 <p id="visitor-hint" hidden><span>Щёлкните по сцене, чтобы управлять мышью</span><span><kbd>W A S D</kbd> идти</span><span><kbd>Shift</kbd> бежать</span><span><kbd>Space</kbd> прыгнуть или взобраться</span><span><kbd>Esc</kbd> освободить мышь</span></p>
 <div class="harbor-zoom"><button id="harbor-plus" aria-label="Приблизить">+</button><button id="harbor-minus" aria-label="Отдалить">−</button><button id="harbor-home" aria-label="Вернуть исходный ракурс">↺</button></div></section>
 <nav id="harbor-bench-spots" aria-label="Детали стенда" hidden><button data-close="stand">Весь стенд</button><button data-close="dial">Циферблат</button><button data-close="tip">Точка касания</button></nav>
 <section id="harbor-spots" hidden><div class="visitor-location"><small id="visitor-kind"></small><strong id="visitor-place"></strong></div><label class="visitor-picker">Места <select id="visitor-places" aria-label="Выбрать место"><optgroup label="Прогулка"><option value="walk:passage">Под корпусом</option><option value="walk:yard">У служебного двора</option><option value="walk:gallery">Подход с суши</option><option value="walk:facade">Входная лестница</option><option value="walk:lane">Служебный проезд</option><option value="walk:strand">Береговая тропа</option><option value="walk:promenade">На холме Тель-Шикмона</option><option value="walk:survey">Полевые наблюдения</option></optgroup><optgroup label="Наблюдение">${Object.entries(viewpoints).map(([k,p])=>'<option value="observe:'+k+'">'+p.title+'</option>').join('')}</optgroup></select></label><button id="visitor-return" hidden>Вернуться к прогулке</button><details id="visitor-help"><summary>Управление</summary><p>Щёлкните по сцене, чтобы управлять взглядом мышью, или перетаскивайте изображение. WASD перемещают, Shift включает бег, пробел — прыжок. Перед камнем или низкой стенкой прыжок поднимает вас наверх. На телефоне ведите джойстик, за его краем начинается бег. Стрелки клавиатуры поворачивают голову.</p><p>Наблюдение не меняет положение прогулки. Переход между местами может перенести вас в другую доступную часть модели.</p></details></section>
 <div id="visitor-notice" role="status" hidden>Здесь нет проверенного прохода. Открыт исходный обзорный ракурс.</div>
 <div class="tide-toolbar"><div id="harbor-light" role="group" aria-label="Погода и свет" hidden><button id="harbor-day" aria-pressed="false">День</button><button id="harbor-sunset" aria-pressed="false">Закат</button><button id="harbor-rain" aria-pressed="false">Дождь</button></div><button id="harbor-waves"></button><button id="harbor-lamp" aria-pressed="true">Погасить лампу</button><button id="harbor-turn" hidden></button><button id="tide-fullscreen">Во весь экран</button>
 <label>Громкость <input type="range" id="tide-level" aria-label="Громкость окружения" min="0" max="100"></label></div>
 <p id="tide-description"></p><button id="harbor-compare" hidden>Сравнить с фотографией</button>
 <dialog id="harbor-comparison" aria-labelledby="comparison-title"><header><h2 id="comparison-title"></h2><form method="dialog"><button>Закрыть</button></form></header>
 <label id="comparison-choice" hidden>Фотография для сверки <select id="comparison-photos"></select></label>
 <div><figure><figcaption>Фотография · <a id="comparison-credit" target="_blank" rel="noopener"></a></figcaption><img id="comparison-ref" alt="Фрагмент натурной фотографии"></figure>
 <figure><figcaption id="comparison-view"></figcaption><img id="comparison-render" alt="Исходный ракурс трёхмерной модели"></figure></div></dialog><footer><a href="https://www.ocean.org.il/" target="_blank" rel="noopener">Об институте ↗</a><a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a><details class="harbor-credits"><summary>Фотографии и лицензии</summary>
 <p>«<a href="https://orangefreesounds.com/train-noise/">Train Noise</a>» · Alexander, Orange Free Sounds · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> · 2015. Фрагмент переведён в моно, отфильтрован и озвучен в пространстве.</p>
 <p>Для реконструкции использованы 23 избранные фотографии. Их номера указаны в окне сравнения.</p>
 <p>Берег, остекление южного фасада и участок неба — <a href="https://commons.wikimedia.org/wiki/File:Israeli_national_institute_of_oceanography_at_Tel_Shikmona.jpg">Ор Бялик, 2025</a> (CC0).</p>
 <p>Фрагменты двора, кровли, воды и растительности адаптированы из <a href="https://commons.wikimedia.org/wiki/File:Haifa_Oceanographic_Institute_air_dec_2021.jpg">аэрофотографии Элдара Эльдади, 2021</a>. Для этих текстур действует <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.</p>
 <p>Земная поверхность <a href="https://registry.opendata.aws/sentinel-2-l2a-cogs/">Contains modified Copernicus Sentinel data (2023)</a> · Рельеф <a href="https://registry.opendata.aws/terrain-tiles/">Terrain Tiles</a> · Картография <a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL 1.0</a> · <a href="https://www.openstreetmap.org/way/1067745652">OSM 1067745652</a> · <a href="#" id="harbor-data" download="shikmona-geography.json">Данные карты</a> · Текстуры <a href="https://polyhaven.com/">Poly Haven</a> (CC0).</p></details></footer></article>`
 const get=<T extends HTMLElement=HTMLElement>(id:string)=>host.querySelector<T>('#'+id)!
 try{const route=sessionStorage.getItem('shikmona.visitor.lesson')??'';const match=route.match(/^#\/([A-Za-z][A-Za-z0-9]*)(?:\/(explore|study|check))?$/);if(match&&catalog.some(d=>d.id===match[1])){const link=get<HTMLAnchorElement>('visitor-lesson');link.href=route;link.hidden=false}}catch{}
 get('harbor-data').onclick=async e=>{
  e.preventDefault()
  const [map,city,plants,transit,cycle]=await Promise.all([import('./harbor/geography.json'),import('./harbor/landscapeCity.json'),import('./harbor/landscapePlants.json'),import('./harbor/yardSurveyTransit.json'),import('./harbor/cycleRoute.json')])
  const data={...map.default,detailedBuildings:city.default,plantCover:plants.default,coastalTransit:transit.default,coastalCycleRoute:cycle.default,attribution:'© OpenStreetMap contributors, ODbL 1.0. Contains modified Copernicus Sentinel data (2023).'}
  const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
  const link=document.createElement('a');link.href=url;link.download='shikmona-geography.json';link.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
 }
 const live=get('harbor-live'),poster=get<HTMLImageElement>('harbor-poster'),status=get('harbor-load')
 const waves=get<HTMLButtonElement>('harbor-waves'),turn=get<HTMLButtonElement>('harbor-turn')
 function mark(selector:string,key:string,val:string){
  host.querySelectorAll<HTMLButtonElement>(selector).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset[key]===val)))
 }
 function labels(){
  waves.textContent=mode==='orbit'?(paused?'Продолжить движение':'Остановить движение'):(paused?'Включить ':'Приостановить ')+'волны и дождь'
  turn.textContent=rotating?'Остановить вал':'Вращать вал'
  waves.setAttribute('aria-pressed',String(!paused));turn.setAttribute('aria-pressed',String(rotating))
 }
 // WebKit caps history mutations during rapid selection with a keyboard.
 // Coalesce bursts, but keep the final camera and light in the shared link.
 let addressTimer=0,lastWrite=-Infinity,lastSky=''
 signal.addEventListener('abort',()=>clearTimeout(addressTimer),{once:true})
 function updateAddress(){
  const tail=mode==='orbit'?'/'+selected+(observing?'/photo':'/walk')+(sunset?'/sunset':day?'/day':'/rain'):''
  const hash=mode==='room'?'#/tide':'#/tide/'+mode+tail
  const sky=mode+(sunset?'sunset':day?'day':'rain')
  clearTimeout(addressTimer)
  if(location.hash===hash)return
  const write=()=>{
   if(signal.aborted||location.hash.split('/')[1]!=='tide')return
   history.replaceState(history.state,'',hash)
   lastWrite=performance.now();lastSky=sky
  }
  const delay=135-(performance.now()-lastWrite)
  if(delay>0&&lastSky===sky)addressTimer=window.setTimeout(write,delay)
  else write()
 }
 function describeSpot(){
  const note=get('tide-description'),point=shot(selected)
  const hints:Partial<Record<Landmark,string>>={
   passage:'Пройдите под перекрытием к светлому проёму. За опорой дорожка выходит на песок. Вдоль воды можно дойти до береговой тропы.',
   survey:'Обойдите штатив со стороны тропы. За прибором виден синий полевой навес на растяжках.',
   promenade:'Идите по светлой дорожке мимо стендов. У подножия холма сверните на тропу вдоль моря, чтобы обойти холм по кругу.',
   strand:'Идите к институту вдоль воды. У выступающих камней сверните на узкую дорожку под корпусом.',
   facade:'Подойдите к стеклянным дверям. За ними видны тамбур и панно с видом на риф. Обстановка воссоздана по предположению.',
   gallery:'Посмотрите в окна рядом с пальмой. Оборудование лаборатории за стеклом показано условно.'
  }
  note.textContent=observing?point.description:hints[selected]??'Вы находитесь в едином мире. Осматривайтесь на месте или двигайтесь по доступной поверхности.'
  get('visitor-kind').textContent=observing?'Наблюдение':'Прогулка'
  get('visitor-place').textContent=!observing&&selected==='gallery'?'Подход с суши':!observing&&selected==='facade'?'Входная лестница':point.title
  get<HTMLSelectElement>('visitor-places').value=(observing?'observe:':'walk:')+selected
  get('visitor-return').hidden=!observing||!app
  get('visitor-pad').hidden=get('visitor-actions').hidden=get('visitor-hint').hidden=mode!=='orbit'||observing||!app
  get('harbor-plus').hidden=mode==='orbit'&&!observing
  get('harbor-minus').hidden=mode==='orbit'&&!observing
  get('harbor-compare').hidden=mode!=='orbit'||!app||!references[selected]
  if(observing&&point.source){const ref=document.createElement('a');ref.href=point.source;ref.textContent='Исходная фотография ↗';ref.target='_blank';ref.rel='noopener';note.append(' ',ref)}
 }
 function view(v:SiteView,keepCamera=false){
  mode=v;updateAddress();mark('[data-view]','view',v);if(!app){poster.src=preview();poster.alt=v==='orbit'?shot(selected).title:shots[v].name}
  get('tide-description').textContent=shots[v].notes
  get('harbor-compare').hidden=true;get('visitor-pad').hidden=get('visitor-actions').hidden=get('visitor-hint').hidden=true;get('harbor-plus').hidden=false;get('harbor-minus').hidden=false;get('visitor-notice').hidden=true
  // The stills are exact exports of each place in each sky. They are
  // independently usable even before the 3D module has downloaded.
  get('harbor-light').hidden=v!=='orbit'
  get('harbor-spots').hidden=v!=='orbit'
  host.querySelector<HTMLElement>('.harbor-zoom')!.hidden=!app
  turn.hidden=v!=='bench'||!app
  get('harbor-bench-spots').hidden=v!=='bench'||!app
  get('harbor-lamp').hidden=!app||v==='orbit'||v==='detail'
  mark('[data-close]','close','stand')
  if(v!=='bench'){rotating=false;app?.shaft(false);labels()}
  if(!keepCamera)app?.switchTo(v,true,selected)
  if(v==='orbit'){describeSpot();showLight();if(!keepCamera)app?.daylight(day,sunset)}
  workshopSound(v==='orbit'?(!observing&&selected==='passage'?'seaward-passage':day?'sunshore':'shore'):v==='bench'?'measurement':v==='room'?'room':'detail')
 }
 host.querySelectorAll<HTMLButtonElement>('[data-view]').forEach(b=>b.onclick=()=>{const next=b.dataset.view as SiteView;if(next!==mode)view(next)})
 live.addEventListener('visitor-mode',e=>{const detail=(e as CustomEvent<{mode:'walk'|'observe',spot:Landmark}>).detail;selected=detail.spot;observing=detail.mode==='observe';if(mode==='orbit'){describeSpot();updateAddress()}},{signal})
 live.addEventListener('visitor-unavailable',()=>{get('visitor-notice').hidden=false},{signal})
 get<HTMLSelectElement>('visitor-places').onchange=e=>{
  const [kind,place]=(e.target as HTMLSelectElement).value.split(':')
  get('visitor-notice').hidden=true
  if(!app){
   selected=place as Landmark;observing=kind==='observe';resumeInitial=false
   view('orbit',true)
  }else if(kind==='walk')app.walkTo(place as Landmark)
  else app.observeAt(place as Landmark)
 }
 get('visitor-return').onclick=()=>{get('visitor-notice').hidden=true;app?.resumeWalk()}
 host.querySelectorAll<HTMLButtonElement>('[data-move]').forEach(b=>{const direction=b.dataset.move!;b.onkeydown=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();app?.holdMove(direction,true)}};b.onkeyup=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();app?.holdMove(direction,false)}};b.onblur=()=>app?.holdMove(direction,false)})
 // The arrows sit inside one analogue stick. Pushing past its rim runs.
 const pad=get('visitor-pad');let thumb=-1
 const steer=(e:PointerEvent)=>{
  const r=pad.getBoundingClientRect(),reach=r.width/2
  const x=(e.clientX-r.left-reach)/reach,y=(e.clientY-r.top-r.height/2)/reach,d=Math.hypot(x,y),k=d<.16?0:Math.min(1,d/.62)/d
  app?.holdStick(-y*k,x*k,d>1.05)
  const shown=Math.min(1,1/Math.max(.001,d))
  pad.style.setProperty('--stick-x',(x*shown*50).toFixed(1)+'%');pad.style.setProperty('--stick-y',(y*shown*50).toFixed(1)+'%');pad.dataset.pace=d>1.05?'run':'walk'
 }
 const letGo=(e:PointerEvent)=>{if(e.pointerId!==thumb)return;thumb=-1;delete pad.dataset.pace;pad.style.removeProperty('--stick-x');pad.style.removeProperty('--stick-y');app?.holdStick(0,0,false)}
 pad.onpointerdown=e=>{if(thumb!==-1)return;e.preventDefault();thumb=e.pointerId;pad.setPointerCapture(thumb);steer(e)}
 pad.onpointermove=e=>{if(e.pointerId===thumb)steer(e)}
 pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=letGo
 const leap=get<HTMLButtonElement>('visitor-jump');leap.onpointerdown=e=>{e.preventDefault();app?.jump()};leap.onkeydown=e=>{if((e.key===' '||e.key==='Enter')&&!e.repeat){e.preventDefault();app?.jump()}}
 host.querySelectorAll<HTMLButtonElement>('[data-close]').forEach(b=>b.onclick=()=>{
  const k=b.dataset.close as 'stand'|'dial'|'tip';app?.benchFocus(k);mark('[data-close]','close',k)
 })
 const comparison=get<HTMLDialogElement>('harbor-comparison')
 get('harbor-compare').onclick=()=>{
  const frames=references[selected]
  if(!frames||!app)return
  get('comparison-title').textContent=shot(selected).title
  const options=get<HTMLSelectElement>('comparison-photos')
  options.replaceChildren(...frames.map((ref,i)=>new Option(ref.credit,String(i))))
  options.value='0';get('comparison-choice').hidden=frames.length<2
  const showRef=()=>{
   const ref=frames[options.selectedIndex]
   const credit=get<HTMLAnchorElement>('comparison-credit');credit.textContent=ref.credit;credit.href=ref.url
   get<HTMLImageElement>('comparison-ref').src=ref.image
  }
  options.onchange=showRef;showRef()
  get<HTMLImageElement>('comparison-render').src=app.captureView(selected)
  get('comparison-view').textContent='Контрольный ракурс 3D · '+(sunset?'закат':day?'дневной свет':'дождь')
  comparison.showModal()
 }
 comparison.addEventListener('click',e=>{if(e.target===comparison)comparison.close()})
 comparison.addEventListener('close',()=>get<HTMLImageElement>('comparison-render').removeAttribute('src'))
 function showLight(){
  get('harbor-day').setAttribute('aria-pressed',String(day&&!sunset))
  get('harbor-sunset').setAttribute('aria-pressed',String(sunset))
  get('harbor-rain').setAttribute('aria-pressed',String(!day))
  get('harbor-day').title=day&&!sunset?'Перейти к дождю':'Дневной свет'
 }
 function setLight(clear:boolean,golden:boolean){
  day=clear;sunset=golden
  try{localStorage.setItem('marine.daylight',day?'on':'off')}catch{}
  if(app)app.daylight(day,sunset)
  else poster.src=preview()
  updateAddress();labels();showLight()
 }
 get('harbor-day').onclick=()=>setLight(sunset||!day,false)
 get('harbor-sunset').onclick=()=>setLight(true,!sunset)
 get('harbor-rain').onclick=()=>setLight(!day,false)
 get('harbor-lamp').onclick=()=>{lampOn=!lampOn;app?.lightBench(lampOn);get('harbor-lamp').setAttribute('aria-pressed',String(lampOn));get('harbor-lamp').textContent=lampOn?'Погасить лампу':'Зажечь лампу'}
 get('harbor-plus').onclick=()=>app?.zoom(.80);get('harbor-minus').onclick=()=>app?.zoom(1.25)
 get('harbor-home').onclick=()=>{if(mode==='orbit'){if(observing)app?.observeAt(selected,false);else app?.walkTo(selected,false)}else view(mode)}
 waves.onclick=()=>{paused=!paused;app?.weather(!paused);labels()}
 turn.onclick=()=>{rotating=!rotating;app?.shaft(rotating);labels()}
 const range=get<HTMLInputElement>('tide-level');range.value=String(Math.round(roomVolume()*100));range.oninput=()=>setRoomVolume(Number(range.value)/100)
 const article=host.querySelector<HTMLElement>('.tide')!
 const full=get<HTMLButtonElement>('tide-fullscreen')
 const immersive=(on:boolean)=>{
  article.classList.toggle('is-immersive',on)
  full.textContent=on?'Свернуть':'Во весь экран'
  if(on)live.querySelector('canvas')?.focus({preventScroll:true})
  else full.focus({preventScroll:true})
 }
 full.onclick=async()=>{
  if(document.fullscreenElement===article){await document.exitFullscreen();return}
  if(article.classList.contains('is-immersive')){immersive(false);return}
  try{await article.requestFullscreen()}
  catch{
   if(signal.aborted)return
   // Browsers without element fullscreen can still use the visual viewport.
   if(mode==='orbit'&&app)immersive(true)
   else{status.hidden=false;status.textContent='Браузер не разрешил полноэкранный просмотр.'}
  }
 }
 document.addEventListener('fullscreenchange',()=>{
  const active=document.fullscreenElement===article
  if(active&&mode==='orbit'&&app||article.classList.contains('is-immersive'))immersive(active)
  else full.textContent=active?'Свернуть':'Во весь экран'
 },{signal})
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&article.classList.contains('is-immersive')&&!document.fullscreenElement)immersive(false)
 },{signal})
 labels();view(mode);document.title='Приливная станция · Метрология'
 try{
  const m=await import('./exterior')
  if(!signal.aborted)app=await m.openSiteView(live,signal,reduced,(t,step)=>{
   if(signal.aborted)return
   if(status.textContent!==t)status.textContent=t
   status.style.setProperty('--loaded',step+'%')
  },()=>({mode,spot:selected,day,sunset,resume:resumeInitial,observe:observing}))
  if(!signal.aborted&&app){
   if(!reduced&&poster.complete&&poster.naturalWidth){
    const fade=poster.animate([{opacity:1},{opacity:0}],{duration:320,easing:'ease-out',fill:'forwards'})
    fade.onfinish=()=>poster.hidden=true
   }else poster.hidden=true
   status.hidden=true;view(mode,true);app.weather(!paused)}
 }catch(e){
  if(!signal.aborted){console.warn('Marine 3D',e);live.hidden=true;status.textContent='Доступны статичные ракурсы. Для вращения требуется WebGL 2.';waves.hidden=true;host.querySelector<HTMLElement>('.harbor-zoom')!.hidden=true;get('harbor-load').style.setProperty('--loaded','0')}
 }
 // The page may outlive its world in the history of the browser: let go of it.
 return ()=>{app?.dispose();app=null}
}
