// Capture at fixed simulation times in a private Vite build. See docs/LIVING-COAST.md.
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {mkdirSync,writeFileSync} from 'node:fs'
const dir='build/living/film'
mkdirSync(dir,{recursive:true})
const srv=await createServer({configFile:'lab/vite.config.mjs',cacheDir:'../build/living/film-cache',server:{host:'127.0.0.1',port:55642,hmr:false},plugins:[{
 name:'living',enforce:'pre',
 transform(code,id){
  if(id.endsWith('/tide/exterior.ts'))return code.replace('  cacheMirror(water.water)',`
   globalThis.film=(t,key,zoom)=>{
    clock=t;flight?.update(t);moveTraffic?.(t);moveTrain?.(t);launch?.update(t,day);gust.value=t;sea.water.material.uniforms.time.value=t
    if(key==='vessel'){followVessel();visitorLook()}
    if(key==='side'){
     cam.position.copy(terrain.localToWorld(V(-201,17,-83)))
     const target=terrain.localToWorld(V(-161,7,-65))
     cam.lookAt(target);cam.fov=22
    }else cam.fov=shot(key).fov*zoom
    cam.updateProjectionMatrix();cam.updateMatrixWorld();paint()
    return gl.domElement.toDataURL('image/jpeg',.95).split(',')[1]
   }
   cacheMirror(water.water)`)
 }
}]})
await srv.listen()
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage({viewport:{width:1680,height:1080},reducedMotion:'reduce'})
 page.on('pageerror',e=>console.error(e.stack))
 page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.error(m.text().slice(0,900))})
 await page.goto('http://127.0.0.1:55642/?lang=ru#/tide/orbit/hillside/photo/day')
 await page.waitForSelector('#harbor-live[data-ready=true]',{timeout:120000})
 let index=0
 for(const [key,start,n] of [['hillside',0,72],['railway',0,87],['side',.85,62],['vessel',4,103],['swash',10,76]]){
  if(key!=='side')await page.selectOption('#visitor-places','observe:'+key)
  for(let i=0;i<n;i++){
   const img=await page.evaluate(a=>window.film(...a),[start+i/24,key,1-.045*i/n])
   writeFileSync(dir+'/'+String(index++).padStart(4,'0')+'.jpg',Buffer.from(img,'base64'))
  }
  console.log(key,index)
 }
}finally{await browser.close();await srv.close()}
