// Exercise real posters while the main 3D module is deliberately held,
// then change the selection again while programs finish compiling.
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {performance} from 'node:perf_hooks'
const base=process.argv[2]||'http://127.0.0.1:52354/'
const out='build/next/previews'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']})
const report=[]
try{
 for(const [lang,mobile] of [['ru',false],['he',true]]){
  const errors=[],page=await browser.newPage(mobile?{viewport:{width:390,height:844},reducedMotion:'reduce',isMobile:true,hasTouch:true,deviceScaleFactor:2}:{viewport:{width:1458,height:942},reducedMotion:'reduce'})
  page.setDefaultTimeout(125000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('Marine 3D'))errors.push(m.text().slice(0,500))})
  page.on('response',r=>{if(!r.ok()&&r.status()!==304)errors.push(r.status()+' '+r.url())})
  let unblock
  const barrier=new Promise(resolve=>unblock=resolve)
  let waiting=false
  await page.route(/\/exterior[^/]*\.(?:js|ts)(?:\?.*)?$/,async r=>{
   waiting=true;await barrier;await r.continue()
  })
  const t0=performance.now()
  await page.goto(base+'?lang='+lang+'#/tide/orbit/strand/walk/day',{waitUntil:'domcontentloaded'})
  const places=page.locator('#visitor-places'),poster=page.locator('#harbor-poster'),live=page.locator('#harbor-live')
  const image=async()=>{
   await poster.evaluate(p=>p.decode())
   assert.equal(await poster.evaluate(p=>p.naturalWidth),936)
   assert(await poster.isVisible())
   return poster.getAttribute('src')
  }
  await places.waitFor()
  const first=await image(),at=Math.round(performance.now()-t0)
  assert.equal(await places.locator('option').count(),40)
  await places.selectOption('observe:crab')
  const next=await image()
  assert.notEqual(first,next)
  await page.click('#harbor-sunset')
  const sun=await image()
  assert.notEqual(next,sun)
  assert(await page.locator('.harbor-zoom').isHidden())
  assert(await page.locator('#visitor-return').isHidden())
  assert.equal(await live.getAttribute('data-ready'),null)
  assert(waiting,'Expected separate 3D module')
  await page.screenshot({path:out+'/'+lang+'-preview.jpg',quality:94,fullPage:true})
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  await places.selectOption('walk:survey')
  await image()
  unblock()
  await page.waitForFunction(()=>parseFloat(document.getElementById('harbor-load').style.getPropertyValue('--loaded'))>=87)
  const result=mobile?'observe:shoal':'observe:survey'
  await places.selectOption(result)
  await page.click('#harbor-rain')
  await page.locator('#harbor-live[data-ready=true]').waitFor()
  await page.waitForFunction(()=>document.querySelector('#harbor-poster').hidden)
  assert.equal(await places.inputValue(),result)
  assert.equal(await live.getAttribute('data-visitor-mode'),'observe')
  assert.equal(await live.getAttribute('data-current-spot'),result.split(':')[1])
  assert.equal(await page.getAttribute('#harbor-rain','aria-pressed'),'true')
  assert(await page.locator('.harbor-zoom').isVisible())
  await page.waitForURL(/\/photo\/rain$/)
  assert.deepEqual(errors,[])
  await page.screenshot({path:out+'/'+lang+'-ready.jpg',quality:91,fullPage:true})
  report.push({lang,mobile,previewMillis:at,result,url:page.url(),errors})
  console.log(report.at(-1));await page.close()
 }
}finally{await writeFile(out+'/checks.json',JSON.stringify(report,null,2));await browser.close()}
