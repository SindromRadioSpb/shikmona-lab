import {chromium} from 'playwright'
import {openSite} from '../render/serve.mjs'
import assert from 'node:assert/strict'
const {url,server}=await openSite()
const browser=await chromium.launch({channel:process.argv[2]||'chrome'})
try{
 const p=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 p.setDefaultTimeout(3500)
 const click=id=>p.click('#'+id),fill=(id,v)=>p.fill('#'+id,v),section=i=>p.selectOption('#chapter',String(i))
 const snap=async name=>p.screenshot({path:'checks/v1-'+name+'.jpg',quality:90,fullPage:true})
 const check=async (id,re)=>assert.match(await p.innerText('#'+id),re)
 await p.goto(process.argv[3]||url)
 await p.waitForSelector('#fits')
 await p.evaluate(()=>document.fonts.ready)
 await snap('start')
 await click('fits');await check('response',/села/)
 await click('dx60');await click('fits');await check('response',/упёрся/)
 await snap('collision')
 await click('verify1')
 await click('next')
 await click('seatC');await check('response',/сначала/i)
 for(const k of 'ABC')await click('seat'+k)
 await snap('datums')
 await click('ready')
 await click('openModel')
 await click('plan');await p.selectOption('#example','5')
 await check('value',/0,2474/)
 await click('toCmm')
 await click('probe');await click('sweep')
 await check('work',/0,1442/)
 await section(6);await check('lessonFigure',/проверено 0/)
 await p.pdf({path:'build/partial.pdf',format:'A4'})
 await section(3)
 for(const i of [0,1,2,3]){
  await click('bore'+i)
  for(const z of [2,6]){
   await click('plane'+z)
   if(await p.locator('#sweep').count())await click('sweep')
  }
  if(i===2){
   await check('work',/0,2474/);await snap('cmm')
   await click('showCalc')
   await snap('steps')
   await check('lessonFigure',/10,120; 40,030/)
   await check('lessonFigure',/0,0125/)
   await click('returnProbe')
   await check('work',/0,2474/)
  }
 }
 await check('work',/4 из 4/)
 await section(4)
 await click('pin10020');await check('work',/невозможна/)
 await click('pin9980');await snap('loose')
 await click('mount');await click('zero')
 await snap('height')
 await fill('center','45.050');await click('record');await check('response',/Вычтите/)
 await fill('center','40,060');await click('record')
 await check('work',/X = 40,060 мм сохранён/)
 await snap('turned');await click('zero')
 await fill('center','40.040');await click('record');await check('outcome',/0,010/)
 await section(5);await snap('exam')
 for(const answers of [{abc:'ABC',x:'40',y:'10'},{x:'40,080',y:'10.060'},{e:'0.1'},{e:'0.2'}]){
  for(const [id,v] of Object.entries(answers))await fill(id,v)
  await click('grade')
  if(answers.e==='0.1')await check('response',/Удвойте/)
 }
 await click('opt1');await click('opt2')
 for(const i of [2,0,1])await click('extraAnswer'+i)
 await check('work',/Зачёт получен/)
 await section(6)
 await check('lessonFigure',/проверено 4 из 4/)
 await check('lessonFigure',/выход за пределы/)
 await snap('report');await p.pdf({path:'build/report.pdf',format:'A4',margin:{top:'12mm',left:'12mm',right:'12mm',bottom:'12mm'}})
 await section(1);await click('undo');await section(6);await check('lessonFigure',/проверено 0/)
 for(const width of [1366,390]){
  await p.setViewportSize({width,height:width===390?844:768})
  for(let i=0;i<10;i++){
   await section(i)
   if(i===0||i===4||i===2||i===6)await snap(i+'-'+width)
   assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth),'overflow '+i)
  }
 }
 assert.deepEqual(errors,[])
 console.log('Course OK')
}finally{await browser.close();server.close()}
