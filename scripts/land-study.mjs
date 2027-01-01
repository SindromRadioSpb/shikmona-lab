// Free cameras for the vegetation work, one page load per run.
//   OUT=build/land/r1 node scripts/land-study.mjs 'name:x,y,z,tx,ty,tz,fov[,light]' ...
//   node scripts/land-study.mjs plan          top-down render and habitat grid
//   y and ty are heights above the local ground when written with a leading +.
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {gpuSlot} from './gpu-slot.mjs'
const args=process.argv.slice(2),dir=resolve(process.env.OUT??'build/land/now'),touch=process.env.TOUCH==='1';mkdirSync(dir,{recursive:true})
const srv=await createServer({configFile:resolve('lab/vite.config.mjs'),logLevel:'error',cacheDir:resolve('build/land/cache'),server:{host:'127.0.0.1',port:0,strictPort:false,hmr:false},plugins:[{name:'land-study',enforce:'pre',transform(code,id){
 if(!id.endsWith('/tide/exterior.ts'))return
 assert(code.includes('  cacheMirror(water.water)'))
 return code.replace('  cacheMirror(water.water)',`  globalThis.survey={T,gl,scene,cam,nav,walkGround,terrain,campus,yard,palms,plains,coastHabitat,sun,
   free(e,t,f){visitorMode='observe';tracking=false;cam.position.set(...e);({yaw,pitch}=orientation(cam.position,V(...t)));cam.fov=f;cam.near=.1;lensShift=undefined;frame();cam.updateProjectionMatrix();
    sunSpot.set(Math.round(e[0]/4)*4,0,Math.round(e[2]/4)*4);visitorLook();sun.target.position.copy(sunSpot);sun.position.copy(sunRay).add(sunSpot);sun.target.updateMatrixWorld();sun.updateMatrixWorld();gl.shadowMap.needsUpdate=true;paint()},
   light(l){day=l!=='rain';sunset=l==='sunset';lighting()},
   setTime(t){clock=t;gust.value=t;sea.water.material.uniforms.time.value=t}}
  cacheMirror(water.water)`)
}}]})
await srv.listen()
const free=await gpuSlot(!!process.env.COST),browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']}),errors=[],from=Date.now()
try{
 const context=await browser.newContext(touch?{viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true,reducedMotion:'reduce'}:{viewport:{width:1440,height:810},deviceScaleFactor:1,reducedMotion:'reduce'})
 const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error'||/Shader Error/.test(m.text()))errors.push(m.text().slice(0,1800))})
 await page.goto(srv.resolvedUrls.local[0]+'?lang=ru#/tide/orbit/strand/photo/day');await page.waitForSelector('#harbor-live[data-ready=true]',{timeout:100000})
 await page.addStyleTag({content:'body>*:not(#x){visibility:hidden}#harbor-live{visibility:visible!important;position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;z-index:99999}#harbor-live canvas{visibility:visible!important}'})
 await page.waitForTimeout(400)
 for(const a of args){
  if(a==='plan'){
   const out=await page.evaluate(()=>{
    const {T,gl,scene,walkGround,nav,coastHabitat}=survey,x0=-230,z0=-190,S=300,N=2000
    const cam=new T.OrthographicCamera(-S/2,S/2,S/2,-S/2,1,500);cam.position.set(x0+S/2,300,z0+S/2);cam.up.set(0,0,-1);cam.lookAt(x0+S/2,0,z0+S/2);cam.layers.enableAll()
    const fog=scene.fog;scene.fog=null;const old=gl.getSize(new T.Vector2()),r=gl.getPixelRatio();gl.setPixelRatio(1);gl.setSize(N,N,false);gl.render(scene,cam);const img=gl.domElement.toDataURL('image/jpeg',.9).split(',')[1];gl.setPixelRatio(r);gl.setSize(old.x,old.y);scene.fog=fog
    const h=coastHabitat(),n=300,grid=[]
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=x0+i+.5,z=z0+j+.5,y=walkGround(x,z),p=h(x,z);grid.push([+y.toFixed(2),+p.setback.toFixed(1),+p.brush.toFixed(2),+p.path.toFixed(2),p.blocked?1:0,nav.position(x,z,y)?1:0,nav.paved(x,z,nav.floorBelow(x,z,y+.3)??y)?1:0])}
    return {img,grid}
   });writeFileSync(dir+'/plan.jpg',Buffer.from(out.img,'base64'));writeFileSync(dir+'/plan.json',JSON.stringify(out.grid));continue
  }
  const [name,spec]=a.split(':'),v=spec.split(','),light=v[7]??'day'
  const at=await page.evaluate(({v,light})=>{survey.light(light);survey.setTime(7);const g=(x,y,z)=>y.startsWith('+')?survey.walkGround(x,z)+Number(y):Number(y),x=+v[0],z=+v[2],tx=+v[3],tz=+v[5],e=[x,g(x,v[1],z),z];survey.free(e,[tx,g(tx,v[4],tz),tz],+v[6]);return e},{v,light})
  await page.waitForTimeout(250);await page.evaluate(()=>{dispatchEvent(new Event('x'))})
  await page.screenshot({path:`${dir}/${name}.jpg`,type:'jpeg',quality:92})
  if(process.env.COST){
   // Frame time with everything, then without the thickets, without the meadow and without both.
   const ms=await page.evaluate(()=>{
    const g=survey.gl,c=g.getContext(),px=new Uint8Array(4),e=survey.cam.position.toArray(),d=new survey.T.Vector3();survey.cam.getWorldDirection(d)
    const to=e.map((q,k)=>q+d.getComponent(k)*9),fov=survey.cam.fov,parts=survey.plains.group.children,bush=parts.filter(o=>o.name==='Shore thickets'),sward=parts.filter(o=>!bush.includes(o))
    g.info.autoReset=false
    const run=(a,b)=>{bush.forEach(o=>o.visible=a);sward.forEach(o=>o.visible=b);const t=[];for(let i=0;i<34;i++){g.info.reset();const s=performance.now();survey.free(e,to,fov);g.setRenderTarget(null);c.readPixels(0,0,1,1,c.RGBA,c.UNSIGNED_BYTE,px);t.push(performance.now()-s)}return [+t.slice(4).sort((a,b)=>a-b)[12].toFixed(1),g.info.render.calls,+(g.info.render.triangles/1e6).toFixed(2)].join(' ms, ').replace(/, ([^,]*)$/,' calls, $1 M')}
    const out=[run(true,true),run(false,true),run(true,false),run(false,false)];run(true,true);return out.join(' | ')})
   console.log(name,'ms',ms)
  }else console.log(name,at.map(q=>+q.toFixed(2)).join(' '))
 }
 console.log('ms',Date.now()-from,errors.length?'ERRORS '+[...new Set(errors)].join('\n'):'no errors')
}finally{await browser.close();free();await srv.close()}
