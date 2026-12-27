import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {execFileSync} from 'node:child_process'
const harbor=process.argv.includes('--harbor')
const dir=resolve(harbor?'build/harbor-check/record':'build/tide-instrument/record')
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
const pages=await browser.newContext({viewport:{width:1600,height:1000},reducedMotion:'no-preference',recordVideo:{dir,size:{width:1600,height:1000}}})
await pages.addInitScript(()=>{
 const connect=AudioNode.prototype.connect
 AudioNode.prototype.connect=function(dest,...args){
  if(dest instanceof AudioDestinationNode&&this.context instanceof AudioContext){
   const ctx=this.context
   if(!window.take){
    const bus=ctx.createMediaStreamDestination()
    const rec=new MediaRecorder(bus.stream,{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:160000})
    const chunks=[]
    rec.ondataavailable=e=>chunks.push(e.data)
    window.take={bus,done:new Promise(resolve=>{rec.onstop=async()=>{
     const array=new Uint8Array(await new Blob(chunks).arrayBuffer())
     let s='';for(let i=0;i<array.length;i+=8192)s+=String.fromCharCode(...array.subarray(i,i+8192))
     resolve(btoa(s))
    }}),end:()=>rec.stop(),at:Date.now()}
    rec.start()
   }
   connect.call(this,window.take.bus)
  }
  return connect.call(this,dest,...args)
 }
})
const t0=Date.now()
const p=await pages.newPage()
const errs=[]
p.on('pageerror',e=>errs.push(e.message))
p.setDefaultTimeout(18000)
try{
 await p.goto('http://127.0.0.1:52349/#/tide')
 await p.waitForSelector('#harbor-live[data-ready=true] canvas',{timeout:60000})
 if(await p.getAttribute('#lab-audio','aria-pressed')!=='true')await p.click('#lab-audio')
 await p.waitForTimeout(1250)
 if(harbor){
  const shot=async(selector,time)=>{await p.click(selector);await p.waitForTimeout(time)}
  await shot('[data-view=bench]',1150);await shot('#harbor-turn',650)
  await shot('[data-close=dial]',2000);await shot('[data-close=tip]',1500)
  await shot('[data-view=detail]',1650);await shot('#harbor-plus',550)
  await shot('[data-view=orbit]',1450)
  const c=await p.locator('#harbor-live>canvas').first().boundingBox()
  const x=c.x+c.width*.57,y=c.y+c.height*.53
  await p.mouse.move(x,y);await p.mouse.down()
  for(let i=1;i<=30;i++){await p.mouse.move(x+i*2.4,y+i*.21);await p.waitForTimeout(30)}
  await p.mouse.up()
  for(const name of ['piers','passage'])await shot('[data-spot='+name+']',1350)
  await shot('#look-windows',1300);await shot('#look-sea',1000)
  await p.locator('#harbor-walk').focus()
  for(let i=0;i<24;i++){await p.keyboard.press('ArrowRight');await p.waitForTimeout(28)}
  await shot('#harbor-day',950)
  for(const name of ['yard','gallery','boulders','hillside','pools'])await shot('[data-spot='+name+']',1800)
 }else{
 await p.click('#lab-home')
 await p.click('a.lessonRow[href="#/roundness"]')
 await p.waitForSelector('[data-workshop=ready] canvas')
 assert.equal(await p.getAttribute('#fo-station','aria-pressed'),'true')
 const canvas=p.locator('[data-workshop=ready] canvas').first()
 await canvas.hover()
 const r=await canvas.boundingBox()
 await p.mouse.move(r.x+r.width*.56,r.y+r.height*.52)
 await p.mouse.down()
 await p.mouse.move(r.x+r.width*.60,r.y+r.height*.51,{steps:14})
 await p.mouse.up()
 await p.waitForTimeout(1000)
 await p.click('#fo-detail')
 await p.click('#fo-start')
 await p.waitForFunction(()=>document.querySelector('#fo-start')?.textContent.includes('Записать'))
 await p.click('#fo-start');await p.waitForTimeout(1400)
 await p.click('#lab-home')
 await p.click('a.lessonRow[href="#/runout"]')
 await p.waitForSelector('#ro-viewport[data-workshop=ready] canvas')
 for(const k of ['whole','contact','dial']){
  await p.click('#ro-'+k);await p.waitForTimeout(1100)
 }
 await p.click('#ro-measure');await p.waitForTimeout(4750)
 await p.click('#lab-home')
 await p.waitForTimeout(350)
 }
 const recording=await p.evaluate(async()=>{window.take.end();return [window.take.at,await window.take.done]})
 await writeFile(dir+'/sound.webm',Buffer.from(recording[1],'base64'))
 const timeline=Math.max(.1,(recording[0]-t0)/1000)
 const video=p.video();await p.close();await pages.close()
 const file=await video.path()
 execFileSync('ffmpeg',['-v','error','-y','-ss',String(timeline),'-i',file,'-i',dir+'/sound.webm','-map','0:v:0','-map','1:a:0','-c:v','libx264','-preset','veryfast','-crf','17','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-shortest','-movflags','+faststart',resolve('concepts/environment/pilot',harbor?'Обход института.mp4':'Выбор практикума.mp4')],{windowsHide:true})
 assert.deepEqual(errs,[])
 console.log(harbor?'Recorded interactive harbor and stereo ambience.':'Recorded direct lesson entry, rotation, roundness and indicator views.')
}finally{await browser.close()}
