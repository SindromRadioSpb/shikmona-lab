import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
const [base='http://127.0.0.1:56388/',folder='build/window098']=process.argv.slice(2)
mkdirSync(folder,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']})
const errors=[]
try{
 for(const lang of ['ru','en','he']){
  const mobile=lang!=='ru'
  const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'})
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('Marine 3D'))console.log(m.text().slice(0,460))})
  if(mobile)await page.addInitScript(()=>{Element.prototype.requestFullscreen=undefined})
  await page.goto(base+'?lang='+lang+'#/tide/orbit/passage/day',{waitUntil:'domcontentloaded'})
  const live=page.locator('#harbor-live[data-ready=true]'),full=page.locator('#tide-fullscreen')
  await live.waitFor({timeout:150000})
  const start=await live.getAttribute('data-visitor-position')
  const snap=async name=>{
   await page.waitForTimeout(600)
   await page.screenshot({path:folder+'/'+lang+'-'+name+'.jpg',type:'jpeg',quality:91})
   if(name==='normal'||name==='return')return
   const state=await page.evaluate(()=>{
    const canvas=document.querySelector('#harbor-live canvas'),rect=canvas.getBoundingClientRect()
    const controls=['#tide-fullscreen','#visitor-places','#visitor-return','#harbor-home','#visitor-pad'].map(s=>document.querySelector(s).getBoundingClientRect()).filter(r=>r.width)
    return {rect:[rect.width,rect.height],viewport:[innerWidth,innerHeight],buffers:canvas.width*canvas.height,inside:controls.every(r=>r.x>=0&&r.right<=innerWidth+.1&&r.y>=0&&r.bottom<=innerHeight+.1)}
   })
   console.log(lang,name,state);assert.deepEqual(state.rect,state.viewport);assert(state.inside);assert(state.buffers<=4200000)
  }
  await snap('normal');await full.click();await page.locator('.tide.is-immersive').waitFor()
  await snap('walk')
  await page.selectOption('#visitor-places','observe:aerial');await snap('aerial')
  if(mobile){
   const lens=live.locator('canvas').first(),session=await page.context().newCDPSession(page)
   const pose=async()=>live.evaluate(e=>[e.dataset.visitorPosition,e.dataset.visitorHeading])
   const fixed=await pose(),before=await lens.screenshot()
   for(const distance of [38,56,80,114]){
    await session.send('Input.dispatchTouchEvent',{type:distance===38?'touchStart':'touchMove',
     touchPoints:[{id:4,x:195-distance,y:420},{id:5,x:195+distance,y:420}]})
   }
   await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
   await page.waitForTimeout(250)
   assert.deepEqual(await pose(),fixed)
   assert(!before.equals(await lens.screenshot()),'Pinch did not change the observation lens')
   await session.detach()
   await page.setViewportSize({width:844,height:390});await snap('wide')
   await page.setViewportSize({width:320,height:680});await snap('narrow')
  }
  await page.click('#visitor-return');assert.equal(await live.getAttribute('data-visitor-position'),start)
  if(lang==='en')await page.keyboard.press('Escape');else await full.click()
  await page.locator('.tide.is-immersive').waitFor({state:'detached'})
  await snap('return');await page.close()
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
