// Run against the integrated candidate, not production:
// node lab/assessment/browser.mjs http://127.0.0.1:52345/ chrome ru
import { chromium } from 'playwright'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const base=process.argv[2]??'http://127.0.0.1:52345/'
const channel=process.argv[3]??'chrome'
const lang=process.argv[4]??'ru'
const lessons=JSON.parse(await readFile(new URL('./content.json',import.meta.url),'utf8'))
const expected={
 checkpoint1:[[[80,'pass'],[105,'fail']],[[1,'fail'],[0,'pass']],[[45,'pass'],[50,'pass']]],
 checkpoint2:[[[40,'pass'],[65,'fail']],[[70,'fail'],[95,'fail']],[[40,'pass'],[70,'fail']]],
 checkpoint3:[[[60,'pass'],[70,'fail']],[[80,'pass'],[80,'pass']],[[100,'fail'],[80,'pass']]],
 checkpoint4:[[[50,'pass'],[60,'fail']],[[70,'fail'],[60,'pass']],[[100,'pass'],[200,'fail']]],
 checkpoint5:[[[70,'pass'],[50,'pass']],[[160,'fail'],[100,'pass']],[[80,'pass'],[100,'fail']]],
 checkpoint6:[[[100,'pass'],[200,'fail']],[[10040,'pass'],[9990,'fail']],[[900,'pass'],[1030,'fail']]],
 capstone:[[[0,'pass'],[0,'pass']],[[10050,'pass'],[10090,'review']],[[100,'pass'],[100,'review']],[[10040,'pass'],[10030,'pass']],[[925,'pass'],[1000,'pass']]]
}
const browser=await chromium.launch({channel,headless:true,args:['--disable-gpu']})
let checked=0
try{
 const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'})
 const page=await context.newPage()
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 for(const [id,lesson] of Object.entries(lessons)){
  await page.goto(base+'?lang='+lang+'#/'+id)
  await page.locator('.as-root').waitFor()
  assert.equal(await page.locator('html').getAttribute('dir'),lang==='he'?'rtl':'ltr')
  await page.setViewportSize({width:320,height:700})
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),id+' overflow')
  await page.setViewportSize({width:390,height:844})
  for(let variant=0;variant<2;variant++){
   for(const [i,step] of lesson.steps.entries()){
    const at=page.locator('.as-root')
    const read=at.locator('[data-as^="read-"]')
    assert.equal(await at.locator('#as-answer').count(),0)
    assert.equal(await read.count(),step.labels.length)
    if(i===0&&variant===0){
     await at.locator('[data-as="method-false"]').click()
     assert.equal(await at.locator('.as-feedback').getAttribute('data-status'),'retry')
     assert.equal(await read.first().isDisabled(),true)
    }
    await at.locator('[data-as="method-true"]').click()
    for(let j=0;j<step.labels.length;j++)await read.nth(j).click()
    await at.locator('#as-answer').waitFor()
    const [value,decision]=expected[id][i][variant]
    const answer=String(step.units==='mm'?value/1000:value)
    if(i===0&&variant===0){
     await at.locator('#as-answer').fill('123456')
     await at.locator('input[name=decision][value='+decision+']').check()
     await at.locator('.as-calc button[type=submit]').click()
     assert.equal(await at.locator('.as-feedback').getAttribute('data-status'),'retry')
     await at.locator('[data-as=hint]').click()
     await at.locator('.as-reveal').waitFor()
     await page.reload()
     await at.locator('#as-answer').waitFor()
     assert.equal(await at.locator('#as-answer').inputValue(),'123456')
     await at.locator('.as-reveal').waitFor()
    }
    await at.locator('#as-answer').fill(lang==='ru'?answer.replace('.',','):answer)
    await at.locator('input[name=decision][value='+decision+']').check()
    await at.locator('.as-calc button[type=submit]').click()
    assert.equal(await at.locator('.as-decision').getAttribute('data-outcome'),decision,id+' '+i+' '+variant)
    await at.locator('[data-as=next]').click()
    checked++
   }
   const outcomes=expected[id].map(x=>x[variant][1])
   const decision=outcomes.includes('fail')?'fail':outcomes.includes('review')?'review':'pass'
   await page.locator('input[name=overall][value='+decision+']').check()
   await page.locator('.as-final button[type=submit]').click()
   assert.equal(await page.locator('.as-success').getAttribute('data-outcome'),decision)
   await page.reload()
   await page.locator('.as-success').waitFor()
   assert.equal(await page.locator('.as-success').getAttribute('data-outcome'),decision)
   if(variant===0)await page.locator('[data-as=new]').click()
  }
 }
 assert.deepEqual(errors,[])
 console.log('Passed',lang,checked,'measurement stages, 14 final decisions')
}finally{await browser.close()}
