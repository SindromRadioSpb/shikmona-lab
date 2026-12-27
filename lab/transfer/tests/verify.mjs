/* Launch a Vite dev server for lab separately, then:
 node lab/transfer/tests/verify.mjs chromium http://127.0.0.1:52346/ [ru,en,he]
 If Playwright browser is not installed, pass executable path as first argument.
 This fixture imports production Transfer components, not a mock. */
import {chromium} from 'playwright'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const arg=process.argv[2]||'chromium'
const base=process.argv[3]||'http://127.0.0.1:52346/'
const langs=(process.argv[4]||'ru,en,he').split(',')
const content=JSON.parse(await readFile(new URL('../content.json',import.meta.url),'utf8'))
// Independent known expected values (micrometres except datums count).
const expected={
 intro:[[[10120,0],false],[[10020,40],true]],
 datums:[[[5,1],false],[[6,0],true]],
 straightness:[[[0,0],true],[[65,65],false]],
 flatness:[[[85,85],false],[[60,60],true]],
 parallelism:[[[80,0],false],[[60,0],true]],
 perpendicularity:[[[20080,0],true],[[19980,70],false]],
 angularity:[[[20,60],true],[[-30,80],false]],
 profileLine:[[[35,70],false],[[30,60],true]],
 profileSurface:[[[40,80],false],[[30,60],true]],
 roundness:[[[12000,0],true],[[12030,60],false]],
 cylindricity:[[[18065,65],false],[[18060,60],true]],
 concentricity:[[[-30,40,100],true],[[60,0,120],false]],
 runout:[[[120,200,80],false],[[140,200,60],true]],
 total:[[[40,95],false],[[30,50],true]],
 symmetry:[[[40,80],false],[[0,0],true]],
 position:[[[100,200,200],true],[[100,300,300],false]],
 shaftMMC:[[[220,80],false],[[150,150],true]],
 lmc:[[[1070,10220],false],[[900,10200],true]]
}
const options={headless:true}
if(arg==='chrome'||arg==='msedge')options.channel=arg
else if(arg!=='chromium')options.executablePath=arg
const b=await chromium.launch(options)
try{
 let count=0
 for(const lang of langs){
  const c=await b.newContext({viewport:{width:lang==='he'?320:390,height:844}})
  const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)))
  for(const [id,l] of Object.entries(content.lessons)){
   await p.goto(new URL('transfer/tests/fixture.html?id='+id+'&lang='+lang,base).href)
   await p.locator('.tr-card').waitFor()
   assert.equal(await p.locator('html').getAttribute('dir'),lang==='he'?'rtl':'ltr')
   for(let v=0;v<2;v++){
    const root=p.locator('#fixture'),work=p.locator('.tr-work')
    assert.equal(await work.locator('input[data-tr-answer]').count(),0,'calculation hidden before method')
    assert.equal(await work.locator('.tr-readings').count(),0,'data hidden before method')
    if(id==='intro'&&v===0){
     await work.locator('input[name="tr-method"][value="1"]').check()
     await work.locator('.tr-primary').click()
     assert.equal(await work.locator('.tr-bad').count(),1)
     await work.locator('.tr-hint summary').click()
     await p.waitForFunction(()=>document.querySelector('[data-tr-hints]')?.textContent==='1')
    }
    await work.locator('input[name="tr-method"][value="0"]').check()
    await work.locator('.tr-primary').click()
    assert.equal(await work.locator('.tr-readings tbody tr').count(),l.scenarios[v].rows.length)
    if(id==='intro'&&v===0){
     await work.locator('[data-tr-read]').first().click()
     await p.reload()
     await p.locator('.tr-readings').waitFor()
     assert.equal(await work.locator('[data-tr-read]').count(),l.scenarios[v].rows.length-1)
    }
    while(await work.locator('[data-tr-read]').count())await work.locator('[data-tr-read]').first().click()
    const [values,pass]=expected[id][v]
    for(let i=0;i<values.length;i++){
     const n=l.fields[i].unit==='mm'?(values[i]/1000).toFixed(3):String(values[i])
     await work.locator('[data-tr-answer="'+i+'"]').fill(lang==='ru'?n.replace('.',','):n)
     assert.equal(await work.locator('[data-tr-answer="'+i+'"]').getAttribute('dir'),'ltr')
    }
    if(id==='intro'&&v===0){
     await work.locator('input[name="tr-decision"][value="'+(pass?'fail':'pass')+'"]').check()
     await work.locator('button[type="submit"]').click()
     assert.equal(await work.locator('.tr-bad').count(),1)
    }
    await work.locator('input[name="tr-decision"][value="'+(pass?'pass':'fail')+'"]').check()
    await work.locator('button[type="submit"]').click()
    if(id==='intro'&&v===0){
     await work.locator('input[name="tr-reason"][value="1"]').check()
     await work.locator('.tr-primary').click()
     assert.equal(await work.locator('.tr-bad').count(),1)
    }
    await work.locator('input[name="tr-reason"][value="0"]').check()
    await work.locator('.tr-primary').click()
    assert.equal(await root.getAttribute('data-completed'),'true')
    assert.equal(await work.locator('[data-tr-complete]').count(),1)
    const width=await p.evaluate(()=>({viewport:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}))
    assert.ok(width.scroll<=width.viewport+2,JSON.stringify({id,lang,v,width}))
    if(lang!=='ru')assert.doesNotMatch(await root.innerText(),/[А-Яа-яЁё]/,'unexpected Russian source in '+lang+' '+id)
    count++
    if(v===0)await work.locator('.tr-finish button').click()
    else if(id==='intro'){
     await p.reload();await p.locator('[data-tr-complete]').waitFor()
     assert.equal(await root.getAttribute('data-completed'),'true')
    }
   }
  }
  assert.deepEqual(errors,[])
  await c.close()
  console.log(lang,'passed',Object.keys(content.lessons).length*2)
 }
 console.log('transfer UI scenarios passed',count)
}finally{await b.close()}
