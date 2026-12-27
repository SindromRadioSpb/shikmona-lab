// Separate immersion from the instructional model and from the user's sound preference.
// The same-origin embedded Position laboratory listens on the enclosing window.
export const worldKey='marine.world'
const changeEvent='shikmona-world-preference'
let preference=true
try{preference=localStorage.getItem(worldKey)!=='off'}catch{}
function bus():Window{
 try{if(window.parent!==window&&window.parent.location.origin===location.origin)return window.parent}catch{}
 return window
}
export const worldEnabled=()=>preference
export function setWorldEnabled(enabled:boolean){
 preference=enabled
 try{localStorage.setItem(worldKey,enabled?'on':'off')}catch{}
 bus().dispatchEvent(new CustomEvent(changeEvent,{detail:enabled}))
}
export function watchWorld(update:(enabled:boolean)=>void){
 const target=bus()
 const change=(event:Event)=>{
  const enabled=(event as CustomEvent<unknown>).detail
  if(typeof enabled!=='boolean')return
  preference=enabled
  update(enabled)
 }
 const storage=(event:StorageEvent)=>{
  if(event.key!==worldKey)return
  preference=event.newValue!=='off'
  update(preference)
 }
 target.addEventListener(changeEvent,change)
 window.addEventListener('storage',storage)
 return ()=>{target.removeEventListener(changeEvent,change);window.removeEventListener('storage',storage)}
}
