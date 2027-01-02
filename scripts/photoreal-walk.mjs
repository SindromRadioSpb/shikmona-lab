// A real walk with the keyboard and the mouse, filmed from the canvas.
//   SITE=http://127.0.0.1:port/ node scripts/photoreal-walk.mjs OUT.webm light spot x,y,z tx,tz[,pitch] tx,tz …
// Prints the frame times of the same walk, so the film and the numbers agree.
import {chromium} from 'playwright'
import {writeFileSync} from 'node:fs'
import {gpuSlot} from './gpu-slot.mjs'
const [out,light,spot,at,...legs]=process.argv.slice(2),[x,y,z]=at.split(',').map(Number),way=legs.map(l=>l.split(',').map(Number))
const free=await gpuSlot(),browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']}),errors=[]
try{
 const page=await browser.newPage({viewport:{width:1600,height:900}});page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 const first=Math.atan2(way[0][0]-x,z-way[0][1])
 await page.addInitScript(p=>localStorage.setItem('shikmona.visitor.pose.v1',JSON.stringify(p)),{spot,pose:{x,y,z,yaw:first,pitch:-.03}})
 await page.goto(process.env.SITE+'?lang=ru#/tide/orbit/');await page.waitForSelector('#harbor-live[data-ready=true]',{timeout:90000})
 await page.evaluate(l=>document.querySelector('#harbor-'+l)?.getAttribute('aria-pressed')==='true'||document.querySelector('#harbor-'+l).click(),light);await page.waitForTimeout(2500)
 const canvas=page.locator('#harbor-live canvas').first();await canvas.scrollIntoViewIfNeeded()
 const box=await canvas.boundingBox(),cx=box.x+box.width/2,cy=box.y+box.height/2
 const state=()=>page.evaluate(()=>{const d=document.querySelector('#harbor-live').dataset;return [...d.visitorPosition.split(',').map(Number),...d.visitorHeading.split(',').map(Number)]})
 await page.evaluate(()=>{const c=document.querySelector('#harbor-live canvas'),r=new MediaRecorder(c.captureStream(60),{mimeType:'video/webm;codecs=vp9',videoBitsPerSecond:24e6}),parts=[];r.ondataavailable=e=>parts.push(e.data);r.start(1000)
  const times=[];let last=performance.now(),on=true;const tick=t=>{times.push(t-last);last=t;on&&requestAnimationFrame(tick)};requestAnimationFrame(t=>{last=t;requestAnimationFrame(tick)})
  globalThis.filmEnd=()=>new Promise(ok=>{on=false;r.onstop=async()=>{const u=new Uint8Array(await new Blob(parts).arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));ok({film:btoa(s),times,size:[c.width,c.height]})};r.stop()})})
 await page.waitForTimeout(900)
 // Steer by dragging, a few pixels at a time, and keep walking.
 let px=cx,py=cy,gain=.0025,near=Infinity,stuck=0;const down=async()=>{px=cx;py=cy;await page.mouse.move(px,py);await page.mouse.down()}
 await down();await page.keyboard.down('w');const began=Date.now();let when=began,walked=0,prev=await state();const stops=[]
 for(const [tx,tz,tilt=-.03] of way){
  near=Infinity;stuck=0
  for(;;){
   const s=await state(),now=Date.now(),dt=Math.min(.2,(now-when)/1000);when=now;walked+=Math.hypot(s[0]-prev[0],s[2]-prev[2]);prev=s
   const d=Math.hypot(tx-s[0],tz-s[2]);if(d<(Number(process.env.NEAR)||1.6))break
   if(d>near-.03){if((stuck+=dt)>2){stops.push(s.slice(0,3)+' → '+[tx,tz]);break}}else{near=d;stuck=0}
   const want=Math.atan2(tx-s[0],s[2]-tz),e=Math.atan2(Math.sin(want-s[3]),Math.cos(want-s[3])),turn=Math.sign(e)*Math.min(Math.abs(e)*1.6,.85)*dt,lift=(tilt-s[4])*1.2*dt
   if(Math.abs(px-cx)>box.width*.42||Math.abs(py-cy)>box.height*.4){await page.mouse.up();await down()}
   px-=turn/gain;py+=lift/gain;await page.mouse.move(px,py)
   const n=await state(),got=Math.atan2(Math.sin(n[3]-s[3]),Math.cos(n[3]-s[3]));if(Math.abs(turn)>.02&&got*turn>0)gain=Math.min(.006,Math.max(.001,gain*Math.min(1.3,Math.max(.8,got/turn))))
   await page.waitForTimeout(25)
  }
 }
 if(process.env.STILL)await canvas.screenshot({path:process.env.STILL,type:'jpeg',quality:90})
 const seconds=(Date.now()-began)/1000;await page.keyboard.up('w');await page.mouse.up();await page.waitForTimeout(1500)
 const {film,times,size}=await page.evaluate(()=>filmEnd());writeFileSync(out,Buffer.from(film,'base64'))
 const t=times.filter(v=>v>0).sort((a,b)=>a-b),q=f=>+t[Math.min(t.length-1,Math.floor(f*t.length))].toFixed(1)
 console.log(JSON.stringify({out,light,seconds:+seconds.toFixed(1),metres:+walked.toFixed(1),size,frames:t.length,medianMs:q(.5),p95Ms:q(.95),p99Ms:q(.99),longestMs:q(1),stops,end:prev.map(v=>+v.toFixed(2)),errors}))
}finally{await browser.close();free()}
