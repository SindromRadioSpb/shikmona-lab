import {chromium} from 'playwright'
import {createServer} from 'vite'
import {mkdirSync,writeFileSync} from 'node:fs'
const summary={positions:{},errors:[]}
const dir='build/ground/'+(process.argv[2]??'new')
mkdirSync(dir,{recursive:true})
const srv=await createServer({configFile:'lab/vite.config.mjs',cacheDir:'../build/ground/cache',server:{host:'127.0.0.1',port:55625,hmr:false},plugins:[{
 name:'survey',enforce:'pre',
 transform(code,id){
  if(id.endsWith('/tide/exterior.ts'))return code.replace('  cacheMirror(water.water)',`
   globalThis.survey={T,gl,cam,scene,campus,palms,passage,terrain,shore,yard,nav,walkGround,paint,lighting}
   cacheMirror(water.water)`)
 }
}]})
await srv.listen()
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage({viewport:{width:1440,height:920},reducedMotion:'reduce'})
 page.on('pageerror',e=>{summary.errors.push(e.message);console.error(e.stack)})
 page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.error(m.text().slice(0,900))})
 page.on('console',m=>{if(m.type()==='error'||m.text().includes('Program Info Log'))summary.errors.push(m.text().slice(0,900))})
 await page.goto('http://127.0.0.1:55625/?lang=ru#/tide/orbit/yard/walk/day')
 await page.waitForSelector('#harbor-live[data-ready=true]',{timeout:120000})
// Ground coordinates and bearing are common to both checkouts. Eye
// height follows the same WalkSurface solver as the visitor.
const bay=(s,t,targetS,targetT,dip)=>[
 11.9+.145*s-.98943*t,2.65-.98943*s-.145*t,
 11.9+.145*targetS-.98943*targetT,2.65-.98943*targetS-.145*targetT,dip,.32]
const views={
 outlet:bay(12.35,1.38,17,1.55,15),stepout:bay(15.42,1.35,21,.72,19),apron:bay(15.46,.97,19,-.87,28),foot:bay(12.4,1.01,13.56,.31,50),
 southgate:[-34,-30,-37,-17,-31],road:[-63,8.1,-48,3,-20,1.68],lid:[-30.5,-12.5,-29.6,-12.6,-79,1.66],bark:[-30.72,-12.5,-29.6,-12.6,11,1.66],
 glass:[-29.9,-8.46,-28,-8.46,10.1,2.66],lab:[-28.73,-12.22,-26.71,-11.76,1.66,1.66],desk:[-27.9,-13.52,-26.41,-13.92,-4.82,1.66],
 ledge:bay(4.52,.85,13.9,1.37,2),rust:bay(5.80,.91,6.89,2.02,24),tie:bay(8.27,.85,8.34,2.02,-4),
 pierhead:bay(11.28,1.42,13.41,.5,9),toe:bay(6.68,1.13,7,2.15,56),floor:bay(9.4,.95,12,.68,45),
 seaward:bay(8.45,1.06,11,-2.1,27),returning:bay(10.26,.82,4.60,1.52,9),
 seal:bay(3.14,1.86,4.60,2.28,12),raised:bay(4.96,.87,7.34,1.43,-22),

 track:[17,-65,9,-37,26],meadow:[3,-68,-6,-73,27],swale:[-13,-67,-7,-59,14],berm:[18,-58,5,-35,22],
 crate:[-14.12,-28.31,-15.01,-26.89,38],float:[-47.7,10.74,-46.1,12.66,11,1.69],
 cage:[12.13,-4.44,11.02,-5.26,-29,.32],gate:[-19.02,-29,-17,-26,8],
 cabinet:[-53,10.85,-51,13.38,11,1.69],
 curb:[-52,10.28,-48,11.55,26,1.69],
 hose:[-54.5,7.6,-53,6.1,19,1.69],
 bollard:[-9,-29,-14,-25,13],
 barrier:[-17,-32,-12,-24,4],
 pier:[12.28,-5.24,12.48,-10.5,-2,.32],
 lamp:[12.34,-5.84,11.59,-7.4,-18,.32],
 portal:[-37,-8.42,-25,-8.49,4,2.66],
 stairs:[-46,-8.46,-25,-8.46,13,1.73],
 forecourt:[-52,-8.46,-25,-8.46,-5,1.73],
 kerb:[-50.6,-8.26,-56.9,-5.1,35,1.73],
 palms:[-39.3,-13,-33.9,-11,8,1.66],
 eye:[-41.8,-8.37,-34,-12,17,1.73],
 drain:[-52.6,-10.94,-58,-12,37,1.612],
 asphalt:[-60,8.55,-39,10.35,18,1.65],
 carmel:[-37,-8.46,-180,-8.46,-3,2.66],
 coast:[7,-43,1,-28,9],dune:[10,-74,25,-53,9],
 tide:[26.3,-49,21,-38,22],grit:[23,-45,26,-40,62],
 ridge:[-18,-84,-79,-116,8],path:[-20,-58,-40,-32,10],
 wet:[29,-45,29,-55,32],shore:[21,-62,9,-10,4],
 shell:[26,-74,23,-47,38],field:[-42,-95,-97,-70,6],
 concrete:[-36,-11.65,-27,-12,46,1.66]
}
 const wanted=process.argv.slice(3)
 for(const step of (wanted.length?wanted:[...Object.keys(views),'rain','forecourt','kerb','asphalt','palms','tide','coast','shore','grit'])){
  if(step==='rain'||step==='day'){await page.click('#harbor-day');continue}
  const [state,src]=await page.evaluate(view=>{
   const {T,cam,nav,walkGround,paint,gl}=window.survey
   const [x,z,tx,tz,dip,foot]=view
   const floor=foot??walkGround(x,z)
   const standing=nav.spawn(x,z,floor,.6)
   if(!standing)return [null,null]
   cam.position.copy(standing)
   cam.lookAt(tx,standing.y-Math.tan(dip*Math.PI/180)*Math.hypot(tx-x,tz-z),tz)
   cam.fov=55;cam.clearViewOffset();cam.updateProjectionMatrix()
   paint()
   return [{position:standing.toArray()},gl.domElement.toDataURL('image/jpeg',.95)]
  },views[step])
  const name=step+(summary.positions[step]?'-rain':'')
  summary.positions[name]=state
  if(src)writeFileSync(dir+'/'+name+'.jpg',Buffer.from(src.split(',')[1],'base64'))
  console.log(name,state?.position)
 }
 if(summary.errors.length){console.error(summary.errors.slice(0,2));process.exitCode=1}
}finally{
 writeFileSync(dir+'/ground.json',JSON.stringify(summary,null,2))
 await browser.close();await srv.close()
}
