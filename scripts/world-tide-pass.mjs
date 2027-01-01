// Private repeatable shot list. Both the film and the slider are rendered
// from the running world, always with fixed simulation times.
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {mkdir,readFile,writeFile,realpath} from 'node:fs/promises'
import {resolve} from 'node:path'
import {execFileSync,spawn} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'

const mode=process.argv[2],proof=mode==='--proof',gallery=mode==='--compare',stills=mode==='--stills'
assert(['--proof','--reel','--compare','--stills'].includes(mode),'Choose --proof, --reel, --stills or --compare <0.12.0 checkout>')
const before=process.argv[3],base=process.cwd()
const out='release/tide-0130',dir=gallery?'build/next/paired':stills?'build/next/photo':'build/next/reel',fps=30
if(gallery){
 assert(before)
 const git=(...args)=>execFileSync('git',['-C',before,...args],{encoding:'utf8'}).trim()
 assert.equal(git('rev-parse','HEAD'),'2e41bc7756748bf8842f27a8aaeadeb7c053b4b9')
 assert.equal(git('status','--porcelain','-uno'),'')
}
await mkdir(dir,{recursive:true});await mkdir(out,{recursive:true})
// seconds, first simulation time, illumination, initial / final FOV factors
const film=[
 ['weatherstation',4,0,'day',1.12,.98],
 ['north',4,6,'day',1.15,1],
 ['flag',3,1.7,'day',1.1,.97],
 ['cycle',5,1.2,'day',1.02,1.03],
 ['cycle',6,15.7,'day',1.12,1.03],
 ['cycle',3,27.3,'day',.87,.74],
 ['pools',3,2.57,'day',1.065,.978],
 ['shoal',5,2.31,'day',1.03,.89],
 ['shoal',3,12.45,'day',.54,.52],
 ['crab',5,4.63,'day',1.014,.91],
 ['claws',3,10.12,'day',.94,.82],
 ['mast',4,1.83,'sunset',1.01,.92],
 ['reach',6,11.64,'sunset',1.045,1.12],
 ['yacht',6,0,'sunset',1.08,.975]
]
assert.equal(film.reduce((a,r)=>a+r[1],0),60)
const views=[
 ['cycle',1.2,'К Бат-Галиму','На краю прибрежной улицы появилась отдельная велодорожка. За велосипедистом видны море и здание института.'],
 ['passing',19.24,'У обочины','Камера останавливается у дороги. Видны работа педалей, маркировка покрытия и тень велосипеда.'],
 ['street',31.5,'Улица Хамфри','Разметка ведёт вдоль моря. По соседним полосам едут машины, за ними видны скамьи и фонари.'],
 ['crab',4.8,'Мраморный краб','На выступе известняка среди раковин притаился краб. На этом увеличении видны щетинки на ногах и зубцы клешней.'],
 ['shoal',1,'Стайка под водой','Свет проходит через волны. Рыбы отбрасывают тени на гальку и меняют направление у стенки.'],
 ['pools',0,'Приливная ванна','Сохранился контур рифа. По краю видна неровная полоса намокшего камня, в прозрачной воде движутся две стайки.'],
 ['yacht',0,'Под парусом','Между рифом и исследовательским судном проходит крейсерская яхта с двумя людьми на борту.'],
 ['reach',13,'Вид с моря','На фоне Хайфы видно, как яхта кренится. За кормой тянется след, который повторяет пройденный путь.'],
 ['weatherstation',0,'Метеостанция на крыше','На мачтах над башней вращаются чашки анемометра и поворачивается флюгер.'],
 ['flag',1.7,'Над крышей','На флагштоке у парапета развевается флаг. Внизу, за зданием, виден берег.'],
 ['facade',0,'Морской фасад','Оконные рамы и стыки стекла подогнаны под проёмы. На глухой стене у эмблемы убраны тени от прежнего ряда окон.'],
 ['letters',1,'Название института','Изгиб панели теперь приходится на пробел между словами. Левый край вывески больше не уходит за соседнее крыло.'],
 ['east',1.27,'Остекление','У каждого этажа свой ряд стёкол. Вблизи видны соединения панелей, трубы и кабельные петли.']
].map(([key,time,title,note])=>({key,time,title,note}))
const prints=[
 ['cycle',4.76,'day',.963,'01-Bat-Galim'],
 ['passing',18.31,'day',.964,'02-Cyclist'],
 ['facade',1.27,'day',.968,'03-Institute'],
 ['flag',2.26,'day',1.1,'04-Roof'],
 ['shoal',.295,'day',.946,'05-Shoal'],
 ['crab',.5,'day',.977,'06-Marbled-crab'],
 ['claws',11.58,'rain',.965,'07-After-rain'],
 ['weatherstation',.84,'sunset',1,'08-Weather-station'],
 ['reach',14.11,'sunset',.981,'09-Carmel'],
 ['yacht',1.29,'sunset',1.012,'10-Gal']
]
const transform=old=>`
 globalThis.coastFrame=({type,t,scale,width,u,pose})=>{
  visitorMode='observe';visit=undefined
  clock=t;gust.value=t;railStart=parkStart=roadStart=0
  flight?.update(t);moveTrain?.(t);launch?.update(t,day)
  sea.water.material.uniforms.time.value=t
  const aliases={north:'facade',flag:'tower',letters:'facade',east:'facade',passing:'cycle',street:'cycle',claws:'crab',mast:'weatherstation',reach:'yacht'}
  const key=aliases[type]||type
  spot=key
  gl.setPixelRatio(1)
  if(gl.domElement.width!==width)gl.setSize(width,width/2,false)
  cam.aspect=2;cam.clearViewOffset()
  const aim=V(0,0,0)
  if(pose){
   cam.position.fromArray(pose.eye);aim.fromArray(pose.target);cam.fov=pose.fov;cam.near=pose.clip
  }${old?'':`else{
   cycleStart=sailingStart=0
   const ref=shot(key)
   cam.position.set(...ref.eye);aim.set(...ref.target);cam.fov=ref.fov*scale;cam.near=nearClip(key)
   if(key==='cycle'){
    frameCyclist(t,cam.position,aim)
    if(type==='street')cam.fov=12.1
   }
   if(key==='shoal')rockPoolAim(t,aim)
   if(key==='yacht'){
    sailingPoint(sailingDistance(t),aim)
    const x=aim.x,z=aim.y,heading=aim.z
    aim.set(x,7.78,z)
    if(type==='reach'){
     const a=33-5*u,b=-47-4*u
     cam.position.set(x+Math.cos(heading)*a-Math.sin(heading)*b,7-.6*u,z+Math.sin(heading)*a+Math.cos(heading)*b)
     cam.fov=20.22*scale
    }
   }
   if(type==='claws'){cam.position.set(35.423-.002*u,.367,-86.357);aim.set(35.527,.3,-86.29);cam.fov=20.8*scale}
   if(type==='mast'){cam.position.x+=.62*u;aim.x-=.35*u}
   if(type==='flag'){cam.position.set(4.64,20.61,14.22);aim.set(2.71,18.46,9);cam.fov=44*scale}
   if(type==='letters'){cam.position.set(20,17.1,35);aim.set(4.05,16.44,7.2);cam.fov=16}
   if(type==='east'){cam.position.set(48,10,6);aim.set(11.5,10.5,-4);cam.fov=23}
   if(type==='north'){cam.position.set(51-u*2,5+1.62*u,63);aim.set(2.1,11,2);cam.fov=23.7*scale}
  }`}
  cam.lookAt(aim);cam.updateProjectionMatrix();cam.updateMatrixWorld()
  if(globalThis.prevType!==type||u===0){
   lighting()
   if(key==='cycle'||key==='crab'||key==='shoal'){
    sun.target.position.copy(cam.position);sun.position.copy(sunRay).add(cam.position)
    sun.target.updateMatrixWorld();sun.updateMatrixWorld();gl.shadowMap.needsUpdate=true
   }
   globalThis.prevType=type
  }
  rain.update(clock,cam.position);paint()
  return {pose:{eye:cam.position.toArray(),target:aim.toArray(),fov:cam.fov,clip:cam.near},
   data:gl.domElement.toDataURL('${gallery?'image/webp':'image/jpeg'}',${gallery?.913:stills?.986:.972}).split(',')[1]}
 }`
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']})
const errors=[]
let encoder
async function render(old=false){
 const cwd=old?resolve(before):base
 const port=gallery?55708:55709
 const server=await createServer({configFile:resolve(cwd,'lab/vite.config.mjs'),cacheDir:resolve(dir,old?'previous':'cache'),
  server:{host:'127.0.0.1',port,strictPort:true,hmr:false,fs:{allow:[cwd,await realpath(resolve(cwd,'node_modules')),resolve(dir)]}},
  plugins:[{name:'tide-render',enforce:'pre',transform(s,id){
   // A single high-resolution exposure has a dedicated browser and GPU
   // budget. Keep the same linear-light pass at 3840 x 1920.
   if(stills&&id.endsWith('/tide/harbor/fieldCamera.ts'))return s.replace('width*height>4200000','width*height>7372800')
   if(!id.endsWith('/tide/exterior.ts'))return
   const hook='  cacheMirror(water.water)'
   assert(s.includes(hook))
   return s.replace(hook,transform(old)+'\n'+hook)
  }}]})
 await server.listen()
 const page=await browser.newPage({viewport:{width:1580,height:998},reducedMotion:'reduce'})
 page.on('pageerror',e=>errors.push(e.stack))
 page.on('console',m=>{if(m.type()==='error'||m.text().includes('Marine 3D'))errors.push(m.text().slice(0,600))})
 try{
  await page.goto('http://127.0.0.1:'+port+'/?lang=ru#/tide/orbit/strand/photo/day')
  await page.waitForFunction(()=>document.querySelector('#harbor-live')?.dataset.ready||document.querySelector('#harbor-live')?.hidden,null,{timeout:120000})
  assert.deepEqual(errors,[])
  const take=async a=>{
   const result=await page.evaluate(a=>globalThis.coastFrame(a),a)
   assert.deepEqual(errors,[]);assert(result.data)
   return result
  }
  if(stills){
   await mkdir(out+'/4K',{recursive:true})
   let current='day'
   for(const [type,t,light,scale,title] of prints){
    if(current!==light){await page.click('#harbor-'+light);current=light}
    const shot=await take({type,t,u:.5,scale,width:3840})
    assert.equal(await page.locator('#harbor-live canvas').first().evaluate(c=>c.width===3840&&c.height===1920&&!c.getContext('webgl2').isContextLost()),true)
    await writeFile(out+'/4K/'+title+'.jpg',Buffer.from(shot.data,'base64'))
    console.log(title,t,light)
   }
   return
  }
  if(gallery){
   for(const label of old?['before','beforeSun']:['after','sunset']){
    if(['beforeSun','sunset'].includes(label))await page.click('#harbor-sunset')
    for(const row of views){
     const {pose,data}=await take({type:row.key,t:row.time,u:0,width:1440,scale:1,pose:old?row.pose:null})
     if(!row.pose)row.pose=pose
     else assert.deepEqual(pose,row.pose)
     row[label]='data:image/webp;base64,'+data
     await writeFile(dir+'/'+row.key+'-'+label+'.webp',Buffer.from(data,'base64'))
    }
    console.log(label,views.length)
   }
   return
  }
  if(!proof)encoder=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','-',
   '-i','lab/tide/assets/sea.mp3','-map','0:v','-map','1:a',
   '-vf','scale=1920:960:out_color_matrix=bt709,format=yuv420p','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709',
   '-af','aresample=48000,volume=0.88,afade=t=in:d=1.25,afade=t=out:st=57.5:d=2.5',
   '-c:v','libx264','-crf','16','-preset','fast','-threads','5','-c:a','aac','-b:a','192k','-movflags','+faststart',
   '-metadata','title=Shikmona · From the reef to the sails','-metadata','comment=Map data © OpenStreetMap contributors, ODbL. Shikmona Lab.',
   out+'/Shikmona.mp4'],{windowsHide:true,stdio:['pipe','inherit','inherit']})
  let total=0,sky='day'
  for(const [k,[type,duration,start,light,from,to]] of film.entries()){
   if(light!==sky){await page.click('#harbor-'+light);sky=light}
   const n=proof?3:duration*fps
   for(let i=0;i<n;i++){
    const u=i/(n-1),t=start+(proof?u*(duration-1/fps):i/fps)
    const shot=await take({type,t,u,scale:from+(to-from)*u,width:proof?1280:1920})
    const buf=Buffer.from(shot.data,'base64')
    if(proof||i===Math.floor(n/2))await writeFile(dir+'/'+k+'-'+(proof?i:'key')+'.jpg',buf)
    if(encoder&&!encoder.stdin.write(buf))await once(encoder.stdin,'drain')
    total++
   }
   console.log(k,type,total)
  }
  if(encoder){
   const done=once(encoder,'close')
   encoder.stdin.end()
   assert.equal((await done)[0],0)
  }
  await writeFile(dir+'/'+(proof?'proof':'reel')+'.json',JSON.stringify({fps,film,total,errors},null,2))
 }finally{await page.close();await server.close()}
}
try{
 await render()
 if(gallery){
  await render(true)
  const html=await readFile('scripts/living-pairs.html','utf8')
  const paired=html.replaceAll('0.11.0','0.12.0')
   .replace("el('now').src=golden?", "el('past').src=golden?view.beforeSun:view.before;el('now').src=golden?")
   .replace('Обе камеры стоят в одной точке.', 'В обеих версиях совпадают положение камеры, время сцены и свет.')
   .replace('/*FRAMES*/[]',()=>JSON.stringify(views))
  await writeFile(out+'/Сравнение.html',paired)
 }
}finally{if(encoder&&!encoder.stdin.writableEnded)encoder.stdin.end();await browser.close()}
