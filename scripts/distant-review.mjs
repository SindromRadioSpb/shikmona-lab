import {chromium} from 'playwright'
import {createServer} from 'vite'
import {mkdirSync,writeFileSync} from 'node:fs'
const summary={positions:{},errors:[]}
const dir='build/ground/'+(process.argv[2]??'new')
mkdirSync(dir,{recursive:true})
const srv=await createServer({configFile:'lab/vite.config.mjs',cacheDir:'../build/distant/cache',server:{host:'127.0.0.1',port:52362,hmr:false},plugins:[{
 name:'survey',enforce:'pre',
 transform(code,id){
  if(id.endsWith('/tide/exterior.ts'))return code.replace('  cacheMirror(water.water)',`
   globalThis.survey={T,gl,cam,scene,campus,palms,passage,terrain,shore,yard,nav,walkGround,paint,lighting,captureView,shot,groundHeight}
   cacheMirror(water.water)`)
 }
}]})
await srv.listen()
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']})
try{
 const touch=dir.endsWith('-mobile'),profile=dir.includes('perf-')
 const page=await browser.newPage(touch?{viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true}:{viewport:{width:1440,height:920}})
 page.on('pageerror',e=>{summary.errors.push(e.message);console.error(e.stack)})
 page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.error(m.text().slice(0,900))})
 page.on('console',m=>{if(m.type()==='error'||m.text().includes('Program Info Log'))summary.errors.push(m.text().slice(0,900))})
 await page.goto('http://127.0.0.1:52362/?lang=ru#/tide/orbit/yard/walk/day')
 await page.waitForSelector('#harbor-live[data-ready=true]',{timeout:120000})
 summary.survey=await page.evaluate(()=>{
  const {T,terrain,groundHeight,gl}=window.survey
  const matrix=new T.Matrix4(),instance={},profile=[]
  let raised=0,trees=0,maxLift=-Infinity
  terrain.traverseVisible(mesh=>{
   if(!mesh.isInstancedMesh)return
   const vegetation=mesh.geometry.hasAttribute('leafCell')||/^distant · (Carob|Pine|Cypress|RoadPalm)$/.test(mesh.name)
   if(!vegetation&&!mesh.name.startsWith('distant'))return
   const amount=mesh.count
   instance[mesh.name]=(instance[mesh.name]??0)+amount
   if(!vegetation)return
   for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,matrix)
    const [x,y,z]=matrix.elements.slice(12,15),height=groundHeight(x,z)
    const lift=y-height
    if(!Number.isFinite(lift)||lift>.005)raised++
    maxLift=Math.max(maxLift,lift);trees++
   }
  })
  const az=38*Math.PI/180,cs=Math.cos(az),sn=Math.sin(az)
  for(let z=-130;z>=-252;z-=2){
   let x=15
   while(x<110&&groundHeight(9+cs*x-sn*z,6+sn*x+cs*z)>0)x+=.25
   profile.push(x)
  }
  return {instance,trees,raised,maxLift,profile,heap:performance.memory.usedJSHeapSize,ready:performance.now(),drawSize:[gl.domElement.width,gl.domElement.height]}
 })
 if(summary.survey.raised)summary.errors.push('Floating plants: '+summary.survey.raised)
 const custom={
  bridge:[-269,56,143,-246,8,221,34],clearance:[-220,9,178,-245,9,223,31],
  field:[-42,0,-95,-97,-5,-70,55],ridge:[-18,0,-84,-79,-10,-116,55],
  meadow:[3,0,-68,-6,-3,-73,55],trail:[-20,0,-58,-40,0,-32,55],
  swale:[-13,0,-67,-7,1,-59,55],outlook:[23,0,-72,-55,3,-81,43],
  carmel:[9,32,-15,-610,46,-134,27],sunrise:[16,37,14,-505,52,-520,22],
  blocks:[-35,14,-72,-370,33,-136,14],heights:[35,31,-116,-550,85,350,16],
  town:[-99,122,-76,-470,34,-265,31],gardens:[-87,0,-65,-420,33,-115,29],
  rail:[-105,14,-74,-187,2,-161,33],neighbour:[-100,30,72,-450,42,246,18],
  bay:[59,4,127,-173,15,-280,31],bayside:[23,9,-162,-226,36,157,35],
  inland:[-330,246,139,-580,37,-347,45],north:[-82,12,88,-520,43,600,32]
 }
 const wanted=process.argv.slice(3)
 const keys=wanted.length?wanted:['aerial','hillside','headland','facade','tower','pools','rear','gallery','strand',...Object.keys(custom)]
 for(const key of keys){
  if(key==='rain'){await page.click('#harbor-day');continue}
  if(!custom[key]){
   await page.selectOption('#visitor-places','observe:'+key)
   await page.waitForTimeout(370)
  }
  const [image,pos]=await page.evaluate(input=>{
   const {T,cam,gl,nav,walkGround,paint}=window.survey
   if(input){
    const [x,y,z,tx,ty,tz,lens]=input
    const eye=y?new T.Vector3(x,y,z):nav.spawn(x,z,walkGround(x,z),1.5)
    if(!eye)throw Error('Unavailable review position '+input)
    cam.position.copy(eye)
    cam.lookAt(tx,ty,tz)
    cam.fov=lens
    cam.near=.065
    cam.clearViewOffset()
    cam.updateProjectionMatrix()
   }
   paint()
   return [gl.domElement.toDataURL('image/jpeg',.95),cam.position.toArray()]
  },custom[key])
  writeFileSync(dir+'/'+key+'.jpg',Buffer.from(image.split(',')[1],'base64'))
  summary.positions[key]={pos}
  if(key==='hillside')summary.silhouettes=await page.evaluate(()=>{
   const {T,cam,terrain}=window.survey
   const matrix=new T.Matrix4(),p=new T.Vector3(),tip=new T.Vector3(),scale=new T.Vector3(),instances=[]
   terrain.traverseVisible(mesh=>{
    if(!mesh.isInstancedMesh||!mesh.geometry.hasAttribute('leafCell')&&!/^distant · (Carob|Pine|Cypress|RoadPalm)$/.test(mesh.name))return
    for(let i=0;i<mesh.count;i++){
     mesh.getMatrixAt(i,matrix)
     p.setFromMatrixPosition(matrix)
     scale.setFromMatrixScale(matrix)
     tip.copy(p);tip.y+=scale.y
     tip.applyMatrix4(mesh.matrixWorld).project(cam)
     p.applyMatrix4(mesh.matrixWorld).project(cam)
     if(Math.abs(tip.x)>1.3||tip.y< -1.15||tip.y>1.1||tip.z>1||tip.y-p.y<.04)continue
     instances.push([mesh.name,...matrix.elements.slice(12,15),scale.x,scale.y,tip.x,tip.y,tip.y-p.y])
    }
   })
   return instances.sort((a,b)=>b[8]-a[8]).slice(0,12)
  })
  if(profile){
   const timing=await page.evaluate(async()=>{
    await new Promise(r=>setTimeout(r,530))
    const a=[]
    const gl=window.survey.gl.getContext()
    const clear=gl.clear
    gl.clear=function(mask){
     if(!gl.getParameter(gl.FRAMEBUFFER_BINDING)&&(mask&gl.COLOR_BUFFER_BIT))a.push(performance.now())
     return clear.call(this,mask)}
    await new Promise(r=>setTimeout(r,2350))
    gl.clear=clear
    const d=a.slice(1).map((x,i)=>x-a[i]).sort((x,y)=>x-y)
    return {fps:1000*d.length/(a.at(-1)-a[0]),p95:d[Math.floor(.95*d.length)],heap:performance.memory.usedJSHeapSize}
   })
   summary.positions[key].timing=timing
  }
  console.log(key,summary.positions[key])
 }
 if(summary.errors.length)process.exitCode=1
}finally{
 writeFileSync(dir+'/check.json',JSON.stringify(summary,null,2))
 await browser.close();await srv.close()
}
