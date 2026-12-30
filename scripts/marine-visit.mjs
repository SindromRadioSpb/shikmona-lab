// Capture the visitor canvas in motion on the coast.
// Takes a running Vite or release server, never modifies shipped code.
import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const url=process.argv[2]??'http://127.0.0.1:52353/'
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']})
try{
 for(const touch of [false,true]){
  const profile=touch?'touch':'desktop',dir='build/marine/'+profile
  mkdirSync(dir,{recursive:true})
  const page=await browser.newPage(touch
   ?{viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true}
   :{viewport:{width:1440,height:900}})
  const errors=[],report=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('Program Info Log'))errors.push(m.text())})
  await page.goto(url+'?lang=ru#/tide/orbit/passage/walk/day')
  const live=page.locator('#harbor-live'),canvas=live.locator('canvas').first()
  await page.locator('#harbor-live[data-ready=true]').waitFor({timeout:120000})
  const session=await page.context().newCDPSession(page)
  const event=(type,x,y)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:x===undefined?[]:[{x,y}]})
  const state=()=>live.evaluate(el=>[el.dataset.visitorPosition,el.dataset.visitorHeading])
  const settled=async()=>{
   await live.locator('.harbor-dissolve').waitFor({state:'detached'})
   await page.waitForTimeout(120)
  }
  const capture=async name=>{
   const [point,heading]=await state()
   await canvas.screenshot({path:dir+'/'+name+'.jpg',type:'jpeg',quality:94})
   report.push({name,point,heading})
  }
  for(const weather of ['day','rain']){
   if(weather==='rain')await page.click('#harbor-day')
   for(const key of ['facade','aerial','hillside','piers','sea']){
    await page.selectOption('#visitor-places','observe:'+key)
    await settled()
    await capture(weather+'-'+key)
   }
   await page.selectOption('#visitor-places','walk:passage')
   await settled()
   await canvas.focus()
   const [origin]=await state()
   const button=await page.locator('[data-move=w]').boundingBox()
   if(touch)await event('touchStart',button.x+button.width/2,button.y+button.height/2)
   else await page.keyboard.down('w')
   for(let i=0;i<3;i++){
    await page.waitForTimeout(280)
    await capture(weather+'-move-'+i)
   }
   if(touch)await event('touchEnd')
   else await page.keyboard.up('w')
   await page.waitForTimeout(120)
   const [end,bearing]=await state()
   assert.notEqual(origin,end)
   const b=await canvas.boundingBox()
   const x=b.x+b.width*.72,y=b.y+b.height*.69
   if(touch)await event('touchStart',x,y)
   else{await page.mouse.move(x,y);await page.mouse.down()}
   for(let i=1;i<=12;i++){
    const u=x-i*Math.min(b.width*.038,16),v=y-i*Math.min(b.height*.038,13)
    if(touch)await event('touchMove',u,v)
    else await page.mouse.move(u,v)
    if(i%4===0)await capture(weather+'-turn-'+i)
   }
   if(touch)await event('touchEnd')
   else await page.mouse.up()
   const [point,heading]=await state()
   assert.equal(point,end)
   assert.notEqual(heading,bearing)
   console.log(profile,weather,origin,end,heading)
  }
  writeFileSync(dir+'/motion.json',JSON.stringify({report,errors},null,2))
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
