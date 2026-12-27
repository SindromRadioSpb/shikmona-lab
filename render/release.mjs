import {openSite} from './serve.mjs'
import {chromium} from 'playwright'
import {mkdir,readFile,writeFile,link,stat,statfs,unlink,cp,rename} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
const browser=await chromium.launch({channel:'chrome'})
const digest=createHash('sha256').update(await readFile('build/site/index.html')).update(browser.version()).update(await readFile(import.meta.filename)).digest('hex').slice(0,12)
const path='build/director/'+digest
await mkdir(path,{recursive:true})
await cp('build/site',path+'/site',{recursive:true,force:false})
const {url,server}=await openSite(0,path+'/site')
const fps=30
const image=i=>path+'/'+String(i).padStart(6,'0')+'.png'
const valid=async i=>{
 const f=await readFile(image(i)).catch(()=>null)
 return f&&f.length>30000&&f.readUInt32BE(16)===3840&&f.readUInt32BE(20)===2160&&f.toString('ascii',f.length-8,f.length-4)==='IEND'
}
const stamp=n=>new Date(n*1000).toISOString().slice(11,23)
const pages=[]
let box,count,info
try{
 for(let i=0;i<3;i++){
  const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:2})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.goto(url+'/?show=0&record')
  await page.waitForFunction(()=>window.showFrame)
  await page.evaluate(async()=>{window.showFrame(38);await document.fonts.ready})
  pages.push({page,errors,cdp:await page.context().newCDPSession(page)})
 }
 const p=pages[0].page
 info=await p.evaluate(()=>({cues:window.filmData,duration:window.duration}))
 count=info.duration*fps
 await p.evaluate(()=>window.showFrame(55))
 box=await p.locator('#visual').boundingBox()
 await writeFile(path+'/timeline.json',JSON.stringify({...info,box},null,2))
 await writeFile('build/position-ru.vtt','WEBVTT\n\n'+info.cues.map((c,i)=>stamp(c.time)+' --> '+stamp(info.cues[i+1]?.time??info.duration)+'\n'+c.line+'\n').join('\n'))
 const disk=await statfs('build')
 if(disk.bavail*disk.bsize<32e9)throw Error('32 GB of free workspace required')
 // Identical held frames are hard-linked. Moving intervals and dissolves are sampled at 30 fps.
 const fixed=[[6,7.9],[9.5,11.7],[19.3,23.7],[32.3,35.99],[36,39.7],[40.3,42.99],[43,45.7],[46.3,47],[57.3,58.55],[63,65.7],[72,73.99],[77,77.99],[79.1,81.7],[82.3,86.7],[87.3,90.7],[91.3,95.7],[96.3,96.7],[99.1,99.99],[103.3,104.7],[105.3,109.7],[110.3,114.7],[115.3,119.7],[120.3,125]]
 function source(i){
  const r=fixed.find(([a,b])=>i>=Math.round(a*fps)&&i<b*fps)
  return r?Math.round(r[0]*fps):i
 }
 const queue=Array.from({length:count},(_,i)=>i).filter(i=>source(i)===i)
 console.log(path,queue.length,'unique frames')
 let done=0
 async function worker({page,cdp,errors}){
  while(queue.length){
   const i=queue.shift()
   if(await valid(i))continue
   await page.evaluate(t=>window.showFrame(t),i/fps)
   if(errors.length)throw Error(errors.join(' '))
   const {data}=await cdp.send('Page.captureScreenshot',{format:'png',optimizeForSpeed:true,clip:{x:0,y:0,width:1920,height:1080,scale:2},captureBeyondViewport:true})
   const b=Buffer.from(data,'base64')
   if(b.readUInt32BE(16)!==3840||b.readUInt32BE(20)!==2160)throw Error('Wrong resolution')
   await writeFile(image(i),b)
   if(++done%120===0)console.log(done)
  }
 }
 await Promise.all(pages.map(worker))
 for(let i=0;i<count;i++){
  if(i===source(i))continue
  if(await stat(image(i)).catch(()=>null))await unlink(image(i))
  await link(image(source(i)),image(i))
 }
}finally{await browser.close();server.close()}
const [x,y,w,h]=[box.x,box.y,box.width,box.height].map(n=>Math.round(n)*2)
const f='[1:v]scale='+w+':'+h+':force_original_aspect_ratio=increase,crop='+w+':'+h+',setsar=1,setpts=PTS+55/TB[shot];[0:v][shot]overlay='+x+':'+y+':eof_action=pass:enable=between(t\\,55\\,56.999)'
execFileSync('ffmpeg',['-v','error','-xerror','-y','-framerate','30','-i',path+'/%06d.png','-framerate','30','-i','build/bench/motion-%03d.png','-filter_complex',f,'-frames:v',String(count),'-c:v','libx264','-threads','8','-preset','veryfast','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart','build/position-next.mp4'],{stdio:'inherit'})
await rename('build/position-next.mp4','build/position-4k.mp4')
console.log('Done',count)
