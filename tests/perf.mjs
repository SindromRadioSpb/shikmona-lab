import {openSite} from '../render/serve.mjs'
import {chromium} from 'playwright'
import {writeFile} from 'node:fs/promises'
const {server,url}=await openSite()
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080}})
 await page.goto(url+"?study")
 await page.waitForFunction(()=>window.seekFrame)
 await page.evaluate(()=>document.fonts.ready)
 const result=await page.evaluate(async()=>{
 const gl=document.querySelector('canvas').getContext('webgl2')
 const gpu=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
 const frames=()=>new Promise(ok=>requestAnimationFrame(ok))
 const run=async duration=>{
 const start=await frames()
 let prev=start
 const deltas=[]
 while(prev-start<duration){
 const t=(prev-start)/1000
 window.seekFrame(t<22?36+t:67+(t-22))
 const now=await frames()
 deltas.push(now-prev);prev=now
 }
 deltas.sort((a,b)=>a-b)
 const pct=n=>deltas[Math.floor(deltas.length*n)]
 return {frames:deltas.length,elapsedMs:prev-start,medianFPS:+(1000/pct(.5)).toFixed(2),p95ms:+pct(.95).toFixed(2)}
 }
 await run(1800)
 return {gpu,browser:navigator.userAgent,width:innerWidth,height:innerHeight,passes:[await run(30000),await run(30000),await run(30000)]}
 })
 console.log(result)
 await writeFile('checks/v1-performance.json',JSON.stringify(result,null,2))
}finally{await browser.close();server.close()}
