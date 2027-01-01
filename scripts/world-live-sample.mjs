import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

// The scene adapts DPR as well as pacing. Record both the browser's
// presentation cadence and the engine's own camera counter.
const [base,run='test',seconds='15',preset='both',keys='strand,railway,hillside,sea']=process.argv.slice(2)
const folder='build/live-samples/'+run
await mkdir(folder,{recursive:true})
const errors=[],sessions=[],details={sessions,errors}
const flush=()=>writeFile(folder+'/measurements.json',JSON.stringify(details,null,2))
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']})
try{
 for(const profile of preset==='both'?['desktop','touch']:[preset]){
  const touch=profile==='touch'
  const ctx=await browser.newContext({hasTouch:touch,isMobile:touch,reducedMotion:'no-preference',
   viewport:touch?{width:390,height:844}:{width:1440,height:900},deviceScaleFactor:touch?2:1})
  const page=await ctx.newPage()
  page.setDefaultTimeout(120000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))})
  page.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()])})
  const started=Date.now()
  const response=await page.goto(base+'?lang=ru#/tide/orbit/strand/walk/day')
  const scene=page.locator('#harbor-live[data-ready=true]')
  await scene.waitFor()
  const session={profile,release:response.headers()['x-lab-release'],start:started,ready:Date.now()-started,views:[]}
  sessions.push(session)
  console.log(profile,session.release,session.ready)
  const canvas=scene.locator('canvas').first()
  await canvas.evaluate(el=>el.addEventListener('webglcontextlost',()=>el.dataset.lost='1'))
  const pad=page.locator('#visitor-places')
  await canvas.scrollIntoViewIfNeeded()
  assert.equal(await page.locator('#harbor-waves').getAttribute('aria-pressed'),'true')
  for(const entry of keys.split(',')){
   const [spot,light='day']=entry.split(':')
   const option=(['strand','lane','yard','promenade'].includes(spot)?'walk:':'observe:')+spot
   await pad.selectOption(option)
   const sky=page.locator('#harbor-'+light)
   if(await sky.getAttribute('aria-pressed')!=='true')await sky.click()
   assert.equal(await sky.getAttribute('aria-pressed'),'true')
   await canvas.scrollIntoViewIfNeeded()
   await page.waitForTimeout(2300)
   const sample=await scene.evaluate(async (root,duration)=>{
    const c=root.querySelector('canvas')
    const next=()=>new Promise(requestAnimationFrame)
    const begin=await next()
    let last=begin,t=begin,stamp=begin
    const frames=[],timings=[],memory=[],cameras=[]
    let lost=false
    while(t-begin<duration*1000){
     t=await next()
     const delta=t-last
     if(t-stamp>1200){
      timings.push([Math.round(t-begin),Number(root.dataset.visitorFps??0),c.width,c.height])
      cameras.push({at:Math.round(t-begin),position:root.dataset.visitorPosition,heading:root.dataset.visitorHeading})
      if(performance.memory)memory.push(+(performance.memory.usedJSHeapSize/1048576).toFixed(1))
      stamp=t
     }
     lost=lost||!!c.dataset.lost
     frames.push(delta)
     last=t
    }
    const q=(arr,p)=>[...arr].sort((a,b)=>a-b)[Math.floor((arr.length-1)*p)]
    const fps=timings.map(t=>t[1])
    return {duration:Math.round(last-begin),frames:frames.length,appMedian:q(fps,.5),appLow:q(fps,.1),
     rafP50:+q(frames,.5).toFixed(2),rafP95:+q(frames,.95).toFixed(2),over100:frames.filter(v=>v>100).length,
     lost,memory,timings,cameras}
   },Number(seconds))
   const name=spot+'-'+light
   await canvas.screenshot({path:folder+'/'+profile+'-'+name+'.jpg',quality:88})
   session.views.push({name,...sample})
   console.log(profile,name,sample.appMedian,sample.appLow,sample.rafP95,sample.over100,sample.timings.at(-1)?.slice(2),sample.lost)
   await flush()
   assert.equal(sample.lost,false)
  }
  await ctx.close()
 }
 assert.deepEqual(errors,[])
}finally{await browser.close();await flush()}
