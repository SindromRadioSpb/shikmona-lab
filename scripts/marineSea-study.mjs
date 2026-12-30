// Compare the actual animated visitor view under both skies in Chrome.
// Drive a running development server or a packaged local build.
import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const base=process.argv[2]??'http://127.0.0.1:52363/'
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']})
try{
 for(const profile of ['pc','touch']){
  const dir='build/marineSea/'+profile
  mkdirSync(dir,{recursive:true})
  const touch=profile==='touch'
  const page=await browser.newPage(touch
   ?{viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true}
   :{viewport:{width:1440,height:900}})
  const errors=[],frames=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('Program Info Log'))errors.push(m.text())})
  await page.goto(base+'?lang=ru#/tide/orbit/passage/walk/day')
  const live=page.locator('#harbor-live'),canvas=live.locator('canvas').first()
  await page.locator('#harbor-live[data-ready=true]').waitFor({timeout:120000})
  const input=await page.context().newCDPSession(page)
  const finger=(type,x,y)=>input.send('Input.dispatchTouchEvent',{type,touchPoints:x===undefined?[]:[{x,y}]})
  const state=()=>live.evaluate(el=>({x:el.dataset.visitorPosition,heading:el.dataset.visitorHeading,spot:el.dataset.currentSpot}))
  async function choose(value){
   await page.selectOption('#visitor-places',value)
   await live.locator('.harbor-dissolve').waitFor({state:'detached'})
   await page.waitForTimeout(190)
  }
  async function capture(name){
   frames.push({name,...await state()})
   return canvas.screenshot({path:dir+'/'+name+'.jpg',type:'jpeg',quality:94})
  }
  for(const sky of ['day','rain']){
   if(sky==='rain')await page.click('#harbor-day')
   for(const key of ['facade','hillside','aerial','headland','boulders','pools','sea','piers']){
    await choose('observe:'+key)
    const before=await capture(sky+'-'+key)
    if(key==='sea'||key==='piers'){
     await page.waitForTimeout(720)
     assert(!before.equals(await capture(sky+'-'+key+'-after')),'static '+key)
    }
   }
   await choose('walk:passage')
   const origin=await state()
   await canvas.focus()
   if(touch){
    const b=await page.locator('[data-move=w]').boundingBox()
    await finger('touchStart',b.x+b.width/2,b.y+b.height/2)
   }else await page.keyboard.down('w')
   await page.waitForTimeout(430)
   await capture(sky+'-moving')
   if(touch)await finger('touchEnd')
   else await page.keyboard.up('w')
   await page.waitForTimeout(140)
   const after=await state()
   assert.notEqual(after.x,origin.x)
   const b=await canvas.boundingBox(),x=b.x+.71*b.width,y=b.y+.68*b.height
   if(touch)await finger('touchStart',x,y)
   else{await page.mouse.move(x,y);await page.mouse.down()}
   for(let i=1;i<=14;i++){
    const u=x-i*Math.min(b.width*.036,17),v=y-i*Math.min(b.height*.032,13)
    if(touch)await finger('touchMove',u,v)
    else await page.mouse.move(u,v)
    if(i%7===0)await capture(sky+'-turn-'+i)
   }
   if(touch)await finger('touchEnd')
   else await page.mouse.up()
   const end=await state()
   assert.equal(end.x,after.x)
   assert.notEqual(end.heading,after.heading)
   console.log(profile,sky,origin.x,end.x,end.heading)
  }
  writeFileSync(dir+'/report.json',JSON.stringify({frames,errors},null,2))
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
