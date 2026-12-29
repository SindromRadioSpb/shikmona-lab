import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const cases=[
 ['intro',1,3,'0,070','fail',0],
 ['datums',0,3,'1','',1],
 ['concentricity',1,2,'0.10','fail',0],
 ['shaftMMC',0,3,'0.160','pass',1],
 ['lmc',1,3,'0,890','fail',0]
]
const btn=(p,k)=>p.locator('[data-fu="'+k+'"]')
const click=(p,k)=>btn(p,k).click()

export async function checkFundamentals(p,base,extended=false){
 for(const [id,plan,N,answer,verdict,test] of cases){
  await p.goto(base+'#/'+id+'/study')
  await p.waitForSelector('[data-lesson="'+id+'"] .fu')
  await click(p,'plan'+(1-plan))
  await p.waitForSelector('.fu-note.warn')
  await click(p,'plan'+plan)
  if(id==='datums'){
   await click(p,'do2')
   await p.waitForSelector('.fu-note.warn')
  }
  for(let i=0;i<N;i++)await click(p,'do'+i)
  await p.fill('.fu-answer input','0')
  if(verdict)await p.selectOption('.fu-answer select',verdict)
  await click(p,'grade')
  await p.waitForSelector('.fu-note.warn')
  await p.fill('.fu-answer input',answer)
  if(extended){
   await p.reload()
   await p.waitForSelector('.fu-answer input')
   assert.equal(await p.inputValue('.fu-answer input'),answer)
  }
  await click(p,'grade');await click(p,'test'+(1-test))
  await p.waitForSelector('.fu-note.warn')
  await click(p,'test'+test);await btn(p,'repeat').waitFor()
  if(!extended)continue
  await p.click('#lab-explore')
  await p.selectOption('.fu-select select','2')
  await click(p,'plot')
  if(id==='datums'){
   await click(p,'motion0')
   assert.match(await p.innerText('.fu-test p'),/возможен/)
   await click(p,'motion1')
   assert.match(await p.innerText('.fu-test p'),/исключён/)
  }else{
   await p.locator('.fu-slider input').first().press('Home')
   assert.equal(await p.inputValue('.fu-select select'),'-1')
  }
  await p.reload()
  await p.waitForSelector('.fu-diagram svg')
  assert.equal(await p.inputValue('.fu-select select'),id==='datums'?'2':'-1')
  await p.setViewportSize({width:320,height:740})
  assert(await p.evaluate(()=>document.documentElement.scrollWidth===innerWidth),id)
  await p.screenshot({path:'build/fu-check/'+id+'-small.jpg',quality:89,fullPage:true})
  await p.setViewportSize({width:1440,height:900})
  await p.click('#lab-study')
  await btn(p,'repeat').waitFor()
  assert.match(await p.innerText('.fu-step'),/Урок пройден/)
 }
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const b=await chromium.launch({channel:'chrome'})
 const base=process.argv[2]||'http://127.0.0.1:52346/'
 const p=await b.newPage({reducedMotion:'reduce',viewport:{width:1440,height:900}})
 p.setDefaultTimeout(7000)
 await mkdir('build/fu-check',{recursive:true})
 const issues=[]
 p.on('pageerror',e=>issues.push(e.message))
 p.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
 try{
  await checkFundamentals(p,base,true)
  const moving=await b.newPage({viewport:{width:1440,height:900},reducedMotion:'no-preference'})
  moving.setDefaultTimeout(12500)
  moving.on('pageerror',e=>issues.push(e.message))
  for(const [id,choice,steps,expected] of [
    ['intro',1,3,['9,980','10,050','9,980']],
    ['datums',0,3,['3','1','0']],
    ['shaftMMC',0,3,['9,940','0,045 / 0,060','10,100']]
  ]){
   await moving.goto(base+'#/'+id)
   await moving.locator('[data-lesson="'+id+'"] .fu-canvas canvas').waitFor()
   await click(moving,'plan'+choice)
   for(let j=0;j<steps;j++){
    await click(moving,'do'+j)
    await moving.waitForFunction(({j,value})=>document.querySelectorAll('.fu-values b')[j]?.textContent===value,{j,value:expected[j]})
   }
   assert(await moving.locator('.fu-answer').isVisible())
  }
  await moving.close()
  assert.deepEqual(issues,[])
  console.log('Five lessons, F5, 320 px and animated sequences passed.')
 }catch(e){console.log(p.url(),issues);await p.screenshot({path:'build/fu-check/problem.jpg',fullPage:true});throw e}
 finally{await b.close()}
}
