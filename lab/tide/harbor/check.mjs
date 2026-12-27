import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const port=process.argv[2]||'52349',channel=process.argv[3]||'chrome'
const dir='build/harbor-check/'+channel
await mkdir(dir,{recursive:true})
const b=await chromium.launch({channel})
try{
 const p=await b.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'})
 p.setDefaultTimeout(45000)
 const errors=[]
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))});p.on('pageerror',e=>errors.push(e.message))
 await p.goto('http://127.0.0.1:'+port+'/#/tide')
 await p.waitForSelector('#harbor-live[data-ready=true] canvas')
 const canvas=p.locator('#harbor-live canvas')
 for(const k of ['room','bench','detail','orbit']){
  await p.click('[data-view='+k+']')
  await canvas.screenshot({path:dir+'/'+k+'.jpg',quality:94})
  const first=await canvas.screenshot()
  await p.click('#harbor-plus');await canvas.press('ArrowLeft')
  assert(!(await canvas.screenshot()).equals(first))
  if(k==='bench'){
   for(const name of ['dial','tip','stand']){
    await p.click('[data-close='+name+']');assert.equal(await p.getAttribute('[data-close='+name+']','aria-pressed'),'true')
    await canvas.screenshot({path:dir+'/bench-'+name+'.jpg',quality:95})
   }
   await p.click('#harbor-lamp');const dark=await canvas.screenshot()
   await p.click('#harbor-lamp');assert(!(await canvas.screenshot()).equals(dark))
   await p.click('[data-close=dial]');const beforeTurn=await canvas.screenshot()
   await p.click('#harbor-turn');await p.waitForTimeout(950);await p.click('#harbor-turn')
   assert(!(await canvas.screenshot()).equals(beforeTurn),'rotation must change the dial')
  }
 }
 for(const k of ['facade','pools','rear','aerial','tower','piers','slip']){
  await p.click('[data-spot='+k+']');await canvas.screenshot({path:dir+'/'+k+'.jpg',quality:95})
 }
 await p.click('[data-spot=pools]');const storm=await canvas.screenshot()
 await p.click('#harbor-day');assert(!(await canvas.screenshot()).equals(storm))
 await p.reload();await p.waitForSelector('#harbor-live[data-ready=true][data-mode=orbit][data-current-spot=pools]')
 assert.equal(await p.getAttribute('#harbor-day','aria-pressed'),'true')
 assert.equal(await p.getAttribute('[data-spot=pools]','aria-pressed'),'true')
 await canvas.press('ArrowRight')
 // Moving keyboard focus to the dialog can repaint the canvas element's one-pixel border.
 const orbitFrame=async()=>{
  await canvas.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
  const clip=await canvas.evaluate(el=>{
   const r=el.getBoundingClientRect()
   return {x:Math.ceil(r.x+scrollX)+2,y:Math.ceil(r.y+scrollY)+2,width:Math.floor(r.width)-4,height:Math.floor(r.height)-4}
  })
  return p.screenshot({clip})
 }
 const ownFrame=await orbitFrame()
 await p.click('#harbor-compare')
 await p.locator('#harbor-comparison[open]').waitFor()
 await p.locator('#comparison-ref').evaluate(im=>im.decode())
 await p.locator('#comparison-render').evaluate(im=>im.decode())
 assert.equal(await p.locator('#comparison-render').evaluate(im=>im.naturalWidth),1280)
 await p.keyboard.press('Escape')
 assert((await orbitFrame()).equals(ownFrame),'comparison preserved visitor orbit')
 await p.click('#harbor-day');await p.click('[data-spot=facade]')
 const bounds=await canvas.boundingBox()
 const beforePick=await canvas.screenshot()
 await canvas.dblclick({position:{x:bounds.width*.58,y:bounds.height*.48}})
 assert(!(await canvas.screenshot()).equals(beforePick),'select facade')
 await p.click('#harbor-waves');const still=await canvas.screenshot();await p.waitForTimeout(650)
 assert.deepEqual(errors,[]);assert(!(await canvas.screenshot()).equals(still))
 await p.click('[data-view=room]');await p.setViewportSize({width:390,height:844});await p.screenshot({path:dir+'/mobile.jpg',quality:91})
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await p.click('#harbor-waves');await p.click('[data-view=detail]')
 const beforePinch=await canvas.screenshot()
 const box=await canvas.boundingBox(),x=box.x+box.width*.5,y=box.y+box.height*.56
 const cdp=await p.context().newCDPSession(p)
 await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2})
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x-32,y},{x:x+32,y}]})
 for(const distance of [36,46,58,72])await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-distance,y},{x:x+distance,y}]})
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
 assert(!(await canvas.screenshot()).equals(beforePinch),'pinch changed window view')
 await cdp.detach()
 await p.click('#lab-home');await p.locator('.lessonRow').first().waitFor()
 await p.goto('http://127.0.0.1:'+port+'/#/tide/detail');await p.waitForSelector('#harbor-live[data-mode=detail]')
 await p.reload();await p.waitForSelector('#harbor-live[data-mode=detail]')
 const fallback=await b.newPage()
 await fallback.addInitScript(()=>{const native=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(k,...a){return k==='webgl2'?null:native.call(this,k,...a)}})
 await fallback.goto('http://127.0.0.1:'+port+'/#/tide')
 await fallback.getByText('Доступны статичные ракурсы.',{exact:false}).waitFor()
 await fallback.click('[data-view=detail]');assert(await fallback.locator('#harbor-poster').isVisible())
 await fallback.close();assert.deepEqual(errors,[])
 console.log(channel,'verified 4 views, 7 landmarks, daylight after reload, zoom, orbit, rotation, waves, mobile and catalogue')
}catch(e){throw e}finally{await b.close()}
