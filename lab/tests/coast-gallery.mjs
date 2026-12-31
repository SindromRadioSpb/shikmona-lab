import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
const path=resolve(process.argv[2]||'release/living-2027-01-01','Сравнение.html')
const dir='build/live-comparison'
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
const errors=[]
try{
 for(const [width,height] of [[1440,960],[390,844],[320,740]]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:width<700,isMobile:width<700,reducedMotion:'reduce'})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  await page.goto(pathToFileURL(path).href)
  const range=page.locator('#reveal'),thumbs=page.locator('#film button')
  assert.equal(await thumbs.count(),13)
  await page.evaluate(()=>Promise.all([...document.images].map(el=>el.decode())))
  const region=await range.boundingBox()
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
  await page.screenshot({path:dir+'/gallery-'+width+'.jpg',quality:88,fullPage:true})
  if(width>700){
   await range.focus()
   await page.keyboard.press('End')
   assert.equal(await range.inputValue(),'100')
   await page.keyboard.press('Home')
   assert.equal(await range.inputValue(),'0')
  }else{
   await page.touchscreen.tap(region.x+region.width*.81,region.y+region.height*.45)
   assert(Number(await range.inputValue())>76)
  }
  await range.fill('45')
  const show=async()=>{
   const result=await page.evaluate(async()=>{
    const images=Array.from(document.querySelectorAll('.viewport img'))
    await Promise.all(images.map(im=>im.decode()))
    return images.every(im=>im.naturalWidth===1440&&im.naturalHeight===720)&&images[0].src!==images[1].src
   })
   assert(result)
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
  }
  for(let i=0;i<13;i++){
   await thumbs.nth(i).click()
   await page.click('#day');await show()
   await page.click('#sun');await show()
  }
  await page.click('#forward')
  assert.equal(await page.locator('#where').innerText(),'01 / 13')
  const link=await page.locator('header a').getAttribute('href')
  assert.equal(link,'Shikmona.mp4')
  await page.close()
  console.log(width,'gallery OK')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
