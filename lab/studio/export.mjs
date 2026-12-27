import {chromium} from 'playwright'
import {mkdir,readFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const base=process.argv[2]||'http://127.0.0.1:52345/'
const dir=process.argv[3]||'build/optics-040/gallery'
const makeThumbs=process.argv.includes('--thumbs')
await mkdir(dir,{recursive:true})
if(makeThumbs)await mkdir('lab/studio/thumbs',{recursive:true})
const b=await chromium.launch({channel:process.argv.includes('--edge')?'msedge':'chrome'})
const errors=[]
const page=await b.newPage({viewport:{width:1600,height:900},deviceScaleFactor:1.6,reducedMotion:'reduce'})
page.setDefaultTimeout(18000)
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
page.on('request',r=>{if(r.url().startsWith('http')&&!r.url().startsWith(base))errors.push(r.url())})
try{
 await page.goto(base+'#/studio')
 const list=page.locator('[data-photo]')
 await list.first().waitFor()
 const count=await list.count()
 assert.equal(count,10)
 for(let i=0;i<count;i++){
  if(i>0)await list.nth(i).click()
  await page.waitForSelector('#photo-png:enabled')
  const key=await page.getAttribute('#photo-image','data-ready')
  assert.equal(await page.locator('canvas').count(),1)
  await page.click('#photo-quiet')
  await page.waitForFunction(()=>document.querySelector('#photo-image canvas')?.clientHeight===window.innerHeight)
  await page.waitForTimeout(420)
  await page.evaluate(()=>document.getElementById('photo-reset').click())
  await page.waitForTimeout(110)
  const [download]=await Promise.all([page.waitForEvent('download'),page.evaluate(()=>document.getElementById('photo-png').click())])
  const file=resolve(dir,key+'.png')
  await download.saveAs(file)
  const data=await readFile(file)
  console.log(key,data.readUInt32BE(16),data.readUInt32BE(20),data.length)
  assert(data.length>37000,key+' empty image')
  if(makeThumbs)execFileSync('ffmpeg',['-v','error','-y','-i',file,'-vf','scale=360:-2','-q:v','2','lab/studio/thumbs/'+key+'.jpg'],{windowsHide:true})
  await page.keyboard.press('Escape')
  const plans=page.locator('[data-shot]')
  for(let j=1;j<await plans.count();j++){
   await plans.nth(j).click()
   assert.equal(await plans.nth(j).getAttribute('aria-pressed'),'true')
  }
  assert.deepEqual(errors,[])
 }
 assert.equal(await page.innerText('#lab-count'),'0/18')
 await page.click('#photo-lesson')
 await page.waitForSelector('#lab-explore[aria-pressed=true]')
 assert.deepEqual(errors,[])
} catch(e){await page.screenshot({path:resolve(dir,'problem.jpg')});console.log(errors.slice(0,4));throw e}
finally{await b.close()}
