import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:1400,height:890}})
 const errs=[]
 p.on('request',r=>{if(r.url().startsWith('http'))errs.push(r.url())})
 p.on('pageerror',e=>errs.push(e.message))
 await p.goto(pathToFileURL(resolve('build/optics-040/Сравнение.html')).href)
 const n=await p.locator('#pick option').count()
 assert.equal(n,24)
 for(const width of [1400,390]){
  await p.setViewportSize({width,height:890})
  for(let i=0;i<n;i++){
   await p.selectOption('#pick',String(i))
   await p.evaluate(()=>Promise.all([...document.images].map(x=>x.decode())))
   assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth),'overflow '+i)
   if([0,1,3,10,14,19].includes(i))await p.screenshot({path:'build/optics-040/board-'+width+'-'+i+'.jpg'})
  }
 }
 for(const x of ['100','0','50']){
  await p.click('[data-pos="'+x+'"]')
  assert.equal(await p.inputValue('#slider'),x)
 }
 assert.deepEqual(errs,[])
 console.log('Local before/after HTML, 24 pairs desktop/mobile passed.')
}finally{await b.close()}
