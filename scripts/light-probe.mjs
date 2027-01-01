// Opens a diagnostic build (VITE_PROBE=1) at fixed eye-level cameras.
//   SITE=http://127.0.0.1:port/ node scripts/light-probe.mjs shots OUT court:day,beach:sunset
//   SITE=... node scripts/light-probe.mjs gpu OUT.json court:day,cycle:day     (GPU ms, calls and triangles per pass)
//   VARIANTS='{"name":["js on","js off"]}' вЂ¦ compare OUT.json court:day     (same view, interleaved variants)
//   SITE=... node scripts/light-probe.mjs objects OUT.json cycle:day           (triangles per object and pass)
// EVAL='…' runs in the page before shooting. TOUCH=1 emulates a phone.
import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import {gpuSlot} from './gpu-slot.mjs'
const [what,out,list]=process.argv.slice(2),site=process.env.SITE,touch=process.env.TOUCH==='1'
// name: [x, z, look-at, eye height]. A string is an observation place.
export const poses={
 court:[9,-44,[-20,3.6,-22]],south:[13,-45,[-4,9,-10]],stairs:[-50,-8.46,[-24,6,-8.46]],wall:[1,-38,[-24,2.6,-22]],
 beach:[27,-60,[0,8,-6]],stones:[24,-58,[30,.1,-64]],passage:[11.7,-2,[12.5,1.5,-11],1.95],carmel:[13,-60,[-67,14,-100]],
 tel:[20.52,-139.05,[-5,6,-10],9.39],entry:[-40,-13,[-14,6,-2],3.4],lane:[-52,7.4,[-22,7,8]],under:[9,-19,[2,3.4,-4]],
 grass:[2,-42,[-.5,1.3,-39.5]],fence:[-10,-35,[-14,1.9,-30]],soffit:[9,-24,[4,5,-14]],wallup:[-36,-13,[-30,8,-9],3.4],sunward:[-40,-13,[-17,17,-48],3.4],path:[18,-135,[16.5,7.6,-130.5],9.39]
}
const free=await gpuSlot(what==='gpu'||what==='compare'),browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']}),errors=[]
try{
 const context=await browser.newContext(touch?{viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true}:{viewport:{width:1440,height:900},deviceScaleFactor:what==='gpu'||what==='compare'?1:1.5})
 await context.addInitScript(()=>{const s=document.createElement('style');s.textContent='.harbor-stage>*:not(#harbor-live){opacity:0!important}';document.addEventListener('DOMContentLoaded',()=>document.head.append(s))})
 const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error'||m.type()==='warning'&&/shader|program|WebGL/i.test(m.text()))errors.push(m.text().slice(0,1500))})
 if(process.env.SEED)await page.addInitScript(process.env.SEED)
 await page.goto(site+'?lang=ru#/tide/orbit/strand/walk/day');await page.waitForSelector('#harbor-live[data-ready=true]',{timeout:110000})
 if(process.env.EVAL)console.log(JSON.stringify(await page.evaluate(process.env.EVAL)))
 if(what==='shots')mkdirSync(out,{recursive:true})
 const report={}
 for(const item of list.split(',')){
  const [name,light='day']=item.split(':'),p=poses[name]
  if(p){
   await page.evaluate(()=>document.querySelector('#visitor-return')?.offsetParent&&document.querySelector('#visitor-return').click())
   const at=await page.evaluate(()=>shikmonaProbe.T&&document.querySelector('#harbor-live').dataset.visitorMode);if(at!=='walk')await page.locator('#visitor-places').selectOption('walk:strand')
  }else await page.locator('#visitor-places').selectOption('observe:'+name)
  await page.evaluate(l=>{const b=document.querySelector('#harbor-'+l);if(b.getAttribute('aria-pressed')!=='true')b.click()},light);await page.waitForTimeout(250)
  if(p){const ok=await page.evaluate(p=>shikmonaProbe.place(...p),p);if(!ok)console.log('no ground at',name)}
  await page.waitForTimeout(what==='shots'?1300:2200)
  if(what==='shots')await page.locator('#harbor-live canvas').first().screenshot({path:`${out}/${name}-${light}.jpg`,type:'jpeg',quality:92})
  else if(what==='compare'){
   // Clocks of a shared card drift. Interleave the variants three times and
   // report each against the unchanged scene of the same round.
   const variants={plain:['',''],...JSON.parse(process.env.VARIANTS)},rows={}
   for(let round=0;round<3;round++)for(const [k,[on,off]] of Object.entries(variants)){
    await page.evaluate(on);await page.waitForTimeout(250);const r=await page.evaluate(gpu,900);await page.evaluate(off)
    ;(rows[k]??=[]).push(r)
   }
   const med=a=>[...a].sort((x,y)=>x-y)[a.length>>1]
   report[item]={passes:Object.entries(rows).map(([k,r])=>({variant:k,cpuMs:med(r.map(x=>x.cpu)),cpuRel:+med(r.map((x,i)=>x.cpu/rows.plain[i].cpu)).toFixed(2),gpuMs:med(r.map(x=>x.total)),relative:+med(r.map((x,i)=>x.total/rows.plain[i].total)).toFixed(2),fps:med(r.map(x=>x.fps)),calls:r[0].passes.reduce((a,p)=>a+p.calls,0),ktris:r[0].passes.reduce((a,p)=>a+p.ktris,0)}))}
  }
  else if(what==='gpu')report[item]=await page.evaluate(gpu,+(process.env.MS??2500))
  else report[item]=await page.evaluate(objects)
 }
 if(what!=='shots'){writeFileSync(out,JSON.stringify(report,null,1));for(const [k,v] of Object.entries(report)){console.log('==',k);if(v.passes){if(v.fps)console.log('cpu',v.cpu,'fps',v.fps,'gpu total',v.total);console.table(v.passes)}else console.table(v.slice(0,+(process.env.TOP??28)))}}
 console.log(errors.length?[...new Set(errors)].slice(0,4).join('\n'):'no errors')
}finally{await browser.close();free()}
async function gpu(ms){
 const {gl:r}=shikmonaProbe,g=r.getContext(),ext=g.getExtension('EXT_disjoint_timer_query_webgl2');if(!ext)return {error:'no timer query'}
 const bind=g.bindFramebuffer,ids=new Map(),open=[],done=[];let current,fb=null,frame=-1,view=[0,0]
 const raw={};let calls=0,tris=0
 for(const [f,a,b] of [['drawElements',1,-1],['drawArrays',2,-1],['drawElementsInstanced',1,4],['drawArraysInstanced',2,3]]){raw[f]=g[f];g[f]=function(...v){if(!current)start();current.calls++;current.tris+=v[a]/3*(b<0?1:v[b]);return raw[f].apply(g,v)}}
 function stop(){if(current){g.endQuery(ext.TIME_ELAPSED_EXT);open.push(current);current=undefined}}
 function start(){const q=g.createQuery();const v=g.getParameter(g.VIEWPORT);if(fb&&!ids.has(fb))ids.set(fb,ids.size+1);current={q,frame,calls:0,tris:0,label:(fb?'target '+ids.get(fb):'screen')+' '+v[2]+'x'+v[3]};g.beginQuery(ext.TIME_ELAPSED_EXT,q)}
 g.bindFramebuffer=function(t,f){if(t!==g.READ_FRAMEBUFFER&&f!==fb){stop();fb=f}return bind.call(g,t,f)}
 const blit=g.blitFramebuffer;g.blitFramebuffer=function(...v){if(!current)start();current.label+=' +resolve';return blit.apply(g,v)}
 const draw=r.render;let depth=0,cpu=[],busy=0,frames=[],last=0
 r.render=function(...v){const t=performance.now();depth++;try{return draw.apply(r,v)}finally{if(!--depth)busy+=performance.now()-t}}
 const t0=performance.now()
 await new Promise(ok=>{const tick=t=>{stop();frame++;if(frame)cpu.push(busy);busy=0;if(last)frames.push(t-last);last=t;if(t-t0<ms)requestAnimationFrame(tick);else ok()};requestAnimationFrame(tick)})
 stop();r.render=draw;cpu=cpu.filter(v=>v>.5).sort((a,b)=>a-b);g.bindFramebuffer=bind;g.blitFramebuffer=blit;for(const f in raw)g[f]=raw[f]
 await new Promise(ok=>setTimeout(ok,400))
 const by=new Map(),per=new Map()
 for(const s of open){if(!g.getQueryParameter(s.q,g.QUERY_RESULT_AVAILABLE))continue;const n=g.getQueryParameter(s.q,g.QUERY_RESULT)/1e6,e=by.get(s.label)??{pass:s.label,ms:0,calls:0,tris:0,n:0};e.ms+=n;e.calls+=s.calls;e.tris+=s.tris;e.n++;by.set(s.label,e);per.set(s.frame,(per.get(s.frame)??0)+n)}
 const painted=per.size||1,rows=[...by.values()].sort((a,b)=>b.ms-a.ms).map(e=>({pass:e.pass,msPerFrame:+(e.ms/painted).toFixed(2),perFrame:+(e.n/painted).toFixed(2),calls:Math.round(e.calls/painted),ktris:Math.round(e.tris/painted/1000)}))
 const sorted=[...per.values()].sort((a,b)=>a-b)
 return {fps:+(1000*frames.length/frames.reduce((a,b)=>a+b,0)).toFixed(1),painted,cpu:+cpu[cpu.length>>1]?.toFixed(2),total:+sorted[sorted.length>>1]?.toFixed(2),p95:+sorted[Math.floor(sorted.length*.95)]?.toFixed(2),passes:rows}
}
async function objects(){
 const {gl:r,cam,scene}=shikmonaProbe,direct=r.renderBufferDirect,rows=new Map();let active=true
 r.renderBufferDirect=function(camera,s,geometry,material,object,group){
  const before=r.info.render.triangles;direct.call(r,camera,s,geometry,material,object,group)
  if(!active)return
  const n=r.info.render.triangles-before,t=r.getRenderTarget(),pass=s===null?'shadow':camera===cam?'main':t?'pass '+t.width:'other'
  let p=object,path=[];while(p&&p!==scene&&path.length<3){if(p.name)path.unshift(p.name);p=p.parent}
  const key=pass+'|'+(path.join(' > ')||material.name||object.type),e=rows.get(key)??{pass,object:key.split('|')[1].slice(-90),material:(material.name||material.type).slice(0,30),calls:0,tris:0,instances:object.count,cull:object.frustumCulled,cast:object.castShadow}
  e.calls++;e.tris+=Math.round(n);rows.set(key,e)
 }
 r.shadowMap.needsUpdate=true;shikmonaProbe.paint();active=false;r.renderBufferDirect=direct
 return [...rows.values()].sort((a,b)=>b.tris-a.tris)
}
