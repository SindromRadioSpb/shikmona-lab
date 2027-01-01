// The macro lens has its own optical pass and follows the same motion
// setting as normal observation. Exercise the wet shader in all engines.
import {webkit,firefox,chromium} from 'playwright'
import {writeFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const out='build/next/rain-proof',base=process.argv[2]||'http://127.0.0.1:52354/'
await mkdir(out,{recursive:true})
const runs=[]
for(const name of ['webkit','firefox','chrome']){
 const mobile=name==='webkit',engine=mobile?webkit:name==='firefox'?firefox:chromium
 const browser=await engine.launch(name==='chrome'?{channel:'chrome',args:['--ignore-gpu-blocklist']}:{} )
 try{
  const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1536,height:961},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:mobile?2:1,reducedMotion:'reduce'})
  p.setDefaultTimeout(140000)
  const errors=[]
  p.on('console',m=>{if(m.type()==='error'||/shader error|INVALID_OPERATION|Marine 3D|context lost/i.test(m.text()))errors.push(m.text().slice(0,750))})
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(base+'?lang='+(mobile?'he':name==='firefox'?'en':'ru')+'#/tide/orbit/crab/photo/rain')
  await p.waitForFunction(()=>document.querySelector('#harbor-live')?.dataset.ready||document.querySelector('#harbor-live')?.hidden)
  assert.deepEqual(errors,[])
  const c=p.locator('#harbor-live canvas').first()
  const snap=key=>c.screenshot({path:out+'/'+name+'-'+key+'.jpg',quality:94})
  assert.equal(await p.inputValue('#visitor-places'),'observe:crab')
  assert.equal(await p.getAttribute('#harbor-rain','aria-pressed'),'true')
  const a=await snap('rain')
  await p.click('#harbor-waves');await p.waitForTimeout(1950);await p.click('#harbor-waves')
  const b=await snap('moving')
  assert(!a.equals(b))
  await p.click('#harbor-plus');await p.click('#harbor-plus')
  const z=await snap('close')
  assert(!b.equals(z))
  await p.click('#harbor-day')
  const d=await snap('cleared')
  assert(!z.equals(d))
  await p.selectOption('#visitor-places','observe:shoal')
  await p.click('#harbor-rain')
  await snap('pool')
  assert.deepEqual(errors,[])
  runs.push({name,version:browser.version(),mobile,errors})
  await writeFile(out+'/report.json',JSON.stringify(runs,null,2))
  console.log('done',name)
 }finally{await browser.close()}
}
