// Fixed cameras for before/after work on the photoreal stage.
//   SITE=http://127.0.0.1:port/ OUT=build/shots/base PART=1/2 node scripts/photoreal-capture.mjs [name,name]
// Walking poses are restored through the visitor's own saved position, so the
// same file photographs any release from 0.11.0 on without diagnostic hooks.
import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import {gpuSlot} from './gpu-slot.mjs'
const site=process.env.SITE,out=process.env.OUT??'build/shots/now',[part,parts]=(process.env.PART??'1/1').split('/').map(Number)
const touch=process.env.TOUCH==='1',only=process.argv[2]?.split(',')
mkdirSync(out,{recursive:true})
// name: [x, z, look-at x, y, z, lights, spot, eye height]
const walks={
 'court':[9,-44,-20,3.6,-22,'day,rain','yard'],
 'court-wall':[1,-38,-24,2.6,-22,'day,sunset','yard'],
 'south-face':[13,-45,-4,9,-10,'day,sunset','yard'],
 'stairs':[-50,-8.46,-24,6,-8.46,'day,rain','facade'],
 'entry-wall':[-40,-13,-14,6,-2,'day','gallery',3.4],
 'lane-near':[-52,7.4,-22,7,8,'day','lane'],
 'beach-inst':[27,-60,0,8,-6,'day,sunset,rain','strand'],
 'beach-stones':[24,-58,30,.1,-64,'day,rain','strand'],
 'beach-south':[14,-73,20,2,-130,'day','strand'],
 'carmel':[13,-60,-67,14,-100,'day,sunset','strand'],
 'tel-inst':[20.52,-139.05,-5,6,-10,'day,sunset','promenade',9.39],
 'passage':[11.7,-2,12.5,1.5,-11,'day','passage']
}
const views='facade,pools,rear,sea,boulders,piers,slip,tower,hillside,gallery'.split(',')
const names=[...Object.keys(walks),'views'].filter(n=>!only||only.includes(n)).filter((_,i)=>i%parts===part-1)
const free=await gpuSlot()
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']}),errors=[],log={}
try{
 const context=await browser.newContext(touch?{viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true}:{viewport:{width:1440,height:900},deviceScaleFactor:1.5})
 await context.addInitScript(()=>{const s=document.createElement('style');s.textContent='.harbor-stage>*:not(#harbor-live){opacity:0!important}';document.addEventListener('DOMContentLoaded',()=>document.head.append(s))})
 for(const name of names){
  const page=await context.newPage();page.on('pageerror',e=>errors.push(name+' '+e));page.on('console',m=>{if(m.type()==='error')errors.push(name+' '+m.text().slice(0,300))})
  const w=walks[name],shoot=async file=>{await page.waitForTimeout(1500);await page.locator('#harbor-live canvas').first().screenshot({path:`${out}/${file}.jpg`,type:'jpeg',quality:90})}
  if(w){
   const [x,z,tx,ty,tz,lights,spot,height=3]=w
   await page.addInitScript(p=>localStorage.setItem('shikmona.visitor.pose.v1',JSON.stringify(p)),{spot,pose:{x,y:height,z,yaw:0,pitch:0}})
   // Height comes from the walk surface; the look angle is corrected by mouse.
   await page.goto(site+'?lang=ru#/tide/orbit/');await page.waitForSelector('#harbor-live[data-ready=true]',{timeout:90000})
   const at=await page.evaluate(()=>{const d=document.querySelector('#harbor-live').dataset;return [d.visitorPosition,d.visitorHeading].map(v=>v.split(',').map(Number))})
   const dx=tx-at[0][0],dy=ty-at[0][1],dz=tz-at[0][2],pose={x:at[0][0],y:at[0][1],z:at[0][2],yaw:Math.atan2(dx,-dz),pitch:Math.atan2(dy,Math.hypot(dx,dz))}
   await page.evaluate(p=>{localStorage.setItem('shikmona.visitor.pose.v1',JSON.stringify(p))},{spot,pose})
   await page.locator('#visitor-places').selectOption('observe:tower');await page.waitForTimeout(300)
   log[name]={at:at[0],heading:at[1],want:pose}
   // Turn with the real drag control until the heading matches.
   await page.locator('#visitor-return').evaluate(b=>b.click());await page.waitForTimeout(500)
   const turn=async()=>page.evaluate(()=>document.querySelector('#harbor-live').dataset.visitorHeading.split(',').map(Number))
   const box=await page.locator('#harbor-live canvas').first().boundingBox(),cx=box.x+box.width/2,cy=box.y+box.height/2
   let gain=.002
   for(let i=0;i<14;i++){
    const h=await turn(),e=[Math.atan2(Math.sin(pose.yaw-h[0]),Math.cos(pose.yaw-h[0])),pose.pitch-h[1]]
    if(Math.hypot(...e)<.006)break
    const mx=Math.max(-380,Math.min(380,-e[0]/gain)),my=Math.max(-220,Math.min(220,e[1]/gain))
    const before=h;await page.mouse.move(cx,cy);await page.mouse.down();await page.mouse.move(cx+mx,cy+my,{steps:4});await page.mouse.up();await page.waitForTimeout(80)
    const n=await turn(),d=Math.atan2(Math.sin(n[0]-before[0]),Math.cos(n[0]-before[0]));if(Math.abs(mx)>30&&Math.abs(d)>.01)gain=Math.abs(d/mx)
   }
   log[name].got=await turn()
   for(const light of lights.split(',')){await page.evaluate(l=>document.querySelector('#harbor-'+l)?.getAttribute('aria-pressed')==='true'||document.querySelector('#harbor-'+l).click(),light);await shoot(name+'-'+light)}
  }else{
   await page.goto(site+'?lang=ru#/tide/orbit/facade/photo/day');await page.waitForSelector('#harbor-live[data-ready=true]',{timeout:90000})
   for(const v of views){await page.locator('#visitor-places').selectOption('observe:'+v);await shoot('view-'+v+'-day')}
  }
  await page.close()
 }
 writeFileSync(`${out}/log-${part}.json`,JSON.stringify({log,errors},null,1));console.log(names.join(' '),errors.length?errors.slice(0,5):'no errors')
}finally{await browser.close();free()}
