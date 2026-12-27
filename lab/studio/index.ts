import {catalogue,mountCamera} from './scenes'
import './studio.css'

const previews=import.meta.glob('./thumbs/*.jpg',{eager:true,import:'default'}) as Record<string,string>
const icon=(code:string)=>'<svg viewBox="0 0 24 24" aria-hidden="true" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+code+'</svg>'
const expand=icon('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>')
const down=icon('<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>')
const reset=icon('<path d="M3 11a9 9 0 1 1 2 7M3 5v6h6"/>')
type Rig=Awaited<ReturnType<typeof mountCamera>>

// Draw immediately before copying the WebGL buffer. It does not have to be
// retained between frames, so regular interaction keeps its original cost.
function still(stage:HTMLElement,rig:Rig){
 const source=stage.querySelector('canvas')!
 const result=document.createElement('canvas')
 result.width=source.width;result.height=source.height
 const ctx=result.getContext('2d')!,x=result.width*.5,y=result.height*.38
 const dist=Math.hypot(x,result.height-y)
 const paint=ctx.createRadialGradient(x,y,0,x,y,dist)
 paint.addColorStop(0,'#ffffff')
 paint.addColorStop(.64,'#e6ebec')
 paint.addColorStop(1,'#c7d0d3')
 ctx.fillStyle=paint;ctx.fillRect(0,0,result.width,result.height)
 rig.redraw()
 ctx.drawImage(source,0,0)
 return result
}
export async function showStudio(root:HTMLElement,signal:AbortSignal,reduced:boolean){
 let active=Math.max(0,catalogue.findIndex(s=>location.hash.split('/')[2]===s.key))
 let rig:Rig|undefined,plan=0,request=0,isolated=false
 let crop:HTMLElement|undefined
 root.innerHTML=`<article class="studio04">
 <header><h1 id="photo-title"></h1>
 <span class="photo-tools">
 <button id="photo-reset" aria-label="Вернуть исходный ракурс" title="Вернуть исходный ракурс">${reset}</button>
 <button id="photo-quiet" title="Без панелей · Esc" aria-label="Скрыть панели">${expand}</button>
 <button id="photo-png" aria-label="Сохранить кадр в PNG" title="Сохранить кадр в PNG">${down} PNG</button>
 <a id="photo-lesson">Исследовать →</a>
 </span></header>
 <div class="photo-field">
  <div id="photo-image"></div>
  <div id="photo-wait" role="status">Готовим модель…</div>
  <button id="photo-exit" hidden>Вернуть панели · Esc</button>
  <button id="photo-left" aria-label="Предыдущая модель">‹</button>
  <button id="photo-right" aria-label="Следующая модель">›</button>
 </div>
 <div class="photo-bar"><nav id="photo-shots" aria-label="Планы"></nav>
 <p id="photo-info"></p></div>
 <nav id="photo-list" aria-label="Приборы и детали">
 ${catalogue.map((c,i)=>`<button data-photo="${i}">${previews['./thumbs/'+c.key+'.jpg']?'<img alt="" src="'+previews['./thumbs/'+c.key+'.jpg']+'">':''}<span>${c.name}</span></button>`).join('')}
 </nav>
 <p class="photo-help">Потяните модель для поворота. Колесо меняет масштаб. С клавиатуры используйте стрелки, + и −.</p>
 </article>`
 const get=(id:string)=>root.querySelector<HTMLElement>('#photo-'+id)!
 const report=(t:string)=>{get('wait').hidden=!t;get('wait').textContent=t}
 const controls=(enabled:boolean)=>{
  for(const el of root.querySelectorAll<HTMLButtonElement>('.photo-tools button,#photo-shots button'))el.disabled=!enabled
 }
 function shot(n:number,smooth:boolean){
  plan=n
  Array.from(get('shots').children).forEach((c,i)=>c.setAttribute('aria-pressed',String(i===n)))
  rig?.view(n,smooth&&!reduced)
 }
 async function load(index:number,initial=false){
  active=(index+catalogue.length)%catalogue.length
  const item=catalogue[active],run=++request
  if(!initial)history.replaceState(history.state,'','#/studio/'+item.key)
  rig?.dispose();rig=undefined
  const stage=document.createElement('div')
  stage.className='photo-rig'
  crop=stage
  delete get('image').dataset.ready
  get('image').replaceChildren(stage)
  get('title').innerText=item.title
  document.title=item.title+' · Осмотр'
  get('lesson').setAttribute('href','#/'+item.lesson+'/explore')
  get('info').innerText=item.caption
  get('shots').innerHTML=item.plans.map((s,i)=>'<button data-shot="'+i+'">'+s+'</button>').join('')
  controls(false)
  const list=get('list')
  Array.from(list.children).forEach((c,i)=>c.setAttribute('aria-pressed',String(i===active)))
  const tab=list.children[active] as HTMLElement
  list.scrollLeft=tab.offsetLeft-.5*(list.clientWidth-tab.offsetWidth)
  report('Готовим модель…')
  try{
   const model=await mountCamera(item.key,stage)
   if(run!==request||signal.aborted){model.dispose();return}
   rig=model
   shot(0,false)
   controls(true);report('')
   get('image').dataset.ready=item.key
  }catch(error){
   if(signal.aborted||run!==request)return
   console.warn('Studio',error)
   const poster=previews['./thumbs/'+item.key+'.jpg']
   if(poster)stage.innerHTML='<img class="photo-poster" src="'+poster+'" alt="'+item.title+'">'
   report('Для вращения нужен WebGL 2. В занятии доступна схема.')
  }
 }
 function quiet(hide:boolean){
  isolated=hide
  document.body.classList.toggle('photo-no-ui',hide)
  get('exit').hidden=!hide
  if(hide){
   root.querySelector<HTMLCanvasElement>('canvas')?.focus({preventScroll:true})
  }else get('quiet').focus({preventScroll:true})
 }
 get('left').onclick=()=>void load(active-1)
 get('right').onclick=()=>void load(active+1)
 get('list').onclick=e=>{
  const btn=(e.target as HTMLElement).closest('button')
  if(btn)void load(Number(btn.dataset.photo))
 }
 get('shots').onclick=e=>{
  const btn=(e.target as HTMLElement).closest('button')
  if(btn)shot(Number(btn.dataset.shot),true)
 }
 get('quiet').onclick=()=>quiet(true)
 get('exit').onclick=()=>quiet(false)
 get('reset').onclick=()=>shot(plan,false)
 get('png').onclick=()=>{
  if(!rig||!crop)return
  const name='metrology-'+catalogue[active].key+'-'+(plan+1)+'.png'
  still(crop,rig).toBlob(data=>{
   if(!data||signal.aborted)return
   const link=document.createElement('a')
   link.href=URL.createObjectURL(data)
   link.download=name;link.click()
   setTimeout(()=>URL.revokeObjectURL(link.href),2500)
  })
 }
 document.addEventListener('keydown',ev=>{
  if(document.querySelector('dialog[open]'))return
  if(ev.key==='Escape'&&isolated)quiet(false)
  if(ev.key==='PageDown'||ev.key==='PageUp'){ev.preventDefault();void load(active+(ev.key==='PageDown'?1:-1))}
 },{signal})
 const close=()=>{
  request++
  document.body.classList.remove('photo-no-ui')
  rig?.dispose();rig=undefined
 }
 signal.addEventListener('abort',close,{once:true})
 await load(active,true)
 return close
}
