import ts from 'typescript'
import {fileURLToPath} from 'node:url'
import {readFileSync} from 'node:fs'
const decimalKeys=new Set(JSON.parse(readFileSync(new URL('decimal-text.json',import.meta.url))))
const root=fileURLToPath(new URL('../',import.meta.url)).replaceAll('\\','/')

// Instrument literal text before bundling so generated diagrams, reports,
// canvas labels and feedback all use the same vocabulary as the catalogue.
function strings(code,id,lookup){
 const file=ts.createSourceFile(id,code,ts.ScriptTarget.Latest,true)
 const chunks=[]
 let offset=0
 function visit(node){
  if(ts.isStringLiteralLike(node)||ts.isTemplateHead(node)||ts.isTemplateMiddle(node)||ts.isTemplateTail(node)){
   if(!/[а-яё]/i.test(node.text)&&!node.text.split(/[<>"'&\n]/).some(part=>decimalKeys.has(part.trim())))return
   const raw=node.getText(file)
   const start=node.getStart(file)
   const end=raw.endsWith('${')?-2:-1
   chunks.push(code.slice(offset,start),raw[0]==="'"||raw[0]==='"'?
    '__lessonText('+raw+')':raw[0]+'${__lessonText('+JSON.stringify(node.text)+')}'+raw.slice(end))
   lookup(node.text)
   offset=node.end
  }else ts.forEachChild(node,visit)
 }
 visit(file)
 if(!chunks.length)return
 return "import {lessonText as __lessonText} from "+JSON.stringify(root+"lab/language.ts")+"\n"+chunks.join('')+code.slice(offset)
}

export default function localization(){
 const en=JSON.parse(readFileSync(new URL('en.json',import.meta.url)))
 const he=JSON.parse(readFileSync(new URL('he.json',import.meta.url)))
 return {
  name:'lesson-language',enforce:'pre',
  transform(code,id){
   if(!id.startsWith(root)||!id.endsWith('.ts')||id.includes('/node_modules/'))return
   return strings(code,id,text=>{
    for(const part of text.split(/[<>"'&\n]/)){
     const key=part.trim()
     if(/[а-яё]/i.test(key)&&(!en[key]||!he[key]))this.error('Missing translation: '+key)
    }
   })
  }
 }
}
