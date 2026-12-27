import {openSite} from './serve.mjs'
import {chromium} from 'playwright'
import {readFile,writeFile,cp,mkdir,link,unlink,stat} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'

const browser=await chromium.launch({channel:'chrome'})
const revision=createHash('sha256').update(await readFile('build/site/index.html')).update(browser.version()).update(await readFile(import.meta.filename)).digest('hex').slice(0,12)
const folder='build/uhd/'+revision
await mkdir(folder,{recursive:true})
await cp('build/site',folder+'/site',{recursive:true,force:false})
const {server,url}=await openSite(0,folder+'/site')
const name=i=>folder+'/'+String(i).padStart(6,'0')+'.png'
const queue=[]
// Freeze the progress strip in the source and composite a new UHD progress bar.
// Identical paused poses can then share the same lossless source image.
function source(i){
 if(i<300)return 0
 if(i>=1710&&i<1860)return 1710
 if(i>=2190)return 2190
 if(i>=1020&&i<1080)return 1020
 return i
}
const todo=Array.from({length:2250},(_,i)=>i).filter(i=>i===source(i))
let done=0
async function valid(i){
 const file=await readFile(name(i)).catch(()=>null)
 return file&&file.length>30000&&file.readUInt32BE(16)===3840&&file.readUInt32BE(20)===2160&&file.toString('ascii',file.length-8,file.length-4)==='IEND'
}
async function worker(){
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:2})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.goto(url+'/?film')
 await page.addStyleTag({content:'footer .track,#clock{visibility:hidden}'})
 await page.evaluate(()=>document.fonts.ready)
 const cdp=await page.context().newCDPSession(page)
 while(queue.length){
  const i=queue.shift()
  if(await valid(i))continue
  await page.evaluate(i=>window.seekFrame(i/30),i)
  if(errors.length)throw Error(errors.join(' '))
  const {data}=await cdp.send('Page.captureScreenshot',{format:'png',optimizeForSpeed:true,clip:{x:0,y:0,width:1920,height:1080,scale:2},captureBeyondViewport:true})
  const b=Buffer.from(data,'base64')
  if(b.readUInt32BE(16)!==3840||b.readUInt32BE(20)!==2160)throw Error('Resolution')
  await writeFile(name(i),b)
  if(++done%120===0)console.log(done)
 }
 await page.close()
}
try{
 console.log(folder,todo.length)
 const free=await import('node:fs/promises').then(m=>m.statfs('build'))
 if(free.bavail*free.bsize<32e9)throw Error('Reserve 32 GB on the target volume.')
 for(let j=0;j<todo.length;j+=60)queue.push(...todo.slice(j,j+60))
 await Promise.all([worker(),worker(),worker()])
 for(let i=0;i<2250;i++){
  if(i===source(i))continue
  if(await stat(name(i)).catch(()=>null))await unlink(name(i))
  await link(name(source(i)),name(i))
 }
}finally{await browser.close();server.close()}
const opts=['-v','error','-xerror','-y','-framerate','30','-i',folder+'/%06d.png','-framerate','30','-i','build/bench/motion-%03d.png']
const filt='[1:v]setpts=PTS+34/TB[tip];[0:v][tip]overlay=0:0:eof_action=pass:enable=between(t\\,34\\,35.999)[plate];color=c=0x155bdc:s=3840x10:r=30:d=75[bar];[plate][bar]overlay=x=-3840+3840*t/75:y=2150:shortest=1'
execFileSync('ffmpeg',[...opts,'-filter_complex',filt,'-frames:v','2250','-c:v','libx264','-preset','veryfast','-threads','8','-pix_fmt','yuv420p','-crf','16','-movflags','+faststart','build/lesson-4k.mp4'],{stdio:'inherit'})
console.log('UHD complete')
