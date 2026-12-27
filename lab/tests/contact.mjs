import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:process.argv[3]||'chrome'})
const base=process.argv[2]||'http://127.0.0.1:52346/'
const folder=process.argv[4]||'build/contact-stills'
await mkdir(folder,{recursive:true})
const p=await b.newPage({viewport:{width:1450,height:910},deviceScaleFactor:1.25,reducedMotion:'reduce'})
const errors=[]
p.setDefaultTimeout(13500)
p.on('pageerror',e=>errors.push(e.message.slice(0,240)))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,250))})
try{
 for(const id of ['flatness','profileSurface','perpendicularity','angularity','symmetry','profileLine','parallelism']){
  const pl=id==='flatness'||id==='parallelism'
  const pre=pl?'pl':'gm'
  const region=pl?'.pl-machine':'.gm-view'
  const name=pl?'contact':'macro'
  const selector=s=>'[data-'+pre+'="'+s+'"]'
  const snap=s=>p.locator(region).screenshot({path:folder+'/'+id+'-'+s+'.jpg',quality:94})
  await p.goto(base+'#/'+id+'/explore',{waitUntil:'commit'})
  await p.locator('[data-lesson="'+id+'"] canvas').waitFor()
  await snap('start')
  if(pl)await p.click(selector('p4'))
  await p.click(selector(name))
  await snap('close')
  for(const n of pl?[0,8]:[1,2]){
   await p.click(selector('p'+n))
   await snap(String(n))
  }
  await p.reload()
  await p.locator(selector(name)+'[aria-pressed="true"]').waitFor()
  await p.setViewportSize({width:320,height:740})
  await snap('320')
  const panel=await p.locator(pl?'.pl-viewbar':'.gm-switch').boundingBox()
  const output=await p.locator(pl?'.pl-display':'.gm-display').boundingBox()
  assert(panel.x+panel.width<=output.x+.1,'controls overlap in '+id)
  await p.click(selector(pl?'part':'home'))
  await p.setViewportSize({width:1450,height:910})
  console.log(id,'OK')
 }
 assert.deepEqual(errors,[])
} catch(e){console.error(errors.slice(0,3));throw e} finally {await b.close()}
