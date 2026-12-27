import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
const base=process.argv[2]||'http://127.0.0.1:52349/'
const channel=process.argv[3]||'chrome',width=Number(process.argv[4])||1440
const dst='build/cinema/release-'+channel+'-'+width
await mkdir(dst,{recursive:true})
const browser=await chromium.launch({channel})
try{
 const p=await browser.newPage({viewport:{width,height:width<500?800:900},reducedMotion:'reduce'})
 const errors=[],rows=[]
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(15000)
 await p.goto(base);await p.locator('.lessonRow').first().waitFor()
 const lessons=await p.locator('.lessonRow').evaluateAll(a=>a.map(n=>n.hash.slice(2)))
 assert.equal(lessons.length,18)
 for(const id of lessons.filter(id=>id!=='position')){
  await p.goto(base+'#/'+id+'/explore')
  const holder=p.locator('[data-lesson="'+id+'"] [data-workshop=ready]').first()
  await holder.waitFor()
  const is=(...names)=>names.includes(id)
  const buttons=is('flatness','parallelism')?['[data-pl=full]','[data-pl=part]','[data-pl=contact]']:
   is('runout','total')?['#ro-whole','#ro-contact','#ro-dial']:
   is('straightness','roundness','cylindricity')?['#fo-station','#fo-detail','#fo-contact']:
   is('angularity','perpendicularity','profileLine','profileSurface','symmetry')?['[data-gm=wide]','[data-gm=home]','[data-gm=macro]']:
   ['[data-fu=model]','[data-fu=measure]','[data-fu=feature]']
  if(is('flatness','parallelism'))await p.click('[data-pl=p4]')
  for(const [i,button] of buttons.entries()){
   await p.click(button)
   await p.waitForFunction(selector=>document.querySelector(selector).getAttribute('aria-pressed')==='true',button)
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),id+' overflow')
   await holder.screenshot({path:dst+'/'+id+'-'+i+'.jpg',quality:90})
   rows.push({id,button,view:await p.innerText(button)})
  }
 }
 assert.deepEqual(errors,[]);await writeFile(dst+'/frames.json',JSON.stringify(rows,null,2))
 console.log(rows.length,'frames',dst)
}finally{await browser.close()}
