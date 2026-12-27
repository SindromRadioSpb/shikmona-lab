import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',args:['--disable-gpu']})
try{
 const p=await browser.newPage({reducedMotion:'reduce'})
 p.setDefaultTimeout(12000)
 const errors=[]
 p.on('pageerror',err=>errors.push(err.message))
 await p.goto(process.argv[2]+'?lang=ru#/')
 await p.waitForSelector('.lessonRow')
 const links=await p.locator('.lessonRow').evaluateAll(nodes=>nodes.map(n=>n.hash))
 assert.equal(links.length,22)
 const labs=links.slice(4)
 for(const url of labs){
  assert.ok(url.endsWith('/explore'))
  const id=url.split('/')[1]
  await p.goto(process.argv[2]+'?lang=ru#/'+id)
  await p.waitForURL('**'+url)
  const slot='[data-lesson="'+id+'"]'
  await p.waitForSelector(slot+'[data-course-step=explore] > *')
  assert.equal(await p.locator('.lab-mode button').first().getAttribute('id'),'lab-explore')
  await p.click('#lab-study')
  await p.waitForSelector(slot+'[data-course-step=guided] > *')
  assert.equal(new URL(p.url()).hash,'#/'+id+'/study')
  console.log(id)
 }
 assert.equal(await p.locator('#lab-count').innerText(),'0/22')
 assert.deepEqual(errors,[])
}finally{await browser.close()}
