import {chromium,webkit} from 'playwright'
import {mkdir,readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {checkForm} from '../form/check.mjs'
import {checkGeometry} from '../geometry/check.mjs'
import {checkFundamentals} from '../fundamentals/check.mjs'
import {checkPosition} from '../position/check.mjs'

const base=process.argv[3]||'http://127.0.0.1:52345/'
const channel=process.argv[2]||'chrome'
const dir='build/lab-test-'+channel+'/'
await mkdir(dir,{recursive:true})
const b=await (channel==='webkit'?webkit.launch():chromium.launch({channel}))
const context=await b.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'})
const p=await context.newPage()
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
p.on('response',r=>{if(!r.ok()&&r.status()!==304)errors.push(r.status()+' '+r.url())})
p.on('request',r=>{if(r.url().startsWith('http')&&!r.url().startsWith(base))errors.push('Network request '+r.url())})
p.setDefaultTimeout(10000)
const shot=async name=>{
 await p.evaluate(()=>document.fonts.ready)
 assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth),'overflow '+name)
 await p.screenshot({path:dir+name+'.jpg',quality:92,fullPage:true})
}
const ro=k=>p.locator('#ro-'+k)
const pl=k=>p.locator('[data-pl="'+k+'"]')
// Guided completion is intentionally separate from mastery in v2. The independent
// browser suite checks the further gate; this regression suite certifies the
// original guided experiences without silently awarding mastery.
const done=n=>p.waitForFunction(n=>{
 const prefix='metrology.v2.'+(localStorage.getItem('metrology.v2.epoch')??'initial')+'.',ids=new Set()
 for(const k of Object.keys(localStorage))if(k.startsWith(prefix)&&JSON.parse(localStorage.getItem(k))?.passed?.value?.percent===100)ids.add(k.slice(prefix.length).split('@')[0])
 return ids.size===n
},n)
try{
 await p.goto(base)
 await p.click('#lab-index')
 assert.equal(await p.locator('#lab-content tbody a').count(),19)
 assert.equal(await p.locator('#lab-content tbody tr').count(),20)
 await p.keyboard.press('Escape')
 await p.click('#lab-settings')
 assert(await p.isChecked('#motion'))
 await p.keyboard.press('Escape')
 await shot('home')
 await p.click('#lab-show')
 await p.waitForSelector('#shaft-scene canvas')
 await p.waitForSelector('#surface-scene canvas',{state:'attached'})
 await p.check('#discuss')
 await p.selectOption('#shot','33')
 await p.click('#play-scene')
 await p.waitForFunction(()=>document.querySelector('#scene-time').value==='37.5'&&document.querySelector('#play-scene').innerText==='Смотреть')
 assert.match(await p.innerText('#scene-info'),/0,030 ≤ 0,060/)
 await p.locator('#scene-time').evaluate(el=>{el.value='38.4';el.dispatchEvent(new Event('input'))})
 assert.match(await p.innerText('#scene-info'),/Выравниваем/)
 assert.doesNotMatch(await p.innerText('#scene-info'),/0,100/)
 await p.selectOption('#shot','38')
 assert.match(await p.innerText('#scene-info'),/0,100 > 0,060/)
 assert.equal(await p.getAttribute('#lesson-link','href'),'#/parallelism')
 await p.selectOption('#shot','8')
 await shot('tour')
 await p.click('#lesson-link')
 for(const total of [false,true]){
  await p.waitForSelector('[data-lesson="'+(total?'total':'runout')+'"] #ro-measure')
  await p.waitForSelector('#ro-viewport canvas')
  await p.click('#lab-study')
  await ro('measure').click()
  if(total)for(const k of ['center','right']){await ro(k).click();await ro('measure').click()}
  await ro('answer').fill(total?'0.110':'0,060')
  await ro(total?'fail':'pass').click()
  await ro('grade').click()
  await ro(total?'transfer1':'transfer2').click()
  await done(total?2:1)
  if(!total){
   await ro('center').click()
   await p.reload()
   await p.waitForSelector('#ro-viewport canvas')
   await done(1)
   assert.match(await p.innerText('#lab-after'),/Повторная попытка · 0%/)
   await p.click('#lab-results')
   assert.match(await p.innerText('#lab-content'),/Повторная попытка/)
   await p.keyboard.press('Escape')
   await p.selectOption('#lab-select','total')
  }
 }
 // The three introductory indicator/flatness topics no longer have a separate check.
 assert.equal(await p.locator('#course-independent').count(),0)
 assert.match(await p.innerText('#lab-after'),/Урок освоен/)
 await p.selectOption('#lab-select','flatness')
 for(const flat of [true,false]){
  await p.waitForSelector('[data-lesson="'+(flat?'flatness':'parallelism')+'"] .pl-viewport canvas')
  await p.click('#lab-study')
  await pl(flat?'free':'fixed').click()
  await pl('scan').click();await pl('fit').click()
  await p.fill('.pl-answer input',flat?'0,0300':'0.1000')
  await p.selectOption('.pl-answer select',flat?'pass':'fail')
  await pl('grade').click();await pl('no').click()
  await done(flat?3:4)
  if(flat){
   await p.click('#lab-explore')
   await p.selectOption('.pl-select','3')
   await pl('scan').click();await pl('p9').click();await pl('fit').click()
   await p.reload()
   await p.waitForSelector('.pl-result')
   assert.equal(await p.inputValue('.pl-select'),'3')
   assert.match(await p.innerText('.pl-result'),/0,150/)
   await p.click('#lab-study')
   await p.waitForSelector('.pl-success')
   await p.selectOption('#lab-select','parallelism')
  }
 }
 await done(4)
 assert.equal(await p.getAttribute('#course-independent','href'),'#/parallelism/check')
 await checkPosition(p,base)
 await done(5)
 await checkFundamentals(p,base)
 await done(10)
 await checkGeometry(p,base)
 await done(15)
 await checkForm(p,base)
 await done(18)
 await p.reload()
 await done(18)
 await p.click('#lab-home')
 await p.click('#lab-index')
 await p.click('#lab-content details summary')
 await p.click('a[href="#/position/mmc"]')
 await p.frameLocator('.position-frame').locator('#chapter').waitFor()
 assert.equal(await p.frameLocator('.position-frame').locator('#chapter').inputValue(),'7')
 await done(18)
 await p.click('#lab-results')
 const [download]=await Promise.all([p.waitForEvent('download'),p.click('#export')])
 await download.saveAs(dir+'log.json')
 const log=JSON.parse(await readFile(dir+'log.json','utf8'))
 assert.equal(log.records.length,22)
 assert.deepEqual(log.records.slice(0,4).map(r=>r.id),['measureUnits','readInstrument','repeatMeasure','conformity'])
 assert.equal(log.records.filter(r=>r.percent===100).length,18)
 assert.equal(log.records.find(d=>d.id==='runout').retry.percent,0)
 for(const r of log.records.filter(r=>r.percent===100)){
  assert.equal(r.percent,100);assert(r.events.length>=2);assert(!r.mastery)
  assert(!('snapshot' in r||'sandbox' in r))
 }
 // Only headless Chromium prints to PDF.
 if(channel!=='webkit')await p.pdf({path:dir+'journal.pdf',format:'A4',margin:{top:'16mm',left:'16mm',right:'16mm',bottom:'16mm'}})
 await p.keyboard.press('Escape')
 await p.click('#lab-home')
 await p.waitForSelector('#lab-show')
 await p.setViewportSize({width:390,height:844})
 await shot('home390')
 assert.equal(await p.locator('.lab-direct').count(),22)
 await p.click('[data-group="2"]')
 assert.equal(await p.locator('.lab-direct:visible').count(),3)
 await p.click('[data-group="-1"]')
 await p.click('#lab-show')
 await p.waitForSelector('#surface-scene canvas',{state:'attached'})
 await p.selectOption('#shot','38')
 await shot('tour390')
 await p.setViewportSize({width:320,height:700})
 await shot('tour320')
 await p.selectOption('#shot','20')
 assert(await p.locator('#scene-info').evaluate(e=>e.scrollHeight<=e.clientHeight+1))
 await shot('comparison320')
 await p.selectOption('#shot','0')
 await p.click('#lesson-link')
 await ro('measure').waitFor()
 await shot('runout320')
 await p.click('#lab-home')
 await p.waitForSelector('#lab-show')
 await shot('home320')
 assert.deepEqual(errors,[])
 console.log('Passed',channel,log.records.map(r=>[r.id,r.percent,r.events.length]))
} catch(e){
 console.error(errors.slice(0,5), p.url())
 await p.screenshot({path:dir+'problem.jpg',quality:90,fullPage:true})
 throw e
}finally{await b.close()}
