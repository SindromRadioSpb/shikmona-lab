import {expect,it,vi,afterEach} from 'vitest'
import {Journal} from '../journal'
import type {LessonDefinition} from '../core'
const d={id:'straightness',revision:1,title:'Прямолинейность'} as LessonDefinition
afterEach(()=>vi.unstubAllGlobals())
it('сохраняет зачёт после смены параметров, F5 и нового замера',()=>{
 const saved=new Map<string,string>()
 vi.stubGlobal('sessionStorage',{getItem:(k:string)=>saved.get(k),setItem:(k:string,v:string)=>saved.set(k,v)})
 const notify=vi.fn()
 let j=new Journal(notify)
 j.update(d,45,'Сканирование')
 j.update(d,0,'Начало')
 expect(j.get(d).percent).toBe(0)
 j.update(d,100,'Итог')
 j.update(d,0,'Сброс')
 j.update(d,60,'Новая серия')
 j=new Journal(notify)
 expect(j.export([d]).records[0]).toMatchObject({percent:100,summary:'Итог',retry:{percent:60,summary:'Новая серия'}})
 j.update(d,100,'Новый итог')
 expect(j.get(d).retry).toBeUndefined()
 expect(j.get(d).summary).toBe('Новый итог')
 expect(j.get({...d,revision:2}).percent).toBe(0)
 expect(notify).not.toHaveBeenCalled()
})
it('читает старое сохранение и не выдаёт в отчёте состояние свободного опыта',()=>{
 vi.stubGlobal('sessionStorage',{getItem:()=>JSON.stringify({percent:100,summary:'Зачёт',events:[],sandbox:{x:1},snapshot:{answer:true}}),setItem:vi.fn()})
 const j=new Journal(()=>{})
 j.update(d,0,'Повтор')
 const rec=j.export([d]).records[0]
 expect(rec.percent).toBe(100)
 expect(rec).not.toHaveProperty('sandbox')
 expect(rec).not.toHaveProperty('snapshot')
})
