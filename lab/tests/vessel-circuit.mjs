// A true wall-clock circuit in the served application. Sample only the
// public camera state. Short synthetic tests cover the physical model.
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const base=process.argv[2]||'http://127.0.0.1:52353/'
const out='build/watch-vessel'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']})
const report={errors:[],history:[],external:[]}
const save=()=>writeFile(out+'/circuit.json',JSON.stringify(report,null,2))
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'no-preference'})
 page.setDefaultTimeout(120000)
 page.on('pageerror',e=>report.errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,480))})
 await page.route('**/*',r=>{
  const u=new URL(r.request().url())
  if(u.protocol.startsWith('http')&&u.origin!==new URL(base).origin){
   report.external.push(u.href);return r.abort()
  }
  return r.continue()
 })
 const response=await page.goto(base+'?lang=ru#/tide/orbit/vessel/photo/sunset')
 report.release=response.headers()['x-lab-release']
 const live=page.locator('#harbor-live[data-ready=true]'),canvas=live.locator('canvas').first()
 await live.waitFor()
 const heading=()=>live.evaluate(el=>el.dataset.visitorHeading.split(',').map(Number))
 await page.waitForTimeout(420)
 const [initial]=await heading()
 const start=Date.now(),period=2*(318+Math.PI*68)/(8.5*1852/3600)
 let previous=initial,returnTime=0,back=false
 for(let k=0;k<=340;k++){
  const current=await live.evaluate(el=>{
   const c=el.querySelector('canvas')
   return {direction:el.dataset.visitorHeading.split(',').map(Number),position:el.dataset.visitorPosition,
    fps:Number(el.dataset.visitorFps||0),contextLost:c.getContext('webgl2').isContextLost(),
    heap:performance.memory?Math.round(performance.memory.usedJSHeapSize/1048576):null}
  })
  const seconds=(Date.now()-start)/1000
  const yaw=current.direction[0],delta=Math.atan2(Math.sin(yaw-previous),Math.cos(yaw-previous))
  report.history.push({...current,seconds,delta})
  assert(!current.contextLost)
  assert(Math.abs(delta)<.14,'Tracking discontinuity at '+seconds)
  assert.equal(current.position,report.history[0].position)
  if(k%20===0){
   await canvas.screenshot({path:out+'/frame-'+k+'.jpg',quality:89})
   console.log(Math.round(seconds),current.direction,current.fps,current.heap)
   await save()
  }
  if(seconds>.76*period&&Math.abs(yaw-initial)>.16)back=true
  if(back&&seconds>.94*period&&Math.abs(yaw-initial)<.026&&Math.abs(current.direction[1]-report.history[0].direction[1])<.004){
   returnTime=seconds;break
  }
  previous=yaw
  await page.waitForTimeout(994)
 }
 report.circuit={measured:returnTime,reference:period,maxStep:Math.max(...report.history.map(v=>Math.abs(v.delta)))}
 assert(returnTime>0)
 await page.click('#harbor-waves')
 const still=await heading()
 await page.waitForTimeout(1600);assert.deepEqual(await heading(),still)
 await page.click('#harbor-waves');await page.waitForTimeout(1200)
 assert.notDeepEqual(await heading(),still)
 await canvas.focus();await page.keyboard.press('ArrowRight')
 const manual=await heading()
 await page.waitForTimeout(900);assert.deepEqual(await heading(),manual)
 await page.click('#harbor-home');await page.waitForTimeout(800)
 assert.notDeepEqual(await heading(),manual)
 assert.deepEqual(report.external,[])
 assert.deepEqual(report.errors,[])
 report.finished=true
 console.log(report.circuit)
}finally{await save();await browser.close()}
