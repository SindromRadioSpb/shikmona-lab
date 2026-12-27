// Run against a production build served by lab/server.mjs.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'

const browser=await chromium.launch({channel:process.argv[2]||'chrome'})
const base=process.argv[3]||'http://127.0.0.1:52345/'
const page=await browser.newPage({reducedMotion:'reduce'})
const errors=[]
page.on('pageerror',error=>errors.push(error.message))
page.setDefaultTimeout(45000)

async function checkText(locator){
 const text=await locator.innerText()
 assert.doesNotMatch(text.replace('Русский',''),/[а-яё]/i,page.url())
 assert(text.trim().length>30,page.url())
}

try{
 await page.goto(base)
 for(const lang of ['he','en']){
  await page.selectOption('#lab-language',lang)
  await page.waitForSelector('html[lang="'+lang+'"] .lessonRow')
  assert.equal(await page.getAttribute('html','dir'),lang==='he'?'rtl':'ltr')
  await checkText(page.locator('body'))
  const ids=await page.locator('#lab-select option').evaluateAll(nodes=>nodes.map(n=>n.value))
  assert.equal(ids.length,22)
  for(const id of ids){
   await page.goto(base+'?lang='+lang+'#/'+id+(ids.indexOf(id)>=4?'/study':''))
   const lesson=page.locator('[data-lesson="'+id+'"]')
   await lesson.waitFor({state:'attached'})
   if(id==='position'){
    const frame=page.frameLocator('.position-frame')
    await frame.locator('.mathLine').first().waitFor()
    assert.equal(await frame.locator('html').getAttribute('lang'),lang)
    assert.equal(await frame.locator('.mathLine').first().evaluate(el=>getComputedStyle(el).direction),'ltr')
    await checkText(frame.locator('body'))
   }else{
    await lesson.locator('button').first().waitFor({state:'attached'})
    await checkText(lesson)
   }
  }
  await page.click('#lab-home')
  await page.setViewportSize({width:1280,height:844})
  await page.waitForSelector('.lessonRow')
  for(const width of [320,390,768,1280]){
   await page.setViewportSize({width,height:844})
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   assert(await page.evaluate(()=>document.getElementById('lab-results').getBoundingClientRect().bottom<=document.querySelector('header').getBoundingClientRect().bottom+1))
  }
 }
 await page.click('.lab-direct[href="#/intro/study"]')
 await page.click('[data-fu="plan1"]')
 await page.click('[data-fu="do0"]')
 await page.selectOption('#lab-language','ru')
 await page.waitForSelector('html[lang=ru] [data-lesson=intro] .fu')
 assert.equal(await page.getAttribute('html','dir'),'ltr')
 assert.equal(new URL(page.url()).hash,'#/intro/study')
 assert.deepEqual(errors,[])
 console.log('Language switching and both translated catalogues passed')
}finally{
 await browser.close()
}
