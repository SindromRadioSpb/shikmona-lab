// Compare an unchanged 0.11.0 worktree and this checkout at identical
// world coordinates. Both scenes use the same Chrome binary and viewport.
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {mkdir,writeFile,readFile,realpath} from 'node:fs/promises'
import {resolve} from 'node:path'
import {execFileSync} from 'node:child_process'
import {viewpoints} from '../lab/tide/harbor/viewpoints.ts'
const before=process.argv[2]
if(!before)throw Error('Supply the unchanged 0.11.0 checkout as the first parameter')
if(execFileSync('git',['-C',before,'rev-parse','--short=7','HEAD'],{encoding:'utf8'}).trim()!=='10c2ad9')throw Error('Expected the 0.11.0 worktree')
if(execFileSync('git',['-C',before,'status','--porcelain','-uno'],{encoding:'utf8'}).trim())throw Error('The 0.11.0 checkout has tracked edits')
const output='release/living-2027-01-01',temporary='build/live-comparison'
await mkdir(output,{recursive:true});await mkdir(temporary,{recursive:true})
const notes={
 survey:'У воды теперь работают с тахеометром. У синего навеса поднимается и опускается полотно, закреплённое на стойках и растяжках.',
 promenade:'Светлая дорожка ведёт на смотровую площадку. По кольцу в противоположных направлениях движутся два человека.',
 tell:'На месте плоского участка поднят холм. Каменная кладка и выемки грунта воспроизведены по фотографиям, без точного археологического плана.',
 railway:'У двух путей общий плавный продольный профиль. В каждом вагоне положение обеих тележек задаёт поворот кузова.',
 avenue:'На прибрежной дороге появились автобусы маршрута 17, остановки, ожидающие пассажиры и детализированные автомобили.',
 district:'На крышах различимы солнечные коллекторы и водонагреватели, на фасадах — жалюзи, навесы и открытые балконы.',
 hillside:'Здесь удобно оценить масштаб поезда, проходящего между домами и морем, и судна за институтом.',
 sanderlings:'Кулики ищут корм на границе набегающей волны. При приближении посетителя стайка взлетает.',
 lily:'Камера опущена к самому цветку. Малая глубина резкости отделяет прожилки на белых долях от камней и моря.',
 swash:'Пена уходит, в углублениях между ракушками и выброшенными водорослями остаётся тонкая плёнка воды.',
 vessel:'Через оптику видны палубный кран, лебёдка и расходящийся след за кормой исследовательского судна.',
 anchorage:'На дальнем рейде видны ряды контейнеров, мачты и капитанский мостик. Судно и его название придуманы для сцены.',
 sea:'Облака, блики между волнами и отражение закатного солнца образуют единый вид за рифом.'
}
const shots=Object.entries(notes).map(([key,note])=>({key,note,title:viewpoints[key].title}))
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']})
try{
 for(const version of ['before','after']){
  const base=version==='before'?resolve(before):process.cwd()
  const server=await createServer({
   configFile:resolve(base,'lab/vite.config.mjs'),
   cacheDir:resolve(temporary,'.cache-'+version),
   server:{port:55701,host:'127.0.0.1',hmr:false,fs:{allow:[base,await realpath(resolve(base,'node_modules')),resolve(temporary)]}},
   plugins:[{name:'comparison-camera',enforce:'pre',transform(code,id){
    if(!id.endsWith('/tide/exterior.ts'))return
    const hook='  cacheMirror(water.water)'
    if(!code.includes(hook))throw Error('Review camera hook')
    return code.replace(hook,`
     globalThis.pair=(which,p)=>{
      visitorMode='observe';spot=which;visit=undefined
      cam.position.set(...p.eye);cam.aspect=2;cam.near=p.clip;cam.fov=p.fov
      cam.clearViewOffset()
      if(p.shift)cam.setViewOffset(1440,720,p.shift[0]*1440,p.shift[1]*720,1440,720)
      cam.lookAt(...p.target);cam.updateProjectionMatrix();cam.updateMatrixWorld();lighting()
      rain.update(clock,cam.position);gl.setPixelRatio(1);gl.setSize(1440,720,false);paint()
      return gl.domElement.toDataURL('image/webp',.891).split(',')[1]
     }
    `+hook)
   }}]
  })
  await server.listen()
  const page=await browser.newPage({viewport:{width:1560,height:982},reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.stack))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))})
  try{
   await page.goto('http://127.0.0.1:55701/?lang=ru#/tide/orbit/strand/photo/day')
   await page.locator('#harbor-live[data-ready=true]').waitFor({timeout:120000})
   for(const label of version==='before'?['before']:['after','sunset']){
    if(label==='sunset')await page.click('#harbor-sunset')
    for(const entry of shots){
     const {key}=entry
     const lens={...viewpoints[key],clip:({railway:1,district:1,avenue:.31,hillside:12,anchorage:40,lily:.012,vessel:4})[key]??.14}
     const img=await page.evaluate(args=>window.pair(...args),[key,lens])
     if(!img||errors.length)throw Error(errors.join('\n')||'Missing frame')
     await writeFile(temporary+'/'+key+'-'+label+'.webp',Buffer.from(img,'base64'))
     entry[label]='data:image/webp;base64,'+img
    }
    console.log(label,shots.length)
   }
  }finally{await page.close();await server.close()}
 }
}finally{await browser.close()}
const html=await readFile('scripts/living-pairs.html','utf8')
await writeFile(output+'/Сравнение.html',html.replace('/*FRAMES*/[]',()=>JSON.stringify(shots)))
