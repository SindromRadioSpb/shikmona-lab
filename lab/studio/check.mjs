import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const base=process.argv[2]||'http://127.0.0.1:52345/'
const channel=process.argv[3]||'chrome',dir='build/optics-040/checks/'+channel
await mkdir(dir,{recursive:true})
for(const gl of [true,false]){
 const b=await chromium.launch({channel,args:gl?[]:['--disable-webgl']})
 const p=await b.newPage({viewport:{width:1440,height:900}})
 p.setDefaultTimeout(17000)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('request',r=>{if(r.url().startsWith('http')&&!r.url().startsWith(base))errors.push(r.url())})
 p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
 try{
  await p.goto(base)
  await p.click('.studio-open')
  const snap=async k=>{await p.screenshot({path:dir+'/'+k+'.jpg',fullPage:true,quality:94});assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth),k+' overflow')}
  if(!gl){
   await p.waitForSelector('.photo-poster')
   assert(await p.isDisabled('#photo-png'))
   await snap('no-webgl')
   assert.deepEqual(errors,[])
   continue
  }
  await p.waitForSelector('#photo-png:enabled')
  await p.waitForFunction(()=>[...document.querySelectorAll('#photo-list img')].length===10&&[...document.querySelectorAll('#photo-list img')].every(i=>i.complete&&i.naturalWidth>0))
  await snap('desk')
  await p.click('[data-photo="2"]')
  await p.waitForSelector('[data-ready="ruby"]')
  await p.click('[data-shot="2"]')
  await p.waitForTimeout(880)
  await snap('whole')
  await p.click('#photo-quiet')
  await p.waitForFunction(()=>document.querySelector('canvas').clientHeight===innerHeight)
  await p.keyboard.press('Escape')
  await p.waitForSelector('#photo-png:enabled')
  await p.click('[data-shot="0"]')
  await p.waitForTimeout(750)
  await p.locator('canvas').focus()
  const download=async()=>{
    const [d]=await Promise.all([p.waitForEvent('download'),p.click('#photo-png')])
    return (await import('node:fs/promises')).readFile(await d.path())
  }
  const x=await download()
  await p.locator('canvas').press('ArrowLeft')
  const y=await download()
  assert(!x.equals(y),'rotation must change export')
  await p.keyboard.press('PageDown')
  await p.waitForSelector('[data-ready="round"]')
  await p.reload()
  await p.waitForSelector('[data-ready="round"]')
  for(const width of [768,390,320]){
   await p.setViewportSize({width,height:width===320?682:850})
   await snap('studio-'+width)
  }
  await p.click('#photo-lesson')
  await p.waitForSelector('[data-lesson="roundness"] #fo-start')
  assert.equal(await p.innerText('#lab-count'),'0/18')
  await p.click('#lab-home')
  assert.deepEqual(errors,[])
 }catch(e){console.log(errors.slice(0,3));await p.screenshot({path:dir+'/error.jpg',fullPage:true});throw e}
 finally{await b.close()}
}
console.log(channel,'Studio, PNG, keyboard, narrow windows and stills passed.')
