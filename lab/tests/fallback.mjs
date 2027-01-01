// Additional classroom check. The browser is deliberately launched without GPU contexts.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const base=process.argv[3]||'http://127.0.0.1:52345/'
const browser=await chromium.launch({channel:process.argv[2]||'chrome',args:['--disable-webgl']})
try{
 const p=await browser.newPage({viewport:{width:1280,height:860},reducedMotion:'reduce'})
 p.setDefaultTimeout(9000)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
 p.on('request',r=>{if(r.url().startsWith('http')&&!r.url().startsWith(base))errors.push(r.url())})
 await p.goto(base)
 const ids=await p.locator('.lessonRow').evaluateAll(rows=>rows.map(r=>r.hash.slice(2).split('/')[0]))
 assert.equal(ids.length,22)
 for(const id of ids){
  await p.goto(base+'#/'+id+'/explore')
  const root=p.locator('[data-lesson="'+id+'"]')
  await root.waitFor()
  if(id==='position'){
   const frame=p.frameLocator('.position-frame')
   await frame.locator('#study:visible').waitFor()
   await frame.locator('#n0').fill('-0,055')
   await p.reload()
   await frame.locator('#study:visible').waitFor()
   assert.equal(await frame.locator('#n0').inputValue(),'-0,055')
  }else{
   const query=['runout','total'].includes(id)?'#ro-diagram[aria-pressed="true"]':
    ['flatness','parallelism'].includes(id)?'.pl-fallback':
    ['profileLine','profileSurface','perpendicularity','angularity','symmetry'].includes(id)?'.gm-cut svg':
    ['measureUnits','readInstrument','repeatMeasure','conformity'].includes(id)?'.ms-svg':
    ['roundness','straightness','cylindricity'].includes(id)?'#fo-section[aria-pressed="true"]':'.fu-diagram svg'
   await root.locator(query).first().waitFor()
   assert(await root.locator('svg:visible').count()>0,id)
  }
  assert.equal(await p.innerText('#lab-count'),'0/22')
 }
 assert.deepEqual(errors,[])
 console.log('Passed all 22 free modes without WebGL and without external requests.')
}finally{await browser.close()}
