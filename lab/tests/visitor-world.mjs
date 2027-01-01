import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const base=process.argv[2]??'http://127.0.0.1:52345/'
const browser=await chromium.launch({...(process.argv[3]?{executablePath:process.argv[3]}:{channel:'chrome'}),headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']})
const errors=[]
try {
 const ctx=await browser.newContext({viewport:{width:1280,height:820},reducedMotion:'reduce'})
 const page=await ctx.newPage(); page.on('pageerror',e=>errors.push(e.message)); page.on('console',m=>{if(m.type()==='warning'||m.type()==='error')console.log('console',m.text().slice(0,260))})
 page.setDefaultTimeout(100000)
 await page.addInitScript(()=>{
  const start=AudioBufferSourceNode.prototype.start
  window.loops=new Set()
  AudioBufferSourceNode.prototype.start=function(...args){
   if(this.loop){window.loops.add(this);this.addEventListener('ended',()=>window.loops.delete(this))}
   return start.apply(this,args)
  }
 })
 const live=page.locator('#harbor-live'),canvas=live.locator('canvas').first()
 const state=()=>live.evaluate(e=>({...e.dataset}))
 const shot=async name=>{console.log(name,await state());if(['world-passage-start','world-passage-turn','world-aerial','world-yard','world-gallery'].includes(name))await canvas.screenshot({path:name+'-gpu.jpg',type:'jpeg',quality:80,timeout:45000})}
 await page.goto(base+'?lang=ru#/tide/orbit/passage/day')
 await page.locator('#harbor-live[data-ready=true]').waitFor({timeout:150000});await page.waitForTimeout(500)
 await shot('world-passage-start')
 const start=await state();assert.equal(start.visitorMode,'walk')
 const box=await canvas.boundingBox();await page.mouse.move(box.x+box.width*.45,box.y+box.height*.45);await page.mouse.down();await page.mouse.move(box.x+box.width*.7,box.y+box.height*.50,{steps:2});await page.mouse.up();await page.waitForTimeout(200)
 const turned=await state();assert.equal(turned.visitorPosition,start.visitorPosition);assert.notEqual(turned.visitorHeading,start.visitorHeading);await shot('world-passage-turn')
 await page.locator('#harbor-home').click();await canvas.focus();await page.keyboard.down('w');await page.waitForTimeout(1500);await page.keyboard.up('w');await page.waitForTimeout(300);await shot('world-passage-walk')
 const walked=await state();assert.notEqual(walked.visitorPosition,start.visitorPosition)
 // Collision with the wall and the water edge: position must stop rather than fall or tunnel.
 await page.locator('#harbor-home').click();await canvas.focus();await page.keyboard.down('a');await page.waitForTimeout(1800);await page.keyboard.up('a');const wall=await state(),[wx,wy,wz]=wall.visitorPosition.split(',').map(Number),[sx,sy,sz]=start.visitorPosition.split(',').map(Number)
 // The visitor slides past the jamb into the door recess; the door leaf at x=9.27 is the limit.
 assert(wx>9.4&&wx<=sx&&wy===sy&&Math.abs(wz-sz)<.4,wall.visitorPosition)
 await page.locator('#harbor-home').click();await canvas.focus();await page.keyboard.down('d');await page.waitForTimeout(1800);await page.keyboard.up('d');const coast=await state();assert(Math.abs(Number(coast.visitorPosition.split(',')[0])-Number(start.visitorPosition.split(',')[0]))<1.4);console.log('wall and coast',wall.visitorPosition,coast.visitorPosition)
 await page.locator('#harbor-home').click();await canvas.focus();await page.keyboard.down('w');await page.waitForTimeout(800);await page.keyboard.up('w')
 await canvas.focus();await page.keyboard.press('ArrowLeft')
 // The body coasts for a moment after the key is released.
 await page.waitForFunction(()=>document.querySelector('#harbor-live').dataset.visitorGait==='still');const saved=await state()
 await page.locator('#visitor-places').selectOption('observe:aerial');await shot('world-aerial');assert.equal((await state()).visitorMode,'observe')
 await page.locator('#visitor-return').click();await shot('world-return');assert.equal((await state()).visitorPosition,saved.visitorPosition);assert.equal((await state()).visitorHeading,saved.visitorHeading)
 await page.reload();await page.locator('#harbor-live[data-ready=true]').waitFor({timeout:150000});await shot('world-reload');assert.equal((await state()).visitorPosition,saved.visitorPosition)
 for(const key of ['yard','gallery']){await page.locator('#visitor-places').selectOption('walk:'+key);await shot('world-'+key);assert.equal((await state()).visitorMode,'walk');const p=await state();await canvas.focus();await page.keyboard.down('w');await page.waitForTimeout(1000);await page.keyboard.up('w');assert.notEqual((await state()).visitorPosition,p.visitorPosition);console.log('moved',key,p.visitorPosition,(await state()).visitorPosition)}
 for(const key of ['facade','pools','rear','sea','hillside','headland','tower','boulders','piers','slip','passage','yard','gallery']){await page.locator('#visitor-places').selectOption('observe:'+key);const p=await state();await canvas.focus();await page.keyboard.press('ArrowRight');assert.equal((await state()).visitorPosition,p.visitorPosition);assert.notEqual((await state()).visitorHeading,p.visitorHeading)}
 await page.locator('#visitor-return').click();await shot('world-return2')
 await page.locator('#visitor-places').selectOption('walk:yard')
 const yard0=await state(),yardBox=await canvas.boundingBox()
 // A plain click now captures the mouse for looking; Alt+click walks to the point.
 await page.keyboard.down('Alt');await page.mouse.click(yardBox.x+yardBox.width*.5,yardBox.y+yardBox.height*.82);await page.keyboard.up('Alt')
 await page.waitForTimeout(1400);assert.notEqual((await state()).visitorPosition,yard0.visitorPosition);console.log('tap ground',yard0.visitorPosition,(await state()).visitorPosition)
 await page.locator('#harbor-compare').click();await page.locator('#harbor-comparison[open]').waitFor();const beforePhoto=await state();await page.waitForTimeout(500);await page.locator('#harbor-comparison form button').click();console.log('photo comparison closed');assert.equal((await state()).visitorPosition,beforePhoto.visitorPosition);assert.equal((await state()).visitorHeading,beforePhoto.visitorHeading)
 // Course mastery stays independent of navigation, and world-off preference survives.
 await page.goto(base+'?lang=ru#/position/study');console.log('lesson opened')
 const fr=page.frameLocator('iframe.position-frame');await fr.locator('#chapter').waitFor();
 const world=page.locator('#lab-world'),audio=page.locator('#lab-audio')
 if(await world.getAttribute('aria-pressed')==='false')await world.click()
 await page.waitForFunction(()=>window.loops.size>=1)
 await audio.click();await page.waitForFunction(()=>window.loops.size===0)
 await audio.click();await page.waitForFunction(()=>window.loops.size>=1)
 await world.click();await page.waitForFunction(()=>window.loops.size===0)
 assert.equal(await audio.getAttribute('aria-pressed'),'false');console.log('world and sound toggles stopped loops')
 await fr.locator('#chapter').selectOption('5');await fr.locator('#abc').fill('ABC');await fr.locator('#x').fill('40');await fr.locator('#y').fill('10');await fr.locator('#grade').click();await fr.locator('#x').waitFor();await fr.locator('#skipStep').click();await fr.locator('#e').waitFor();console.log('submitted first question, skipped second')
 const stateBefore=await page.evaluate(()=>({world:localStorage.getItem('marine.world'),saved:Object.fromEntries(Object.keys(localStorage).filter(k=>k.includes('position-lesson')||k.includes('.position@')).map(k=>[k,localStorage.getItem(k)]))}));assert.equal(stateBefore.world,'off')
 await page.evaluate(()=>{location.hash='#/tide/orbit/passage/day'});await live.locator('canvas').first().waitFor();await page.locator('#harbor-live[data-ready=true]').waitFor();assert.equal(await page.locator('#visitor-lesson').getAttribute('href'),'#/position/study')
 await page.locator('#visitor-lesson').click();await fr.locator('#e').waitFor();await page.waitForFunction(()=>window.loops.size===0);assert.equal(await page.evaluate(()=>localStorage.getItem('marine.world')),'off');assert.equal(await page.locator('body').getAttribute('data-world'),'off');console.log('lesson state and world-off restored')
 await page.evaluate(()=>{location.hash='#/tide/orbit/passage/day'});await page.locator('#harbor-live').waitFor();await page.evaluate(()=>{location.hash='#/position/study'});await fr.locator('#e').waitFor();await page.waitForTimeout(3500);assert.equal(await page.locator('#harbor-live').count(),0);assert.equal(await page.locator('body').getAttribute('data-world'),'off');console.log('aborted load: lesson unchanged')

 console.log('desktop errors',errors)
 await ctx.close()
 const mobile=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1,reducedMotion:'reduce'})
 const mp=await mobile.newPage();mp.on('pageerror',e=>errors.push(e.message));mp.setDefaultTimeout(150000);await mp.goto(base+'?lang=he#/tide/orbit/yard/walk/day');await mp.locator('#harbor-live[data-ready=true]').waitFor();await mp.screenshot({path:'world-mobile-he.jpg',fullPage:true,type:'jpeg',quality:85});console.log('mobile',await mp.locator('#harbor-live').evaluate(e=>({...e.dataset})),await mp.locator('#harbor-spots').innerText())
 const btn=mp.locator('[data-move=w]'), b=await btn.boundingBox(), cd=await mobile.newCDPSession(mp)
 const old=await mp.locator('#harbor-live').getAttribute('data-visitor-position')
 await cd.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2}]});await mp.waitForTimeout(1000);await cd.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await mp.waitForFunction(()=>document.querySelector('#harbor-live').dataset.visitorGait==='still')
 await mp.waitForFunction(()=>document.querySelector('#harbor-live').dataset.visitorGait==='still')
 const after=await mp.locator('#harbor-live').getAttribute('data-visitor-position');assert.notEqual(old,after);console.log('mobile walk',old,after)
 const cb=await mp.locator('#harbor-live canvas').boundingBox(),head=await mp.locator('#harbor-live').getAttribute('data-visitor-heading')
 await cd.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:cb.x+cb.width*.45,y:cb.y+cb.height*.4}]});await cd.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:cb.x+cb.width*.75,y:cb.y+cb.height*.4}]});await cd.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await mp.waitForTimeout(100)
 assert.equal(after,await mp.locator('#harbor-live').getAttribute('data-visitor-position'));assert.notEqual(head,await mp.locator('#harbor-live').getAttribute('data-visitor-heading'));console.log('mobile swipe fixed position')
 console.log('errors',errors);assert.equal(errors.length,0)
} finally {await browser.close()}

