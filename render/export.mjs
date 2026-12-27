import {chromium} from 'playwright'
import {openSite} from './serve.mjs'
import {mkdir,writeFile,readFile,readdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
const {url,server}=await openSite()
const browser=await chromium.launch({channel:'chrome'})
try{
const hash=createHash('sha256').update(await readFile('build/site/index.html')).update(browser.version()).digest('hex').slice(0,12)
const path='build/frames/'+hash
await mkdir(path,{recursive:true})
const preview=process.argv.includes('--preview')
const queue=preview?[15,455,736,1240,1690,2175]:Array.from({length:2250},(_,i)=>i)
console.log(path)
let done=0
async function worker(){
 const page=await browser.newPage({viewport:{width:1920,height:1080}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.goto(url+'/?film')
 await page.waitForFunction(()=>window.seekFrame)
 await page.evaluate(()=>document.fonts.ready)
 const cdp=await page.context().newCDPSession(page)
 while(queue.length){
 const i=queue.shift()
 const file=path+'/'+String(i).padStart(6,'0')+'.png'
 if(!preview){
 const b=await readFile(file).catch(()=>null)
 if(b&&b.length>30000&&b.readUInt32BE(16)===1920&&b.readUInt32BE(20)===1080&&b.toString('ascii',b.length-8,b.length-4)==='IEND')continue
 }
 await page.evaluate(n=>window.seekFrame(n/30),i)
 if(errors.length)throw Error(errors.join(' '))
 const {data}=await cdp.send('Page.captureScreenshot',{format:'png',optimizeForSpeed:true})
 await writeFile(file,Buffer.from(data,'base64'))
 if(preview)execFileSync('ffmpeg',['-v','error','-y','-i',file,'-vf','scale=960:540','checks/film'+i+'.jpg'])
 if(++done%300===0)console.log(done)
 }
 await page.close()
}
await Promise.all(Array.from({length:3},worker))
if(!preview){
 if((await readdir(path)).filter(f=>f.endsWith('.png')).length!==2250)throw Error('Missing frames')
 execFileSync('ffmpeg',['-xerror','-v','error','-y','-framerate','30','-i',path+'/%06d.png','-c:v','libx264','-preset','veryfast','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart','build/pilot.mp4'],{stdio:'inherit'})
 console.log(execFileSync('ffprobe',['-v','error','-show_entries','stream=width,height,nb_frames,duration,r_frame_rate','build/pilot.mp4']).toString())
}
}finally{await browser.close();server.close()}
