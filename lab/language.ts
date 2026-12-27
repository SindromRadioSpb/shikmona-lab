import english from './en.json'
import hebrew from './he.json'
import decimalText from './decimal-text.json'
const decimalKeys=new Set(decimalText)
import './language.css'

const key='shikmona.language'
const url=new URL(location.href)
let choice=url.searchParams.get('lang')
try{choice??=localStorage.getItem(key)}catch{}
const language=choice==='en'||choice==='he'?choice:'ru'
const dictionary:Record<string,string>=language==='he'?hebrew:english
const root=document.documentElement
root.lang=language
root.dir=language==='he'?'rtl':'ltr'

export function lessonText(text:string){
 if(language==='ru')return text
 return text.replace(/[^<>"'&\n]+/g,part=>{
  const source=part.trim()
  const translation=Object.hasOwn(dictionary,source)?dictionary[source]:undefined
  return translation?part.replace(source,()=>translation):decimalKeys.has(source)?part.replace(source,()=>source.replace(/(\d),(?=\d)/g,'$1.')):part
 })
}

// The two entry pages contain static controls before their lesson modules run.
if(language!=='ru'){
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT)
 while(walker.nextNode()){
  const node=walker.currentNode as Text
  node.data=lessonText(node.data)
 }
 for(const element of document.querySelectorAll('[aria-label],[title],[placeholder],[alt]')){
  for(const name of ['aria-label','title','placeholder','alt']){
   const value=element.getAttribute(name)
   if(value)element.setAttribute(name,lessonText(value))
  }
 }
}

const picker=document.querySelector<HTMLSelectElement>('#lab-language')
if(picker){
 picker.value=language
 picker.onchange=()=>{
  try{localStorage.setItem(key,picker.value)}catch{}
  const next=new URL(location.href)
  next.searchParams.delete('start')
  next.searchParams.set('lang',picker.value)
  location.replace(next.href)
 }
}
