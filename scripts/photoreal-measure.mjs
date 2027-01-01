// Frame times, draw calls, triangles, texture memory and load time on a fixed
// route: SITE=... [TOUCH=1] node scripts/photoreal-measure.mjs [out.json]
// Counters wrap WebGL from outside, so any released build can be measured.
import {chromium} from 'playwright'
import {writeFileSync} from 'node:fs'
import {gpuSlot} from './gpu-slot.mjs'
const site=process.env.SITE,touch=process.env.TOUCH==='1',free=await gpuSlot(true)
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']}),errors=[]
try{
 const context=await browser.newContext(touch?{viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true}:{viewport:{width:1440,height:900}})
 await context.addInitScript(()=>{
  const g=WebGL2RenderingContext.prototype,s=globalThis.__gpu={calls:0,tris:0,frames:[],tex:new Map(),buf:new Map()};let bound={},buffer={},last=0
  const count=(m,n,k=1)=>{s.calls++;s.tris+=(m===4?n/3:m===5||m===6?Math.max(0,n-2):0)*k}
  for(const [f,a,b] of [['drawElements',1,-1],['drawArrays',2,-1],['drawElementsInstanced',1,4],['drawArraysInstanced',2,3]]){const o=g[f];g[f]=function(...v){count(v[0],v[a],b<0?1:v[b]);return o.apply(this,v)}}
  const bt=g.bindTexture;g.bindTexture=function(t,x){bound[t]=x;return bt.call(this,t,x)}
  const bb=g.bindBuffer;g.bindBuffer=function(t,x){buffer[t]=x;return bb.call(this,t,x)}
  const bd=g.bufferData;g.bufferData=function(t,d,...r){if(buffer[t])s.buf.set(buffer[t],typeof d==='number'?d:d?.byteLength??0);return bd.call(this,t,d,...r)}
  const size={32856:4,35907:4,33321:1,33323:2,34842:8,34836:16,33326:4,33325:2,35898:4,33189:2,33190:4,36012:4,35056:4,32849:3,35905:3}
  for(const f of ['texStorage2D','texStorage3D']){const o=g[f];g[f]=function(t,l,i,w,h,d){if(bound[t]){const b=size[i]??(i>=33776&&i<=36500?1:4),depth=f==='texStorage3D'?d:t===34067?6:1;s.tex.set(bound[t],w*h*depth*b*(l>1?4/3:1))}return o.apply(this,arguments)}}
  const ti=g.texImage2D;g.texImage2D=function(t,l,i,w,h){const key=t>=34069&&t<=34074?34067:t;if(l===0&&typeof w==='number'&&typeof h==='number'&&bound[key])s.tex.set(bound[key],w*h*(size[i]??4)*(key===34067?6:1));return ti.apply(this,arguments)}
  for(const f of ['deleteTexture','deleteBuffer']){const o=g[f];g[f]=function(x){(f==='deleteTexture'?s.tex:s.buf).delete(x);return o.call(this,x)}}
  const tick=t=>{const c=s.calls;if(c!==s.seen){if(last)s.frames.push([t-last,c-(s.seen??c),s.tris-(s.seenT??s.tris)]);last=t;s.seen=c;s.seenT=s.tris}requestAnimationFrame(tick)};requestAnimationFrame(tick)
 })
 const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
 const cdp=await context.newCDPSession(page);await cdp.send('Network.enable');let bytes=0;cdp.on('Network.loadingFinished',e=>bytes+=e.encodedDataLength)
 const open=async()=>{const t=Date.now();await page.goto(site+'?lang=ru#/tide/orbit/strand/walk/day');await page.waitForSelector('#harbor-live[data-ready=true]',{timeout:90000});return Date.now()-t}
 const cold=await open(),first=bytes,canvas=page.locator('#harbor-live canvas').first(),result={mode:touch?'touch emulation':'desktop',coldMs:cold,transferMB:+(first/1e6).toFixed(1),route:{}}
 const sum=a=>{const f=a.map(v=>v[0]).sort((x,y)=>x-y),q=p=>+f[Math.min(f.length-1,Math.floor(f.length*p))].toFixed(1),mean=f.reduce((x,y)=>x+y,0)/f.length,worst=f.slice(-Math.max(1,Math.round(f.length*.01)));const med=k=>{const v=a.map(x=>x[k]).sort((x,y)=>x-y);return Math.round(v[v.length>>1])}
  return {fps:+(1000/mean).toFixed(1),p95:q(.95),low1:+(1000/(worst.reduce((x,y)=>x+y,0)/worst.length)).toFixed(1),calls:med(1),tris:med(2),n:f.length}}
 const leg=async(name,spot,light,move,ms)=>{
  await page.locator('#visitor-places').selectOption(spot);await page.evaluate(l=>document.querySelector('#harbor-'+l).getAttribute('aria-pressed')==='true'||document.querySelector('#harbor-'+l).click(),light);await page.waitForTimeout(1600)
  await canvas.focus();await page.evaluate(()=>{__gpu.frames.length=0});if(move){await page.keyboard.down('w');for(let t=0;t<ms;t+=500){await page.keyboard.press(t%4000<2000?'ArrowRight':'ArrowLeft');await page.waitForTimeout(500)}await page.keyboard.up('w')}else await page.waitForTimeout(ms)
  result.route[name]=sum(await page.evaluate(()=>__gpu.frames))}
 await leg('beach walk','walk:strand','day',true,9000);await leg('court walk','walk:yard','day',true,7000);await leg('entrance rain','walk:facade','rain',true,6000);await leg('park sunset','walk:promenade','sunset',true,6000);await leg('facade view','observe:facade','day',false,4000);await leg('cycle view','observe:cycle','day',false,5000)
 Object.assign(result,await page.evaluate(()=>{const add=m=>+([...m.values()].reduce((a,b)=>a+b,0)/1e6).toFixed(0);return {textureMB:add(__gpu.tex),bufferMB:add(__gpu.buf)}}),{errors})
 if(process.env.WARM!=='0'){await page.goto('about:blank');result.warmMs=await open()}
 console.log(JSON.stringify(result,null,1));if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(result,null,1))
}finally{await browser.close();free()}
