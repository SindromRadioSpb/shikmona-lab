import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {openSite} from '../render/serve.mjs'
const {url,server}=await openSite()
const browser=await chromium.launch({channel:process.argv[2]||'chrome'})
try {
 const page=await browser.newPage({viewport:{width:1680,height:949}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 const path='/?ends=-130,114,85,30&depth=3.323&zoom=100'
 await page.goto((process.argv[3]||url)+path)
 await page.waitForSelector('#cutStatus')
 await page.evaluate(()=>document.fonts.ready)
 const capture=async(name)=>page.screenshot({path:'checks/'+name+'.jpg',quality:93,fullPage:true})
 async function checkPixels(requireRed=true){
  const svg=page.locator('#plot svg')
  const png=await svg.screenshot()
  const counts=await svg.evaluate(async (node,base64)=>{
   const img=new Image()
   img.src='data:image/png;base64,'+base64
   await img.decode()
   const canvas=document.createElement('canvas')
   const w=canvas.width=img.width,h=canvas.height=img.height
   const ctx=canvas.getContext('2d')
   ctx.drawImage(img,0,0)
   const bytes=ctx.getImageData(0,0,w,h).data
   const circle=node.querySelector('circle')
   const bounds=circle.getBoundingClientRect()
   const rect=node.getBoundingClientRect()
   const x0=bounds.left+bounds.width/2-rect.left,y0=bounds.top+bounds.height/2-rect.top
   let inside=0,outside=0
   for(let i=0;i<w*h;i++){
    const [red,green,blue]=bytes.subarray(i*4,i*4+3)
    if(red>120&&red>green*1.45&&blue>green*1.2&&blue<red*.78){
     if(Math.hypot(i%w+.5-x0,Math.floor(i/w)+.5-y0)<bounds.width/2-1)inside++
     else outside++
    }
   }
   return {inside,outside}
  },png.toString('base64'))
  console.log('Red pixels',counts)
  assert.equal(counts.inside,0)
  if(requireRed)assert(counts.outside>0)
 }
 await checkPixels()
 await capture('section')
 for(const [width,height] of [[1680,949],[1366,768],[390,844]]){
  await page.setViewportSize({width,height})
  await capture('section'+width)
  const measurements=await page.evaluate(()=>['body','aside','#formula','#controls'].map(sel=>{
   const n=document.querySelector(sel)
   return [sel,n.scrollWidth-n.clientWidth,n.scrollHeight-n.clientHeight]
  }))
  console.log(width,measurements)
  assert(measurements.every(m=>m[1]<=1))
 }
 await page.setViewportSize({width:1680,height:949})
 const check=async(text)=>assert((await page.innerText('#cutStatus')).includes(text))
 await check('0,1779')
 assert.match(await page.innerText('#value'),/0,3458/)
 assert.equal(await page.innerText('#result'),'Вне зоны')
 assert.equal(await page.locator('#graphic rect.outside').count(),1)
 assert.equal(await page.locator('#graphic path.projection.excess').count(),2)
 assert.equal(await page.locator('#linked,#diameterControl,#n5,#r5').count(),0)
 const verifyProjections=async()=>{
  const svg=page.locator('#graphic svg')
  const bytes=await svg.screenshot()
  const counts=await svg.evaluate(async(node,png)=>{
   const pic=new Image()
   pic.src='data:image/png;base64,'+png
   await pic.decode()
   const canvas=document.createElement('canvas')
   canvas.width=pic.width;canvas.height=pic.height
   const ctx=canvas.getContext('2d')
   ctx.drawImage(pic,0,0)
   const origin=node.getBoundingClientRect()
   return [...node.querySelectorAll(':scope > rect[stroke="#008466"]')].map(strip=>{
    const box=strip.getBoundingClientRect()
    const left=box.left-origin.left,right=box.right-origin.left,top=box.top-origin.top
    const half=box.height*128/235,mid=(left+right)/2
    let inside=0,outside=0
    const pixels=ctx.getImageData(0,0,pic.width,pic.height).data
    for(let y=Math.floor(top);y<=top+box.height;y++)for(let x=Math.floor(mid-half);x<mid+half;x++){
     const i=(y*pic.width+x)*4
     if(pixels[i]>130&&pixels[i+1]<90&&pixels[i+2]<105){
      if(x>left+1&&x<right-1)inside++;else outside++
     }
    }
    return {inside,outside}
   })
  },bytes.toString('base64'))
  console.log('Projection red pixels',counts)
  assert.equal(counts.length,2)
  assert(counts.every(c=>c.inside===0&&c.outside>0))
 }
 await verifyProjections()
 assert.equal(await page.locator('.substitution .sqrt').count(),1)
 assert.match(await page.innerText('#entryE'),/0,3458/)
 assert.match(await page.innerText('#exitE'),/0,1803/)
 assert.equal(await page.locator('#plot path[stroke="#bd203e"]:not([clip-path])').count(),0)
 for(const [z,value] of [[0,'0,3458'],[8,'0,1803'],['custom','0,1779']]){
  await page.click('[data-z="'+z+'"]')
  await check(value)
 }
 await page.click('[data-z="0"]')
 await checkPixels()
 await page.click('[data-z="custom"]')
 await check('0,1779')
 await page.click('#shift')
 assert(await page.isHidden('#n2'))
 assert(await page.isHidden('#depthBar'))
 assert.equal(await page.locator('#controls input[type=range]:visible').count(),2)
 assert.equal(await page.inputValue('#n2'),'-0,130')
 await page.click('#incline')
 assert.equal(await page.inputValue('#n2'),'0,085')
 await page.selectOption('#example','3')
 assert.equal(await page.getAttribute('#shift','aria-pressed'),'true')
 assert.equal(await page.locator('.projection.excess').count(),0)
 assert.equal(await page.locator('#graphic rect.outside').count(),1)
 await capture('section-shift')
 await page.selectOption('#example','5')
 assert.equal(await page.getAttribute('#incline','aria-pressed'),'true')
 assert.equal(await page.locator('.projection.excess').count(),1)
 await page.goto((process.argv[3]||url)+path)
 await page.waitForSelector('#cutStatus')
 for(const [i,val] of [[2,'0,085'],[3,'0,030'],[4,'3.323']]){
  await page.fill('#n'+i,val)
  await page.press('#n'+i,'Enter')
 }
 await check('0,1779')
 await page.goto((process.argv[3]||url)+'/?ends=-100,100,100,100&depth=4')
 await page.waitForSelector('#cutStatus')
 await check('0,2000')
 await checkPixels()
 await page.goto((process.argv[3]||url)+'/?ends=-130,114,85,30&depth=8&zoom=100')
 await page.waitForSelector('#cutStatus')
 await check('0,1803')
 await capture('section-exit')
 await checkPixels()
 await page.click('#plan')
 assert.equal(await page.locator('.base-tip').count(),3)
 assert.deepEqual(await page.locator('.tolerance text').allTextContents(),['Ø0,2','A','B','C'])
 await page.selectOption('#example','3')
 await capture('drawing')
 for(const line of ['40,080 − 40 = 0,080','0,11314','0,2263'])assert((await page.innerText('#formula')).includes(line))
 assert.deepEqual(errors,[])
 console.log('OK')
} finally {await browser.close();server.close()}
