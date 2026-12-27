import {chromium} from 'playwright'
import assert from 'node:assert/strict'

const base=process.argv[3]||'http://127.0.0.1:52345/'
const browser=await chromium.launch({channel:process.argv[2]||'chrome'})
try{
 const p=await browser.newPage({viewport:{width:390,height:780},reducedMotion:'no-preference'})
 p.setDefaultTimeout(12000)
 const id=k=>p.locator('#'+k)
 const focus=()=>p.evaluate(()=>document.activeElement.id)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 async function checkReading(prefix,source){
  const local=id(prefix+'-local-value')
  await local.waitFor()
  // Compare both readings in the same frame, including while the turn is running.
  const [near,main,visible]=await local.evaluate((el,source)=>{
   const r=el.getBoundingClientRect()
   return [el.textContent,document.getElementById(source).textContent,r.top>=0&&r.bottom<=innerHeight]
  },source)
  assert.equal(near,main)
  assert.match(near,/^\d+,\d{3}$/)
  assert(visible,prefix+' reading outside the viewport')
 }
 for(const [route,prefix,source,slider,action] of [
  ['roundness','fo','fo-value','fo-at','fo-start'],
  ['total/explore','ro','ro-needle','ro-turn','ro-measure']
 ]){
  await p.setViewportSize({width:390,height:780})
  await p.goto(base+'#/'+route)
  if(prefix==='fo'){
   await p.waitForSelector('#fo-canvas canvas')
   await id(action).press('Enter')
   await id(slider).waitFor()
  }else{
   await p.waitForSelector('#ro-viewport canvas')
   await id('ro-center').press('Enter')
   await p.waitForSelector('#ro-center[aria-pressed=true]:enabled')
   assert.equal(await focus(),'ro-center')
   await id(action).focus()
  }
  assert.equal(await focus(),action)
  await p.keyboard.press('Enter')
  await p.waitForFunction(k=>document.getElementById(k).valueAsNumber>10,slider)
  await checkReading(prefix,source)
  await p.keyboard.press('Enter')
  await p.reload()
  await p.waitForSelector('#'+slider+':disabled')
  assert.match(await id(action).innerText(),/Продолжить/)
  await p.setViewportSize({width:320,height:640})
  await id(action).scrollIntoViewIfNeeded()
  await checkReading(prefix,source)
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await p.setViewportSize({width:1366,height:768})
  assert(await id(prefix+'-local-value').isHidden())
 }
 assert.deepEqual(errors,[])
 console.log('Keyboard focus, mobile readings and pause on reload passed.')
}finally{
 await browser.close()
}
