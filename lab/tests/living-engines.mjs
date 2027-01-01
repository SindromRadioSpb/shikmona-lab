import {chromium,firefox,webkit} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const base=process.argv[2]||'http://127.0.0.1:52353/'
const target=process.argv[3]||'chrome'
const phone=process.argv.includes('--phone')
const out='build/engines/'+target+(phone?'-touch':'')
const engines={chrome:chromium,webkit,firefox}
const browser=await engines[target].launch({headless:true,...(target==='chrome'?{channel:'chrome',args:['--ignore-gpu-blocklist']}:{} )})
await mkdir(out,{recursive:true})
const errors=[],external=[],report={target,version:browser.version(),phone,errors,external,seen:[]}
const flush=()=>writeFile(out+'/report.json',JSON.stringify(report,null,2))
try{
 const page=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1440,height:900},
  deviceScaleFactor:phone?2:1,isMobile:phone&&target!=='firefox',hasTouch:phone,reducedMotion:'reduce'})
 page.setDefaultTimeout(125000)
 const live=page.locator('#harbor-live'),c=live.locator('canvas').first(),picker=page.locator('#visitor-places')
 page.on('console',m=>{
  const msg=m.text()
  if(m.type()==='error'||/Shader Error|VALIDATE_STATUS|Marine 3D|INVALID_OPERATION|Context Lost/i.test(msg)){
   if(errors.length<8){errors.push(msg.slice(0,1600));console.error(msg.slice(0,450))}
  }
 })
 page.on('pageerror',e=>errors.push(e.message))
 page.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()])})
 await page.route('**/*',route=>{
  const url=new URL(route.request().url())
  if(url.protocol.startsWith('http')&&url.origin!==new URL(base).origin){external.push(url.href);return route.abort()}
  return route.continue()
 })
 page.on('crash',()=>errors.push('Renderer crash'))
 const start=Date.now()
 const lang=phone?'he':'ru'
 await page.goto(base+'?lang='+lang+'#/tide/orbit/survey/photo/sunset',{waitUntil:'domcontentloaded'})
 await page.waitForFunction(()=>{const el=document.querySelector('#harbor-live');return el&&(el.dataset.ready||el.hidden)})
 report.ready=Date.now()-start
 assert.equal(await live.getAttribute('data-ready'),'true','WebGL failed on direct entry')
 report.context=await c.evaluate(canvas=>{
  canvas.addEventListener('webglcontextlost',()=>canvas.dataset.lost='yes')
  const gl=canvas.getContext('webgl2')
  return {units:gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS),maxSize:gl.getParameter(gl.MAX_TEXTURE_SIZE),dimensions:[canvas.width,canvas.height]}
 })
 assert.equal(await page.locator('#harbor-sunset').getAttribute('aria-pressed'),'true')
 await c.screenshot({path:out+'/direct-sunset.jpg',quality:93})
 console.log(target,report.version,report.ready,report.context)
 await flush()
 const options=await picker.locator('option').evaluateAll(nodes=>nodes.map(n=>n.value))
 for(const light of ['sunset','day','rain']){
  if(light!=='sunset')await page.click('#harbor-'+light)
  await page.waitForTimeout(100)
  assert.equal(await page.locator('#harbor-'+light).getAttribute('aria-pressed'),'true')
  const before=Date.now()
  for(const key of options){
   await picker.selectOption(key)
   const [mode,name]=key.split(':')
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
   const state=await live.evaluate(el=>({...el.dataset}))
   assert.equal(state.currentSpot,name,key)
   assert.equal(state.visitorMode,mode,key)
   assert.equal(await c.getAttribute('data-lost'),null)
   assert(page.url().endsWith('/'+light))
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),phone?390:1440)
   if(['observe:cycle','observe:crab','observe:shoal','observe:yacht','observe:weatherstation','observe:survey','observe:lily','observe:avenue','observe:tell','observe:sea','walk:promenade','observe:anchorage','observe:district','observe:sanderlings'].includes(key))
    await c.screenshot({path:out+'/'+name+'-'+light+'.jpg',quality:91})
   report.seen.push([key,light])
   if(errors.length)break
  }
  console.log(target,light,report.seen.length,Date.now()-before)
  await flush()
  assert.deepEqual(errors,[])
 }
 if(phone)assert.doesNotMatch(await page.locator('.tide').innerText(),/[а-яё]/i)
 await page.selectOption('#visitor-places','observe:promenade')
 await page.click('#harbor-sunset')
 await page.click('#harbor-waves')
 await page.waitForTimeout(1400)
 await page.click('#harbor-waves')
 await page.screenshot({path:out+'/controls.jpg',type:'jpeg',fullPage:true,quality:90})
 for(const mode of ['bench','detail','room','orbit']){
  const moment=Date.now()
  await page.click('[data-view='+mode+']')
  await page.waitForTimeout(1000)
  assert.equal(await live.getAttribute('data-mode'),mode)
  console.log('switch',mode,Date.now()-moment)
  await c.screenshot({path:out+'/return-'+mode+'.jpg',quality:84})
 }
 assert.deepEqual(external,[])
 assert.deepEqual(errors,[])
 report.finished=true
}finally{await flush();await browser.close()}
