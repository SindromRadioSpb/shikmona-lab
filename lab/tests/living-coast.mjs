import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'

const base=process.argv[2]??'http://127.0.0.1:52345/'
const out='build/living-check'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']})
const errors=[],reports=[]
try{
 for(const lang of ['ru','he','en']){
  const touch=lang!=='ru'
  const ctx=await browser.newContext({viewport:touch?{width:390,height:844}:{width:1440,height:900},
   hasTouch:touch,isMobile:touch,deviceScaleFactor:touch?2:1,reducedMotion:'reduce'})
  const page=await ctx.newPage()
  page.setDefaultTimeout(90000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,700))})
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  await page.route('**/*',r=>{
   const u=new URL(r.request().url())
   if(u.protocol.startsWith('http')&&u.origin!==new URL(base).origin){errors.push(u.href);return r.abort()}
   return r.continue()
  })
  const start=Date.now()
  await page.goto(base+'?lang='+lang+'#/tide/orbit/railway/photo/day')
  const scene=page.locator('#harbor-live[data-ready=true]'),picker=page.locator('#visitor-places')
  await scene.waitFor()
  const ready=Date.now()-start
  const motion=page.locator('#harbor-waves'),canvas=scene.locator('canvas').first()
  const heading=()=>scene.evaluate(o=>o.dataset.visitorPosition+'/'+o.dataset.visitorHeading)
  const shot=async name=>canvas.screenshot({path:out+'/'+lang+'-'+name+'.jpg',type:'jpeg',quality:90})
  assert.equal(await motion.getAttribute('aria-pressed'),'false')
  assert.equal(await picker.inputValue(),'observe:railway')
  const still=await shot('railway')
  await motion.click()
  await page.waitForTimeout(1850)
  const fps=await scene.getAttribute('data-visitor-fps')
  await motion.click()
  const passing=await shot('passing')
  assert(!passing.equals(still),'No train movement')
  await page.locator('#harbor-home').click()
  await page.waitForTimeout(180)
  const reset=await shot('return')
  assert(!reset.equals(passing),'Train replay did not restart')
  for(const target of ['vessel','shoal','cycle','yacht']){
   await picker.selectOption('observe:'+target)
   const head=await heading()
   await motion.click()
   await page.waitForTimeout(650)
   assert.notEqual(await heading(),head,'Tracking inactive '+target)
   await canvas.focus()
   await page.keyboard.press('ArrowRight')
   const manual=await heading()
   await page.waitForTimeout(370)
   assert.equal(await heading(),manual,'Still tracking after manual turn '+target)
   await page.locator('#harbor-home').click()
   await page.waitForTimeout(490)
   await motion.click()
   const paused=await heading()
   await page.waitForTimeout(390)
   assert.equal(await heading(),paused,'Moved while paused '+target)
   assert.notEqual(paused,manual,'Home did not restore '+target)
   await shot(target)
  }
  const options=await picker.locator('option[value^="observe:"]').evaluateAll(opts=>opts.map(o=>o.value))
  for(const light of ['day','rain']){
   if(light==='rain')await page.locator('#harbor-day').click()
   for(const value of options){
    await picker.selectOption(value)
    assert.equal(await scene.getAttribute('data-current-spot'),value.split(':')[1])
    if(touch)assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390)
    if(lang!=='ru')assert.doesNotMatch(await page.locator('.tide').innerText(),/[а-яё]/i)
    if(['observe:swash','observe:railway','observe:vessel'].includes(value))await shot(light+'-'+value.split(':')[1])
   }
  }
  await picker.selectOption('walk:strand')
  const pos=await scene.getAttribute('data-visitor-position')
  for(const key of ['railway','crab','yacht','cycle','shoal','weatherstation']){
   await picker.selectOption('observe:'+key)
   await page.locator('#visitor-return').click()
   assert.equal(await scene.getAttribute('data-visitor-position'),pos,'Resume from '+key)
  }
  reports.push({lang,ready,fps,views:options.length})
  console.log(reports.at(-1))
  await ctx.close()
 }
 assert.deepEqual(errors,[])
}finally{
 await writeFile(out+'/result.json',JSON.stringify({reports,errors},null,2))
 await browser.close()
}
