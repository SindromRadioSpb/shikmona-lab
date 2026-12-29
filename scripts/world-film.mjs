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
 ['00-facade','facade',4,true,0,62,-62,-18,7,false,true],
 ['01-boulders','boulders',4,true,0,-39,6,-28,6,false,true],
 ['01-strand','strand',5,true,0,0,-23,-88,14],
 ['02-yard','yard',4.5,true,1,-73,34,2,29],
 ['03-lane','lane',5.5,true,4,10,-32,-78,12],
 ['04-garden','facade',4,true,5.6,240,204,-148,-24,true],
 ['05-stairs','facade',5,true,8.8,0,0,-32,1],
 ['06-passage','passage',5,true,0,33,-313,16,-19]
]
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
  movie=spawn('ffmpeg',['-nostdin','-loglevel','error','-y','-framerate','30','-f','image2pipe','-c:v','mjpeg','-i','pipe:0','-an','-vf','pad=ceil(iw/2)*2:ceil(ih/2)*2','-c:v','libx264','-preset','veryfast','-crf','16','-pix_fmt','yuv420p','-metadata',metadata,'-movflags','+faststart',dir+'/walkthrough.part.mp4'],{windowsHide:true,stdio:['pipe','ignore','inherit']})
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
   if(place==='passage'&&i===Math.floor(count/2))await page.keyboard.down('a')
   const t=i/(count-1),a=t*t*(3-2*t)
   await page.mouse.move(sx+x0+(x1-x0)*a,sy+y0+(y1-y0)*a)
   const capture=!proof||i===0||i===count-1
   const data=await page.evaluate(capture=>{
    window.frame();window.frame()
    const live=document.querySelector('#harbor-live')
    const c=live.querySelector('canvas')
    return {position:live.dataset.visitorPosition.split(',').map(Number),heading:live.dataset.visitorHeading,
     jpeg:capture?c.toDataURL('image/jpeg',.945).split(',')[1]:null}
   },capture)
   start??=data
   end=data
   if(prev&&!observe){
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
    if(proof)writeFileSync(dir+'/'+name+(i?'-end':'-start')+'.jpg',frame)
    else if(!movie.stdin.write(frame))await once(movie.stdin,'drain')
   }
  }
  await page.keyboard.up('w')
  if(place==='passage')await page.keyboard.up('a')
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
