import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const [port,label,...profiles]=process.argv.slice(2)
const keys='facade pools rear aerial sea gallery yard hillside headland tower passage boulders piers slip lane strand'.split(' ')
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist','--enable-precise-memory-info']})
try{
 for(const profile of profiles.length?profiles:['pc','mobile']){
  const mobile=profile==='mobile', dir='build/'+label+'/'+profile
  mkdirSync(dir,{recursive:true})
  const page=await browser.newPage({reducedMotion:'reduce',...mobile?{viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true}:{viewport:{width:1440,height:900}}})
  const report={errors:[],views:{}}
  page.on('pageerror',e=>report.errors.push(String(e)))
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('Program Info Log'))report.errors.push(m.text())})
  await page.goto('http://127.0.0.1:'+port+'/?lang=ru#/tide/orbit/passage/day',{waitUntil:'domcontentloaded'})
  const live=page.locator('#harbor-live[data-ready=true]'),canvas=live.locator('canvas').first()
  await live.waitFor({timeout:120000})
  report.ready=await page.evaluate(()=>performance.now())
  for(const type of ['observe','walk']){
   for(const spot of type==='walk'?['passage','yard','facade','gallery','lane','strand']:keys){
    const name=type+'-'+spot
    await page.selectOption('#visitor-places',type+':'+spot)
    await page.waitForTimeout(450)
    const data=await live.evaluate(e=>({...e.dataset}))
    assert.equal(data.visitorMode,type);assert.equal(data.currentSpot,spot)
    await canvas.screenshot({path:dir+'/'+name+'.jpg',quality:94,type:'jpeg'})
    report.views[name]=data
    if(type==='walk'){
     await canvas.focus()
     if(mobile){
      const btn=page.locator('[data-move=w]').first()
      if(await btn.count()){
       const b=await btn.boundingBox(),session=await page.context().newCDPSession(page)
       await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2}]})
       await page.waitForTimeout(700)
       await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
       await session.detach()
      }else throw Error('Missing touch movement')
     }else{await page.keyboard.down('w');await page.waitForTimeout(700);await page.keyboard.up('w')}
     const end=await live.getAttribute('data-visitor-position')
     report.views[name].end=end
     assert.notEqual(data.visitorPosition,end)
    }
    console.log(profile,name,data.visitorPosition)
   }
  }
  report.heap=await page.evaluate(()=>performance.memory.usedJSHeapSize)
  writeFileSync(dir+'/report.json',JSON.stringify(report,null,2))
  await page.close()
  assert.deepEqual(report.errors,[])
 }
}finally{await browser.close()}
