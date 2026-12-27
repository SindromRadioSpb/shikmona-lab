import {chromium} from 'playwright'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {writeFile} from 'node:fs/promises'

const url=process.argv[2]||'http://127.0.0.1:52345/'
const b=await chromium.launch({channel:'chrome'})
const p=await b.newPage({viewport:{width:1920,height:1080},reducedMotion:'reduce'})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
let encoder
try{
 await p.goto(url+'?render#/show')
 await p.waitForFunction(()=>!!window.labFrame)
 await p.addStyleTag({content:`
 .lab-top,.dir-nav{display:none!important}
 .director{height:100vh;grid-template-rows:110px minmax(0,1fr) 174px}
 .dir-top{background:#fff;padding-inline:65px}
 .dir-top b{font-size:48px}
 .dir-top span{font-size:27px}
 #scene-line{background:#133339;color:white;padding:20px 65px;min-height:0;display:flex;align-items:center;font-size:36px}
 #scene-info{padding:40px}
 #scene-info small{font-size:28px}
 #scene-info strong{font-size:43px}
 .pl-markers span{font-size:16px;width:29px;height:29px}
 `})
 await p.evaluate(()=>document.fonts.ready)
 await p.waitForTimeout(250)
 const cdp=await p.context().newCDPSession(p)
 encoder=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-vcodec','png','-framerate','30','-i','-','-c:v','libx264','-crf','15','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart','build/lab-preview.mp4'],{windowsHide:true,stdio:['pipe','inherit','inherit']})
 const done=once(encoder,'close')
 let png,prev
 for(let i=0;i<1320;i++){
  const t=i/30
  const key=t<2.25?0:t>=9.5&&t<11.78?9.5:t>=20&&t<23?20:t>=23&&t<23.6?23:t>=33&&t<38?33:t>=39.15?40:t
  if(prev!==key){
   await p.evaluate(n=>window.labFrame(n),t)
   if(errors.length)throw Error(errors.join(' '))
   const {data}=await cdp.send('Page.captureScreenshot',{format:'png',optimizeForSpeed:true})
   png=Buffer.from(data,'base64')
   prev=key
  }
  if(i%150===0)console.log('sec',t)
  if([0,150,300,630,700,865,900,1050,1200].includes(i))await writeFile('build/lab-shot-'+i+'.png',png)
  if(!encoder.stdin.write(png))await once(encoder.stdin,'drain')
 }
 encoder.stdin.end()
 if((await done)[0]!==0)throw Error('Video encoding failed')
 console.log('Finished 1320 frames')
}finally{encoder?.stdin.end();await b.close()}
