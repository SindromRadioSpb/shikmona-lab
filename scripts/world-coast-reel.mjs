// Render the live Three.js scene at regular simulation times. This private
// Vite transform never enters the laboratory. No screen furniture or still
// image is composited into the shots.
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'

const proof=process.argv.includes('--proof'),dir='build/coast-reel',fps=30
const segments=[
 // camera, seconds, first clock, lighting, start and end magnification
 ['hillside',4,0,'day',1.064,.94],
 ['district',4,2.4,'day',1.06,.945],
 ['avenue',3,-1.58,'day',.93,1.24],
 ['railway',3,0,'day',1.06,1.12],
 ['flank',3,.79,'day',1.015,1.10],
 ['promenade',5,-.85,'day',1.05,1.12],
 ['tell',4,3.2,'day',1.12,1],
 ['canopy',4,6.5,'day',1.09,.96],
 ['survey',5,.1,'day',1.14,.925],
 ['anchorage',4,12,'day',1.07,.95],
 ['vessel',4,11,'day',1.16,.992],
 ['swash',3,3,'rain',1,.95],
 ['sanderlings',4,3.2,'day',1.11,1.02],
 ['lily',4,4.23,'sunset',1.05,.966],
 ['sea',6,10.7,'sunset',1.09,.943]
]
assert.equal(segments.reduce((v,row)=>v+row[1],0),60)
await mkdir(dir,{recursive:true})
const server=await createServer({configFile:'lab/vite.config.mjs',cacheDir:'../build/coast-reel/vite',server:{port:55668,hmr:false},plugins:[{
 name:'film',enforce:'pre',
 transform(code,id){
  if(!id.endsWith('/tide/exterior.ts'))return
  const anchor='  cacheMirror(water.water)'
  if(!code.includes(anchor))throw Error('Review the capture hook')
  return code.replace(anchor,`
   globalThis.reelFrame=(t,type,scale,u,first,wide)=>{
    if(first){
     gl.setPixelRatio(1);gl.setSize(wide,wide/2,false)
     cam.aspect=2
    }
    clock=type==='avenue'||type==='promenade'?t+2:t
    railStart=0;roadStart=type==='avenue'?2:0;parkStart=type==='promenade'?2:0
    gust.value=clock
    flight?.update(clock);moveTrain?.(clock);launch?.update(clock,day)
    sea.water.material.uniforms.time.value=clock
    const key=type==='flank'?'railway':type==='canopy'?'survey':type
    const lens=shot(key)
    cam.clearViewOffset()
    if(lens.shift)cam.setViewOffset(wide,wide/2,lens.shift[0]*wide,lens.shift[1]*wide/2,wide,wide/2)
    cam.position.set(...lens.eye)
    const aim=new T.Vector3(...lens.target)
    cam.fov=scale*lens.fov;cam.near=nearClip(key)
    if(type==='flank'){
     cam.position.copy(terrain.localToWorld(V(-201,17,-83)))
     aim.copy(terrain.localToWorld(V(-161+4*u,7,-65-3*u)))
     cam.fov=22*scale
    }else if(type==='canopy'){
     cam.position.set(57.25-.36*u,2.43+.17*u,-161.1+.18*u)
     aim.set(53.43,1.86,-156.11+.62*u);cam.fov=48*scale
    }else if(key==='tell'){
     cam.position.x-=1.6*u;cam.position.y+=1.58*u
    }else if(key==='survey'){
     cam.position.x=50.64+.28*u;cam.position.z=-146.42-.41*u
     aim.set(53.12,2.02,-150.11)
    }else if(key==='avenue'){
     aim.x+=2.36*u;aim.z+=.12*u
    }else if(key==='district'){
     cam.position.z+=8.*u
    }else if(key==='vessel'){
     aim.copy(launch.group.position);aim.y=3.39
    }
    cam.lookAt(aim);cam.updateProjectionMatrix();cam.updateMatrixWorld()
    rain.update(clock,cam.position)
    paint()
    return gl.domElement.toDataURL('image/jpeg',.976).split(',')[1]
   }
   `+anchor)
 }
}]})
await server.listen()
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']})
const errors=[]
let encoder
try{
 const page=await browser.newPage({viewport:{width:1580,height:998},reducedMotion:'reduce'})
 page.on('pageerror',e=>errors.push(e.stack))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,850))})
 await page.goto('http://127.0.0.1:55668/?lang=ru#/tide/orbit/hillside/photo/day')
 await page.locator('#harbor-live[data-ready=true]').waitFor({timeout:130000})
 if(!proof)encoder=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','-',
  '-vf','scale=1920:960:out_color_matrix=bt709,format=yuv420p','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709',
  '-c:v','libx264','-crf','16','-preset','fast','-threads','5','-movflags','+faststart',dir+'/picture.mp4'],
  {windowsHide:true,stdio:['pipe','inherit','inherit']})
 let previous='day',frames=0
 for(const [k,[type,length,t0,sky,from,to]] of segments.entries()){
  const key=type==='flank'?'railway':type==='canopy'?'survey':type
  if(sky!==previous){await page.click('#harbor-'+sky);previous=sky}
  await page.selectOption('#visitor-places','observe:'+key)
  await page.waitForTimeout(90)
  const count=proof?3:length*fps
  for(let i=0;i<count;i++){
   const u=i/(count-1),t=t0+(proof?u*(length-1/fps):i/fps)
   const args=[t,type,from+(to-from)*u,u,i===0,proof?1280:1920]
   const data=await page.evaluate(a=>window.reelFrame(...a),args)
   if(errors.length)throw Error(errors[0])
   const frame=Buffer.from(data,'base64')
   if(proof||i===Math.floor(.6*count))await writeFile(dir+'/'+k+'-'+(proof?i:'key')+'.jpg',frame)
   if(encoder&&!encoder.stdin.write(frame))await once(encoder.stdin,'drain')
   frames++
  }
  console.log(type,sky,frames)
 }
 if(encoder){
  const closed=once(encoder,'close')
  encoder.stdin.end()
  const [code]=await closed;assert.equal(code,0)
 }
 await writeFile(dir+'/shots.json',JSON.stringify({fps,segments,frames,errors},null,2))
}finally{
 if(encoder&&!encoder.stdin.writableEnded)encoder.stdin.end()
 await browser.close();await server.close()
}
