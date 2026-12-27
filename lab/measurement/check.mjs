// Integrated, black-box browser acceptance. Run after locale dictionaries are merged:
// node lab/measurement/check.mjs https://.../ /path/to/chrome
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const base=process.argv[2]||'http://127.0.0.1:52345/'
const executablePath=process.argv[3]
const browser=await chromium.launch({headless:true,...(executablePath?{executablePath}:{}),args:['--disable-gpu']})
const vectors={
 measureUnits:[
  {choice:'right',n:1,answer:['24.980','25.020','-14'],decision:'accept'},
  {choice:'right',n:1,answer:['17.985','18.035','36'],decision:'reject'},
  {choice:'right',n:1,answer:['17.985','18.035','35'],decision:'accept'}
 ],
 readInstrument:[
  {choice:'mic25',n:2,answer:['12','37','12.37']},
  {choice:'mic50',n:2,answer:['7.5','13','32.63']}
 ],
 repeatMeasure:[
  {choice:'right',n:6,answer:['10.022','8','4','10.018']},
  {choice:'right',n:6,answer:['24.995','5','-3','24.998']}
 ],
 conformity:[
  {choice:'right',n:1,answer:['10.070','10.110'],decision:'review'},
  {choice:'right',n:1,answer:['10.085','10.095'],decision:'accept'},
  {choice:'right',n:1,answer:['10.110','10.130'],decision:'reject'},
  {choice:'right',n:1,answer:['9.880','9.900'],decision:'review'},
  {choice:'right',n:1,answer:['10.090','10.100'],decision:'accept'}
 ]
}
const results=[]
try{
 for(const lang of ['ru','en','he']) for(const [id,items] of Object.entries(vectors)){
  const context=await browser.newContext({viewport:{width:320,height:900}})
  const page=await context.newPage()
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  await page.goto(base+'?lang='+lang+'#/'+id)
  await page.locator('.ms-heading').waitFor()
  const initialWidth=await page.evaluate(()=>Math.max(document.documentElement.scrollWidth,document.body.scrollWidth))
  assert(initialWidth<=320,`Fresh 320px overflow: ${lang} ${id}: ${initialWidth}px`)
  await page.setViewportSize({width:lang==='ru'?1366:lang==='he'?320:390,height:900})
  const localeHeading=await page.locator('.ms-heading h1').innerText()
  assert.equal(await page.locator('html').getAttribute('dir'),lang==='he'?'rtl':'ltr')
  if(lang!=='ru')assert(!/[а-яё]/i.test(localeHeading),'Untranslated foundation heading')
  for(let i=0;i<items.length;i++){
   const x=items[i]
   // A bad plan is rejected without advancing.
   if(i===0){
    await page.locator('[data-ms=plan][data-value="'+(id==='readInstrument'?'ruler':'wrong')+'"]').click()
    assert.equal(await page.locator('.ms-feedback.ms-error').count(),1)
   }
   await page.locator('[data-ms=plan][data-value="'+x.choice+'"]').click()
   for(let j=0;j<x.n;j++)await page.locator('[data-ms=measure]').click()
   await page.locator('form.ms-form').waitFor()
   if(id==='readInstrument')assert.equal(await page.locator('.ms-mic-scales svg').count(),2)
   if(i===0){
    // Wrong number must not yield a completed case.
    for(let j=0;j<x.answer.length;j++)await page.locator('[name=n'+j+']').fill('0')
    if(x.decision)await page.locator('[name=decision]').selectOption(x.decision)
    await page.locator('form.ms-form [type=submit]').click()
    assert(await page.locator('[aria-invalid=true]').count()>0)
   }
   for(let j=0;j<x.answer.length;j++)await page.locator('[name=n'+j+']').fill(lang==='ru'?x.answer[j].replace('.',','):x.answer[j])
   if(x.decision)await page.locator('[name=decision]').selectOption(x.decision)
   await page.locator('form.ms-form [type=submit]').click()
   await page.locator('.ms-result').waitFor()
   assert.equal(await page.locator('form.ms-form').count(),0)
   if(i===0){
    await page.reload()
    await page.locator('.ms-result').waitFor()
   }
   if(i!==items.length-1)await page.locator('[data-ms=next]').click()
  }
  // All cases complete; preserve state across one more reload.
  await page.locator('[data-ms=restart]').waitFor()
  await page.reload();await page.locator('[data-ms=restart]').waitFor()
  const overflow=await page.evaluate(()=>Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)>window.innerWidth+2)
  assert.equal(overflow,false,'Horizontal overflow within measurement module')
  assert.deepEqual(errors,[])
  results.push({lang,id,localeHeading,cases:items.length,passed:true})
  await context.close()
 }
 console.log(JSON.stringify({passed:results.length,results},null,2))
}finally{await browser.close()}
