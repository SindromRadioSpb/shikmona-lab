// Offline inspection only. Render the actual released WebGL canvas at fixed
// time steps, with keyboard and pointer input. Do not use this for FPS claims.
import {chromium} from 'playwright'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const base=process.argv[2]
const dir='release/0.9.4/rc3'
mkdirSync(dir,{recursive:true})
const movie=spawn('ffmpeg',['-nostdin','-loglevel','error','-y','-framerate','30','-f','image2pipe','-c:v','mjpeg','-i','pipe:0','-an','-c:v','libx264','-preset','veryfast','-crf','16','-pix_fmt','yuv420p','-metadata','comment=Saloon, Estate and Hatchback adapted for Shikmona from Edinburgh Through the Lens (w1379, https://github.com/w1379/Edinburgh-Through-the-Lens, CC BY 4.0 https://creativecommons.org/licenses/by/4.0/).','-movflags','+faststart',dir+(process.argv.includes('--proof')?'/test.mp4':'/walkthrough.mp4')],{windowsHide:true,stdio:['pipe','ignore','inherit']})
const done=once(movie,'exit')
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 const errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.addInitScript(()=>{
  const request=requestAnimationFrame.bind(window)
  let stopped=false,queue=[],clock=0
  window.requestAnimationFrame=fn=>stopped?queue.push(fn):request(t=>{if(stopped)queue.push(fn);else fn(t)})
  window.halt=()=>{stopped=true;clock=performance.now()}
  window.frame=()=>{
   const now=queue;queue=[];clock+=1000/60
   for(const f of now)f(clock)
  }
 })
 await page.goto(base+'?lang=ru#/tide/orbit/facade/walk')
 await page.waitForSelector('#harbor-live[data-ready=true]',{timeout:100000})
 const canvas=page.locator('#harbor-live canvas').first()
 await canvas.scrollIntoViewIfNeeded();await canvas.focus()
 await page.waitForTimeout(1000)
 await page.evaluate(()=>window.halt())
 await page.waitForTimeout(300)
 const rect=await canvas.boundingBox(),sx=rect.x+rect.width*.5,sy=rect.y+rect.height*.5
 async function shoot(place,count,forward,pan,lift,day=false){
  if(process.argv.includes('--proof'))count=6
  await page.evaluate(([place,day])=>{
   const choice=document.querySelector('#visitor-places')
   choice.value=place
   choice.dispatchEvent(new Event('change'))
   if((document.querySelector('#harbor-day').getAttribute('aria-pressed')==='true')!==day)
    document.querySelector('#harbor-day').click()
   document.querySelector('#harbor-live canvas').focus()
  },[place,day])
  await page.mouse.move(sx,sy);await page.mouse.down()
  if(forward)await page.keyboard.down('w')
  for(let i=0;i<count;i++){
   if(i===forward)await page.keyboard.up('w')
   const f=i/count,phase=f*f*(3-2*f)
   if(i&&pan)await page.mouse.move(sx+phase*pan,sy+phase*lift)
   const jpeg=await page.evaluate(()=>{
    window.frame();window.frame()
    const c=document.querySelector('#harbor-live canvas')
    return c.toDataURL('image/jpeg',.945).split(',')[1]
   })
   const data=Buffer.from(jpeg,'base64')
   if(data.length<12000)throw Error('No frame at '+place+' '+i)
   if(!movie.stdin.write(data))await once(movie.stdin,'drain')
  }
  await page.keyboard.up('w');await page.mouse.up()
  console.log(place,await canvas.evaluate(c=>[c.width,c.height,c.closest('#harbor-live').dataset.visitorPosition]))
 }
 await shoot('walk:facade',330,304,0,0)
 await shoot('walk:lane',138,123,-29,18,true)
 await shoot('walk:passage',138,117,-158,-18,true)
 await shoot('observe:piers',105,0,82,-18)
 assert.deepEqual(errors,[])
}finally{
 movie.stdin.end()
 await browser.close()
 assert.equal((await done)[0],0)
}
