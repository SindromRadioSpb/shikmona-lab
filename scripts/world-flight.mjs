import {chromium} from 'playwright'
import {createServer} from 'vite'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const dir='build/flight'
mkdirSync(dir,{recursive:true})
const srv=await createServer({configFile:'lab/vite.config.mjs',cacheDir:'../build/flight/cache',server:{host:'127.0.0.1',port:55712,hmr:false},plugins:[{
 name:'flight-review',enforce:'pre',
 transform(code,id){
  if(id.endsWith('/tide/exterior.ts'))return code.replace('  cacheMirror(water.water)','  globalThis.survey={flight,cam,gl,paint,scene,T};cacheMirror(water.water)')
 }
}]})
await srv.listen()
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']})
try{
 const errors=[]
 const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'})
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)})
 page.on('console',m=>{if(m.type()==='error'||m.text().includes('Marine 3D')){console.log(m.text().slice(0,480));errors.push(m.text())}})
 await page.goto('http://127.0.0.1:55712/?lang=ru#/tide/orbit/sea/photo/day')
 await page.waitForSelector('#harbor-live[data-ready=true]',{timeout:120000})
 for(const [key,t] of [['sea',0],['sea',.78],['sea',1.13],['boulders',0],['boulders',1],['facade',0],['piers',1],['strand',0],['bird',.75],['low',.91],['high',1.10],['bank',3.41]]){
  const close=['bird','high','low','bank'].includes(key)
  if(!close)await page.selectOption('#visitor-places','observe:'+key)
  const shot=await page.evaluate(([t,close])=>{
   const {cam,gl,flight,paint,T}=window.survey
   flight.update(t)
   const bird=flight.group.children[0]
   if(close){
    cam.position.copy(bird.position).add(new T.Vector3(1.51,.61,1.03).applyQuaternion(bird.quaternion))
    cam.lookAt(bird.position);cam.fov=24;cam.clearViewOffset();cam.updateProjectionMatrix()
   }
   paint()
   return {weights:bird.morphTargetInfluences,url:gl.domElement.toDataURL('image/jpeg',.96)}
  },[t,close])
  writeFileSync(dir+'/'+key+'-'+t+'.jpg',Buffer.from(shot.url.split(',')[1],'base64'))
  console.log(key,t,shot.weights)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close();await srv.close()}
