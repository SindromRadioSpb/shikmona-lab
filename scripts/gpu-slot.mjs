// Several people share one graphics card. Frame captures may overlap in pairs,
// timing runs need the card alone. Stale locks expire after four minutes.
import {mkdirSync,readdirSync,rmSync,statSync,writeFileSync} from 'node:fs'
const dir=process.env.GPU_SLOTS??'E:/projects/.shikmona-gpu',wait=ms=>new Promise(r=>setTimeout(r,ms))
export async function gpuSlot(alone=false){
 mkdirSync(dir,{recursive:true});const mine=`${dir}/${alone?'alone':'pair'}-${process.pid}`,from=Date.now()
 for(;;){
  const held=readdirSync(dir).filter(f=>{try{if(Date.now()-statSync(`${dir}/${f}`).mtimeMs<240000)return true;rmSync(`${dir}/${f}`)}catch{}return false})
  if(alone?!held.length:held.length<2&&!held.some(f=>f.startsWith('alone')))break
  if(Date.now()-from>540000)throw Error('graphics card busy: '+held);await wait(700+Math.random()*900)
 }
 writeFileSync(mine,'');const free=()=>{try{rmSync(mine)}catch{}};process.on('exit',free);return free
}
