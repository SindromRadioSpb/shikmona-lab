// Post-build check for the separate candidate. This verifies assets and link structure;
// it does not substitute for browser interactions or tests of learning outcomes.
import assert from 'node:assert/strict'
import {readFile,readdir,stat} from 'node:fs/promises'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'
const root=process.cwd()
const built=resolve(root,'build/lab')
const ids=['measureUnits','readInstrument','repeatMeasure','conformity','intro','datums','straightness','checkpoint1','flatness','parallelism','perpendicularity','checkpoint2','angularity','profileLine','profileSurface','checkpoint3','roundness','cylindricity','concentricity','checkpoint4','runout','total','symmetry','checkpoint5','position','shaftMMC','lmc','checkpoint6','capstone']
assert.equal(new Set(ids).size,29)
for(const name of ['index.html','position/index.html']){
 const p=resolve(built,name),html=await readFile(p,'utf8')
 assert.match(html,/type="module"/)
 assert.match(html,/noindex,follow/)
}
const artifacts=[]
for(const name of ['guide','worksheet']) for(const lang of ['ru','en','he']){
 const relative='teacher/'+name+'.'+lang+'.html'
 const p=resolve(built,relative),html=await readFile(p,'utf8')
 assert.match(html,new RegExp('lang=["\']'+lang+'["\']'))
 if(lang==='he')assert.match(html,/dir=["']rtl["']/i)
 assert.match(html,/<title>/i)
 assert.match(html,/@media\s+print|@page/i)
 assert.doesNotMatch(html,/<script[^>]+src=["']https?:|<link[^>]+href=["']https?:/i)
 artifacts.push({file:relative,bytes:(await stat(p)).size,sha256:createHash('sha256').update(html).digest('hex')})
}
const en=JSON.parse(await readFile(resolve(root,'lab/en.json'),'utf8'))
const he=JSON.parse(await readFile(resolve(root,'lab/he.json'),'utf8'))
assert.deepEqual(Object.keys(en).sort(),Object.keys(he).sort())
const existing=JSON.parse(await readFile(resolve(root,'package.json'),'utf8'))
assert.ok(existing.version.endsWith('rc.1'),"This verifier is for a candidate.")
let files=0,bytes=0
async function recurse(dir){
 for(const e of await readdir(dir,{withFileTypes:true})){
  const full=resolve(dir,e.name)
  if(e.isDirectory())await recurse(full)
  else {files++;bytes+=(await stat(full)).size}
 }
}
await recurse(built)
console.log(JSON.stringify({candidate:existing.version,expectedRouteIds:ids,localeKeys:Object.keys(en).length,files,bytes,teacherArtifacts:artifacts},null,2))
