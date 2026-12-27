import './style.css'
import {roomVolume,setRoomVolume,workshopSound} from './roomSound'
import {viewpoints,shot} from './harbor/viewpoints'
import type {Landmark,SiteView} from './exterior'
import referencePools from './harbor/reference-pools.jpg'
import referenceRoof from './harbor/reference-aerial.jpg'
import hall from './assets/sea.jpg'
import bench from './assets/sea-bench.jpg'
import institute from './assets/sea-detail.jpg'

type Reference={image:string,credit:string,url:string}
const fieldImages=import.meta.glob('./harbor/selected/view-*.jpg',{eager:true,query:'?url',import:'default'}) as Record<string,string>
function field(file:string,number:number):Reference{
 const image=fieldImages['./harbor/selected/view-'+file+'.jpg']
 return {image,credit:'Избранное №'+number+' · '+file+'.jpg',url:image}
}
const references:Partial<Record<Landmark,Reference[]>>={
 pools:[{image:referencePools,credit:'Ор Бялик, 2025 · CC0',url:shot('pools').source!},field('143',18),field('162',23)],
 facade:[field('006',3),field('001',2),field('046',9),field('041',8),field('095',13)],
 gallery:[field('031',6),field('026',5),field('106',15),field('150_panorama',20)],
 rear:[field('125',16),field('102',14)],tower:[field('031',6),field('006',3),field('046',9)],
 headland:[field('065',11),field('047',10)],hillside:[field('085',12),field('047',10)],
 yard:[field('037',7),field('125',16),field('162',23)],piers:[field('144',19),field('006',3)],
 boulders:[field('022',4),field('140_panorama',17),field('143',18)],passage:[field('152_panorama',21),field('144',19)],
 sea:[field('028',1),field('143',18)],slip:[field('153_panorama',22),field('162',23)],
 aerial:[{image:referenceRoof,credit:'Элдар Эльдади, 2021 · CC BY-SA 4.0',url:shot('aerial').source!},field('065',11)]
}
const cameraGroups:{name:string,keys:Landmark[]}[]=[
 {name:'Здание и двор',keys:['facade','gallery','rear','yard','tower','aerial']},
 {name:'У воды',keys:['pools','boulders','piers','passage','slip']},
 {name:'Дальние планы',keys:['headland','hillside','sea']}
]
const shots:Record<SiteView,{name:string,poster:string,notes:string}>={
 room:{name:'Зал',poster:hall,notes:'Осмотрите мастерскую. За остеклением виден институт у Тель-Шикмоны.'},
 bench:{name:'Верстак',poster:bench,notes:'Приблизьте наконечник и поверните вал, чтобы проследить движение стрелки.'},
 detail:{name:'Институт',poster:institute,notes:'Вид от окна. Колесо или кнопки масштаба приближают фасад.'},
 orbit:{name:'Обойти институт в 3D',poster:institute,notes:'Поверните вид вокруг здания. Двойной щелчок по фасаду приближает выбранную деталь.'}
}
export async function showTide(host:HTMLElement,signal:AbortSignal,reduced:boolean){
 const locationKey=location.hash.split('/')[2] as SiteView
 let mode:SiteView=Object.hasOwn(shots,locationKey)?locationKey:'room',paused=reduced,rotating=false
 const hashParts=location.hash.split('/')
 let selected:Landmark=Object.hasOwn(viewpoints,hashParts[3])?hashParts[3] as Landmark:'facade'
 let lampOn=true,day=mode==='orbit'&&hashParts[4]==='day'
 let app:Awaited<ReturnType<typeof import('./exterior').openSiteView>>=null
 host.innerHTML=`<article class="tide"><header class="tide-head"><div><small>Шикмона · Хайфа</small><h1>Приливная станция</h1></div></header>
 <section class="tide-scene harbor-stage"><img id="harbor-poster" src="${hall}" alt="Морская мастерская"><div id="harbor-live"></div>
 <nav class="tide-view" aria-label="Расположение камеры">${Object.entries(shots).map(([key,s])=>'<button data-view="'+key+'">'+s.name+'</button>').join('')}</nav>
 <span id="harbor-load" role="status">Готовим трёхмерную сцену…</span>
 <div class="harbor-zoom"><button id="harbor-plus" aria-label="Приблизить">+</button><button id="harbor-minus" aria-label="Отдалить">−</button><button id="harbor-home" aria-label="Вернуть исходный ракурс">↺</button></div></section>
 <nav id="harbor-bench-spots" aria-label="Детали стенда" hidden><button data-close="stand">Весь стенд</button><button data-close="dial">Циферблат</button><button data-close="tip">Точка касания</button></nav>
 <nav id="harbor-spots" aria-label="Детали института" hidden>${cameraGroups.map(g=>'<div class="harbor-spot-group"><small>'+g.name+'</small><div>'+g.keys.map(k=>'<button data-spot="'+k+'">'+viewpoints[k].title+'</button>').join('')+'</div></div>').join('')}</nav>
 <div id="harbor-path" hidden><label>Вдоль стены <input id="harbor-walk" type="range" min="0" max="100" value="49" aria-label="Положение на дорожке под корпусом"></label><button id="look-windows">К окнам</button><button id="look-sea">К проёму</button></div>
 <div class="tide-toolbar"><button id="harbor-day" aria-pressed="false" hidden>Дневной свет</button><button id="harbor-waves"></button><button id="harbor-lamp" aria-pressed="true">Погасить лампу</button><button id="harbor-turn" hidden></button><button id="tide-fullscreen">Во весь экран</button>
 <label>Громкость <input type="range" id="tide-level" aria-label="Громкость окружения" min="0" max="100"></label></div>
 <p id="tide-description"></p><button id="harbor-compare" hidden>Сравнить с фотографией</button>
 <dialog id="harbor-comparison" aria-labelledby="comparison-title"><header><h2 id="comparison-title"></h2><form method="dialog"><button>Закрыть</button></form></header>
 <label id="comparison-choice" hidden>Фотография для сверки <select id="comparison-photos"></select></label>
 <div><figure><figcaption>Фотография · <a id="comparison-credit" target="_blank" rel="noopener"></a></figcaption><img id="comparison-ref" alt="Фрагмент натурной фотографии"></figure>
 <figure><figcaption id="comparison-view"></figcaption><img id="comparison-render" alt="Исходный ракурс трёхмерной модели"></figure></div></dialog><footer><a href="https://www.ocean.org.il/" target="_blank" rel="noopener">Об институте ↗</a><a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a><details class="harbor-credits"><summary>Фотографии и лицензии</summary>
 <p>Для реконструкции использованы 23 избранные фотографии. Их номера указаны в окне сравнения.</p>
 <p>Берег, остекление южного фасада и участок неба — <a href="https://commons.wikimedia.org/wiki/File:Israeli_national_institute_of_oceanography_at_Tel_Shikmona.jpg">Ор Бялик, 2025</a> (CC0).</p>
 <p>Фрагменты двора, кровли, воды и растительности адаптированы из <a href="https://commons.wikimedia.org/wiki/File:Haifa_Oceanographic_Institute_air_dec_2021.jpg">аэрофотографии Элдара Эльдади, 2021</a>. Для этих текстур действует <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.</p>
 <p>Земная поверхность <a href="https://registry.opendata.aws/sentinel-2-l2a-cogs/">Contains modified Copernicus Sentinel data (2023)</a> · Рельеф <a href="https://registry.opendata.aws/terrain-tiles/">Terrain Tiles</a> · Картография <a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL 1.0</a> · <a href="#" id="harbor-data" download="shikmona-geography.json">Данные карты</a> · Текстуры <a href="https://polyhaven.com/">Poly Haven</a> (CC0).</p></details></footer></article>`
 const get=<T extends HTMLElement=HTMLElement>(id:string)=>host.querySelector<T>('#'+id)!
 get('harbor-data').onclick=async e=>{
  e.preventDefault()
  const [map,city,plants,transit]=await Promise.all([import('./harbor/geography.json'),import('./harbor/landscapeCity.json'),import('./harbor/landscapePlants.json'),import('./harbor/yardSurveyTransit.json')])
  const data={...map.default,detailedBuildings:city.default,plantCover:plants.default,coastalTransit:transit.default,attribution:'© OpenStreetMap contributors, ODbL 1.0. Contains modified Copernicus Sentinel data (2023).'}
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
  const motion=mode==='orbit'&&day?'волны':'волны и дождь'
  waves.textContent=(paused?'Включить ':'Приостановить ')+motion
  turn.textContent=rotating?'Остановить вал':'Вращать вал'
  waves.setAttribute('aria-pressed',String(!paused));turn.setAttribute('aria-pressed',String(rotating))
 }
 function updateAddress(){
  const tail=mode==='orbit'&&(selected!=='facade'||day)?'/'+selected+(day?'/day':''):''
  history.replaceState(history.state,'',mode==='room'?'#/tide':'#/tide/'+mode+tail)
 }
 function describeSpot(){
  const note=get('tide-description'),point=shot(selected)
  note.textContent=point.description
  get('harbor-path').hidden=mode!=='orbit'||!app||selected!=='passage'
  get('harbor-compare').hidden=mode!=='orbit'||!app||!references[selected]
  if(point.source){
   const ref=document.createElement('a');ref.href=point.source;ref.textContent='Исходная фотография ↗';ref.target='_blank';ref.rel='noopener'
   note.append(' ',ref)
  }
  mark('button[data-spot]','spot',selected)
 }
 function view(v:SiteView,keepCamera=false){
  mode=v;updateAddress();mark('[data-view]','view',v);poster.src=shots[v].poster
  get('tide-description').textContent=shots[v].notes
  get('harbor-compare').hidden=true;get('harbor-path').hidden=true
  get('harbor-day').hidden=v!=='orbit'||!app
  get('harbor-spots').hidden=v!=='orbit'||!app
  turn.hidden=v!=='bench'||!app
  get('harbor-bench-spots').hidden=v!=='bench'||!app
  get('harbor-lamp').hidden=!app||v==='orbit'||v==='detail'
  mark('[data-close]','close','stand')
  if(v!=='bench'){rotating=false;app?.shaft(false);labels()}
  if(!keepCamera)app?.switchTo(v,true,selected)
  if(v==='orbit'){describeSpot();get('harbor-day').setAttribute('aria-pressed',String(day));if(!keepCamera)app?.daylight(day)}
  workshopSound(v==='orbit'?(selected==='passage'?'seaward-passage':day?'sunshore':'shore'):v==='bench'?'measurement':v==='room'?'room':'detail')
 }
 host.querySelectorAll<HTMLButtonElement>('[data-view]').forEach(b=>b.onclick=()=>view(b.dataset.view as SiteView))
 host.querySelectorAll<HTMLButtonElement>('[data-spot]').forEach(b=>b.onclick=()=>{
  selected=b.dataset.spot as Landmark;app?.focusAt(selected);describeSpot();updateAddress()
 })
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
  get('comparison-view').textContent='Контрольный ракурс 3D · '+(day?'дневной свет':'дождь')
  comparison.showModal()
 }
 comparison.addEventListener('click',e=>{if(e.target===comparison)comparison.close()})
 comparison.addEventListener('close',()=>get<HTMLImageElement>('comparison-render').removeAttribute('src'))
 const walk=get<HTMLInputElement>('harbor-walk')
 walk.oninput=()=>app?.walkPassage(walk.valueAsNumber)
 live.addEventListener('passage-position',e=>{walk.value=String((e as CustomEvent<number>).detail)},{signal})
 get('look-windows').onclick=()=>app?.passageStop(true)
 get('look-sea').onclick=()=>app?.passageStop(false)
 get('harbor-day').onclick=()=>{day=!day;app?.daylight(day);updateAddress();labels();get('harbor-day').setAttribute('aria-pressed',String(day))}
 get('harbor-lamp').onclick=()=>{lampOn=!lampOn;app?.lightBench(lampOn);get('harbor-lamp').setAttribute('aria-pressed',String(lampOn));get('harbor-lamp').textContent=lampOn?'Погасить лампу':'Зажечь лампу'}
 get('harbor-plus').onclick=()=>app?.zoom(.80);get('harbor-minus').onclick=()=>app?.zoom(1.25)
 get('harbor-home').onclick=()=>view(mode)
 waves.onclick=()=>{paused=!paused;app?.weather(!paused);labels()}
 turn.onclick=()=>{rotating=!rotating;app?.shaft(rotating);labels()}
 const range=get<HTMLInputElement>('tide-level');range.value=String(Math.round(roomVolume()*100));range.oninput=()=>setRoomVolume(Number(range.value)/100)
 get('tide-fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await host.querySelector('.tide')!.requestFullscreen()}catch{status.hidden=false;status.textContent='Браузер не разрешил полноэкранный просмотр.'}}
 document.addEventListener('fullscreenchange',()=>{get('tide-fullscreen').textContent=document.fullscreenElement?'Свернуть':'Во весь экран'},{signal})
 labels();view(mode);document.title='Приливная станция · Метрология'
 try{
  const m=await import('./exterior')
  if(!signal.aborted)app=await m.openSiteView(live,signal,reduced,t=>status.textContent=t,()=>({mode,spot:selected,day}))
  if(!signal.aborted&&app){poster.hidden=true;status.hidden=true;view(mode,live.dataset.mode===mode&&(!day||live.dataset.currentSpot===selected));app.weather(!paused)}
 }catch(e){
  if(!signal.aborted){console.warn('Marine 3D',e);live.hidden=true;status.textContent='Доступны статичные ракурсы. Для вращения требуется WebGL 2.';waves.hidden=true;host.querySelector<HTMLElement>('.harbor-zoom')!.hidden=true;host.querySelector<HTMLButtonElement>('[data-view=orbit]')!.disabled=true}
 }
 return ()=>app?.dispose()
}
