import {openSite} from '../render/serve.mjs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const {server,url}=await openSite()
const browser=await chromium.launch({channel:process.argv[2]||'chrome'})
try{
const p=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce'})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,240))})
await p.goto(url+"?study")
await p.waitForFunction(()=>window.seekFrame,null,{timeout:4000})
await p.evaluate(()=>document.fonts.ready)
const snap=async name=>p.screenshot({path:'checks/'+name+'.jpg',quality:88,fullPage:true})
await snap('model')
console.log(await p.evaluate(()=>{const gl=document.querySelector('canvas')?.getContext('webgl2');return gl?.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}))
for(const t of [5,25.5,45,71]){
 await p.evaluate(t=>window.seekFrame(t),t)
 await snap('step'+t)
}
await p.click('#reset')
await p.click('#lab')
for(let i=0;i<4;i++)await p.click('#hit')
for(const [k,v] of Object.entries({X:'40,060',Y:'40.040',E:'0.0721'}))await p.fill('#ans'+k,v)
await p.selectOption('#answer','0')
await p.click('form button')
assert.match(await p.innerText('#feedback'),/множитель/)
await p.fill('#ansE','0,1442')
await p.click('form button')
assert.match(await p.innerText('#feedback'),/Верно/)
await p.click('#reset')
await p.selectOption('#example','2')
assert.equal(await p.innerText('#result'),'На границе')
await p.selectOption('#example','5')
assert.match(await p.innerText('#value'),/2474/)
await p.click('#reset')
await p.setViewportSize({width:390,height:844})
await snap('mobile')
assert(await p.evaluate(()=>document.body.scrollWidth<=390))
assert.deepEqual(errors,[])
console.log('OK')
}finally{await browser.close();server.close()}
