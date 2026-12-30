import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
// Use an already built version. No DOM or artwork is composited over the model.
const dir='lab/tide/harbor/preview'
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'})
 page.on('pageerror',e=>{throw e})
 await page.goto(process.argv[2]+'?lang=ru#/tide/orbit/passage/day')
 await page.waitForSelector('#harbor-live[data-ready=true]',{timeout:120000})
 await page.addStyleTag({content:'.tide-view,#visitor-pad,#visitor-actions,#visitor-hint,.harbor-zoom,#harbor-poster{visibility:hidden!important}.harbor-stage{border-radius:0!important}'})
 const canvas=page.locator('#harbor-live canvas').first()
 const places=await page.locator('#visitor-places option').evaluateAll(options=>options.map(o=>o.value))
 for(const light of ['day','rain']){
  if(light==='rain')await page.click('#harbor-day')
  for(const key of places){
   await page.selectOption('#visitor-places',key)
   await page.waitForTimeout(250)
   const png=await canvas.screenshot()
   const webp=await page.evaluate(async data=>{
    const image=new Image();image.src='data:image/png;base64,'+data;await image.decode()
    const c=document.createElement('canvas');c.width=936;c.height=468
    const ctx=c.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(image,0,0,c.width,c.height)
    return c.toDataURL('image/webp',.76).split(',')[1]
   },png.toString('base64'))
   const name=light+'-'+key.replace(':','-')
   writeFileSync(dir+'/'+name+'.webp',Buffer.from(webp,'base64'))
   console.log(name,webp.length)
  }
 }
}finally{await browser.close()}
