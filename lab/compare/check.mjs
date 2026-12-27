// node lab/compare/check.mjs chrome http://127.0.0.1:52346/
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'

const id=(page,key)=>page.locator('#cp-'+key)
const storage=page=>page.evaluate(()=>[Object.entries(sessionStorage).sort(),Object.entries(localStorage).sort()])
const screenshot=async(page,key)=>{
 await page.evaluate(()=>document.fonts.ready)
 assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth),'Horizontal overflow on '+key)
 await page.screenshot({path:'build/compare-'+key+'.png',fullPage:true})
}

export async function checkComparison(page,base,webgl=true){
 const cp=k=>id(page,k),read=k=>cp(k).textContent(),click=k=>cp(k).click()
 await page.goto(base+'#/compare')
 await cp('play').waitFor()
 if(webgl)await page.locator('#cp-viewport canvas').waitFor()
 else await page.locator('.cp-flat').waitFor()
 const before=await storage(page)
 assert.equal(await read('reading'),'255 мкм')
 assert.equal(await read('runout'),'? мкм')
 assert.equal(await cp('free').getAttribute('aria-pressed'),'true')
 await cp('hold').check()
 await cp('turn').fill('166')
 await click('play')
 await page.waitForFunction(()=>document.getElementById('cp-angle')?.textContent==='180°')
 assert.equal(await read('play'),'Продолжить')
 assert.equal(await read('reading'),'155 мкм')
 assert.equal(await read('runout'),'? мкм')
 assert.match(await read('story'),/255 мкм.*155 мкм/)
 await click('play')
 await click('play')
 assert.equal(await read('play'),'Продолжить')
 await cp('turn').fill('352')
 await click('play')
 await page.waitForFunction(()=>document.getElementById('cp-angle')?.textContent==='360°')
 assert.equal(await read('runout'),'100 мкм')
 assert.match(await read('why'),/255 − 155 = 100 мкм.*вне допуска/)
 assert.equal(await cp('fixed').getAttribute('aria-pressed'),'true')
 const span=async()=>Number(await cp('far').getAttribute('r'))-Number(await cp('near').getAttribute('r'))
 const enlarged=await span()
 await click('zoom')
 assert(Math.abs(enlarged-50*await span())<1e-9)
 assert.equal(await read('runout'),'100 мкм')
 assert.equal(await read('reading'),'255 мкм')
 await click('free')
 assert.equal(await span(),0)
 await click('fixed')
 await click('align')
 assert.equal(await read('reading'),'205 мкм')
 assert.equal(await read('runout'),'0 мкм')
 for(let e=0;e<=80;e+=5){
  await cp('offset').fill(String(e))
  assert.equal(await read('runout'),2*e+' мкм')
  assert.match(await read('why'),e===40?/на границе допуска/:e<40?/в допуске/:/вне допуска/)
  assert.equal(await page.locator('.cp-results section:first-child b').textContent(),'0 мкм')
 }
 await click('reset')
 assert.equal(await cp('offset').inputValue(),'50')
 assert.equal(await cp('turn').inputValue(),'0')
 assert(await cp('zoom').isChecked())
 assert(!await cp('hold').isChecked())
 assert.deepEqual(await storage(page),before)
}

async function run(base,channel,webgl){
 const browser=await chromium.launch({channel,args:webgl?[]:['--disable-webgl']})
 const errors=[]
 try{
  const page=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:webgl?'no-preference':'reduce'})
  page.setDefaultTimeout(15000)
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text())})
  await checkComparison(page,base,webgl)
  if(webgl){
   await screenshot(page,'start')
   await id(page,'hold').check()
   await id(page,'play').click()
   await page.waitForFunction(()=>document.querySelector('#cp-contact[aria-pressed="true"]'))
   await page.waitForFunction(()=>document.getElementById('cp-angle')?.textContent==='180°')
   assert.equal(await id(page,'dial').getAttribute('aria-pressed'),'true')
   await screenshot(page,'half')
   await id(page,'play').click()
   await page.waitForFunction(()=>document.getElementById('cp-angle')?.textContent==='360°')
   await screenshot(page,'finish')
   for(const [width,height] of [[1920,1080],[1024,768],[390,844],[320,640]]){
    await page.setViewportSize({width,height})
    await screenshot(page,String(width))
   }
   await page.locator('.comparison [href="#/roundness"]').click()
   await page.locator('[data-lesson="roundness"] #fo-start').waitFor()
   await page.goBack()
   await id(page,'play').click()
   await page.locator('.comparison [href="#/runout"]').click()
   await page.locator('[data-lesson="runout"] #ro-measure').waitFor()
   assert.equal(await page.locator('.comparison').count(),0)
  }else{
   await id(page,'turn').fill('360')
   await screenshot(page,'fallback')
  }
  assert.deepEqual(errors,[])
  console.log('Passed comparison',channel,webgl?'3D':'SVG only')
 }finally{await browser.close()}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const base=process.argv[3]||'http://127.0.0.1:52346/'
 const channel=process.argv[2]||'chrome'
 await run(base,channel,true)
 await run(base,channel,false)
}
