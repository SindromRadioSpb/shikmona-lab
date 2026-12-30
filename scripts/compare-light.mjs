// Single-sheet preview of exact in-engine pairs, for viewers that do not
// support the offline HTML slider. Use the light-study capture directories.
import {chromium} from 'playwright'
import {readFileSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const [oldDir='build/light/exactBefore',newDir='build/light/exactAfter',dest='release/0.10.0']=process.argv.slice(2)
mkdirSync(dest,{recursive:true})
const poses=[oldDir,newDir].map(d=>JSON.parse(readFileSync(resolve(d,'log.json'))))
for(const p of poses)assert.deepEqual(p.errors,[])
const sheets=[
 ['Carmel',[['hillside','Корпус со склона'],['west','Город с крыши'],['bridge','Мост и дорога'],['telecloud','Облака крупным планом']]],
 ['Light',[['lobby','Вход со двора'],['lock','Дверная фурнитура'],['lens-rain','Окно лаборатории в дождь'],['runoff-rain','Лужи у ограды']]],
 ['Quay',[['road','Проезд к институту'],['detailCycle','Площадка у слипа'],['macadam','Бордюр и асфальт'],['shadeWall','Вентиль у стены']]]
]
const browser=await chromium.launch({channel:'chrome',args:['--disable-gpu']})
try{
 const page=await browser.newPage({viewport:{width:1728,height:2060}})
 for(const [stem,rows] of sheets){
  let html=`<!doctype html><html lang="ru"><meta charset="utf-8">
   <style>
   body{margin:0;background:#101e24;color:white;font:22px Arial,sans-serif}
   main{display:grid;grid-template-columns:repeat(2,1fr);gap:0 12px;padding:34px 42px 36px}
   .label{font-size:19px;letter-spacing:3px;color:#a8cfc5;margin-bottom:15px}
   h1{grid-column:1/3;font:bold 40px Arial;margin:0 0 24px;letter-spacing:-1px}
   .tag{grid-column:1/3;margin:13px 0 9px;color:#d7e8e4}
   img{width:100%;display:block}
   </style><main><h1>Шикмона · ${({Carmel:'Дальние планы',Light:'Отражения',Quay:'Служебный проезд'})[stem]}</h1>
   <div class="label">БЫЛО　 0.9.9</div><div class="label">СТАЛО　 0.10.0</div>`
  for(const [key,title] of rows){
   const [a,b]=poses.map(p=>p.views[key])
   for(const prop of ['eye','aim','fov'])assert.deepEqual(a[prop],b[prop])
   html+='<div class="tag">'+title+'</div>'
   for(const d of [oldDir,newDir]){
    html+='<img alt="'+title+'" src="data:image/jpeg;base64,'+readFileSync(resolve(d,key+'.jpg')).toString('base64')+'">'
   }
  }
  await page.setContent(html+'</main></html>')
  await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())))
  await page.locator('main').screenshot({path:resolve(dest,'Compare-'+stem+'.jpg'),type:'jpeg',quality:95})
  console.log(stem,rows.length)
 }
}finally{await browser.close()}
