import {chromium} from 'playwright'
import assert from 'node:assert/strict'

const base=process.argv[2]??'http://127.0.0.1:52349/'
const browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=user-gesture-required']})
try{
 const phone=process.argv.includes('--touch')
 const page=await browser.newPage(phone?{hasTouch:true,isMobile:true,viewport:{width:390,height:844}}:{})
 const errors=[]
 page.on('pageerror',error=>errors.push(error.message))
 page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
 // Sample the final buses immediately before the browser destination.
 await page.addInitScript(()=>{
  const connect=AudioNode.prototype.connect
  const meters=[]
  AudioNode.prototype.connect=function(output,...rest){
   if(output===this.context.destination){
    const analyser=this.context.createAnalyser()
    analyser.fftSize=4096
    connect.call(this,analyser)
    meters.push(analyser)
   }
   return connect.call(this,output,...rest)
  }
  window.soundPeak=()=>Math.max(0,...meters.map(m=>{
   const samples=new Float32Array(m.fftSize)
   m.getFloatTimeDomainData(samples)
   return Math.max(...samples.map(Math.abs))
  }))
 })
 const audio=page.locator('#lab-audio')
 const world=page.locator('#lab-world')
 const day=page.locator('#harbor-day')
 const ready=()=>page.waitForSelector('#harbor-live[data-ready=true]',{timeout:120000})
 const press=async button=>phone?button.tap():button.click()
 async function check(on,label){
  await page.waitForFunction(on=>document.querySelector('#lab-audio').ariaPressed===String(on),on)
  if(!on)await page.waitForTimeout(320)
  await page.waitForFunction(on=>on?window.soundPeak()>.001:window.soundPeak()<.00001,on)
  console.log(label,await page.evaluate(()=>window.soundPeak()))
 }
 await page.goto(base+'?lang=ru')
 await press(page.locator('.lessonRow').first())
 await world.waitFor()
 assert.equal(await world.getAttribute('aria-pressed'),'false')
 await press(audio)
 await check(true,'lesson')
 assert.equal(await world.getAttribute('aria-pressed'),'false')
 await press(world)
 await check(true,'workshop')
 await press(world)
 await check(false,'world off')
 await page.evaluate(()=>{location.hash='#/tide'})
 await check(true,'station')
 await ready()
 await press(page.locator('[data-view="orbit"]'))
 await day.waitFor()
 assert.equal(await day.getAttribute('aria-pressed'),'true')
 await check(true,'shore')
 await press(day)
 assert.equal(await day.getAttribute('aria-pressed'),'false')
 await check(true,'rain')
 const setLevel=value=>page.locator('#tide-level').evaluate((el,v)=>{
  el.value=String(v);el.dispatchEvent(new Event('input',{bubbles:true}))
 },value)
 await setLevel(0)
 await check(false,'zero volume')
 await page.reload({waitUntil:'domcontentloaded'})
 await audio.waitFor()
 await check(false,'stored zero')
 await press(audio)
 await check(true,'restored volume')
 assert(+await page.inputValue('#tide-level')>0)
 await ready()
 assert.equal(await day.getAttribute('aria-pressed'),'false')
 await press(day)
 assert.equal(await day.getAttribute('aria-pressed'),'true')
 await press(audio)
 await check(false,'muted')
 await setLevel(68)
 await check(true,'slider unmuted')
 await page.goto(base+'?lang=ru&entry=direct#/tide/orbit/strand/walk')
 await ready()
 assert.equal(await day.getAttribute('aria-pressed'),'true')
 assert.equal(await audio.getAttribute('aria-pressed'),'false')
 await press(audio)
 await check(true,'direct entry')
 await press(audio)
 await check(false,'stopped')
 assert.deepEqual(errors,[])
 console.log('PASS',phone?'touch':'desktop',base)
}finally{await browser.close()}
