import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const dst='build/cinema/'+(process.argv[2]||'before')+'/position'
await mkdir(dst,{recursive:true})
const url=process.argv[3]||'http://127.0.0.1:52349/position'
const width=Number(process.argv[4])||1536
const browser=await chromium.launch({channel:process.argv[5]||'chrome'})
try {
const p=await browser.newPage({viewport:{width,height:width<500?844:990},reducedMotion:'reduce'})
const errors=[]
p.on('pageerror',e=>{console.error(e);errors.push(e.message)})
p.on('console',m=>{if(m.type()==='error'){console.error(m.text());errors.push(m.text())}})
p.setDefaultTimeout(7000)
const click=id=>p.click('#'+id), records={}
const snap=async id=>{
 const canvas=p.locator('#space canvas').first()
 await canvas.waitFor();await p.locator("[data-workshop=ready]").waitFor({state:"attached"})
 await p.evaluate(()=>document.fonts.ready)
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+id)
 await canvas.screenshot({path:dst+'/'+id+'.png'})
 records[id]={rect:await canvas.boundingBox(),work:await p.innerText('#work'),state:await p.evaluate(()=>({...sessionStorage}))}
 console.log(id,records[id].rect)
}
await p.goto(url+'/index.html?part=cmm&lab=1')
for(const k of 'ABC')await click('seat'+k)
await snap('bases')
await click('ready')
const shot=k=>p.click('.position-shots [data-camera="'+k+'"]')
await shot('stand');await snap('wide')
await shot('measure');await snap('dual')
await shot('contact')
await p.evaluate(()=>{
 const real=requestAnimationFrame.bind(window)
 document.querySelector('#still').checked=false
 requestAnimationFrame=cb=>{window.stepper=cb;return 0}
 const t=performance.now()
 document.querySelector('#probe').click()
 window.stepper(t+650)
 requestAnimationFrame=real
 document.querySelector('#still').checked=true
})
await snap('touch')
await p.evaluate(()=>window.stepper(performance.now()+1800))
await p.waitForSelector('#probe:enabled')
await click('sweep')
await click('plane4');await click('sweep')
await snap('calc')
await p.selectOption('#chapter','4')
await click('mount');await click('zero')
await snap('gauge');await shot('measure');await snap('gauge-measure');await shot('contact');await snap('gauge-contact');await shot('stand')
await click('bias100')
await p.fill('#center','40,070');await click('record')
await click('zero');await snap('turned')
await p.selectOption('#chapter','1')
await snap('bases-back')
assert.deepEqual(errors,[])
}finally{await browser.close()}
