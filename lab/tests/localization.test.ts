import {afterEach,describe,expect,it,vi} from 'vitest'
import en from '../en.json'
import he from '../he.json'
import {displayFixed} from '../decimal'
import {fmt as position} from '../../app/model'
import {fmt as form} from '../form/physics'
import {mm as fundamental} from '../fundamentals/model'
import {fmt as runout} from '../runout/model'
import {mm as geometry} from '../geometry/model'
import {mm as planes} from '../planes/model'

afterEach(()=>vi.unstubAllGlobals())
describe('localized learning material',()=>{
 it('keeps both exact source-key inventories complete; all engineering numerals and signs survive translation',()=>{
  expect(Object.keys(en).sort()).toEqual(Object.keys(he).sort())
  const numbers=(text:string)=>[...(text.replace(/3D/gi,'').replaceAll(',','.').matchAll(/\d+(?:\.\d+)?/g))].map(x=>x[0]).sort()
  const symbols=(text:string)=>[...text].filter(x=>'Ø⌀ⓂⓁ⌖≤≥±×√'.includes(x)).sort()
  for(const [locale,dict] of Object.entries({en,he})){
   for(const [source,translation] of Object.entries(dict)){
    expect(translation.trim(),source).not.toBe('')
    expect(numbers(translation),locale+': '+source).toEqual(numbers(source))
    expect(symbols(translation),locale+': '+source).toEqual(symbols(source))
    for(const [,negative] of source.matchAll(/(?<![\w\d])[-−](\d+(?:[,.]\d+)?)/g)){
     const exact=negative.replaceAll(',','.')
     expect(translation.replaceAll(',','.').includes('-'+exact)||translation.replaceAll(',','.').includes('−'+exact),locale+': '+source).toBe(true)
    }
    // The actual name of the existing Russian-only video remains in the help;
    // it is not an untranslated interactive lesson.
    const visible=translation.replace('Демонстрация.mp4','').replace('Русский','')
    expect(visible,locale+': '+source).not.toMatch(/[а-яё]/i)
   }
  }
 })
 it('uses locale-specific decimal separators for display only, with unchanged rounding and precision',()=>{
  const sample=(lang:string)=>{
   vi.stubGlobal('document',{documentElement:{lang}})
   return [displayFixed(10.05,3),position(10.05,3),form(60),fundamental(60),runout(60),geometry(60),planes(60)]
  }
  expect(sample('ru')).toEqual(['10,050','10,050','0,060','0,060','0,060','0,060','0,060'])
  expect(sample('en')).toEqual(['10.050','10.050','0.060','0.060','0.060','0.060','0.060'])
  expect(sample('he')).toEqual(sample('en'))
 })
})

import {attemptMeta,type Attempt} from '../../app/attempts'
describe('language-independent position assessment history',()=>{
 const row=(method:string,feedback:string,extra:Partial<Attempt>={}):Attempt=>({method,feedback,source:'Question',response:'Response',...extra})
 it('recognises saved assessment events from any of the three original locales',()=>{
  for(const [label,success] of [['Зачёт','Верно'],['Assessment','Correct'],['מבחן','נכון'],['Pass','Correct'],['השלמה בהצלחה','נכון']]){
   expect(attemptMeta(row(label+' 2',success))).toEqual({kind:'assessment',index:1,outcome:'pass'})
   expect(attemptMeta(row(label+' 2','Hint'))).toEqual({kind:'assessment',index:1,outcome:'retry'})
  }
 })
 it('uses explicit kind, index, and outcome regardless of the event text or current UI language',()=>{
  expect(attemptMeta(row('Tolerance 3','Historical feedback',{kind:'tolerance',stepIndex:2,outcome:'retry'}))).toEqual({kind:'tolerance',index:2,outcome:'retry'})
  expect(attemptMeta(row('סבולת 4','Historic text',{outcome:'pass'}))).toEqual({kind:'tolerance',index:3,outcome:'pass'})
  expect(attemptMeta(row('Допуск 2','Hint'),'Hint')).toEqual({kind:'tolerance',index:1,outcome:'retry'})
 })
})
