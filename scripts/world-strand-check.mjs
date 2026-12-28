import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'

const title={ru:'Береговая тропа',en:'Shore path',he:'שביל החוף'}
const ready=page=>page.waitForSelector('#harbor-live[data-ready=true]',{timeout:120000})
const pose=page=>page.locator('#harbor-live').evaluate(e=>({
 spot:e.dataset.currentSpot,mode:e.dataset.visitorMode,
 position:e.dataset.visitorPosition,heading:e.dataset.visitorHeading
}))
const checkAddress=async(page,mode)=>{
 const suffix=(await page.getAttribute('#harbor-day','aria-pressed'))==='true'?'/day':'/rain'
 assert.equal(new URL(page.url()).hash,'#/tide/orbit/strand/'+mode+suffix)
}
const snapshot=async(page,file)=>page.locator('#harbor-live canvas').first().screenshot({path:file,type:'jpeg',quality:93})

async function touch(page,selector,gesture){
 const el=page.locator(selector).first()
 await el.scrollIntoViewIfNeeded()
 const bounds=await el.boundingBox()
 assert(bounds?.width&&bounds?.height,'Missing touch target '+selector)
 const cd=await page.context().newCDPSession(page)
 const point=(u,v)=>({x:bounds.x+bounds.width*u,y:bounds.y+bounds.height*v})
 const event=(type,touchPoints)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints})
 try{
  await event('touchStart',[point(.5,.5)])
  try{
   if(gesture==='look'){
    for(const u of [.55,.62,.71,.78])await event('touchMove',[point(u,.56)])
   }else await page.waitForTimeout(1450)
  }finally{await event('touchEnd',[])}
 }finally{await cd.detach()}
}

async function checkStoredPose(page,state){
 const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem('shikmona.visitor.pose.v1')))
 assert.equal(stored?.spot,'strand')
 const {x,y,z,yaw,pitch}=stored.pose
 const format=a=>a.map(n=>n.toFixed(4)).join(',')
 assert.equal(format([x,y,z]),state.position)
 assert.equal(format([yaw,pitch]),state.heading)
}

async function checkPhoto(page,dir){
 const before=await pose(page)
 await page.click('#harbor-compare')
 await page.locator('#harbor-comparison[open]').waitFor()
 const refs=[]
 const photos=page.locator('#comparison-photos')
 for(let i=0;i<await photos.locator('option').count();i++){
  if(i)await photos.selectOption(String(i))
  const ref=await page.locator('#comparison-ref').evaluate(async img=>{
   await img.decode()
   return {file:img.src.split('/').pop(),width:img.naturalWidth,credit:document.querySelector('#comparison-credit').textContent}
  })
  assert(ref.width>0)
  refs.push(ref)
 }
 assert.match(refs[0].credit,/162\.jpg/)
 const rendered=await page.locator('#comparison-render').evaluate(async img=>{
  await img.decode()
  return {src:img.src,w:img.naturalWidth,h:img.naturalHeight}
 })
 assert.deepEqual([rendered.w,rendered.h],[1280,640])
 writeFileSync(join(dir,'fixed-strand.jpg'),Buffer.from(rendered.src.split(',')[1],'base64'))
 await page.click('#harbor-comparison form button')
 assert.deepEqual(await pose(page),before,'Reference viewer moved the camera')
 return refs
}

/** Run last. Keep the existing three timed tracks and fourteen comparison cameras intact. */
export async function reviewStrand(page,dir,{mobile=false,reload=false}={}){
 const choose=async value=>{
  await page.selectOption('#visitor-places',value)
  await page.waitForTimeout(450)
  assert.equal(await page.inputValue('#visitor-places'),value)
 }
 if(await page.getAttribute('#harbor-day','aria-pressed')!=='true')await page.click('#harbor-day')
 await choose('walk:strand')
 const start=await pose(page)
 assert.equal(start.mode,'walk')
 assert.equal(start.spot,'strand')
 await checkAddress(page,'walk')
 assert(await page.locator('#visitor-notice').isHidden())
 await snapshot(page,join(dir,'strand-start.jpg'))
 const canvas=page.locator('#harbor-live canvas').first()
 if(mobile)await touch(page,'#visitor-pad [data-move=w]','move')
 else{
  await canvas.focus()
  await page.keyboard.down('w')
  try{await page.waitForTimeout(1450)}finally{await page.keyboard.up('w')}
 }
 const moved=await pose(page)
 const [x,,z]=start.position.split(',').map(Number),[nx,y,nz]=moved.position.split(',').map(Number)
 const metres=Math.hypot(nx-x,nz-z)
 assert(metres>.65&&metres<4,'Unexpected forward movement '+metres)
 assert(y>=1.84,'Visitor crossed into the sea')
 assert.equal(moved.heading,start.heading)
 await snapshot(page,join(dir,'strand-walk.jpg'))
 if(mobile)await touch(page,'#harbor-live canvas','look')
 else{
  await canvas.focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
 }
 const turned=await pose(page)
 assert.equal(turned.position,moved.position,'Looking around moved the visitor')
 assert.notEqual(turned.heading,moved.heading)
 await checkStoredPose(page,turned)
 await snapshot(page,join(dir,'strand-turn.jpg'))
 await choose('observe:strand')
 await checkAddress(page,'photo')
 const observer=await pose(page)
 assert.equal(observer.mode,'observe')
 await snapshot(page,join(dir,'strand.jpg'))
 const lang=await page.getAttribute('html','lang')
 assert.equal(await page.innerText('#visitor-place'),title[lang])
 assert.match(await page.innerText('#tide-description'),/162/)
 if(lang!=='ru')assert.doesNotMatch(await page.innerText('#tide-description'),/[а-яё]/i)
 const refs=await checkPhoto(page,dir)
 if(mobile)await touch(page,'#harbor-live canvas','look')
 else{
  await canvas.scrollIntoViewIfNeeded()
  const r=await canvas.boundingBox()
  await page.mouse.move(r.x+r.width*.48,r.y+r.height*.54)
  await page.mouse.down()
  try{await page.mouse.move(r.x+r.width*.63,r.y+r.height*.49,{steps:5})}finally{await page.mouse.up()}
 }
 const looked=await pose(page)
 assert.equal(looked.position,observer.position,'Observation must rotate in place')
 assert.notEqual(looked.heading,observer.heading)
 await checkStoredPose(page,turned)
 await page.click('#visitor-return')
 assert.deepEqual(await pose(page),turned,'Observation did not restore the walk')
 await checkAddress(page,'walk')
 await page.click('#harbor-day')
 await checkAddress(page,'walk')
 assert.equal(await page.getAttribute('#harbor-day','aria-pressed'),'false')
 assert.deepEqual(await pose(page),turned,'Weather changed the pose')
 await snapshot(page,join(dir,'rain-strand.jpg'))
 if(reload){
  await page.reload({waitUntil:'domcontentloaded'})
  await ready(page)
  await checkAddress(page,'walk')
  assert.deepEqual(await pose(page),turned,'Reload did not restore position and heading')
  assert.equal(await page.getAttribute('#harbor-day','aria-pressed'),'false')
 }
 return {input:mobile?'touch':'keyboard',start,moved,metres,turned,observer,looked,refs,reload}
}

// The water lies toward +X from the 162 camera. Continue pressing forward
// after reaching the edge. Sliding along it is legal, walking out to sea is not.
async function waterline(page,dir,start){
 const canvas=page.locator('#harbor-live canvas').first()
 await canvas.focus()
 const turn=Math.PI/2-Number(start.heading.split(',')[0])
 const steps=Math.round(Math.atan2(Math.sin(turn),Math.cos(turn))/.09)
 for(let i=0;i<Math.abs(steps);i++)await page.keyboard.press(steps<0?'ArrowLeft':'ArrowRight')
 const facing=await pose(page)
 assert.equal(facing.position,start.position)
 assert(Math.abs(Number(facing.heading.split(',')[0])-Math.PI/2)<.06)
 await page.evaluate(()=>{
  const live=document.querySelector('#harbor-live')
  window.strandTrack=[]
  window.strandObserver=new MutationObserver(()=>window.strandTrack.push(live.dataset.visitorPosition.split(',').map(Number)))
  window.strandObserver.observe(live,{attributes:true,attributeFilter:['data-visitor-position']})
 })
 let first
 await page.keyboard.down('w')
 try{
  await page.waitForTimeout(5100)
  first=await pose(page)
  await page.waitForTimeout(1300)
 }finally{await page.keyboard.up('w')}
 const end=await pose(page)
 const track=await page.evaluate(()=>{
  window.strandObserver.disconnect()
  return window.strandTrack
 })
 assert(track.length>1,'No movement towards the water')
 const lowest=Math.min(...track.map(p=>p[1]))
 assert(lowest>=1.84,'Movement left dry ground')
 const distance=Number(end.position.split(',')[0])-Number(start.position.split(',')[0])
 assert(distance>1&&distance<6.5,'Unexpected distance to edge '+distance)
 assert(Math.abs(Number(end.position.split(',')[0])-Number(first.position.split(',')[0]))<.25,'Continued through the shoreline')
 await snapshot(page,join(dir,'shore-limit.jpg'))
 await page.click('#harbor-home')
 assert.deepEqual(await pose(page),start)
 return {first,end,lowest,distance,samples:track.length}
}

// Tap only the studio's Web Audio outputs. The analyser has no output
// connection. Do not record samples, request a microphone or use system volume.
function audioProbe(){
 const probes=[],loops=new Set()
 const connect=AudioNode.prototype.connect,start=AudioBufferSourceNode.prototype.start
 AudioNode.prototype.connect=function(target,...args){
  const result=connect.call(this,target,...args)
  if(target instanceof AudioDestinationNode){
   const probe=this.context.createAnalyser()
   probe.fftSize=512
   connect.call(this,probe)
   probes.push(probe)
  }
  return result
 }
 AudioBufferSourceNode.prototype.start=function(...args){
  const result=start.apply(this,args)
  if(this.loop){
   loops.add(this)
   this.addEventListener('ended',()=>loops.delete(this),{once:true})
  }
  return result
 }
 window.strandAudio=()=>{
  let peak=0
  for(const probe of probes){
   const samples=new Float32Array(probe.fftSize)
   probe.getFloatTimeDomainData(samples)
   for(const x of samples)peak=Math.max(peak,Math.abs(x))
  }
  return {peak,loops:loops.size}
 }
}
async function audible(page,expected){
 await page.waitForFunction(on=>{
  const {peak,loops}=window.strandAudio()
  return on?loops>0&&peak>.0001:loops===0&&peak<.00001
 },expected,{timeout:15000})
 return page.evaluate(()=>window.strandAudio())
}
async function soundAndLesson(page,state){
 const audio=page.locator('#lab-audio'),world=page.locator('#lab-world')
 if(await audio.getAttribute('aria-pressed')!=='true')await audio.click()
 const on=await audible(page,true)
 await audio.click()
 const off=await audible(page,false)
 assert.equal(await page.evaluate(()=>localStorage.getItem('marine.sound')),'off')
 await audio.click()
 await audible(page,true)
 await page.evaluate(()=>{location.hash='#/runout/explore'})
 await world.waitFor()
 if(await world.getAttribute('aria-pressed')==='false')await world.click()
 await audible(page,true)
 await world.click()
 await audible(page,false)
 assert.equal(await page.getAttribute('body','data-world'),'off')
 assert.equal(await audio.getAttribute('aria-pressed'),'false')
 const lesson=new URL(page.url()).hash
 await page.evaluate(()=>{location.hash='#/tide/orbit'})
 await ready(page)
 assert.deepEqual(await pose(page),state,'Returning from the lesson lost the walk')
 await audible(page,true)
 assert.equal(await page.getAttribute('#visitor-lesson','href'),lesson)
 await page.click('#visitor-lesson')
 await world.waitFor()
 assert.equal(new URL(page.url()).hash,lesson)
 const afterLesson=await audible(page,false)
 assert.equal(await page.evaluate(()=>localStorage.getItem('marine.world')),'off')
 assert.equal(await page.locator('#harbor-live').count(),0)
 return {on,off,lesson,afterLesson}
}

async function run(){
 const base=process.argv[2]??'http://127.0.0.1:55947/'
 const out=process.argv[3]??'build/qaStrand'
 const languages=process.argv.length>4?process.argv.slice(4):['ru','en','he']
 const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist','--enable-webgl']})
 const results={}
 let failed=false
 try{
  for(const lang of languages){
   assert(Object.hasOwn(title,lang),'Expected ru, en or he')
   const mobile=lang!=='ru',dir=join(out,lang)
   mkdirSync(dir,{recursive:true})
   const context=await browser.newContext(mobile?{viewport:{width:lang==='he'?320:390,height:812},
    isMobile:true,hasTouch:true,deviceScaleFactor:2}:{viewport:{width:1440,height:900}})
   const page=await context.newPage()
   const record=results[lang]={errors:[]}
   page.on('pageerror',e=>record.errors.push(String(e)))
   page.on('console',m=>{
    if(m.type()==='error'||/Marine 3D|Shader Error|Computed radius is NaN/.test(m.text()))
     record.errors.push(m.text().slice(0,1000))
   })
   try{
    const target=new URL(base)
    target.searchParams.set('lang',lang)
    target.hash='#/tide/orbit/strand/walk/day'
    if(!mobile)await page.addInitScript(audioProbe)
    await page.goto(target.href,{waitUntil:'domcontentloaded'})
    await ready(page)
    await page.waitForSelector('#visitor-places')
    record.label=await page.innerText('#visitor-place')
    for(const kind of ['walk','observe']){
     const option=page.locator('#visitor-places option[value="'+kind+':strand"]')
     assert.equal(await option.count(),1)
     assert.equal(await option.textContent(),title[lang])
    }
    record.initial=await pose(page)
    console.log(lang,record.label,record.initial)
    assert.equal(record.label,title[lang])
    assert.equal(await page.inputValue('#visitor-places'),'walk:strand')
    assert.equal(await page.getAttribute('html','dir'),lang==='he'?'rtl':'ltr')
    if(lang!=='ru')assert.doesNotMatch(await page.locator('.tide').innerText(),/[а-яё]/i)
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Horizontal overflow')
    await page.screenshot({path:join(dir,'screen.jpg'),fullPage:true,quality:92})
    const waves=page.locator('#harbor-waves')
    const active=await waves.getAttribute('aria-pressed')
    await waves.click()
    assert.notEqual(await waves.getAttribute('aria-pressed'),active)
    await waves.click()
    assert.equal(await waves.getAttribute('aria-pressed'),active)
    assert.deepEqual(await pose(page),record.initial)
    if(!mobile)record.waterline=await waterline(page,dir,record.initial)
    record.walk=await reviewStrand(page,dir,{mobile,reload:lang!=='en'})
    if(!mobile)record.audio=await soundAndLesson(page,record.walk.turned)
    console.log(lang,record.walk.metres,record.walk.turned,record.audio??'touch',record.waterline??'')
    assert.deepEqual(record.errors,[])
   }catch(err){
    failed=true
    record.failure=String(err.stack??err)
    console.error(lang,record.failure,record.errors)
    await page.screenshot({path:join(dir,'failure.jpg'),quality:92}).catch(()=>{})
   }finally{
    await context.close()
    writeFileSync(join(out,'strand-report.json'),JSON.stringify(results,null,2))
   }
  }
 }finally{await browser.close()}
 if(failed)process.exitCode=1
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await run()
