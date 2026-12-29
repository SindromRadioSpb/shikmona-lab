// Silent inspection of the actual WebGL canvas using its keyboard and pointer
// events. Synthetic clock for uniform capture intervals, never for FPS claims.
import {chromium} from 'playwright'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdirSync,writeFileSync,renameSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
// --proof plays the full paths but writes only their first and last JPEG.
// A finished film is installed only after all paths and the encoder succeed.
const proof=process.argv.includes('--proof')
const base=process.argv.slice(2).find(x=>!x.startsWith('--'))??'http://127.0.0.1:52494/'
const version=JSON.parse(readFileSync('package.json','utf8')).version
const dir=proof?'build/walkthrough/'+version:'release/'+version
mkdirSync(dir,{recursive:true})
const metadata='comment=Coastal terrain derived in part from Haifa Oceanographic Institute air dec 2021 by Eldar Eldadi (CC BY-SA 4.0 https://creativecommons.org/licenses/by-sa/4.0/). Saloon, Estate and Hatchback adapted for Shikmona from Edinburgh Through the Lens (w1379, https://github.com/w1379/Edinburgh-Through-the-Lens, CC BY 4.0 https://creativecommons.org/licenses/by/4.0/).'
// The first mouse displacement is composed before the shot. Subsequent
// drags ease in and out while forward speed comes from the visitor controller.
// id, place, seconds, daylight, lead-in seconds, pan start/end, tilt start/end, strafe, observation
const shots=[
 ['01-passage','passage',23,true,0,0,0,0,0],
 ['02-boulders','boulders',4,true,0,-39,6,-28,6,false,true],
 ['03-lane','lane',5,true,3.5,117,-8,117,12],
 ['04-glass','facade',4.5,true,9.37,0,0,-38,-21],
 ['05-lab','gallery',4.5,true,2.75,82,67,-18,-5],
 ['06-shower','piers',4,false,0,52,-22,-25,-4,false,true],
 ['07-facade','facade',4,true,0,54,-45,-19,5,false,true]
]
// A continuous, human-height route, controlled only by W and dragging.
// The shoulder after the pier is narrower than the dry beach beyond it.
function passagePan(time){
 const s=(start,end)=>{let x=Math.max(0,Math.min(1,(time-start)/(end-start)));return x*x*(3-2*x)}
 const x=-64*s(5.83,6.51)+48*s(7.22,8.46)-25*s(9.34,12.66)+818*s(16.42,22.68)
 const y=12-55*s(3,6.5)+29*s(7.27,10.1)-29*s(10.2,13.91)+92*s(14,21.65)
 return [x,y]
}
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']})
let movie,done,completed=false
try{
 const page=await browser.newPage({viewport:{width:1600,height:1000}})
 const errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,750))})
 await page.addInitScript(()=>{
  const request=requestAnimationFrame.bind(window)
  let stopped=false,queue=[],clock=0
  window.requestAnimationFrame=fn=>stopped?queue.push(fn):request(t=>{if(stopped)queue.push(fn);else fn(t)})
  window.halt=()=>{stopped=true;clock=performance.now()}
  window.frame=()=>{
   const now=queue;queue=[];clock+=1000/60
   for(const f of now)f(clock)
  }
 })
 await page.goto(base+'?lang=ru#/tide/orbit/facade/walk')
 await page.waitForSelector('#harbor-live[data-ready=true]',{timeout:100000})
 const canvas=page.locator('#harbor-live canvas').first()
 await canvas.scrollIntoViewIfNeeded();await canvas.focus()
 await page.waitForTimeout(650)
 await page.evaluate(()=>window.halt())
 await page.waitForTimeout(200)
 const rect=await canvas.boundingBox(),sx=rect.x+rect.width*.5,sy=rect.y+rect.height*.5
 if(!proof){
  assert.deepEqual(errors,[],'WebGL failed before recording: '+errors.join('\n'))
  movie=spawn('ffmpeg',['-nostdin','-loglevel','error','-y','-framerate','30','-f','image2pipe','-c:v','mjpeg','-i','pipe:0','-an','-vf','pad=ceil(iw/2)*2:ceil(ih/2)*2','-c:v','libx264','-preset','veryfast','-crf','19','-pix_fmt','yuv420p','-metadata',metadata,'-movflags','+faststart',dir+'/walkthrough.part.mp4'],{windowsHide:true,stdio:['pipe','ignore','inherit']})
  done=once(movie,'exit')
 }
 const roll=steps=>page.evaluate(n=>{for(let j=0;j<n;j++)window.frame()},steps)
 for(const [name,place,seconds,day,lead,x0,x1,y0,y1,side,observe] of shots){
  if(proof&&process.argv.includes('--coast-only')&&!/strand|yard|passage/.test(place))continue
  await page.evaluate(([place,day,observe])=>{
   const choice=document.querySelector('#visitor-places')
   const mode=observe?'observe':'walk'
   choice.value=mode+':'+place
   if(!choice.value)throw Error('Missing route '+place)
   choice.dispatchEvent(new Event('change'))
   const button=document.querySelector('#harbor-day')
   if((button.getAttribute('aria-pressed')==='true')!==day)button.click()
   const live=document.querySelector('#harbor-live')
   if(live.dataset.visitorMode!==mode||live.dataset.currentSpot!==place)throw Error('No walking position '+place)
   live.querySelector('canvas').focus()
  },[place,day,observe])
  await roll(3)
  if(!observe)await page.keyboard.down('w')
  if(lead)await roll(Math.round(lead*60))
  // Sweep the planted bed while moving parallel to the stair, then
  // countersteer into the opening toward the sea in the closing shot.
  if(side)await page.keyboard.down('d')
  await page.mouse.move(sx,sy);await page.mouse.down()
  const count=Math.round(seconds*30)
  let start,end,prev,still=0,longest=0,priorFrame,repeats=0
  for(let i=0;i<count;i++){
   if(place==='passage'&&i===30*17)await page.keyboard.up('w')
   const t=i/(count-1),a=t*t*(3-2*t)
   const [dx,dy]=place==='passage'?passagePan(i/30):[x0+(x1-x0)*a,y0+(y1-y0)*a]
   await page.mouse.move(sx+dx,sy+dy)
   const capture=!proof||i===0||i===count-1||place==='passage'&&i%60===0
   const data=await page.evaluate(capture=>{
    window.frame();window.frame()
    const live=document.querySelector('#harbor-live')
    const c=live.querySelector('canvas')
    return {position:live.dataset.visitorPosition.split(',').map(Number),heading:live.dataset.visitorHeading,
     jpeg:capture?c.toDataURL('image/jpeg',.945).split(',')[1]:null}
   },capture)
   start??=data
   end=data
   if(prev&&!observe&&(place!=='passage'||i<30*17)){
    const dist=Math.hypot(data.position[0]-prev[0],data.position[2]-prev[2])
    still=dist<.006?still+1:0
    longest=Math.max(longest,still)
   }
   prev=data.position
   if(capture){
    if(!proof){
     repeats=data.jpeg===priorFrame?repeats+1:0
     priorFrame=data.jpeg
     assert(repeats<9,'Repeated video frame at '+name+' '+i)
    }
    const frame=Buffer.from(data.jpeg,'base64')
    if(frame.length<12000)throw Error('No frame at '+place+' '+i)
    if(proof)writeFileSync(dir+'/'+name+'-'+String(i).padStart(3,'0')+'.jpg',frame)
    else if(!movie.stdin.write(frame))await once(movie.stdin,'drain')
   }
  }
  await page.keyboard.up('w')
  if(place==='passage')assert(end.position[2]<-27,'Failed to emerge on the south beach')
  if(side)await page.keyboard.up('d')
  await page.mouse.up()
  console.log(name,start.position,start.heading,'→',end.position,end.heading,'still',longest)
  if(observe)assert.notEqual(start.heading,end.heading)
  assert(longest<9,'Stalled at '+name)
  if(!proof)assert.deepEqual(errors,[],'WebGL error at '+name+': '+errors.join('\n'))
 }
 assert.deepEqual(errors,[])
 completed=true
}finally{
 if(movie)movie.stdin.end()
 await browser.close()
 if(done){
  assert.equal((await done)[0],0)
  if(completed)renameSync(dir+'/walkthrough.part.mp4',dir+'/walkthrough.mp4')
 }
}
