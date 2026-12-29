// Measure real displays through the final colour clear. Keep readbacks,
// position sampling and heap work outside the measured intervals.
import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const [port,label]=process.argv.slice(2)
const mobile=process.argv.includes('--touch')
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist','--enable-precise-memory-info']})
const dir='build/check-light'
mkdirSync(dir,{recursive:true})
const report={mobile,errors:[],measurements:[]}
try{
 const p=await browser.newPage(mobile?{isMobile:true,hasTouch:true,deviceScaleFactor:2,viewport:{width:390,height:844}}:{viewport:{width:1440,height:900}})
 p.on('pageerror',e=>report.errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error'||m.text().includes('Program Info Log'))report.errors.push(m.text().slice(0,320))})
 await p.addInitScript(()=>{
  const proto=WebGL2RenderingContext.prototype,clear=proto.clear
  window.framesAt=[]
  proto.clear=function(bits){
   if((bits&this.COLOR_BUFFER_BIT)&&this.canvas.parentElement?.id==='harbor-live'&&!this.getParameter(this.FRAMEBUFFER_BINDING))window.framesAt.push(performance.now())
   return clear.call(this,bits)
  }
 })
 await p.goto('http://127.0.0.1:'+port+'/?lang=ru#/tide/orbit/sea/photo/day',{waitUntil:'domcontentloaded'})
 await p.waitForSelector('#harbor-live[data-ready=true]',{timeout:120000})
 const view=p.locator('#harbor-live canvas').first()
 let wet=false
 for(const name of ['observe:hillside','observe:headland','observe:tower','observe:facade','observe:pools','walk:lane','walk:strand','rain','walk:lane','walk:facade','observe:sea','observe:hillside']){
  if(name==='rain'){await p.click('#harbor-day');wet=true;continue}
  await p.selectOption('#visitor-places',name)
  await p.waitForTimeout(850)
  await view.focus()
  const walking=name.startsWith('walk:')
  if(walking)await p.keyboard.down('w')
  await p.evaluate(()=>window.framesAt=[])
  await p.waitForTimeout(2100)
  if(walking)await p.keyboard.up('w')
  const result=await view.evaluate(c=>{
   const a=window.framesAt
   const intervals=a.slice(1).map((t,i)=>t-a[i]).sort((x,y)=>x-y)
   return {count:a.length,width:c.width,height:c.height,fps:+(1000*intervals.length/(a.at(-1)-a[0])).toFixed(2),
    p95:+(intervals[Math.floor(intervals.length*.95)]||0).toFixed(1),heap:performance.memory.usedJSHeapSize}
  })
  assert(result.count>4,'No animation at '+name)
  report.measurements.push({name,wet,...result})
  console.log(name,wet?'rain':'day',result.fps,result.p95,result.width)
 }
 assert.deepEqual(report.errors,[])
}finally{
 writeFileSync(dir+'/'+label+'.json',JSON.stringify(report,null,2))
 await browser.close()
}
