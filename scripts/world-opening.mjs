import {chromium} from 'playwright'
import {writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
// Capture the first still separately from the first fully interactive paint.
// Sample timestamps only. No readback, CPU profile or forced GC on the critical path.
const [port,label='candidate',spot='passage']=process.argv.slice(2)
const dir='build/opening'
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']})
try{
 const p=await browser.newPage(process.argv.includes('--touch')?{viewport:{width:375,height:812},deviceScaleFactor:2,isMobile:true,hasTouch:true}:{viewport:{width:1440,height:900}})
 const errors=[]
 p.on('pageerror',e=>errors.push(String(e)))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))})
 await p.addInitScript(()=>{
  const marks=window.measured={status:[],long:[],stills:[],compiles:0}
  new PerformanceObserver(e=>{for(const l of e.getEntries())if(l.duration>95)marks.long.push([Math.round(l.startTime),Math.round(l.duration)])}).observe({entryTypes:['longtask']})
  document.addEventListener('load',ev=>{
   if(ev.target.id==='harbor-poster')marks.stills.push([Math.round(performance.now()),ev.target.naturalWidth,ev.target.currentSrc.split('/').pop()])
  },true)
  const proto=WebGL2RenderingContext.prototype
  for(const key of ['compileShader','linkProgram','drawElements','drawArrays']){
   const fn=proto[key]
   proto[key]=function(...args){
    if(this.canvas.parentElement?.id==='harbor-live'){
     marks[key]??=Math.round(performance.now())
     if(key==='linkProgram')marks.compiles++
    }
    return fn.apply(this,args)
   }
  }
  new MutationObserver(()=>{
   const text=document.querySelector('#harbor-load')?.style.getPropertyValue('--loaded')
   if(text&&marks.status.at(-1)?.[0]!==text)marks.status.push([text,Math.round(performance.now())])
   const live=document.querySelector('#harbor-live')
   if(live?.dataset.ready==='true'&&!marks.ready){
    marks.ready=Math.round(performance.now())
    requestAnimationFrame(()=>requestAnimationFrame(()=>marks.nextFrame=Math.round(performance.now())))
   }
  }).observe(document,{childList:true,subtree:true,attributes:true,attributeFilter:['style','data-ready']})
 })
 await p.goto('http://127.0.0.1:'+port+'/?lang=ru#/tide/orbit/'+spot+'/walk/day',{waitUntil:'domcontentloaded'})
 await p.waitForFunction(()=>window.measured.nextFrame,null,{timeout:120000})
 await p.waitForTimeout(500)
 const result=await p.evaluate(()=>{
  const resources=performance.getEntriesByType('resource').map(r=>[Math.round(r.startTime),Math.round(r.responseEnd),r.encodedBodySize,r.name.split('/').pop()]).sort((a,b)=>a[1]-b[1])
  return {...window.measured,resources}
 })
 writeFileSync(dir+'/'+label+'.json',JSON.stringify({...result,errors},null,2))
 const {resources,...marks}=result
 console.log(marks,'last',resources.slice(-4))
 assert.deepEqual(errors,[])
}finally{await browser.close()}
