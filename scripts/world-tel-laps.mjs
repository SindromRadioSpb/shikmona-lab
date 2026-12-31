// In-browser endurance test. Use real W/joystick hold events. The only
// control supplied by the Vite hook is steering towards the centreline.
// Positions come from the normal walking body, including all collisions.
import {createServer} from 'vite'
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const out='build/real-laps'
await mkdir(out,{recursive:true})
const report={errors:[],sessions:[]}
const save=()=>writeFile(out+'/results.json',JSON.stringify(report,null,2))
const server=await createServer({configFile:'lab/vite.config.mjs',cacheDir:'../build/real-laps/cache',server:{port:55705,hmr:false},plugins:[{
 name:'steering',enforce:'pre',
 transform(code,id){
  if(!id.endsWith('/tide/exterior.ts'))return
  const mark=' function stride(dt:number){'
  if(!code.includes(mark))throw Error('Update the steering hook')
  return "import {telPath as route} from './harbor/telPath'\n"+code.replace(mark,`
   const lap=globalThis.traceWalk={direction:0,metres:0,length:route.length,furthest:0,previous:null,first:null,loops:0,steps:0,misses:0}
   function stride(dt:number){
    if(lap.direction&&walker){
     const eye=walker.position
     const station=route.nearest(eye.x,eye.z)
     if(!station){lap.misses++;return}
     const dir=lap.direction,s=station.s
     lap.steps++
     if(lap.previous!==null){
      const dist=T.MathUtils.euclideanModulo((s-lap.previous)*dir+.5*route.length,route.length)-.5*route.length
      lap.metres+=dist
      if(Math.abs(dist)>.7)lap.misses++
     }else lap.first=s
     lap.previous=s
     lap.furthest=Math.max(lap.furthest,station.offset)
     const next=route.sample(s+dir*1.13)
     yaw=Math.atan2(next.x-eye.x,eye.z-next.z)
     pitch=-.118
    }`)
 }
}]})
await server.listen()
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']})
try{
 for(const touch of [false,true]){
  const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1440,height:900},
   deviceScaleFactor:touch?2:1,isMobile:touch,hasTouch:touch,reducedMotion:'no-preference'})
  page.on('pageerror',e=>report.errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,350))})
  page.setDefaultTimeout(130000)
  const condition=touch?'sunset':'day'
  await page.goto('http://127.0.0.1:55705/?lang=ru#/tide/orbit/promenade/walk/'+condition)
  const live=page.locator('#harbor-live[data-ready=true]'),canvas=live.locator('canvas').first()
  await live.waitFor()
  await canvas.scrollIntoViewIfNeeded()
  await page.waitForTimeout(500)
  const run={touch,condition,started:Date.now(),states:[]}
  report.sessions.push(run)
  await page.evaluate(dir=>window.traceWalk.direction=dir,touch?1:-1)
  const input=await page.context().newCDPSession(page)
  if(touch){
   const pad=page.locator('#visitor-pad')
   const rect=await pad.boundingBox()
   assert(rect)
   await input.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:rect.x+rect.width*.5,y:rect.y+rect.height*.116}]})
  }else{
   await canvas.focus()
   await page.keyboard.down('w')
  }
  let stalled=0,last=0
  for(let tick=0;tick<156;tick++){
   await page.waitForTimeout(2000)
   const status=await page.evaluate(()=>{
    const live=document.querySelector('#harbor-live')
    const canvas=live.querySelector('canvas')
    return {...window.traceWalk,gait:live.dataset.visitorGait,eye:live.dataset.visitorPosition,
     fps:live.dataset.visitorFps,buffer:[canvas.width,canvas.height],lost:canvas.getContext('webgl2').isContextLost()}
   })
   status.seconds=+(0.001*(Date.now()-run.started)).toFixed(2)
   run.states.push(status)
   if(status.metres-last<.1)stalled++
   else stalled=0
   last=status.metres
   if(tick%9===0||stalled>1){
    await canvas.screenshot({path:out+'/'+condition+'-'+tick+'.jpg',quality:90})
    console.log(condition,tick,Math.round(status.metres),status.fps,status.misses)
    await save()
   }
   assert(!status.lost)
   assert(stalled<3,'Stationary while holding the walk control near '+status.eye)
   assert(!status.misses,'Discontinuous walking')
   if(status.metres>=status.length)break
  }
  if(touch)await input.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  else await page.keyboard.up('w')
  await page.evaluate(()=>window.traceWalk.direction=0)
  await page.waitForTimeout(600)
  const end=run.states.at(-1)
  run.duration=end.seconds
  assert(end.metres>=end.length,'Did not complete the loop')
  assert(end.furthest<1.05)
  const saved=await live.getAttribute('data-visitor-position')
  await page.selectOption('#visitor-places','observe:district')
  await page.click('#visitor-return')
  assert.equal(await live.getAttribute('data-visitor-position'),saved)
  run.restored=true
  await save();await page.close()
 }
 assert.deepEqual(report.errors,[])
}finally{await save();await browser.close();await server.close()}
