import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const base=process.argv[2]||'http://127.0.0.1:52353/'
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']})
const errors=[],out='build/ear'
await mkdir(out,{recursive:true})
try{
 const page=await browser.newPage({viewport:{width:1320,height:840},reducedMotion:'reduce'})
 page.setDefaultTimeout(100000)
 page.on('pageerror',e=>errors.push(e.stack))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,460))})
 await page.addInitScript(()=>{
  const start=AudioBufferSourceNode.prototype.start
  const connect=AudioNode.prototype.connect
  const sources=new Set()
  // Only the application's own Web Audio graph is tapped, never a
  // microphone, physical device, system output or a second tab.
  AudioNode.prototype.connect=function(target,...rest){
   if(target===this.context.destination){
    window.graph??=this.context.createMediaStreamDestination()
    connect.call(this,window.graph)
   }
   return connect.call(this,target,...rest)
  }
  AudioBufferSourceNode.prototype.start=function(...args){
   if(this.loop){
    sources.add(this)
    this.addEventListener('ended',()=>sources.delete(this))
   }
   return start.apply(this,args)
  }
  window.active=()=>[...sources].map(s=>Math.round(s.buffer.duration*10)/10)
  window.record=async()=>{
   const recorder=new MediaRecorder(window.graph.stream,{mimeType:'audio/webm;codecs=opus'})
   const chunks=[]
   recorder.ondataavailable=e=>chunks.push(e.data)
   recorder.start()
   window.finish=()=>new Promise(resolve=>{
    recorder.onstop=async()=>{
     const bytes=new Uint8Array(await new Blob(chunks).arrayBuffer())
     let data=''
     for(let i=0;i<bytes.length;i+=16384)data+=String.fromCharCode(...bytes.subarray(i,i+16384))
     resolve(btoa(data))
    }
    recorder.stop()
   })
  }
 })
 const state=()=>page.evaluate(()=>window.active())
 await page.goto(base+'?lang=ru#/tide/orbit/railway/photo/day')
 await page.locator('#harbor-live[data-ready=true]').waitFor()
 const motion=page.locator('#harbor-waves'),audio=page.locator('#lab-audio'),spots=page.locator('#visitor-places')
 assert.deepEqual(await state(),[])
 await page.screenshot({path:out+'/controls.jpg',fullPage:true})
 await motion.click()
 await page.waitForFunction(()=>window.active().includes(15.5),null,{timeout:15000})
 await page.click('#harbor-home')
 await page.evaluate(()=>window.record())
 await page.waitForTimeout(4500)
 console.log('railway',await state())
 await page.waitForTimeout(12900)
 await writeFile(out+'/rail.webm',Buffer.from(await page.evaluate(()=>window.finish()),'base64'))
 await motion.click();await page.waitForTimeout(400)
 assert(!(await state()).some(d=>d===15.5||d===6))
 console.log('paused',await state())
 await spots.selectOption('observe:avenue')
 await motion.click();await page.waitForFunction(()=>window.active().includes(6),null,{timeout:10000})
 console.log('road',await state())
 await page.evaluate(()=>window.record())
 await page.waitForTimeout(6400)
 await writeFile(out+'/road.webm',Buffer.from(await page.evaluate(()=>window.finish()),'base64'))
 await audio.click()
 await page.waitForTimeout(400)
 assert.deepEqual(await state(),[])
 await audio.click()
 await page.waitForFunction(()=>window.active().includes(6))
 await spots.selectOption('observe:sea');await page.waitForTimeout(450)
 const sea=await state()
 assert(!sea.some(d=>d===15.5||d===6))
 await page.locator('[data-view="bench"]').click()
 await page.waitForTimeout(500)
 assert.deepEqual(await state(),sea)
 console.log('bench',await state())
 await page.evaluate(()=>{location.hash='#/position/study'})
 await page.waitForFunction(()=>!document.querySelector('#harbor-live'))
 await page.waitForTimeout(650)
 assert.deepEqual(await state(),[])
 console.log('lesson',await state())
 assert.deepEqual(errors,[])
}finally{await browser.close()}
