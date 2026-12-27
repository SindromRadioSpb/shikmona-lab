import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage()
 await p.goto(pathToFileURL('lesson/teacher.html').href)
 await p.emulateMedia({media:'print'})
 await p.evaluate(()=>document.fonts.ready)
 const gaps=await p.evaluate(()=>Array.from(document.querySelectorAll('footer'),el=>Math.floor(el.getBoundingClientRect().top-el.previousElementSibling.getBoundingClientRect().bottom)))
 console.log('Space above footers',gaps)
 if(gaps.some(h=>h<5)||await p.evaluate(()=>[...document.images].some(i=>!i.naturalWidth)))throw Error('Check page layout')
 await p.pdf({path:'build/teacher.pdf',preferCSSPageSize:true,printBackground:true,tagged:true})
}finally{await b.close()}
