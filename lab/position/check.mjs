// Run after node lab/build.mjs --position-only against a local Vite or release URL.
// Includes the complete path from tests/guided.mjs in the integrated shell.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const b=await chromium.launch({channel:process.argv[2]||'chrome'})
 try{
  const width=Number(process.argv[4])||1366
  const context=await b.newContext({viewport:{width,height:width<600?844:768},reducedMotion:'reduce'})
  const page=await context.newPage()
  await checkPosition(page,process.argv[3]||'http://127.0.0.1:52346/')
 }finally{await b.close()}
}
export async function checkPosition(page,base){
 const {width}=page.viewportSize()
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 page.setDefaultTimeout(7000)
 const frame=page.frameLocator('.position-frame')
 const p={
  locator:s=>frame.locator(s),
  click:s=>frame.locator(s).click(),
  innerText:s=>frame.locator(s).innerText(),
  selectOption:(s,v)=>frame.locator(s).selectOption(v),
  inputValue:s=>frame.locator(s).inputValue(),
  isVisible:s=>frame.locator(s).isVisible(),
  waitForSelector:s=>frame.locator(s).first().waitFor(),
  getAttribute:(s,k)=>frame.locator(s).getAttribute(k),
  fill:(s,v)=>frame.locator(s).fill(v),
  press:(s,k)=>frame.locator(s).press(k),
 }
 const click=id=>p.click('#'+id)
 const next=()=>click('next')
 const text=id=>p.innerText('#'+id)
 const chapter=async n=>assert.equal(await p.inputValue('#chapter'),String(n))
 const journal=(target=page)=>target.evaluate(()=>{
  const epoch=localStorage.getItem('metrology.v2.epoch')??'initial'
  const prefix='metrology.v2.'+epoch+'.position@1.'
  const rows=Object.keys(localStorage).filter(k=>k.startsWith(prefix)).map(k=>JSON.parse(localStorage.getItem(k)))
  const ordered=x=>rows.map(r=>r[x]).filter(Boolean).sort((a,b)=>a.at-b.at||a.seq-b.seq||a.by.localeCompare(b.by)).at(-1)
  const events=[...new Map(rows.flatMap(r=>r.events).map(e=>[e.id??[e.at,e.step,e.detail,e.outcome].join('|'),e])).values()].sort((a,b)=>a.at.localeCompare(b.at)||(a.id??'').localeCompare(b.id??''))
  return {...(ordered('passed')??ordered('guided'))?.value,events}
 })
 const mode=async free=>{
  await page.waitForURL('**/#/position'+(free?'/explore':'/study'))
  await page.waitForSelector((free?'#lab-explore':'#lab-study')+'[aria-pressed=true]')
  await p.waitForSelector(free?'#study:visible':'#work:visible')
  assert(await frame.locator('body').evaluate(el=>el.scrollWidth<=el.clientWidth))
 }
 const otherLesson=async()=>{
  await page.selectOption('#lab-select','runout')
  await page.waitForSelector('#ro-measure')
  await page.selectOption('#lab-select','position')
  await mode(true)
 }
 await page.goto(base.replace(/\/$/,'')+'/#/position/explore')
 await mode(true)
 await p.selectOption('#example','mmc')
 await mode(false);await chapter(7)
 await p.selectOption('#chapter','0')
 await chapter(0)
 await click('launchModel');await mode(true)
 assert.equal(page.context().pages().length,1)
 await p.fill('#n0','-0,147')
 await page.reload();await mode(true)
 assert.equal(await p.inputValue('#n0'),'-0,147')
 await page.click('#lab-study');await mode(false)
 await chapter(0)
 await page.click('#lab-explore');await mode(true)
 assert.equal(await p.inputValue('#n0'),'-0,147')
 await p.selectOption('#chapter','1')
 await mode(false);await chapter(1)
 await p.selectOption('#chapter','0')
 await chapter(0)
 await click('reference')
 await p.locator('#book summary').nth(2).click()
 await page.keyboard.press('Escape')
 await next()
 await chapter(0)
 await click('stuck')
 await next()
 await click('fits')
 await click('verify0')
 await click('verify1')
 await next()
 await chapter(1)
 await click('seatB')
 assert.match(await text('response'),/Сначала/)
 for(const k of 'ABC')await click('seat'+k)
 await next()
 await chapter(2)
 const partial=await journal()
 assert.equal(partial.percent,22)
 const restart=page.getByRole('button',{name:'Пройти заново',exact:true})
 await restart.waitFor()
 page.once('dialog',dialog=>dialog.dismiss())
 await restart.click()
 await chapter(2)
 assert.deepEqual(await journal(),partial)
 // Test discarding the draft in a separate profile, then continue the
 // original exercise to verify that its report can still be earned.
 const retry=await page.context().browser().newPage({storageState:await page.context().storageState(),reducedMotion:'reduce'})
 try{
  await retry.goto(base.replace(/\/$/,'')+'/#/position/study')
  const chapterField=retry.frameLocator('.position-frame').locator('#chapter')
  await chapterField.locator('option:checked').waitFor({state:'attached'})
  assert.equal(await chapterField.inputValue(),'2')
  retry.once('dialog',dialog=>dialog.accept())
  await retry.click('#lab-restart')
  await retry.waitForFunction(()=>document.querySelector('iframe.position-frame')?.contentDocument?.querySelector('#chapter')?.value==='0')
  await retry.reload()
  await chapterField.locator('option:checked').waitFor({state:'attached'})
  assert.equal(await chapterField.inputValue(),'0')
  await retry.waitForFunction(()=>document.querySelector('.position-frame')?.contentDocument?.querySelector('#work')?.textContent.trim())
  assert.equal((await journal(retry)).percent,0)
  assert.deepEqual((await journal(retry)).events,partial.events)
 }finally{await retry.close()}
 assert(partial.events.some(e=>e.outcome==='retry'))
 for(const [i,answer] of [1,1,0,2,1,1,0,2].entries()){
  if(i===3){
   await click('openModel');await mode(true)
   await click('resumePath');await mode(false)
   assert.match(await text('work'),/4 из 8/)
  }
  await click('pick'+(answer===0?1:0))
  assert(await p.isVisible('.retry'))
  await click('pick'+answer)
  assert(await p.isVisible('#verdict.successNote'))

  if(i===4){await page.reload();await p.waitForSelector('#verdict.successNote')}
  if(i===7){
   await click('openModel');await mode(true)
   await p.selectOption('#zoom','100')
   for(const [j,value] of ['-0,130','0.114','0,085','0,030','3,323'].entries()){
    await p.fill('#n'+j,value)
    if(j!==4)await p.press('#n'+j,'Enter')
   }
   await page.reload()
   await p.waitForSelector('#study:visible')
   await p.waitForSelector('#slice[aria-pressed]')
   assert.equal(await p.getAttribute('#slice','aria-pressed'),'true')
   assert.equal(await p.inputValue('#zoom'),'100')
   for(const [j,value] of ['-0,130','0,114','0,085','0,030','3,323'].entries()){
    assert.equal(await p.inputValue('#n'+j),value)
   }
   assert.match(await text('cutStatus'),/0,1779/)
   assert.match(await text('value'),/0,3458/)
   await otherLesson()
   assert.equal(await p.inputValue('#n4'),'3,323')
   await click('sections [data-z="8"]')
   await page.reload()
   await p.waitForSelector('#study:visible')
   assert.equal(await p.inputValue('#n4'),'8,000')
   await click('sections [data-z="custom"]')
   assert.equal(await p.inputValue('#n4'),'3,323')
   await click('resumePath');await mode(false)
   assert.match(await text('work'),/8 из 8/)
   assert(await p.isVisible('#verdict.successNote'))
   await click('openModel');await mode(true)
   assert.equal(await p.inputValue('#n0'),'-0,130')
   await click('resumePath');await mode(false)
  }
  await next()
 }
 await chapter(3)
 await next()
 await click('verify1')
 await click('verify2')
 await next()
 await next()
 await next()
 assert.match(await text('lessonFigure'),/Расчёт H4/)
 await click('verify1')
 await page.reload()
 await p.waitForSelector('#bore3')
 for(let j=0;j<14;j++){
  if(await p.isVisible('#verify0:not(:disabled)'))break
  await next()
 }
 await chapter(3)
 assert.match(await text('work'),/4 из 4/)
 assert.match(await text('work'),/Измерение H3/)
 await click('verify0')
 await click('verify1')

 await next()
 await chapter(4)
 await next()
 await next()
 await p.fill('#center','40,060')
 await click('record')
 await page.reload()
 await p.waitForSelector('.successNote')
 await next()
 await p.fill('#center','40.040')
 await click('record')
 await click('verify1')
 await next()
 await chapter(7)
 await click('preset9900')
 await click('preset10000')
 await click('verify1')
 await next()
 await chapter(8)
 await click('testFit')
 await click('verify0')
 await next()
 await chapter(9)
 await click('scan')
 await click('verify2')
 await next()
 await chapter(5)
 for (const values of [{abc:'ABC',x:'40',y:'10'},{x:'40.08',y:'10.06'},{e:'0,1000'}]){
  for(const [id,v] of Object.entries(values))await p.fill('#'+id,v)
  await click('grade')
 }
 assert.match(await text('response'),/радиус/)

 await p.fill('#e','0.2000')
 await click('grade')
 await click('opt1')
 await click('opt2')
 for(const i of [2,0,1])await click('extraAnswer'+i)
 await next()
 await chapter(6)

 assert.match(await text('work'),/Урок пройден/)
 await page.reload()
 await p.waitForSelector('.showReport')
 assert.match(await text('work'),/Урок пройден/)

 const final=await journal()
 assert.equal(final.percent,100)
 assert.match(final.summary,/9 из 9.*8 из 8/)
 assert.equal(final.events.filter(e=>e.step.startsWith('Зачёт')&&e.outcome==='pass').length,8)
 assert(final.events.some(e=>e.step.startsWith('Зачёт')&&e.outcome==='retry'))
 await page.click('#lab-results')
 const record=page.locator('.lab-record').filter({has:page.locator('a[href="#/position/explore"]')})
 assert.match(await record.innerText(),/К самостоятельной проверке/)
 assert.match(await record.innerText(),/Практикум пройден/)
 await page.keyboard.press('Escape')
 await page.click('#lab-explore');await mode(true)
 assert.equal(await p.inputValue('#n0'),'-0,130')
 await page.click('#lab-study');await mode(false);await chapter(6)
 assert.deepEqual((await journal()).events,final.events)
 const fresh=await page.context().newPage()
 await fresh.goto(base.replace(/\/$/,'')+'/#/position/study')
 await fresh.frameLocator('.position-frame').locator('.showReport').waitFor()
 assert.equal(await fresh.frameLocator('.position-frame').locator('#chapter').inputValue(),'6')
 assert.deepEqual((await journal(fresh)).events,final.events)
 await fresh.close()
 // The embedded course mirrors answers into sessionStorage on unload.
 await page.click('#lab-restart')
 await p.locator('#chapter option:checked').waitFor({state:'attached'})
 await chapter(0)
 assert.equal((await journal()).percent,100)
 assert.deepEqual((await journal()).events,final.events)
 await page.reload()
 await p.locator('#chapter option:checked').waitFor({state:'attached'})
 await chapter(0)
 assert.deepEqual((await journal()).events,final.events)
 assert.deepEqual(errors,[])
 console.log('Position in laboratory OK',width,final.summary,final.events.length,'events')
}
