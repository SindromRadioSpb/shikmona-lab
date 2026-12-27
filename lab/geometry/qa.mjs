import {mkdir} from 'node:fs/promises'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {checkGeometry,outcomes} from './check.mjs'
const browser=await chromium.launch({channel:'chrome'})
const base='http://127.0.0.1:52346/'
const dir='build/geometry-test'
await mkdir(dir,{recursive:true})
const p=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.setDefaultTimeout(4500)
const press=k=>p.click('[data-gm="'+k+'"]')
const snap=async n=>{await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:dir+'/'+n+'.jpg',quality:90,fullPage:true})}
try{
 if(process.argv[2]!=='dev')await checkGeometry(p,base)
 for(const [id,[answer,result]] of Object.entries(outcomes)){
  await p.goto(base+'dev.html?id='+id+'&static')
  await p.waitForSelector('.gm-stage canvas')
  await snap(id+'-start')
  await press('choose')
  await p.locator('.gm-mark').first().click()
  await press('scan')
  await p.fill('.gm-answer input',answer)
  await p.selectOption('.gm-answer select',result)
  await press('section')
  await snap(id+'-section')
  await p.reload()
  await p.waitForSelector('.gm-cut svg')
  assert.equal(await p.inputValue('.gm-answer input'),answer)
  await press('home')
  await press('grade')
  await press('finish')
  await snap(id+'-done')
  await p.setViewportSize({width:390,height:844})
  await snap(id+'-mobile')
  assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth))
  await p.setViewportSize({width:1440,height:900})
  await p.goto(base+'dev.html?id='+id+'&mode=explore&static')
  await p.selectOption('.gm-preset','1')
  assert.match(await p.innerText('.gm-result'),/0,060 ≤/)
  await p.locator('[data-slider=shift]').press('End')
  await p.reload()
  await p.waitForSelector('.gm-preset')
  assert.equal(await p.inputValue('[data-slider=shift]'),'60')
  await snap(id+'-manual')
  console.log(id,'OK')
 }
 await p.goto(base+'dev.html?id=profileSurface')
 await press('reset');await press('choose');await press('p0')
 await p.waitForSelector('[data-gm=p0][data-done=true]')
 await p.addInitScript(()=>{
  const get=HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext=function(k,...args){return k.startsWith('webgl')?null:get.call(this,k,...args)}
 })
 await p.reload();await p.waitForSelector('.gm-cut svg');await press('scan')
 await p.waitForSelector('.gm-answer input')
 assert.deepEqual(errors,[])
}finally{await browser.close()}
