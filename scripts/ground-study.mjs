// Fixed eye-level study cameras for the ground between the beach and Carmel.
// One page load serves every requested view, so before/after passes stay short.
//   node scripts/ground-study.mjs LABEL [rain] [touch] [map] [view ...]
// REFERENCE_TREE selects another working tree with the same cameras.
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const [label='now',...args]=process.argv.slice(2)
const source=process.env.REFERENCE_TREE||'.'
const flag=name=>args.includes(name)
const dir=resolve('build/ground',label);mkdirSync(dir,{recursive:true})
// [x, z, yaw°, pitch°] in the walking frame. Yaw 0 looks along -z, 90 along +x.
export const views={
 beachInland:[22,-62,-90,-6],beachDown:[18,-60,-90,-38],bermWest:[8,-58,-90,-5],
 duneSouth:[-8,-60,-100,-8],duneDown:[-8,-60,-100,-45],fieldWest:[-30,-55,-90,-5],
 fieldDown:[-30,-55,-60,-50],farField:[-70,-60,-90,-4],farDown:[-70,-60,-90,-42],
 back:[-60,-55,60,-6],hillFoot:[-110,-40,-90,2],hillDown:[-110,-40,-100,-35],
 roadside:[-120,0,-90,0],northLawn:[-70,25,-120,-6],northDown:[-70,25,-120,-40],
 verge:[-6,-66,-20,-8],bushNear:[-14,-62,-75,-14],treeNear:[-66,-58,-60,8],trackWest:[-24,-47,-90,-4],
 yardEdge:[-40,-32,-120,-10],southWalk:[-20,-90,-60,-6],southCarmel:[10,-90,-75,2]
}
const chosen=args.filter(a=>views[a]);const list=chosen.length?chosen:Object.keys(views)
const srv=await createServer({configFile:resolve(source,'lab/vite.config.mjs'),logLevel:'error',cacheDir:resolve('build/ground/cache-'+(process.env.REFERENCE_TREE?'ref':'own')),
 server:{host:'127.0.0.1',port:0,strictPort:false,hmr:false},plugins:[{name:'ground-study',enforce:'pre',transform(code,id){
  if(!id.endsWith('/tide/exterior.ts'))return
  assert(code.includes('  cacheMirror(water.water)'))
  return code.replace('  cacheMirror(water.water)',`  globalThis.survey={T,gl,scene,cam,nav,walkGround,terrain,campus,sun,
   paint,look(x,z,y,p){const eye=nav.spawn(x,z,walkGround(x,z),3);{const at=eye??V(x,walkGround(x,z)+EYE_HEIGHT,z);if(typeof walker!=='undefined'){walker.place(at);rig.reset()}else cam.position.copy(at)}yaw=y*Math.PI/180;pitch=p*Math.PI/180;cam.fov=visitorFov(cam.aspect);cam.near=.045;lensShift=undefined;frame();visitorLook();if(typeof aimSun!=='undefined')aimSun();globalThis.plains?.update(cam);paint();return [...cam.position.toArray(),!!eye]},
   setTime(t){clock=t;gust.value=t;sea.water.material.uniforms.time.value=t}}
  cacheMirror(water.water)`)
 }}]})
await srv.listen()
const url=srv.resolvedUrls.local[0]
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist','--use-angle=d3d11']})
const started=Date.now()
try{
 const touch=flag('touch')
 const context=await browser.newContext({viewport:touch?{width:390,height:844}:{width:1280,height:720},deviceScaleFactor:1,hasTouch:touch,isMobile:touch,reducedMotion:'reduce'})
 const page=await context.newPage(),errors=[]
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error'||/THREE\.WebGLProgram|Shader Error/.test(m.text()))errors.push(m.text().slice(0,2600))})
 await page.goto(url+'?lang=ru#/tide/orbit/strand/walk/'+(flag('rain')?'rain':'day'))
 await page.waitForSelector('#harbor-live[data-ready=true]',{timeout:90000})
 const loaded=Date.now()-started
 await page.addStyleTag({content:'body>*:not(#x){visibility:hidden}#harbor-live{visibility:visible!important;position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;z-index:99999}#harbor-live canvas{visibility:visible!important}'})
 await page.waitForTimeout(500)
 if(flag('map')){
  const png=await page.evaluate(()=>{
   const {nav,walkGround}=survey,W=520,H=360,c=document.createElement('canvas');c.width=W*2;c.height=H*2
   const g=c.getContext('2d'),x0=-170,z0=-105,s=.42
   for(let j=0;j<H;j++)for(let i=0;i<W;i++){
    const x=x0+i*s,z=z0+j*s,y=walkGround(x,z),p=nav.position(x,z,y)
    g.fillStyle=p?`hsl(${100-y*4},50%,${35+y*2}%)`:y<.16?'#246':'#722';g.fillRect(i*2,j*2,2,2)
   }
   g.fillStyle='#fff';g.font='14px sans-serif'
   for(let x=-160;x<45;x+=20)g.fillText(x,(x-x0)/s*2,12);for(let z=-100;z<45;z+=20)g.fillText(z,0,(z-z0)/s*2)
   return c.toDataURL().split(',')[1]
  });writeFileSync(resolve(dir,'map.png'),Buffer.from(png,'base64'))
 }
 for(const name of list){
  const at=await page.evaluate(v=>{survey.setTime(7);return survey.look(...v)},views[name])
  await page.waitForTimeout(120);await page.evaluate(v=>survey.look(...v),views[name])
  await page.screenshot({path:resolve(dir,name+'.jpg'),type:'jpeg',quality:90})
  console.log(name,at.map(v=>typeof v==='number'?+v.toFixed(2):v).join(' '))
 }
 if(flag('cost')){
  // Milliseconds of a complete, synchronised frame while stepping forward.
  const cost=await page.evaluate(views=>{
   const g=survey.gl,c=g.getContext(),px=new Uint8Array(4),out={},sync=()=>{g.setRenderTarget(null);c.readPixels(0,0,1,1,c.RGBA,c.UNSIGNED_BYTE,px)}
   for(const [name,[x,z,y,p]] of Object.entries(views)){
    const t=[];for(let i=0;i<26;i++){survey.setTime(7+i*.05);const a=performance.now();survey.look(x-i*.09,z,y,p);sync();t.push(performance.now()-a)}
    out[name]=+t.slice(6).sort((a,b)=>a-b)[10].toFixed(1)
   }
   return out
  },Object.fromEntries(['beachInland','duneSouth','farField','hillFoot','yardEdge'].map(k=>[k,views[k]])))
  console.log('ms',JSON.stringify(cost))
 }
 const info=await page.evaluate(()=>{const g=survey.gl;g.info.autoReset=false;g.info.reset();g.setRenderTarget(null);g.render(survey.scene,survey.cam);return ({calls:survey.gl.info.render.calls,tris:survey.gl.info.render.triangles,geometries:survey.gl.info.memory.geometries,textures:survey.gl.info.memory.textures})})
 console.log('loaded ms',loaded,'total ms',Date.now()-started,JSON.stringify(info),errors.length?'ERRORS '+errors.join('\n'):'no errors')
}finally{await browser.close();await srv.close()}
