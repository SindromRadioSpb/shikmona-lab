// Refresh the catalogue from real lesson cameras. No web resources required.
import {chromium} from 'playwright'
import {mkdir,copyFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
const base=process.argv[2]||'http://127.0.0.1:52346/'
const folder='build/lab-cover/'
await mkdir(folder,{recursive:true})
const b=await chromium.launch({channel:'chrome'})
const p=await b.newPage({viewport:{width:1480,height:950},deviceScaleFactor:1.6,reducedMotion:'reduce'})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
try{
 for(const [name,id] of [['setup','datums'],['profile','profileSurface'],['rotation','roundness'],['plane','flatness']]){
  await p.goto(base+'#/'+id)
  const view=p.locator('[data-lesson="'+id+'"] canvas').first()
  await view.waitFor()
  if(id==='datums'){
   await p.click('[data-fu=plan0]')
   await p.click('[data-fu=do0]')
  }
  await p.addStyleTag({content:`
   .fu-caption,.fu-views,.fu-label,.gm-mark,.pl-viewbar,.pl-display,.pl-status,.pl-markers{display:none!important}
  `})
  await view.evaluate(el=>{
   let n=el
   while(n.parentElement&&!n.parentElement.matches('[data-lesson]')){
    for(const c of n.parentElement.children)if(c!==n&&['absolute','fixed'].includes(getComputedStyle(c).position))c.style.visibility='hidden'
    n=n.parentElement
   }
  })
  await p.waitForTimeout(530)
  await view.screenshot({path:folder+name+'.jpg',quality:95})
 }
 if(errors.length)throw Error(errors.join(' '))
}finally{await b.close()}
for(const name of ['setup','profile','rotation','plane'])await copyFile(folder+name+'.jpg','lab/images/'+name+'.jpg')
for(const [from,to,size] of [['detail','dial',1600],['overview','shaft',1190]])
 execFileSync('ffmpeg',['-v','error','-y','-i','lab/bench/'+from+'.png','-vf','scale='+size+':-2','-q:v','2','lab/images/'+to+'.jpg'],{windowsHide:true})
