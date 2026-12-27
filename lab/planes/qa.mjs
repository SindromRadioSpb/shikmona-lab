import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {chromium} from 'playwright'
await mkdir('build/planes-test',{recursive:true})
const url=process.argv[2]||'http://127.0.0.1:52346/dev.html'
const browser=await chromium.launch({channel:process.argv[3]||'chrome'})
const p=await browser.newPage({viewport:{width:1440,height:900}})
p.setDefaultTimeout(4500)
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('console',m=>{if(m.type()==='error'&&!m.location().url.endsWith('/favicon.ico'))errors.push(m.text())})
const click=k=>p.click('[data-pl="'+k+'"]')
const snap=async k=>{await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:'build/planes-test/'+k+'.jpg',fullPage:true,quality:93})}
try{
for(const [lesson,flat] of [['flatness',true],['parallelism',false]]){
 await p.goto(url+'?id='+lesson+'&static')
 await p.waitForSelector('[data-pl=free]')
 await snap(lesson+'-start')
 assert(await p.isVisible('.pl-viewport canvas'))
 await click('full')
 await snap(lesson+'-overview')
 await click('part')
 await click(flat?'fixed':'free')
 assert.equal(await p.locator('[data-pl=scan]').count(),0)
 await click(flat?'free':'fixed')
 await p.locator('.pl-markers span').first().click();await click('fit')
 assert.match(await p.innerText('.pl-feedback'),/недостаточно/)
 await p.reload()
 await p.waitForSelector('[data-pl=scan]')
 await click('scan')
 await click('fit')
 await p.fill('.pl-answer input','0.0')
 await p.selectOption('.pl-answer select','pass')
 await click('p5')
 await p.reload()
 await p.waitForSelector('.pl-answer')
 assert.equal(await p.inputValue('.pl-answer input'),'0.0')
 assert.equal(await p.inputValue('.pl-answer select'),'pass')
 await click('grade')
 assert.match(await p.innerText('.pl-feedback'),/наклон|Сравните/)
 await p.fill('.pl-answer input',flat?'0,030':'0.1000')
 await p.selectOption('.pl-answer select',flat?'pass':'fail')
 await click('grade')
 await snap(lesson+'-challenge')
 await click('yes')
 await click('no')
 assert.match(await p.innerText('.pl-tasks'),/Урок пройден/)
 await p.reload()
 await p.waitForSelector('.pl-success')
 await snap(lesson+'-done')
 await p.setViewportSize({width:390,height:844})
 await snap(lesson+'-mobile')
 assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth))
 await p.setViewportSize({width:1440,height:900})
 await p.goto(url+'?id='+lesson+'&mode=explore&static')
 await p.waitForSelector('.pl-select')
 for(const n of [1,2,3,0]){
  await p.selectOption('.pl-select',String(n))
  await click('scan')
  if(n===3){
   await click('fit')
   assert.match(await p.innerText('.pl-feedback'),/недостаточно/)
   await click('p9')
  }
  await click('fit')
  await snap(lesson+'-explore'+n)
  console.log(n,lesson,await p.innerText('.pl-result'))
 }
}
await p.goto(url+'?id=flatness')
await click('reset')
await click('free')
await click('p2')
await p.waitForSelector('[data-pl=p2].read:enabled')
assert.match(await p.innerText('.pl-display'),/0,050/)
assert.deepEqual(errors,[])
await p.addInitScript(()=>{
 const original=HTMLCanvasElement.prototype.getContext
 HTMLCanvasElement.prototype.getContext=function(type,...rest){
  return type.includes('webgl')?null:original.call(this,type,...rest)
 }
})
await p.goto(url+'?id=flatness&static')
await p.waitForSelector('.pl-fallback')
await p.click('[data-mark="0"]')
await p.waitForSelector('[data-pl=p0].read')
await click('scan')
await click('fit')
await p.waitForSelector('.pl-answer')
await snap('fallback')
console.log('OK')
}finally{await browser.close()}
