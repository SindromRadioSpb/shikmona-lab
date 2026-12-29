import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {mkdir} from 'node:fs/promises'
import {chromium} from 'playwright'

const cases=[
 ['straightness','0,040','in',1,'20,000','20,040'],
 ['roundness','0,070','out',0,'24,965','25,035'],
 ['cylindricity','0,075','out',1,'25,000','25,075'],
]
const elt=(p,id)=>p.locator('#fo-'+id)
const click=(p,id)=>elt(p,id).click()
const load=async(p,base,id)=>{
 await p.goto(base+'#/'+id+'/study')
 await p.locator('[data-lesson="'+id+'"] #fo-start').waitFor()
}
export async function checkForm(p,base){
 for(const [id,answer,decision,right,low,high] of cases){
  await load(p,base,id)
  const btn=k=>click(p,k)
  const read=k=>elt(p,k).innerText()
  await btn('reset')
  assert(await elt(p,'check').isDisabled())
  if(id==='cylindricity'){
   for(let i=0;i<3;i++){
    await btn('level'+i)
    assert(await elt(p,'check').isDisabled())
    await btn('start')
   }
  }else{
   await btn('start')
   assert(await elt(p,'check').isDisabled())
   await btn('start')
  }
  await p.waitForSelector('#fo-check:enabled')
  assert.equal(await read('stat0'),low)
  assert.equal(await read('stat1'),high)
  assert.equal(await read('stat2'),'—')
  await elt(p,'answer').fill('0')
  await btn('check')
  assert((await read('feedback')).length>2)
  await elt(p,'answer').fill(answer)
  await btn(decision);await btn('check')
  assert.match(await read('feedback'),/Δ =/)
  await btn('choice'+(1-right))
  assert((await read('retry')).length>2)
  await btn('choice'+right)
  await elt(p,'finish').waitFor()
  assert.equal(await read('stat2'),answer)
 }
}

async function integration(base,channel){
 const b=await chromium.launch({channel})
 const p=await b.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'})
 const errors=[]
 const folder='build/form-test/'
 await mkdir(folder,{recursive:true})
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
 p.setDefaultTimeout(6500)
 const shot=async name=>{
  assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth+1),'Overflow '+name)
  await p.screenshot({path:folder+name+'.jpg',quality:91,fullPage:true})
 }
 try{
  await checkForm(p,base)
  for(const [id,answer] of cases){
   await load(p,base,id)
   await p.reload()
   await elt(p,'finish').waitFor()
   assert.equal(await elt(p,'stat2').innerText(),answer)
   await p.waitForSelector('#fo-canvas canvas')
   await shot(id)
   await click(p,'section');await shot(id+'-section')
   await p.click('#lab-explore')
   await elt(p,'preset2').waitFor()
   await click(p,'preset2');await click(p,'detail')
   await elt(p,'amp').press('ArrowLeft')
   const amp=await elt(p,'amp').inputValue()
   await p.reload()
   await p.waitForSelector('#fo-canvas canvas')
   assert.equal(await elt(p,'amp').inputValue(),amp)
   await p.setViewportSize({width:375,height:812})
   await shot(id+'-mobile')
   await click(p,'preset1')
   if(id!=='cylindricity')await click(p,'start')
   for(let k=0;k<(id==='cylindricity'?3:1);k++){
    if(id==='cylindricity')await click(p,'level'+k)
    await click(p,'start')
   }
   assert.equal(await elt(p,'stat2').innerText(),'0,000')
   await elt(p,'limit').press('End')
   assert.equal(await elt(p,'stat2').innerText(),'0,000')
   await click(p,'section')
   await p.setViewportSize({width:320,height:700})
   await shot(id+'-narrow')
   await p.click('#lab-study')
   await p.waitForSelector('#lab-study[aria-pressed=true]')
   await elt(p,'finish').waitFor()
   assert.equal(await elt(p,'stat2').innerText(),answer)
   await p.setViewportSize({width:1440,height:900})
  }
  await click(p,'detail')
  await p.emulateMedia({reducedMotion:'no-preference'})
  await p.reload();await elt(p,'finish').waitFor()
  await click(p,'reset');await click(p,'start')
  await p.waitForFunction(()=>document.querySelector('#fo-at').valueAsNumber>4)
  await click(p,'start');await p.reload();await elt(p,'start').waitFor()
  assert.equal(await elt(p,'start').innerText(),'Продолжить')
  assert(await elt(p,'check').isDisabled())
  await click(p,'start')
  await p.waitForFunction(()=>document.querySelector('#fo-level0').innerText.includes('✓'))
  await p.waitForSelector('#fo-canvas canvas')
  await click(p,'level1')
  assert.equal(await elt(p,'value').innerText(),'—')
  await p.waitForSelector('#fo-level1[aria-pressed=true]')
  assert.equal(await elt(p,'value').innerText(),'25,075')
  await p.addInitScript(()=>{
   const get=HTMLCanvasElement.prototype.getContext
   HTMLCanvasElement.prototype.getContext=function(name,...params){
    return name==='webgl2'?null:get.call(this,name,...params)
   }
  })
  await p.reload()
  await p.waitForSelector('#fo-detail:disabled')
  assert.match(await elt(p,'scale').innerText(),/недоступно/)
  assert(await elt(p,'sectionView').isVisible())
  assert.deepEqual(errors,[])
  console.log('Form lessons OK',channel)
 }finally{await b.close()}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 await integration(process.argv[3]||'http://127.0.0.1:52346/',process.argv[2]||'chrome')
}
