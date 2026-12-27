import { createServer } from 'vite'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'

// Use an in-memory copy of the lesson data. Keep the pilot and its source unchanged.
const browser = await chromium.launch({channel:'chrome'})
try {
 for (const T of [0.2,0.3]) {
  const site = await createServer({
   server:{host:'127.0.0.1',port:0},
   plugins:[{
    name:'temporary-drawing',
    enforce:'pre',
    transform(code,id){
     if(id.endsWith('/lesson/plate.json')){
      const data=JSON.parse(code)
      data.drawing.T=T
      return JSON.stringify(data)
     }
    }
   }]
  })
  try {
   await site.listen()
   const page=await browser.newPage({viewport:{width:1920,height:1080}})
   await page.goto(site.resolvedUrls.local[0]+'?film')
   await page.waitForFunction(()=>window.seekFrame,null,{timeout:8000})
   await page.evaluate(()=>window.seekFrame(56))
   await page.evaluate(()=>document.fonts.ready)
   assert.equal(await page.innerText('#result'),T===0.2?'Вне зоны':'Внутри зоны')
   assert.match(await page.innerText('#frame'),new RegExp('Ø '+String(T).replace('.',',')))
   if(T===0.3)assert.doesNotMatch(await page.innerText('#description'),/вне допуска/)
   await page.screenshot({path:'checks/tolerance-'+T+'.jpg',quality:90})
   await page.close()
   console.log('T',T,'OK')
  } finally {await site.close()}
 }
} finally {await browser.close()}
