import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const base=process.argv[3]||'http://127.0.0.1:52349/'
const b=await chromium.launch({channel:process.argv[2]||'chrome'})
const dir='build/marine-acceptance'
await mkdir(dir,{recursive:true})
try{
 const p=await b.newPage({viewport:{width:1470,height:915},reducedMotion:'reduce'})
 p.setDefaultTimeout(20000)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await p.addInitScript(()=>{window.lastListener=null;window.addEventListener('workshop-listener',e=>window.lastListener=e.detail)})
 await p.goto(base+'#/runout')
 const canvas=p.locator('#ro-viewport[data-workshop=ready] canvas')
 await canvas.waitFor()
 for(const [key,title] of [['whole','Общий вид'],['contact','Точка касания'],['dial','Циферблат']]){
  assert.equal(await p.innerText('#ro-'+key),title)
  await p.click('#ro-'+key)
  await p.waitForTimeout(150)
  const before=await p.innerText('#ro-needle')
  const pan=await p.evaluate(()=>window.lastListener.pan)
  await canvas.press('ArrowLeft')
  assert.equal(await p.innerText('#ro-needle'),before)
  const afterPan=await p.evaluate(()=>window.lastListener.pan)
  assert.notEqual(pan,afterPan)
  await canvas.screenshot({path:dir+'/'+key+'.jpg'})
 }
 await p.click('#ro-measure')
 await p.waitForSelector('#ro-min:text-is("0,150")')
 assert.equal(await p.innerText('#ro-max'),'0,210')
 await p.click('#lab-home')
 await p.click('a.lessonRow[href="#/roundness"]')
 await p.waitForSelector('#fo-viewport[data-workshop=ready], [data-lesson=roundness] [data-workshop=ready]')
 assert.equal(await p.getAttribute('#fo-station','aria-pressed'),'true')
 await p.click('#fo-detail')
 await p.click('#fo-start')
 await p.click('#fo-start')
 assert.equal(await p.innerText('#fo-stat0'),'24,965')
 assert.equal(await p.innerText('#fo-stat1'),'25,035')
 await p.reload()
 await p.waitForSelector('#fo-detail[aria-pressed=true]')
 await p.click('#lab-home')
 await p.click('a.lessonRow[href="#/roundness"]')
 await p.waitForSelector('#fo-station[aria-pressed=true]')
 assert.equal(await p.innerText('#fo-stat0'),'24,965')
 assert.deepEqual(errors,[])
 console.log('Opening stand, three presets, orbit, camera-relative sound, both measurements and restored readings passed.')
}finally{await b.close()}
