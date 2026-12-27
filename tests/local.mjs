import {chromium} from 'playwright'
import {openSite} from '../render/serve.mjs'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const {url,server}=await openSite()
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:960,height:540},deviceScaleFactor:2,reducedMotion:'reduce',serviceWorkers:'block'})
 const external=[],errors=[],checks=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',route=>{
  const target=new URL(route.request().url())
  if(target.origin===url)return route.continue()
  external.push(target.origin)
  return route.abort()
 })
 await page.goto(url)
 await page.waitForSelector('#fits')
 await page.evaluate(()=>document.fonts.ready)
 await page.locator('#dx40').focus()
 await page.keyboard.press('Tab')
 assert.equal(await page.evaluate(()=>document.activeElement.id),'dx60')
 await page.keyboard.press('Enter')
 assert.equal(await page.getAttribute('#dx60','aria-pressed'),'true')
 await page.locator('#fits').press('Enter')
 await page.waitForSelector('#fitResult svg')
 for(let i=0;i<10;i++){
  await page.selectOption('#chapter',String(i))
  const sizes=await page.evaluate(()=>({width:document.body.scrollWidth,viewport:innerWidth,hiddenButtons:[...document.querySelectorAll('button')].filter(b=>b.offsetWidth>0&&!b.innerText.trim()&&!b.getAttribute('aria-label')&&!b.querySelector('[aria-label]')).length}))
  assert(sizes.width<=sizes.viewport)
  checks.push(sizes)
 }
 assert.deepEqual(external,[])
 assert.deepEqual(errors,[])
 await writeFile('checks/local.json',JSON.stringify({external,errors,checks},null,2))
 console.log('Ten sections, only local requests. Keyboard assembly OK.')
}finally{await browser.close();server.close()}
