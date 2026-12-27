import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const port=process.argv[2]||'52349',channel=process.argv[3]||'chrome'
const out='build/survey-061/'+channel
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel})
try{
 const page=await browser.newPage({viewport:{width:1500,height:1000},reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,1200))})
 await page.goto('http://127.0.0.1:'+port+'/#/tide/orbit')
 await page.waitForSelector('#harbor-live[data-ready=true]',{timeout:45000})
 const canvas=page.locator('#harbor-live canvas').first()
 const clean=await page.addStyleTag({content:'.harbor-stage .tide-view,.harbor-stage .harbor-zoom{visibility:hidden}.harbor-stage{height:auto;min-height:0;max-height:none;aspect-ratio:2}'})
 for(const light of ['rain','day']){
  if(light==='day')await page.click('#harbor-day')
  for(const view of ['facade','pools','rear','aerial','tower','piers','slip']){
   await page.click('[data-spot='+view+']')
   await canvas.screenshot({path:out+'/'+view+'-'+light+'.jpg',quality:96})
   assert.equal(await page.locator('#harbor-live').getAttribute('data-current-spot'),view)
  }
 }
 await clean.evaluate(el=>el.remove())
 await page.click('[data-spot=rear]')
 await page.screenshot({path:out+'/viewer.jpg',quality:95})
 assert.deepEqual(errors,[])
 console.log(channel,'14 live exterior frames, daylight and rain')
}finally{await browser.close()}
