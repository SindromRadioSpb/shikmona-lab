import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const b=await chromium.launch({channel:process.argv[2]||'chrome'})
try{
 const p=await b.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'})
 const base=process.argv[3]||'http://127.0.0.1:52349/'
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await p.addInitScript(()=>{window.sounds=[];const orig=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...args){if(this.buffer)window.sounds.push(this.buffer.numberOfChannels);return orig.apply(this,args)}})
 await mkdir('build/lesson-room-qa',{recursive:true})
 await p.goto(base+'#/tide')
 assert.equal(await p.locator('#tide-forecast,#tide-enter').count(),0)
 await p.click('#lab-home')
 assert.equal(new URL(p.url()).hash,'#/')
 await p.locator('.lessonRow').first().waitFor()
 const ids=await p.locator('.lessonRow').evaluateAll(rows=>rows.map(a=>a.hash.slice(2)))
 assert.equal(ids.length,18)
 for(const id of ['roundness',...ids.filter(k=>k!=='roundness')]){
  if(id==='roundness')await p.click('a.lessonRow[href="#/roundness"]')
  else await p.goto(base+'#/'+id)
  const holder=id==='position'?p.frameLocator('.position-frame').locator('[data-workshop=ready]'):p.locator('[data-lesson="'+id+'"] [data-workshop=ready]')
  await holder.first().waitFor({state:'attached',timeout:20000})
  if(id==='roundness'){
   assert.equal(await p.getAttribute('#fo-station','aria-pressed'),'true')
   await p.waitForFunction(()=>window.sounds.filter(x=>x===2).length>=2)
   const canvas=holder.first().locator('canvas').first()
   await canvas.screenshot({path:'build/lesson-room-qa/roundness.jpg'})
   await canvas.press('ArrowLeft')
   await canvas.screenshot({path:'build/lesson-room-qa/roundness-rotated.jpg'})
   await p.click('#fo-detail')
   assert.equal(await p.getAttribute('#fo-detail','aria-pressed'),'true')
   assert.equal(await p.innerText('#fo-detail'),'Перейти к измерению')
   await p.reload()
   await p.waitForSelector('#fo-detail[aria-pressed=true]')
  }
  console.log(id,'room OK')
 }
 assert.deepEqual(errors,[])
 await p.goto(base+'#/roundness')
 await p.setViewportSize({width:320,height:720})
 assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth))
 await p.click('#lab-home')
 assert.equal(new URL(p.url()).hash,'#/')
}finally{await b.close()}
