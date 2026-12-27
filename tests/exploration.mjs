import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {openSite} from '../render/serve.mjs'

const {url,server}=await openSite()
const browser=await chromium.launch({channel:process.argv[2]||'chrome'})
try{
 const p=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce'})
 p.setDefaultTimeout(4500)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 const click=id=>p.click('#'+id)
 const base=process.argv[3]||url
 const reload=async()=>{
  await p.reload()
  await p.waitForSelector('#study:visible')
  await p.evaluate(()=>document.fonts.ready)
 }
 await p.goto(base)
 await p.selectOption('#chapter','2')
 await click('openModel')
 await p.locator('#graphic [data-id="1"]').click()
 await click('volume')
 await click('ghost')
 await p.locator('#space canvas').press('ArrowLeft')
 await p.locator('#space canvas').press('+')
 const scene=()=>p.locator('#space canvas').evaluate(canvas=>canvas.toDataURL())
 const before=await scene()
 await reload()
 assert.equal(await p.innerText('#hole'),'Отверстие H2')
 assert.equal(await p.getAttribute('#ghost','aria-pressed'),'true')
 // Tiny GPU rounding differences may occur after restoring the orbital transform.
 const changed=await p.evaluate(async original=>{
  const frame=document.querySelector('#space canvas')
  const c=document.createElement('canvas')
  c.width=frame.width;c.height=frame.height
  const ctx=c.getContext('2d')
  const image=new Image()
  image.src=original;await image.decode()
  if(image.width!==c.width||image.height!==c.height)return 1
  const pixels=src=>{
   ctx.clearRect(0,0,c.width,c.height)
   ctx.drawImage(src,0,0)
   return ctx.getImageData(0,0,c.width,c.height).data
  }
  const a=pixels(image),b=pixels(frame)
  let n=0
  for(let i=0;i<a.length;i++)if(Math.abs(a[i]-b[i])>8)n++
  return n/a.length
 },before)
 assert(changed<0.0005,'3D view changed across reload: '+changed)
 await click('resumePath')
 await p.reload()
 await p.waitForSelector('#openModel')
 await click('openModel')
 assert.equal(await p.innerText('#hole'),'Отверстие H2')
 await click('resumePath')
 await click('pick1')
 await click('next')
 await click('openModel')
 assert.equal(await p.getAttribute('#plan','aria-pressed'),'true')
 await click('resumePath')
 await click('prev')
 await click('openModel')
 assert.equal(await p.getAttribute('#volume','aria-pressed'),'true')
 await p.goto(base+'/?ends=-130,114,85,30&depth=3.323&zoom=100')
 await click('shift')
 await reload()
 assert.equal(await p.getAttribute('#shift','aria-pressed'),'true')
 await click('incline')
 assert.equal(await p.inputValue('#n2'),'0,085')
 assert.equal(await p.inputValue('#n4'),'3,323')
 await click('reset')
 await reload()
 assert.equal(await p.inputValue('#n0'),'0,060')
 await p.goto(base+'/?study')
 await p.fill('#n0','0,091')
 await reload()
 assert.equal(await p.inputValue('#n0'),'0,091')
 await p.goto(base)
 await p.waitForSelector('#study:visible')
 assert.equal(await p.innerText('#hole'),'Отверстие H2')
 assert.deepEqual(errors,[])
 console.log('Exploration reload, camera, step isolation, direct links and reset OK')
}finally{await browser.close();server.close()}
