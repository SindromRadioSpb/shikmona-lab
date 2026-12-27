import {chromium} from 'playwright'
import {writeFile,mkdir,copyFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const base=process.argv[2]||'http://127.0.0.1:52345/'
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({reducedMotion:'reduce'})
 await mkdir('build/teacher',{recursive:true})
 for(const kind of ['guide','worksheet'])for(const lang of ['ru','en','he']){
  const name=kind+'.'+lang
  await p.goto(base+'teacher/'+name+'.html')
  await p.emulateMedia({media:'print'})
  await p.evaluate(()=>document.fonts.ready)
  assert.equal(await p.getAttribute('html','lang'),lang)
  assert.equal(await p.getAttribute('html','dir'),lang==='he'?'rtl':'ltr')
  assert.equal(await p.locator('section.page').count(),kind==='guide'?18:1)
  await p.pdf({path:'build/teacher/'+name+'.pdf',preferCSSPageSize:true,printBackground:true,tagged:true})
 }
 await copyFile('build/teacher/guide.ru.pdf','build/lab-teacher.pdf')
 await p.goto(base+'?render#/show')
 await p.waitForFunction(()=>window.labFrame)
 const cues=await p.evaluate(()=>[...document.querySelectorAll('#shot option')].map(el=>{
  window.labFrame(+el.value)
  return [+el.value,document.querySelector('#scene-line').innerText]
 }))
 const at=s=>'00:00:'+String(s).padStart(2,'0')+'.000'
 const rows=cues.map(([t,caption],i)=>at(t)+' --> '+at(cues[i+1]?.[0]??44)+'\n'+caption)
 await writeFile('build/lab-preview.ru.vtt','WEBVTT\n\n'+rows.join('\n\n')+'\n')
 console.log('Three teacher guides, three learner worksheets and',rows.length,'captions')
}finally{await b.close()}
