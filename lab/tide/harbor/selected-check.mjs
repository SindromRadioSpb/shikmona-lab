import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

const port=process.argv[2]||'52349'
const channel=process.argv[3]||'chrome'
const directory='build/field-world/'+(process.argv[4]||channel)
await mkdir(directory,{recursive:true})
const browser=await chromium.launch({channel})
try{
 const page=await browser.newPage({viewport:{width:1500,height:960},reducedMotion:'reduce'})
 page.setDefaultTimeout(45000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,1400))})
 await page.goto('http://127.0.0.1:'+port+'/#/tide/orbit')
 await page.locator('#harbor-live[data-ready=true]').waitFor()
 const canvas=page.locator('#harbor-live canvas').first()
 const hide=await page.addStyleTag({content:'.harbor-stage .tide-view,.harbor-stage .harbor-zoom{visibility:hidden}'})
 const checked=new Set()
 const keys=await page.locator('button[data-spot]').evaluateAll(bs=>bs.map(b=>b.dataset.spot))
 for(const day of [false,true]){
  if(day)await page.click('#harbor-day')
  for(const key of keys){
   await page.click('button[data-spot='+key+']')
   await canvas.screenshot({path:directory+'/'+key+(day?'-day':'-rain')+'.jpg',quality:94})
   assert.equal(await page.locator('#harbor-live').getAttribute('data-current-spot'),key)
   if(day&&await page.locator('#harbor-compare').isVisible()){
    await page.click('#harbor-compare')
    const options=page.locator('#comparison-photos')
    for(const value of await options.locator('option').evaluateAll(os=>os.map(o=>o.value))){
     if(await options.isVisible())await options.selectOption(value)
     await page.locator('#comparison-ref').evaluate(im=>im.decode())
     const credit=await page.locator('#comparison-credit').textContent()
     if(credit.includes('Избранное'))checked.add(credit)
    }
    await page.keyboard.press('Escape')
   }
   if(day&&key==='passage'){
    await page.click('#look-windows');await canvas.screenshot({path:directory+'/passage-windows.jpg',quality:95})
    await page.click('#look-sea')
    const still=await canvas.screenshot()
    await page.locator('#harbor-walk').focus();await page.keyboard.press('End')
    assert.equal(await page.inputValue('#harbor-walk'),'100')
    const far=await canvas.screenshot({path:directory+'/passage-end.jpg',quality:95})
    assert(!still.equals(far))
    await canvas.press('ArrowRight');assert(!far.equals(await canvas.screenshot()))
    await page.click('#harbor-compare');await page.locator('#comparison-ref').evaluate(im=>im.decode());await page.locator('#comparison-render').evaluate(im=>im.decode())
    await page.locator('#harbor-comparison').screenshot({path:directory+'/passage-pair.jpg',quality:93})
    await page.keyboard.press('Escape')
   }
  }
 }
 if(keys.includes('passage'))assert.equal(checked.size,23)
 await hide.evaluate(s=>s.remove())
 const point=keys.includes('passage')?'passage':'piers'
 await page.click('button[data-spot='+point+']');await page.reload()
 await page.locator('#harbor-live[data-ready=true][data-current-spot='+point+']').waitFor()
 if(keys.includes('passage')){
  await page.setViewportSize({width:390,height:844})
  await page.locator('#harbor-walk').focus();await page.keyboard.press('ArrowRight')
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await page.setViewportSize({width:1500,height:960})
 }
 await page.click('[data-view=room]');await canvas.screenshot({path:directory+'/room.jpg',quality:94})
 assert.deepEqual(errors,[])
 console.log(channel,keys.length,'exterior views in two light states, room, direct link and restore',directory)
}finally{await browser.close()}
