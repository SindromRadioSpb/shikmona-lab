import type {RoomIntegration} from '../compare'
import {createBench} from '../bench/scene'
import cameras from './instrument/cameras.json'
import hall from './instrument/hall.jpg'
import bench from './instrument/whole.jpg'
import contact from './instrument/contact.jpg'
import dial from './instrument/dial.jpg'
import sky from './instrument/workshop.hdr?url'
import rainMask from './instrument/window.png'
type Plan=keyof typeof cameras
const background:Record<Plan,string>={hall,whole:bench,contact,dial}
const waterFiles=import.meta.glob('./instrument/*-water.*',{import:'default',query:'?url',eager:true}) as Record<string,string>
export function setupInstrument(stage:HTMLElement,analysis:HTMLElement,transport:HTMLElement,film:string,reduced:boolean,signal:AbortSignal){
 const layer=document.createElement('div')
 layer.className='in-situ'
 layer.innerHTML='<img class="room-print" alt=""><div class="room-weather"><video loop muted playsinline></video></div><div class="room-moving"></div>'
 const area=layer.querySelector<HTMLElement>('.room-moving')!
 const plate=layer.querySelector<HTMLImageElement>('img')!
 const weather=layer.querySelector<HTMLElement>('.room-weather')!
 const rain=weather.querySelector('video')!
 rain.muted=true
 const began=performance.now()
 rain.addEventListener('loadedmetadata',()=>{if(Number.isFinite(rain.duration)&&rain.duration>0)rain.currentTime=((performance.now()-began)/1000)%rain.duration},{signal})
 for(const url of Object.values(background)){const im=new Image();im.src=url}
 stage.prepend(layer)
 let plan:Plan='hall',prepared=false,active=false,manualWhole:Plan='hall'
 let redraw:(()=>void)|undefined,transition:HTMLCanvasElement|undefined
 const status=document.createElement('output')
 status.className='room-reading';status.hidden=true
 const cue=document.createElement('div')
 cue.className='room-cue';cue.setAttribute('role','status');cue.hidden=true
 const toolbar=document.createElement('div')
 toolbar.className='room-cameras'
 toolbar.innerHTML='<button data-plan="hall">Зал</button><button data-plan="whole">Верстак</button><button data-plan="contact">Контакт</button><button data-plan="dial">Индикатор</button>'
 stage.append(toolbar,status,cue)
 const fit=()=>{
  const w=stage.clientWidth,h=stage.clientHeight,aspect=cameras[plan].aspect
  if(!w||!h)return
  layer.style.width=Math.min(w,h*aspect)+'px'
  layer.style.height=Math.min(h,w/aspect)+'px'
 }
 const observer=new ResizeObserver(fit);observer.observe(stage)
 const refresh=()=>{
  layer.hidden=!prepared||!active;toolbar.hidden=!prepared||!active
  status.hidden=!active||!prepared
  cue.hidden=status.hidden||!cue.textContent
  weather.hidden=reduced||layer.hidden
  const waterUrl=plan==='hall'?film:waterFiles['./instrument/'+plan+'-water.mp4']
  if(!weather.hidden&&waterUrl&&rain.getAttribute('src')!==waterUrl)rain.src=waterUrl
  if(!waterUrl)weather.hidden=true
  if(weather.hidden)rain.pause()
  else void rain.play().catch(()=>{})
  stage.classList.toggle('room-ready',active&&prepared)
  fit()
 }
 function cut(){
  if(reduced||!active||!prepared||!redraw||!plate.complete||!plate.naturalWidth)return
  const canvas=area.querySelector('canvas')
  if(!canvas||layer.clientWidth<1)return
  const copy=document.createElement('canvas')
  copy.width=layer.clientWidth;copy.height=layer.clientHeight
  const ctx=copy.getContext('2d')
  if(!ctx)return
  ctx.drawImage(plate,0,0,copy.width,copy.height)
  redraw();ctx.drawImage(canvas,0,0,copy.width,copy.height)
  // Hold the outgoing composition through a short dissolve. Its camera,
  // shaft and pointer come from the same measured state.
  copy.className='room-dissolve'
  Object.assign(copy.style,{width:copy.width+'px',height:copy.height+'px'})
  transition?.remove();transition=copy;stage.append(copy)
  copy.animate([{opacity:1},{opacity:0}],{duration:300,easing:'ease-out',fill:'forwards'}).onfinish=()=>copy.remove()
 }
 const aim=(v:Plan)=>{
  if(v!==plan)cut()
  plan=v;plate.src=background[v];layer.dataset.shot=v
  if(v==='hall')Object.assign(weather.style,hallWeather)
  else Object.assign(weather.style,{width:'100%',height:'100%',left:'0',top:'0',maskImage:'url("'+waterFiles['./instrument/'+v+'-water.png']+'")'})
  toolbar.querySelectorAll<HTMLButtonElement>('[data-plan]').forEach(b=>b.setAttribute('aria-pressed',String(v===b.dataset.plan)))
  refresh()
 }
 // Both wide and observation cameras have the same optical centre. Position
 // the narrower weather pass using their projection matrices, including shift.
 const proj=cameras.hall.projection
 const sx=proj[0]/(60/36),sy=proj[5]/(60/36*16/9)
 const hallWeather={width:100*sx+'%',height:100*sy+'%',left:50*(1-sx-proj[8])+'%',top:50*(1-sy+proj[9])+'%',maskImage:'url("'+rainMask+'")'}
 rain.addEventListener('timeupdate',()=>{
  if(plan!=='hall'||!rain.duration){weather.style.opacity='1';return}
  weather.style.opacity=String(Math.min(1,rain.currentTime/.32,Math.max(0,rain.duration-rain.currentTime)/.42))
 },{signal})
 const api:RoomIntegration={
  viewport:area,drawing:analysis,transport,
  async make(){
   const rig=await createBench(area,{environment:sky,pose:key=>cameras[key==='whole'?manualWhole:key]})
   if(!signal.aborted){redraw=rig.redraw;prepared=true;aim(plan)}
   return rig
  },
  camera:key=>aim(key==='whole'?manualWhole:key),
  outcome:r=>stage.dispatchEvent(new CustomEvent('room-sweep',{detail:r})),
  approach:()=>{manualWhole='whole'},
  reading:(value,angle,start)=>{
   status.textContent=Math.round(value)+' мкм';status.title='Расчётное показание индикатора'
   const message=angle===180?'Пол-оборота · '+Math.round(start)+' → '+Math.round(value)+' мкм':angle===360?'Полный оборот · показание вернулось к '+Math.round(start)+' мкм':''
   if(cue.textContent!==message)cue.textContent=message
   cue.hidden=!message||!active||!prepared
  },
  unavailable:()=>{prepared=false;refresh();analysis.hidden=false;stage.dispatchEvent(new Event('room-flat'))}
 }
 toolbar.onclick=e=>{
  const v=(e.target as HTMLElement).closest<HTMLButtonElement>('button')?.dataset.plan as Plan|undefined
  if(!v)return
  if(v==='hall'||v==='whole')manualWhole=v
  document.getElementById('cp-'+(v==='hall'?'whole':v))?.click()
 }
 aim('hall')
 signal.addEventListener('abort',()=>{transition?.remove();rain.pause();rain.removeAttribute('src');rain.load();observer.disconnect();layer.remove();toolbar.remove();status.remove();cue.remove()},{once:true})
 return {api,setActive(value:boolean){active=value;refresh()}}
}
