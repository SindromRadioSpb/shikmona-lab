import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
const shots={
 front:[-29.9,-8.46,-28,4], lobby:[-31.73,-8.41,-28.04,4.108,-8.44],
 side:[-29.21,-9.37,-28.12,4.01,-8.86],sideR:[-29.21,-7.544,-28.12,4.04,-8.44],
 crest:[-31,-8.46,-28.04,5.1,-8.49],portal:[-37,-8.46,-28,4.3],
 pulls:[-28.82,-8.83,-28,3.75,-8.30],lock:[-28.6,-8.69,-28.2,3.74,-8.465],
 brushed:[-36,-7.66,-36.74,3.51,-7.034],
 rail:[-40.23,-8.81,-41.23,2.94,-9.834],
 desk:[-27.9,-13.52,-26.41,3.47,-13.92],
 lab:[-28.73,-12.22,-26.71,3.28,-11.76],
 end:[-27.55,-11.79,-26.48,3.2,-13.28],
 lens:[-27.21,-13.175,-26.28,3.157,-13.44],
 rack:[-27.25,-11.88,-26.34,3.18,-11.77],
 frame:[-27.03,-13.174,-26.467,3.84,-12.643],
 sill:[-27.041,-13.631,-26.41,2.25,-13.544],
 windows:[-29.87,-15.08,-26.56,3.8,-12.28],
 strip:[-34.76,-4.6,-33.49,4.1,-4.37],stripWide:[-37.42,-2.95,-33.45,3.88,-2.93],
 upper:[-35,-8.78,-25.17,9.61,-9.33],slip:[-28.86,10.64,-23.02,6.77,10.85],
 southern:[14,-29,-3,8.5,-12.6],west:[-41,-3,-21.47,9.14,-3.187]
}
export async function inspect(page,dir,mobile){
 const list=process.argv.slice(3).filter(a=>!a.startsWith('--'))
 const report=await page.evaluate(()=>{
  const {cam,gl}=window.review
  const context=gl.getContext()
  return {gpu:context.getParameter(context.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),load:performance.now(),heap:performance.memory.usedJSHeapSize,
   transfer:performance.getEntriesByType('resource').reduce((sum,item)=>sum+item.encodedBodySize,0),width:gl.domElement.width,height:gl.domElement.height,fov:cam.fov,shots:{},motion:{}}
 })
 const snap=async(name,v,rain)=>{
  const {data,position}=await page.evaluate(({v,rain})=>{
   const {gl,cam,paint,nav,setTime}=window.review
   const [x,z,tx,ty,tz=z]=v
   const h=x>=-41.5&&x<-28.20&&Math.abs(z+8.46)<1.43?1.73+.155*Math.min(6,Math.floor((x+41.5)/.36)+1):1.66
   const standing=nav.spawn(x,z,h,.7)
   if(!standing)throw Error('No support at '+[x,z])
   cam.position.copy(standing)
   cam.lookAt(tx,ty,tz);cam.updateMatrixWorld()
   setTime(rain?4.365:0);paint()
   return {data:gl.domElement.toDataURL('image/jpeg',.96),position:cam.position.toArray()}
  },{v,rain})
  writeFileSync(dir+'/'+name+'.jpg',Buffer.from(data.split(',')[1],'base64'))
  report.shots[name]=position
 }
 let rain=false
 for(const key of list.length?list:['front','side','sideR','crest','portal','pulls','brushed','desk','lab','end','lens','rack','frame','strip','upper','slip','southern','rain','front','sideR','lens','lab','rack','brushed']){
  if(key==='rain'||key==='day'){
   rain=key==='rain'
   await page.evaluate(clear=>window.review.light(clear),!rain)
   continue
  }
  if(!shots[key])throw Error('Unknown capture name '+key)
  await snap(key+(rain?'-rain':''),shots[key],rain)
 }
 if(process.argv.includes('--sweep')){
  await page.evaluate(()=>window.review.light(true))
  for(let i=0;i<7;i++){
   await snap('travel-door-'+i,[-29.21,-9.42+i*.316,-28.15,4.046,-8.46],false)
   await snap('travel-work-'+i,[-27.66,-14.31+i*.522,-26.48,3.31,-12.464],false)
  }
 }
 if(process.argv.includes('--motion')){
  const n=mobile?72:145
  for(const group of ['entrance','sample']){
   for(const rain of [false,true]){
    const name=group+(rain?'-rain':'')
    const results=await page.evaluate(async({n,group,rain})=>{
     const {gl,cam,nav,paint,setTime,light}=window.review
     const door=group==='entrance',x=door?-29.42:-28.03,z0=door?-9.23:-14.08
     let eye=nav.spawn(x,z0,door?2.66:1.66,.2)
     if(!eye)throw Error('No start')
     light(!rain)
     const times=[],poses=[]
     for(let i=-16;i<=n;i++){
      await new Promise(requestAnimationFrame)
      if(i>0)eye=nav.move(eye,0,(door?1.54:2.73)/n)
      cam.position.copy(eye);cam.lookAt(door?-28.15:-26.48,door?4.06:3.211,door?-8.46:-12.672)
      setTime(4+i/n*3);cam.updateMatrixWorld();paint()
      if(i>=0){times.push(performance.now());if(i===0||i===n)poses.push(eye.toArray())}
     }
     const dt=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b)
     return {poses,frames:n,fps:1000*n/(times.at(-1)-times[0]),p95:dt[Math.floor(n*.95)],heap:performance.memory.usedJSHeapSize}
    },{group,rain,n})
    console.log(name,results);report.motion[name]=results
   }
  }
 }
 // Actual app pacing and keyboard or touch controls, including
 // weather updates, collision checks and resolution adaptation.
 if(process.argv.includes('--walk')){
  report.runtime={}
  const display=page.locator('#harbor-live canvas').first()
  const session=mobile?await page.context().newCDPSession(page):null
  try{
   for(const room of ['entrance','sample'])for(const clear of [true,false]){
    const door=room==='entrance',name=room+(clear?'':'-rain')
    await page.evaluate(({door,clear})=>window.review.start(door,clear),{door,clear})
    await page.waitForTimeout(650)
    const initial=await page.evaluate(()=>{window.review.frames=[];return window.review.cam.position.toArray()})
    const pass=[]
    for(const key of ['d','a']){
     if(session){
      const button=page.locator('[data-move='+key+']')
      const bounds=await button.boundingBox()
      assert.ok(bounds,'touch controls not displayed')
      await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:bounds.x+bounds.width/2,y:bounds.y+bounds.height/2}]})
     }else{
      await display.focus()
      await page.keyboard.down(key)
     }
     // Pace the reversal by distance, not by wall time. A busy GPU can
     // make equally timed touch gestures travel different distances.
     const goal=initial[2]+(key==='d'?(door?1.54:2.43):.048)
     await page.waitForFunction(({key,goal})=>{
      const z=window.review.cam.position.z
      return key==='d'?z>=goal:z<=goal
     },{key,goal},{polling:'raf',timeout:7500})
     if(session)await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
     else await page.keyboard.up(key)
     const data=await page.evaluate(()=>{
      const {frames,cam,gl}=window.review
      const dt=frames.slice(1).map((t,i)=>t-frames[i]).sort((a,b)=>a-b)
      const result={frames:frames.length,elapsed:frames.at(-1)-frames[0],p95:dt[Math.floor(dt.length*.95)],
       eye:cam.position.toArray(),buffer:[gl.domElement.width,gl.domElement.height],heap:performance.memory.usedJSHeapSize}
      window.review.frames=[]
      return result
     })
     console.log(name,key,data.eye,data.frames);pass.push(data)
    }
    assert.ok(pass[0].eye[2]-initial[2]>(door ? .96 : 1.65),'forward sweep blocked')
    assert.ok(Math.abs(pass[1].eye[2]-initial[2])<.41,'return sweep blocked')
    assert.ok(Math.abs(pass[1].eye[1]-initial[1])<.04,'changed standing level')
    const fps=1000*(pass[0].frames+pass[1].frames-2)/(pass[0].elapsed+pass[1].elapsed)
    report.runtime[name]={initial,pass,fps};console.log('runtime',name,fps)
   }
  }finally{if(session)await session.detach()}
 }
 writeFileSync(dir+'/metrics.json',JSON.stringify(report,null,2))
 console.log(report.width,report.height,'load',report.load)
}
