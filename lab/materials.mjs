import {chromium} from 'playwright'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const base=process.argv[2]||'http://127.0.0.1:52345/'
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({reducedMotion:'reduce'})
 await p.goto(new URL('./guide.html',import.meta.url).href)
 await p.emulateMedia({media:'print'})
 assert(await p.evaluate(()=>[...document.images].every(i=>i.naturalHeight>0)))
 assert(await p.evaluate(()=>[...document.querySelectorAll('.page')].every(el=>el.scrollHeight<=el.clientHeight+1)))
 await p.pdf({path:'build/lab-teacher.pdf',preferCSSPageSize:true,printBackground:true,tagged:true})
 await p.goto(base+'?render#/show')
 await p.waitForFunction(()=>window.labFrame)
 const cues=await p.evaluate(()=>[...document.querySelectorAll('#shot option')].map(el=>{
  window.labFrame(+el.value)
  return [+el.value,document.querySelector('#scene-line').innerText]
 }))
 const at=s=>'00:00:'+String(s).padStart(2,'0')+'.000'
 const rows=cues.map(([t,caption],i)=>at(t)+' --> '+at(cues[i+1]?.[0]??44)+'\n'+caption)
 await writeFile('build/lab-preview.ru.vtt','WEBVTT\n\n'+rows.join('\n\n')+'\n')
 console.log('Teacher guide and',rows.length,'captions')
}finally{await b.close()}
