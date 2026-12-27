import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
const [port,label,mode='full']=process.argv.slice(2),dir='build/'+label
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist','--enable-precise-memory-info','--enable-webgl']})
try{
const page=await browser.newPage(mode==='mobile'?{viewport:{width:375,height:812},deviceScaleFactor:2,isMobile:true,hasTouch:true}:{viewport:{width:1440,height:900}})
const errors=[]
page.on('pageerror',e=>errors.push(String(e)))
page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,600))}})
await page.addInitScript(()=>{
 const proto=WebGL2RenderingContext.prototype,clear=proto.clear
 window.framesAt=[]
 proto.clear=function(mask){
 if(this.canvas.closest?.('#harbor-live')&&!this.getParameter(this.FRAMEBUFFER_BINDING)&&(mask&this.COLOR_BUFFER_BIT))window.framesAt.push(performance.now())
 return clear.call(this,mask)}
})
await page.goto('http://127.0.0.1:'+port+'/?lang=ru#/tide/orbit/passage/day',{waitUntil:'domcontentloaded'})
await page.waitForSelector('#harbor-live[data-ready=true]',{timeout:90000})
const canvas=page.locator('#harbor-live canvas').first()
const report=await canvas.evaluate(c=>{const gl=c.getContext('webgl2');return {gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),ready:Math.round(performance.now()),bytes:performance.getEntriesByType('resource').reduce((n,r)=>n+r.encodedBodySize,0),width:c.width,height:c.height,heap:performance.memory.usedJSHeapSize}})
console.log(report)
const choose=async key=>{await page.selectOption('#visitor-places',key);await page.waitForTimeout(450)}
const snap=async key=>canvas.screenshot({path:dir+'/'+key+'.jpg',quality:93,type:'jpeg'})
await page.waitForTimeout(1500)
report.motion={}
for(const key of ['passage','yard','gallery']){
 await choose('walk:'+key);await canvas.focus()
 await page.evaluate(()=>window.framesAt=[])
 await page.keyboard.down('w');await page.waitForTimeout(2350);await page.keyboard.up('w')
 const metric=await canvas.evaluate(c=>{const a=window.framesAt,d=a.slice(1).map((x,i)=>x-a[i]).sort((x,y)=>x-y),ms=(a.at(-1)-a[0])/d.length;return {frames:a.length,fps:1000/ms,ms,p95:d[Math.floor(.95*d.length)],width:c.width,height:c.height,heap:performance.memory.usedJSHeapSize,position:c.closest('#harbor-live').dataset.visitorPosition}})
 console.log(key,metric);report.motion[key]=metric
 await snap(key+'-walk')
 await page.keyboard.press('ArrowLeft');await page.keyboard.press('ArrowLeft');await page.waitForTimeout(250);await snap(key+'-turn')
}
if((mode==='full'||mode==='mobile')&&await page.locator('#visitor-places option[value="walk:facade"]').count()){
 if(await page.locator('#visitor-places option[value="walk:lane"]').count()){
  await choose('walk:lane');await canvas.focus()
  const lane=page.locator('#harbor-live')
  if(await lane.getAttribute('data-visitor-mode')!=='walk')throw Error('Service lane is not accessible')
  const start=await lane.getAttribute('data-visitor-position')
  await page.keyboard.down('w');await page.waitForTimeout(2200);await page.keyboard.up('w')
  const end=await lane.getAttribute('data-visitor-position')
  report.serviceRoad={start,end};console.log('service lane',start,end)
  if(+end.split(',')[0]-Number(start.split(',')[0])<2)throw Error('Blocked service lane')
  await snap('service-road')
  if(mode==='full'){
   await choose('observe:lane')
   await page.click('#harbor-compare')
   const src=await page.locator('#comparison-render').getAttribute('src')
   writeFileSync(dir+'/fixed-lane.jpg',Buffer.from(src.split(',')[1],'base64'))
   await page.click('#harbor-comparison form button')
  }
 }
 await choose('walk:facade')
 await page.click('#harbor-day')
 await canvas.focus()
 await snap('entrance-rain')
 await page.evaluate(()=>window.framesAt=[])
 await page.keyboard.down('w')
 await page.waitForTimeout(6700)
 await snap('stairs')
 await page.waitForTimeout(1800)
 await page.keyboard.up('w')
 await snap('landing')
 report.stairs=await canvas.evaluate(c=>{
  const a=window.framesAt,d=a.slice(1).map((x,i)=>x-a[i]).sort((x,y)=>x-y)
  const position=c.closest('#harbor-live').dataset.visitorPosition
  return {position,frames:a.length,fps:1000*d.length/(a.at(-1)-a[0]),p95:d[Math.floor(.95*d.length)],width:c.width}
 })
 console.log('entrance',report.stairs)
 if(+report.stairs.position.split(',')[1]<4.30)throw Error('Visitor did not reach the upper landing')
 await page.keyboard.down('s');await page.waitForTimeout(3800);await page.keyboard.up('s')
 const back=await page.locator('#harbor-live').getAttribute('data-visitor-position')
 console.log('back',back)
 if(+back.split(',')[1]>3.55)throw Error('Visitor did not descend')
 await page.click('#harbor-day')
}
if(mode==='full'){
report.refs={}
for(const key of 'facade pools rear aerial sea gallery yard hillside headland tower passage boulders piers slip'.split(' ')){
 await choose('observe:'+key)
 await snap(key)
 if(await page.locator('#harbor-compare').isVisible()){
 await page.click('#harbor-compare')
 const src=await page.locator('#comparison-render').getAttribute('src')
 writeFileSync(dir+'/fixed-'+key+'.jpg',Buffer.from(src.split(',')[1],'base64'))
 report.refs[key]=await page.evaluate(()=>[document.querySelector('#comparison-ref').src.split('/').pop(),document.querySelector('#comparison-credit').textContent,document.querySelector('#comparison-credit').href])
 await page.click('#harbor-comparison form button')
 }
}
await page.click('#harbor-day')
for(const k of ['facade','sea','passage','yard']){await choose('observe:'+k);await snap('rain-'+k)}
}
if((mode==='full'||mode==='mobile')&&await page.locator('#visitor-places option[value="walk:strand"]').count()){
 const {reviewStrand}=await import('../../scripts/world-strand-check.mjs')
 report.strand=await reviewStrand(page,dir,{mobile:mode==='mobile'})
 console.log('strand',report.strand.input,report.strand.metres,report.strand.turned)
}
report.errors=errors
writeFileSync(dir+'/metrics.json',JSON.stringify(report,null,2))
if(errors.length)process.exitCode=1
}finally{await browser.close()}
