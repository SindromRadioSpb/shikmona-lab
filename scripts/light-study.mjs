// Production shaders with fixed, review-only camera positions. Both trees
// use identical poses. Weather transitions use the actual station UI.
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const [name,...requested]=process.argv.slice(2)
const dir='build/light/'+name
const source=process.env.REFERENCE_TREE||'.'
const mobile=requested.includes('--touch')
const port=mobile?55719:55718
mkdirSync(dir,{recursive:true})
const report={errors:[],views:{}}
const srv=await createServer({configFile:resolve(source,'lab/vite.config.mjs'),cacheDir:resolve(dir,'cache'),server:{host:'127.0.0.1',port,strictPort:true,hmr:false},plugins:[{
 name:'studies',enforce:'pre',
 transform(code,id){
  if(id.endsWith('/tide/harbor/fieldCamera.ts')&&requested.includes('--finite')){
   return code.replace('renderer.setRenderTarget(contacts);',`
    const check=new Uint16Array(width*height*4)
    renderer.readRenderTargetPixels(frame,0,0,width,height,check)
    let nonfinite=0,dark=0,glare=0
    for(let i=0;i<check.length;i+=4){
     if((check[i]&31744)===31744||(check[i+1]&31744)===31744||(check[i+2]&31744)===31744)nonfinite++
     if(check[i]+check[i+1]+check[i+2]===0)dark++
     if((check[i]&32767)>19456)glare++
    }
    globalThis.lightCheck={nonfinite,dark,glare}
    renderer.setRenderTarget(contacts);`)
  }
  if(id.endsWith('/tide/exterior.ts')){
   assert(code.includes('  cacheMirror(water.water)'))
   return code.replace('  cacheMirror(water.water)',`
    globalThis.survey={T,gl,scene,cam,nav,control,paint,observeAt,walkGround,lighting,shot,
      setTime(t){clock=t;gust.value=t;if(typeof moveTraffic!=='undefined')moveTraffic(t);flight?.update(t);rain.update(t,cam.position);sea.water.material.uniforms.time.value=t}
    }
    cacheMirror(water.water)`)
  }
 }
}]})
await srv.listen()
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist','--enable-precise-memory-info']})
const views={
 bridge:[[-309,62,169],[-246,11,225],20],
 boulevard:[[-172,48,62],[-238,7,173],27],
 coastRoad:[[-220,55,141],[-245,6,202],49],
 overlook:[[-115,30,120],[-380,76,217],27],
 lock:[[-28.60,4.35,-8.69],[-28.2,3.74,-8.465],49],
 lens:[[-27.21,3.34,-13.175],[-26.28,3.157,-13.44],50],
 clouds:[[54,2.4,-63],[121,35,-113],39],telecloud:[[52,3,-62],[125,32,-112],17],
 horizon:[[54,2.4,-63],[645,2.4,-527],47],
 sun:[[55,2.2,-44],[90,80.2,-97],45],
 reef:[[81,2,-119],[0,8,0],47],
 west:[[22,29,22],[-86,8,-26],52],seafront:[[45,13,77],[-5,10,0],35],
 carmel:[[-28,4.32,-8.5],[-184,21,-6],35],
 atrium:[[-36.4,4.34,-8.46],[-28,4.14,-8.46],55],
 lobby:[[-29.83,4.34,-8.46],[-28,4.08,-8.4],56],
 terrace:[[-52,3.41,-8.46],[-27,5.31,-8.46],52],
 path:[[-45,3.41,-8.46],[-40,2.37,-8.46],55],
 quay:[[11.72,2,-1.95],[13.48,1.33,-10.9],55],
 spray:[[12.08,2,-5.81],[12.53,.75,-8.49],56],
 road:[[-60,3.3345,8.55],[-39,0,10.35],55],
 runoff:[[-55,3.356,8.78],[-49,.99,10.53],55],
 macadam:[[-52,3.37,10.81],[-51,1.69,11.96],55],
 drain:[[-52.6,3.293,-10.94],[-56,.31,-11.8],54],
 parking:[[-57,3.326,-9.32],[-47,2.02,-12.99],54],
 shade:[[-32,3.32,-20.31],[-27,3.9,-21.42],60],
 rail:[[-43.3,3.42,-8.89],[-40.71,2.58,-9.72],55],
 step:[[-41.2,3.644,-8.45],[-40.7,2.36,-8.96],53],
 gate:[[-16.45,3.23,-29.34],[-18.74,2.28,-26.59],52],
 wood:[[-14.12,3.20,-28.31],[-15.01,1.89,-26.89],55],
 lid:[[-51.64,3.38,11.89],[-51,2.79,13.17],55],
 hinge:[[-15.37,3.2,-27.84],[-16.29,2.78,-26.47],44],
 shadeWall:[[-53,3.37,7.83],[-53,2.81,6.34],55],
 granite:[[13.05,1.965,-12.803],[15.55,.13,-19.55],55],
 shingle:[[14,2.73,-29],[-3,8.5,-12.6],55],
 hedge:[[-56.8,3.365,8.69],[-57.3,2.53,5.93],56],
 edge:[[-53.1,3.363,10.61],[-50.66,2.68,13.44],55],
 verge:[[-51.24,3.38,11.519],[-46.05,1.48,13.7],55],
 cabinet:[[-51.9,3.38,12.16],[-50.97,2.96,13.25],55],
 lifering:[[-47.7,3.38,10.74],[-46.1,2.92,14.16],52],
 pavement:[[-54.3,3.38,10.94],[-53,1.74,12.67],44],
 footway:[[-48.89,3.49,13.39],[-45,1.96,13.84],53],
 post:[[-45.6,3.495,13.18],[-44.51,2.31,14.51],54],
 detailCycle:[[-35.96,3.47,12.71],[-35.15,2.35,14.22],50],
 handlebar:[[-34.53,3.28,13.51],[-34.89,2.71,14.45],44],
 yellow:[[-32.38,3.38,11.42],[-31.25,2.63,14.09],53],
 clip:[[-44.84,3.5,13.72],[-45.2,3.13,14.51],47],
 cover:[[-49.1,3.38,10.95],[-48.53,1.704,11.6],37],
 cycle:[[-39,3.38,11.53],[-35.5,2.39,14.11],54],
 crossRoad:[[-45,3.38,10.19],[-61,2.79,8.5],55],
 roadside:[[-64.4,3.32,7.49],[-45,6.44,8.7],55]
}
try{
 const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1560,height:960},reducedMotion:'reduce',isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1})
 p.on('pageerror',e=>{report.errors.push(e.message);console.log(e.message)})
 p.on('console',m=>{if(m.type()==='error'||m.text().includes('Marine 3D')){report.errors.push(m.text().slice(0,700));console.log(m.text().slice(0,700))}})
 await p.goto(srv.resolvedUrls.local[0]+'?lang=ru#/tide/orbit/sea/photo/day')
 await p.waitForSelector('#harbor-live[data-ready=true]',{timeout:150000})
 let clear=true
 const chosen=requested.filter(k=>!k.startsWith('--'))
 for(const k of chosen.length?chosen:[...Object.keys(views),'rain','quay','spray','road','runoff','macadam','parking','terrace','atrium','clouds','seafront','reef','drain','shadeWall']){
  if(k==='rain'||k==='day'){if((k==='day')!==clear){await p.click('#harbor-day');clear=!clear}continue}
  const [key,ts]=k.split('@'),id=k+(clear?'':'-rain')
  const result=await p.evaluate(([pose,t,key])=>{
   const {cam,gl,paint,control,setTime,scene,T,shot,observeAt}=window.survey
   if(!pose)observeAt(key,false)
   const source=pose?null:shot(key)
   const [eye,aim,fov]=pose||[source.eye,source.target,source.fov]
   cam.position.set(...eye);cam.near=key==='hillside'?12:key==='aerial'?8:key==='headland'?4:.075
   control.target.set(...aim);cam.lookAt(control.target);cam.fov=fov;cam.clearViewOffset();cam.updateProjectionMatrix()
   setTime(t);paint()
   return {light:window.lightCheck,url:gl.domElement.toDataURL('image/jpeg',.96),eye,aim,fov,objects:gl.info.memory.geometries,textures:gl.info.memory.textures,programs:gl.info.programs.length}
  },[views[key],+(ts||0),key])
  const {url,...rest}=result;report.views[id]=rest
  writeFileSync(dir+'/'+id+'.jpg',Buffer.from(url.split(',')[1],'base64'))
  console.log(id,result.light||"")
 }
 assert.deepEqual(report.errors,[])
}finally{
 writeFileSync(dir+'/log.json',JSON.stringify(report,null,2))
 await browser.close();await srv.close()
}
