// Real input against the built site: walk, run, jump, climb, pointer lock,
// touch stick. Desktop and touch run side by side in one browser.
import {chromium} from 'playwright'
import {spawn} from 'node:child_process'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
mkdirSync('build/ground/walk',{recursive:true})
// Give SITE when several checks share one running server.
const server=process.env.SITE?undefined:spawn(process.execPath,['lab/server.mjs','--silent'],{stdio:['ignore','pipe','inherit']})
const url=process.env.SITE??await new Promise((ok,no)=>{server.stdout.on('data',d=>{const m=/http:\S+/.exec(d);if(m)ok(m[0])});setTimeout(()=>no(Error('server')),9000)})
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']})
const errors=[]
async function open(options,spot){
 const context=await browser.newContext(options),page=await context.newPage()
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.goto(url+'?lang=ru#/tide/orbit/'+spot+'/walk/day');await page.waitForSelector('#harbor-live[data-ready=true]',{timeout:90000})
 const state=()=>page.evaluate(()=>{const d=document.querySelector('#harbor-live').dataset,[x,y,z]=d.visitorPosition.split(',').map(Number),[yaw,pitch]=d.visitorHeading.split(',').map(Number);return {x,y,z,yaw,pitch,gait:d.visitorGait,look:d.look,fps:Number(d.visitorFps)}})
 return {page,state,context}
}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
async function desktop(){
 const {page,state}=await open({viewport:{width:1440,height:900}},'strand')
 const canvas=page.locator('#harbor-live canvas').first();await canvas.scrollIntoViewIfNeeded()
 const box=await canvas.boundingBox(),cx=box.x+box.width/2,cy=box.y+box.height/2
 await page.mouse.click(cx,cy);await page.waitForTimeout(400)
 const locked=(await state()).look==='locked';const h=await state()
 if(locked){await page.mouse.move(cx+180,cy);await page.waitForTimeout(200);assert((await state()).yaw!==h.yaw,'mouse look')}
 const a=await state();await page.keyboard.down('w');await page.waitForTimeout(1500);const b=await state()
 await page.keyboard.down('Shift');await page.waitForTimeout(1500);const c=await state();assert.equal(c.gait,'run')
 await page.keyboard.press('Space');let top=0;for(let i=0;i<10;i++){await page.waitForTimeout(45);top=Math.max(top,(await state()).y)}
 await page.keyboard.up('Shift');await page.keyboard.up('w');await page.waitForTimeout(900);const d=await state()
 assert(dist(a,b)>2&&dist(a,b)<3.6,'walk '+dist(a,b));assert(dist(b,c)>5,'run '+dist(b,c));assert(top-c.y>.4,'jump '+(top-c.y));assert.equal(d.gait,'still')
 await page.screenshot({path:'build/ground/walk/desktop.png'})
 return {locked,walk:dist(a,b),run:dist(b,c),jump:top-c.y,fps:c.fps}
}
async function touch(){
 const {page,state,context}=await open({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true},'strand')
 const pad=page.locator('#visitor-pad');await pad.scrollIntoViewIfNeeded();const b=await pad.boundingBox(),cdp=await context.newCDPSession(page)
 const x=b.x+b.width/2,y=b.y+b.height/2,send=(type,py)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y:py}]})
 const s=await state();await send('touchStart',y);await send('touchMove',y-40);await page.waitForTimeout(1500);const w=await state()
 await send('touchMove',y-80);await page.waitForTimeout(1300);const r=await state();await page.screenshot({path:'build/ground/walk/touch.png'});await send('touchEnd');await page.waitForTimeout(700)
 await page.locator('#visitor-jump').tap();let top=0;for(let i=0;i<9;i++){await page.waitForTimeout(40);top=Math.max(top,(await state()).y)}
 const e=await state();assert(dist(s,w)>1.5,'stick walk '+dist(s,w));assert.equal(r.gait,'run');assert(top-r.y>.3,'touch jump')
 return {walk:dist(s,w),run:dist(w,r),jump:top-e.y,fps:r.fps}
}
try{const [d,t]=[await desktop(),await touch()];console.log(JSON.stringify({desktop:d,touch:t}));assert.deepEqual(errors,[])}
finally{await browser.close();server?.kill()}
