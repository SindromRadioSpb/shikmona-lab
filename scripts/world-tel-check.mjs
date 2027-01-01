import {createServer} from 'vite'
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const out='build/promenade/'+(process.argv[2]||'walk-check')
await mkdir(out,{recursive:true})
const errors=[]
const mobile=process.argv.includes('--touch')
const server=await createServer({configFile:'lab/vite.config.mjs',cacheDir:'../build/promenade/check-cache',server:{port:55665,hmr:false},plugins:[{
 name:'tel-inspection',enforce:'pre',
 transform(code,id){
  if(id.endsWith('/tide/exterior.ts'))return "import {telPath as trail} from './harbor/telPath'\n"+code.replace('  cacheMirror(water.water)',`
   globalThis.inspectTel={trail,T,nav,cam,gl,scene,walkGround,people,
    timer(seconds){
     clock=seconds;parkStart=railStart=roadStart=0;gust.value=clock
     flight?.update(clock);moveTrain?.(clock);launch?.update(clock,day)
     sea.water.material.uniforms.time.value=clock
    },
    look(point,target,lens){
     cam.position.copy(point);cam.lookAt(target);cam.fov=lens;cam.near=.075
     cam.clearViewOffset();cam.updateProjectionMatrix();cam.updateMatrixWorld()
     sun.target.position.copy(point);sun.position.copy(sunRay).add(point)
     sun.target.updateMatrixWorld();sun.updateMatrixWorld();gl.shadowMap.needsUpdate=true
     paint()
    },paint
   }
   cacheMirror(water.water)`)
 }
}]})
await server.listen()
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage(mobile?
  {viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true,reducedMotion:'reduce'}:
  {viewport:{width:1520,height:960},reducedMotion:'reduce'})
 page.on('pageerror',e=>errors.push(e.stack))
 page.on('console',m=>{if(m.type()==='error'||m.text().includes('Shader Error')){console.error(m.text().slice(0,700));errors.push(m.text().slice(0,700))}})
 await page.goto('http://127.0.0.1:55665/?lang='+(mobile?'he':'ru')+'#/tide/orbit/promenade/walk/day')
 await page.waitForSelector('#harbor-live[data-ready=true]',{timeout:100000})
 const report=await page.evaluate(()=>{
  const {T,trail,nav,walkGround}=window.inspectTel
  const lines=[]
  for(const offset of [-.68,0,.68]){
   const start=trail.sample(0,offset)
   let pos=nav.spawn(start.x,start.z,start.y,.06)
   let firstMissing=0,fails=0,err=0,maxD=0,maxStep=0,maxS=0,maxGap=0,where=0
   const snags=[]
   for(let j=0;j<=Math.ceil(trail.length/.14);j++){
    const d=j*.14,next=trail.sample(d,offset),bed=walkGround(next.x,next.z)
    const projected=nav.position(next.x,next.z,bed)
    const walked=pos?nav.move(pos,next.x-pos.x,next.z-pos.z):undefined
    const distance=walked?Math.hypot(walked.x-next.x,walked.z-next.z):99
    const feet=(projected?.y??1.68)-1.68
    if(!projected||distance>.044){
     if(!firstMissing||d-firstMissing>.25)snags.push([+d.toFixed(2),next.x,next.z,bed,feet,distance])
     firstMissing=d;fails++
    }
    if(projected&&distance>err){err=distance;maxD=d}
    if(pos&&walked&&Math.abs(walked.y-pos.y)>maxStep){maxStep=Math.abs(walked.y-pos.y);maxS=d}
    const mismatch=Math.abs(next.y-feet)
    if(projected&&mismatch>maxGap){maxGap=mismatch;where=d}
    pos=distance>.044?projected:walked
   }
   lines.push({offset,fails,maxGap,where,err,maxD,maxStep,maxS,snags:snags.slice(0,18)})
  }
  return {length:trail.length,summit:trail.summit,lines}
 })
 console.log(JSON.stringify(report).slice(0,1700))
 const capture=async (name,request)=>{
  const data=await page.evaluate(request=>{
   const {T,trail,gl,look,paint,timer,cam,walkGround,nav}=window.inspectTel
   timer(request.t??0)
   if(request.at!==undefined){
    const {at,way=1,side=0}=request
    const eye=trail.sample(at,side),target=trail.sample(at+way*(request.reach??8),side)
    const floor=nav.position(eye.x,eye.z,walkGround(eye.x,eye.z))
    if(floor)eye.y=floor.y
    else eye.y+=1.68
    target.y+=1.24
    look(eye,target,request.fov??(innerWidth<650?68:55))
   }else if(request.view){
    const [eye,target,lens]=request.view
    look(new T.Vector3(...eye),new T.Vector3(...target),lens)
   }else paint()
   return gl.domElement.toDataURL('image/jpeg',.95)
  },request)
  await writeFile(out+'/'+name+'.jpg',Buffer.from(data.split(',')[1],'base64'))
 }
 if(process.argv.includes('--sunset'))await page.click('#harbor-sunset')
 await capture('arrival',{})
 for(const t of [1.8,3,5.5,11,30,59])await capture('time-'+t,{t})
 if(process.argv.includes('--path')){
  for(let at=0;at<report.length;at+=12)await capture('path-'+at,{at,t:at/2.8})
  for(const at of [6,32,70,80,108,123,133,160,190,208,249,262,282,301])await capture('back-'+at,{at,way:-1,t:at/1.35})
 }
 if(process.argv.includes('--poses')){
  const views=JSON.parse(await (await import('node:fs/promises')).readFile('build/promenade/poses.json','utf8'))
  for(const [name,request] of Object.entries(views))await capture(name,request)
 }
 if(process.argv.includes('--spots')){
  for(const name of ['promenade','survey','tell','crab','shoal','cycle','weatherstation','yacht','railway','avenue','district','sanderlings','lily','anchorage','hillside','sea','vessel','strand','headland','aerial']){
   await page.selectOption('#visitor-places','observe:'+name)
   await capture('spot-'+name,{})
  }
 }
 await writeFile(out+'/walk.json',JSON.stringify({...report,errors},null,2))
 assert.deepEqual(errors,[])
 assert(report.lines.every(line=>!line.fails))
}finally{await browser.close();await server.close()}
