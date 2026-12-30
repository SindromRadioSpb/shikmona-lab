// Focused A/B. Same live scene, browser, CSS pixel density and W movement.
// The diagnostic Vite hooks count mirror refreshes and hold the drawing
// resolution at DPR 1. They are not used in release or production timing.
import {createServer} from 'vite'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
mkdirSync('build/check-light',{recursive:true})
const server=await createServer({configFile:'lab/vite.config.mjs',cacheDir:'../build/strand-cache',
 server:{host:'127.0.0.1',port:55682,hmr:false},plugins:[{name:'reflection-instrument',enforce:'pre',transform(code,id){
  if(!id.endsWith('/harbor/performance.ts'))return
  assert(code.includes('const strand=')&&code.includes('render.call(this,renderer,scene,camera'))
  return code.replace('const strand=','const strand=globalThis.trial&&')
   .replace('  render.call(this,renderer,scene,camera','  globalThis.mirrors++;render.call(this,renderer,scene,camera')
   .replace('const floor=Math.min(this.maximum,.85)','const floor=this.maximum')
 }}]})
await server.listen()
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']})
const runs=[],errors=[]
try{
 const p=await browser.newPage({viewport:{width:1440,height:900}})
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,160))})
 await p.addInitScript(()=>{
  window.mirrors=0;window.trial=false;window.paints=[]
  const proto=WebGL2RenderingContext.prototype,clear=proto.clear
  proto.clear=function(mask){
   if(this.canvas.parentElement?.id==='harbor-live'&&(mask&this.COLOR_BUFFER_BIT)&&!this.getParameter(this.FRAMEBUFFER_BINDING))
    window.paints.push(performance.now())
   return clear.call(this,mask)
  }
 })
 await p.goto(server.resolvedUrls.local[0]+'?lang=ru#/tide/orbit/strand/walk/day')
 await p.waitForSelector('#harbor-live[data-ready=true]',{timeout:120000})
 const c=p.locator('#harbor-live canvas').first()
 await p.waitForTimeout(1450)
 for(const condition of [false,true,true,false,false,true]){
  await p.selectOption('#visitor-places','walk:strand')
  await p.waitForTimeout(640);await c.focus()
  await p.evaluate(flag=>{window.trial=flag;window.mirrors=0;window.paints=[]},condition)
  await p.keyboard.down('w');await p.waitForTimeout(3200);await p.keyboard.up('w')
  const sample=await c.evaluate(canvas=>{
   const a=window.paints,dt=a.slice(1).map((v,i)=>v-a[i]).sort((x,y)=>x-y)
   return {mirror:window.mirrors,frames:a.length,fps:1000*dt.length/(a.at(-1)-a[0]),p95:dt[Math.floor(dt.length*.95)],width:canvas.width,position:canvas.parentElement.dataset.visitorPosition}
  })
  assert.equal(sample.width,1296);assert(Number(sample.position.split(',')[2])>-61)
  runs.push({condition,...sample});console.log(condition,sample.frames,sample.mirror,sample.fps.toFixed(1),sample.p95.toFixed(1))
 }
 assert.deepEqual(errors,[])
}finally{
 writeFileSync('build/check-light/strand.json',JSON.stringify({runs,errors},null,2))
 await browser.close();await server.close()
}
