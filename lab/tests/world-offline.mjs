import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {join} from 'node:path'
const out=process.argv[4]??'build'
mkdirSync(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
try{
const page=await browser.newPage({viewport:{width:360,height:740},hasTouch:true,isMobile:true})
const external=[],errors=[]
page.on('pageerror',e=>errors.push(String(e)))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
await page.route('**/*',r=>{
 const u=new URL(r.request().url())
 if(u.protocol.startsWith('http')&&u.hostname!=='127.0.0.1'){external.push(u.href);return r.abort()}
 return r.continue()
})
await page.goto(process.argv[2]+'?lang=en#/tide/orbit/passage/day')
await page.waitForSelector('#harbor-live[data-ready=true]',{timeout:90000})
for(const width of [320,360,390,768]){
 await page.setViewportSize({width,height:740})
 await page.waitForTimeout(250)
 const state=await page.evaluate(()=>[innerWidth,document.documentElement.scrollWidth,document.querySelector('#visitor-places').value,document.querySelector('#harbor-live').innerText])
 console.log(state)
 assert.equal(state[0],width);assert.equal(state[0],state[1]);assert.equal(state[2],'walk:passage')
 assert.doesNotMatch(await page.locator('.tide').innerText(),/[а-яё]/i)
 if(width===320)await page.screenshot({path:join(out,'phone-fixed.jpg'),type:'jpeg',fullPage:true})
}
if(await page.locator('#visitor-places option[value="walk:strand"]').count()){
 await page.setViewportSize({width:320,height:740})
 const {reviewStrand}=await import('../../scripts/world-strand-check.mjs')
 const report=await reviewStrand(page,out,{mobile:true,reload:true})
 assert.equal(await page.locator('#visitor-place').innerText(),'Shore path')
 assert.doesNotMatch(await page.locator('.tide').innerText(),/[а-яё]/i)
 console.log('offline strand',report.metres,report.turned)
}
await page.goto(pathToFileURL(process.argv[3]??'release/0.10.0/Фотосверка.html').href)
await page.waitForFunction(()=>[...document.querySelectorAll('figure img')].every(i=>i.complete&&i.naturalWidth>0))
await page.locator('figure:visible a').first().click()
await page.locator('dialog[open] img').first().waitFor()
if(await page.locator('dialog #slide').count()){
 assert.equal(await page.locator('figure').count(),157)
 await page.waitForFunction(()=>[...document.querySelectorAll('dialog img')].every(i=>i.complete&&i.naturalWidth))
 await page.locator('#slide').fill('27')
 const image=page.locator('#now')
 const line=await image.evaluate(i=>i.style.clipPath)
 assert(line.includes('inset('))
 const rect=await image.boundingBox()
 await page.touchscreen.tap(rect.x+rect.width*.67,rect.y+rect.height*.5)
 assert.notEqual(await image.evaluate(i=>i.style.clipPath),line)
 assert(Number(await page.locator('#slide').inputValue())>50)
 await page.click('#photo')
 await page.waitForFunction(()=>document.querySelector('#old').naturalWidth>0&&document.querySelector('#now').hidden)
 await page.click('#exit')
 await page.getByRole('button',{name:'Вблизи'}).click()
 assert.equal(await page.locator('figure:visible').count(),67)
 await page.locator('figure:visible a').first().click()
 await page.click('#next')
 await page.waitForFunction(()=>document.querySelector('#now').naturalWidth>0)
 assert.equal(await page.locator('#photo').isVisible(),false)
}
console.log('gallery',await page.locator('figure').count(),'external',external,'errors',errors)
assert.deepEqual(errors,[]);assert.deepEqual(external,[])
}finally{await browser.close()}
