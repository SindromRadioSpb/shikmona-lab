// Drive the built site along the coast: every walking start, every observation
// view, a run from the beach towards Carmel and both weathers.
//   node scripts/ground-visit.mjs starts|views|run [touch]
import {chromium} from 'playwright'
import {spawn} from 'node:child_process'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const [part,mode]=process.argv.slice(2),touch=mode==='touch',dir='build/ground/'+(process.env.LABEL??'visit');mkdirSync(dir,{recursive:true})
// Give SITE when several checks share one running server.
const server=process.env.SITE?undefined:spawn(process.execPath,['lab/server.mjs','--silent'],{stdio:['ignore','pipe','inherit']})
const url=process.env.SITE??await new Promise((ok,no)=>{server.stdout.on('data',d=>{const m=/http:\S+/.exec(d);if(m)ok(m[0])});setTimeout(()=>no(Error('server')),9000)})
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']}),errors=[]
try{
 const context=await browser.newContext(touch?{viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true}:{viewport:{width:1440,height:900}}),page=await context.newPage()
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))})
 const from=Date.now();await page.goto(url+'?lang=ru#/tide/orbit/strand/walk/day');await page.waitForSelector('#harbor-live[data-ready=true]',{timeout:90000});const loaded=Date.now()-from
 const canvas=page.locator('#harbor-live canvas').first(),state=()=>page.evaluate(()=>{const d=document.querySelector('#harbor-live').dataset,[x,y,z]=d.visitorPosition.split(',').map(Number);return {x,y,z,gait:d.visitorGait,mode:d.visitorMode,spot:d.currentSpot,fps:Number(d.visitorFps)}})
 const pick=async v=>{await page.locator('#visitor-places').selectOption(v);await page.waitForTimeout(650)}
 if(part==='starts'){
  for(const spot of ['passage','yard','gallery','facade','lane','strand']){
   await pick('walk:'+spot);const a=await state();assert.equal(a.mode,'walk');assert.equal(a.spot,spot)
   await canvas.focus();for(const k of ['w','d','s','a']){await page.keyboard.down(k);await page.waitForTimeout(260);await page.keyboard.up(k)}
   await page.keyboard.press('Space');await page.waitForTimeout(800);let b=await state();for(let i=0;i<8&&b.gait!=='still';i++){await page.waitForTimeout(250);b=await state()}console.log(spot,JSON.stringify(b));assert.equal(b.gait,'still');assert(Math.hypot(b.x-a.x,b.z-a.z)<2.5&&Math.abs(b.y-a.y)<.8,spot+' '+JSON.stringify([a,b]))
  }
 }else if(part==='views'){
  const all=await page.locator('#visitor-places option').evaluateAll(o=>o.map(v=>v.value).filter(v=>v.startsWith('observe:'))),only=process.env.VIEWS?.split(',')
  for(const v of all.filter(v=>!only||only.includes(v.slice(8)))){await pick(v);assert.equal((await state()).mode,'observe');await canvas.screenshot({path:`${dir}/${v.slice(8)}.jpg`,type:'jpeg',quality:86})}
  await page.locator('#visitor-return').click();await page.waitForTimeout(500);assert.equal((await state()).mode,'walk');console.log(all.length,'views')
 }else{
  await canvas.scrollIntoViewIfNeeded();await canvas.focus();for(let i=0;i<Number(process.env.TURN??14);i++)await page.keyboard.press('ArrowRight') // face Carmel
  const a=await state(),fps=[],trail=[];await page.keyboard.down('Shift');await page.keyboard.down('w')
  for(let i=0;i<16;i++){await page.waitForTimeout(1000);if(i%4===3)await page.keyboard.press('Space');const q=await state();fps.push(q.fps);trail.push(q.x.toFixed(0)+','+q.z.toFixed(0))}
  await page.keyboard.up('w');await page.keyboard.up('Shift');await page.waitForTimeout(900);const b=await state();await canvas.screenshot({path:`${dir}/run${touch?'-touch':''}.jpg`,type:'jpeg',quality:88})
  const stalls=trail.filter((t,i)=>i&&t===trail[i-1]).length;assert.equal(stalls,0,'stalled: '+trail.join(' '));const good=fps.filter(Boolean).sort((x,y)=>x-y);console.log(trail.join(' '));console.log('from',a.x,a.z,'to',b.x,b.z,'fps min/median',good[0],good[good.length>>1]);assert(Math.hypot(a.x-b.x,a.z-b.z)>50,'run too short')
 }
 console.log(part,touch?'touch':'desktop','loaded',loaded,'ms',errors.length?'ERRORS '+errors.join('\n'):'no errors');assert.equal(errors.length,0)
}finally{await browser.close();server?.kill()}
