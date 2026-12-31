import {RoomSound,type Ground} from './sound'
import {worldEnabled,setWorldEnabled,watchWorld} from './worldPreference'
import {lessonText} from '../language'
import surf from './assets/sea.mp3?url'
import sill from './assets/sill.mp3?url'
import adjustment from './assets/adjust.mp3?url'
const mix=new RoomSound(()=>paint())
const defaultLevel=.72
let enabled=true,unlocked=false,running=false,context='',level=defaultLevel,epoch=0
let lessonAudio=false
try{enabled=localStorage.getItem('marine.sound')!=='off';level=Number(localStorage.getItem('marine.level')??defaultLevel)}catch{}
if(!Number.isFinite(level))level=defaultLevel
level=Math.max(0,Math.min(1,level))
let button:HTMLButtonElement,worldButton:HTMLButtonElement
let pan=0,dropsPan=.30,distance=2
// The separate, explicitly opened institute visit is not a lesson.
const visitingWorld=()=>location.hash.split('/')[1]==='tide'
const ambientAllowed=()=>worldEnabled()||visitingWorld()||lessonAudio
function paint(){
 if(!button)return
 const world=worldEnabled()
 worldButton.hidden=!context||visitingWorld()
 worldButton.textContent=lessonText(world?'Мир: вкл.':'Мир: выкл.')
 worldButton.setAttribute('aria-pressed',String(world))
 worldButton.setAttribute('aria-label',lessonText(world?'Отключить мир и его звуки':'Включить мир и его звуки'))
 worldButton.title=worldButton.getAttribute('aria-label')!
 document.body.dataset.world=world?'on':'off'
 button.hidden=!context
 const audible=running&&level>0&&mix.playing
 button.textContent=lessonText(audible?'Звук включён':'Включить звук')
 button.setAttribute('aria-pressed',String(audible))
}
async function sync(){
 if(!ambientAllowed()||!enabled||!unlocked||level===0||!context||document.hidden){++epoch;mix.stop();running=false;paint();return}
 if(running){mix.set(level,context,pan,dropsPan,distance);paint();return}
 const token=++epoch;running=true;paint()
 try{await mix.play(surf,sill,level,context);if(token===epoch){mix.set(level,context,pan,dropsPan,distance);paint()}}
 catch{if(token===epoch){running=false;paint()}}
}
export function workshopSound(view:string){
 if(!view||visitingWorld())lessonAudio=false
 context=view
 void sync()
}
function remember(key:string,value:string){
 try{localStorage.setItem(key,value)}catch{}
}
export function setRoomVolume(v:number){
 level=Math.min(1,Math.max(0,v))
 remember('marine.level',String(level))
 if(level>0){
  enabled=true
  remember('marine.sound','on')
  unlockSound()
 }else void sync()
}
export const roomVolume=()=>level
export function coastalOutput(stop?:()=>void){
 return mix.nearbyOutput(running&&level>0&&visitingWorld()?stop:undefined)
}
/** Synthesised steps follow the sound switch and level of the ambience. */
export function footfall(surface:Ground,kind:'step'|'jump'|'land'|'climb',strength:number){
 if(running&&visitingWorld())mix.footfall(surface,kind,strength)
}
export function unlockSound(){
 unlocked=true
 if(enabled&&level>0)mix.resume()
 void sync()
}
export function initRoomSound(el:HTMLButtonElement,worldEl:HTMLButtonElement){
 button=el;worldButton=worldEl
 worldEl.onclick=()=>{unlocked=true;setWorldEnabled(!worldEnabled())}
 watchWorld(()=>{lessonAudio=false;void sync()})
 el.onclick=()=>{
  enabled=!(running&&level>0&&mix.playing)
  if(!visitingWorld()&&!worldEnabled())lessonAudio=enabled
  remember('marine.sound',enabled?'on':'off')
  if(enabled&&level===0){
   level=defaultLevel
   remember('marine.level',String(level))
   const slider=document.querySelector<HTMLInputElement>('#tide-level')
   if(slider)slider.value=String(Math.round(level*100))
  }
  unlockSound()
 }
 function gesture(e:Event){
  if(e.target===el||e.target===worldEl||!e.isTrusted)return
  if(!unlocked||running&&!mix.playing||context&&ambientAllowed()&&enabled&&!running)unlockSound()
 }
 // On touchscreens a tap grants playback on release. A swipe can end
 // without a click, and an embedded practical may receive the first tap.
 for(const event of ['pointerdown','pointerup','keydown','click'])
  window.addEventListener(event,gesture,{capture:true})
 window.addEventListener('workshop-listener',e=>{
  const listener=(e as CustomEvent<{pan:number,dropsPan:number,distance:number}>).detail
  pan=listener.pan*.70;dropsPan=listener.dropsPan*.83;distance=listener.distance
  if(running)mix.set(level,context,pan,dropsPan,distance)
 })
 document.addEventListener('click',e=>{
  if(running&&(e.target as Element)?.closest('#cp-align'))void mix.adjust(adjustment)
 })
 window.addEventListener('pageshow',e=>{if(e.persisted)void sync()})
 document.addEventListener('visibilitychange',()=>{if(document.hidden){epoch++;mix.stop();running=false;paint()}else void sync()})
 window.addEventListener('pagehide',()=>{epoch++;mix.stop();running=false;paint()})
 paint()
}
