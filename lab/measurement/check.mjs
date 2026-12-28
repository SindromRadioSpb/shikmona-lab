import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const base=process.argv[2]||'http://127.0.0.1:52345/'
const browser=await chromium.launch(process.argv[3]?{executablePath:process.argv[3]}:{channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:1180,height:850}})
 page.setDefaultTimeout(6000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 const open=id=>page.goto(base+'?lang=ru#/'+id)
 for(const [id,values] of Object.entries({
  measureUnits:['24,986','18,036','18,035'],readInstrument:['12,370','32,630'],
  repeatMeasure:['10,018','24,998'],conformity:['Требуется','Соответствие','Несоответствие','Требуется','Соответствие']
 })){
  await open(id)
  await page.locator('[data-lesson="'+id+'"] .ms').waitFor()
  await page.locator('.ms-tabs [data-step="2"]').click()
  for(const [i,value] of values.entries()){
   await page.locator('.ms-tabs [data-case="'+i+'"]').click()
   assert.ok((await page.locator('.ms').innerText()).includes(value),id+' '+i)
   if(id==='readInstrument'){
    const ticks=await page.locator('.ms-svg line[y1="270"]').evaluateAll(lines=>lines.filter(l=>l.getAttribute('y2')!=='270'&&+l.getAttribute('x1')>18&&+l.getAttribute('x1')<280).length)
    assert.equal(ticks,6)
   }
   if(process.env.CAPTURE)await page.locator('.ms-grid').screenshot({path:'build/'+id+i+'.png'})
  }
  if(id==='conformity'){
   await page.locator('input[type=range]').press('End')
   assert.match(await page.locator('.ms-detail').innerText(),/Требуется/)
  }
  for(const step of [0,1,2])await page.locator('.ms-tabs [data-step="'+step+'"]').click()
  await page.setViewportSize({width:375,height:812})
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  if(process.env.CAPTURE)await page.locator('.ms-board').screenshot({path:'build/'+id+'-mobile.png'})
  const restart=page.locator('#lab-restart')
  await restart.click()
  await page.locator('.ms-tabs [data-step="0"][aria-pressed="true"]').waitFor()
  assert.equal(await page.locator('.ms-tabs [data-case]').filter({hasText:'✓'}).count(),0)
  await page.reload()
  await page.locator('.ms-tabs [data-case="0"][aria-pressed="true"]').waitFor()
  assert.equal(await page.locator('.ms-tabs [data-case]').filter({hasText:'✓'}).count(),0)
  assert(await restart.isVisible())
  await page.setViewportSize({width:1180,height:850})
 }
 assert.equal(await page.locator('#lab-select option').count(),22)
 assert.match(await page.locator('#lab-world').innerText(),/выкл/)
 await open('intro')
 await page.waitForSelector('[data-fu="draw"][aria-pressed=true]')
 for(const id of ['flatness','runout','total']){
  await open(id+'/check')
  await page.waitForURL('**#/'+id+'/study')
  assert.equal(await page.locator('#course-independent').count(),0)
 }
 await open('position')
 await page.waitForSelector('#lab-explore[aria-pressed=true]')
 await page.waitForSelector('iframe.position-frame')
 await page.click('#lab-study')
 await page.waitForSelector('#lab-study[aria-pressed=true]')
 assert.deepEqual(errors,[])
 console.log('Measurement and navigation OK')
}finally{await browser.close()}
