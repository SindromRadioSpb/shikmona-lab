import {chromium} from 'playwright'
import {strict as assert} from 'node:assert'
import {mkdir,writeFile} from 'node:fs/promises'

// Force a missing context, as on a driver without WebGL 2. The still
// gallery must keep all scene and weather controls independently usable.
const base=process.argv[2]||'http://127.0.0.1:52354/'
const out='build/next/no-gl'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--disable-webgl']})
const errors=[],sources=new Set()
try{
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
 await page.goto(base+'?lang=ru#/tide/orbit/strand/walk/day')
 await page.waitForFunction(()=>document.querySelector('#harbor-live')?.hidden)
 const controls=page.locator('#visitor-places')
 assert(await controls.isVisible())
 assert(await page.locator('.harbor-zoom').isHidden())
 const places=await controls.locator('option').evaluateAll(list=>list.map(v=>v.value))
 assert.equal(places.length,40)
 for(const sky of ['day','sunset','rain']){
  if(sky!=='day')await page.click('#harbor-'+sky)
  for(const item of places){
   await controls.selectOption(item)
   const src=await page.locator('#harbor-poster').evaluate(async poster=>{
    await poster.decode()
    return [poster.currentSrc,poster.naturalWidth,poster.naturalHeight]
   })
   assert.deepEqual(src.slice(1),[936,468])
   assert.equal(await controls.inputValue(),item)
   assert.equal(await page.getAttribute('#harbor-'+sky,'aria-pressed'),'true')
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390)
   sources.add(src[0])
  }
 }
 assert.equal(sources.size,120)
 await page.click('[data-view=room]');await page.click('[data-view=orbit]')
 assert(await controls.isVisible())
 await controls.selectOption('observe:crab')
 await page.waitForURL(/crab\/photo\/rain$/)
 await page.screenshot({path:out+'/rain.jpg',quality:93,fullPage:true})
 assert.deepEqual(errors,[])
 console.log(sources.size,'different posters loaded without WebGL')
}finally{
 await browser.close()
 await writeFile(out+'/result.json',JSON.stringify({count:sources.size,errors}))
}
