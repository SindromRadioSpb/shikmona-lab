import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const origin=process.argv[2]||'http://127.0.0.1:52346/'
const folder=process.argv[3]||'build/light-test/'
await mkdir(folder,{recursive:true})
const ids=process.argv.slice(4)
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:1480,height:940},deviceScaleFactor:1.45,reducedMotion:'reduce'})
 const errors=[]
 p.setDefaultTimeout(24000)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',msg=>{if(['warning','error'].includes(msg.type())&&!/GPU stall|readpixels/i.test(msg.text()))errors.push(msg.text().slice(0,300))})
 for(const id of ids.length?ids:['intro','datums','concentricity','shaftMMC','lmc','profileSurface','perpendicularity','angularity','symmetry']){
  await p.goto(origin+'#/'+id+'/explore',{waitUntil:'commit'})
  const root=p.locator('[data-lesson="'+id+'"]')
  const canvas=root.locator('canvas').first()
  await canvas.waitFor()
  if(id==='datums')await p.selectOption('.fu-select select','1')
  await p.addStyleTag({content:'.fu-label,.fu-caption,.fu-views,.gm-mark,.gm-switch,.gm-display,.gm-position,.pl-markers,.pl-status,.pl-display,.pl-viewbar{visibility:hidden!important}'})
  await p.waitForTimeout(490)
  await canvas.screenshot({path:resolve(folder,id+'.jpg'),quality:96})
  assert.equal(errors.length,0,errors.join('; ').slice(0,500))
  console.log(id)
 }
}finally{await b.close()}
