import {RoomSound} from './sound'
import {worldEnabled,setWorldEnabled,watchWorld} from './worldPreference'
import {lessonText} from '../language'
import surf from './assets/sea.mp3?url'
import sill from './assets/sill.mp3?url'
import adjustment from './assets/adjust.mp3?url'
const mix=new RoomSound()
let enabled=true,unlocked=false,running=false,context='',level=.72,epoch=0
try{enabled=localStorage.getItem('marine.sound')!=='off';level=Number(localStorage.getItem('marine.level')??.72)}catch{}
if(!Number.isFinite(level))level=.72
level=Math.max(0,Math.min(1,level))
let button:HTMLButtonElement,worldButton:HTMLButtonElement
let pan=0,dropsPan=.30,distance=2
// The separate, explicitly opened institute visit is not a lesson.
const visitingWorld=()=>location.hash.split('/')[1]==='tide'
const ambientAllowed=()=>worldEnabled()||visitingWorld()
function paint(){
 if(!button)return
 const world=worldEnabled()
 worldButton.hidden=!context||visitingWorld()
 worldButton.textContent=lessonText(world?'Мир: вкл.':'Мир: выкл.')
 worldButton.setAttribute('aria-pressed',String(world))
 worldButton.setAttribute('aria-label',lessonText(world?'Отключить мир и его звуки':'Включить мир и его звуки'))
 worldButton.title=worldButton.getAttribute('aria-label')!
 document.body.dataset.world=world?'on':'off'
 button.hidden=!context||!ambientAllowed()
 button.textContent=lessonText(running?'Звук включён':'Включить звук')
 button.setAttribute('aria-pressed',String(running))
}
async function sync(){
 if(!ambientAllowed()||!enabled||!unlocked||!context||document.hidden){++epoch;mix.stop();running=false;paint();return}
 if(running){mix.set(level,context,pan,dropsPan,distance);paint();return}
 const token=++epoch;running=true;paint()
 try{await mix.play(surf,sill,level,context);if(token===epoch)mix.set(level,context,pan,dropsPan,distance)}
 catch{if(token===epoch){running=false;paint()}}
}
export function workshopSound(view:string){context=view;void sync()}
export function setRoomVolume(v:number){level=v;try{localStorage.setItem('marine.level',String(v))}catch{};if(running)mix.set(level,context,pan,dropsPan,distance)}
export const roomVolume=()=>level
export function unlockSound(){unlocked=true;void sync()}
export function initRoomSound(el:HTMLButtonElement,worldEl:HTMLButtonElement){
 button=el;worldButton=worldEl
 worldEl.onclick=()=>{unlocked=true;setWorldEnabled(!worldEnabled())}
 watchWorld(()=>void sync())
 el.onclick=()=>{enabled=!running;unlocked=true;try{localStorage.setItem('marine.sound',enabled?'on':'off')}catch{};void sync()}
 function gesture(e:Event){
  if(e.target===el||e.target===worldEl||!e.isTrusted)return
  if(!unlocked){unlocked=true;void sync()}
 }
 window.addEventListener('pointerdown',gesture,{capture:true})
 window.addEventListener('keydown',gesture,{capture:true})
 window.addEventListener('workshop-listener',e=>{
  const listener=(e as CustomEvent<{pan:number,dropsPan:number,distance:number}>).detail
  pan=listener.pan*.70;dropsPan=listener.dropsPan*.83;distance=listener.distance
  if(running)mix.set(level,context,pan,dropsPan,distance)
 })
 document.addEventListener('click',e=>{
  if(running&&(e.target as Element)?.closest('#cp-align'))void mix.adjust(adjustment)
 })
 document.addEventListener('visibilitychange',()=>{if(document.hidden){epoch++;mix.stop();running=false;paint()}else void sync()})
 window.addEventListener('pagehide',()=>{epoch++;mix.stop();running=false;paint()})
 paint()
}
