import type {Mount} from '../core'
import {displayFixed} from '../decimal'
import {T} from './text'
import {cases,unitsCases,units,instrumentCases,instruments,suitable,micrometer,repeatCases,repeated,conformityCases,decide,type Id} from './model'
import './style.css'

const mm=(v:number)=>displayFixed(v/1000,3)
const signed=(n:number)=>n>0?'+'+n:String(n).replace('-','−')
const titles={measureUnits:T.unitTitle,readInstrument:T.instTitle,repeatMeasure:T.repeatTitle,conformity:T.conTitle}
const steps=['Условие','Как читать схему',T.complete]
const row=(label:string,value:string)=>`<div class="ms-fact"><dt>${label}</dt><dd dir="ltr">${value}</dd></div>`
const line=(x:number,y:number,X:number,Y:number,c='#234650',w=1.5)=>`<line x1="${x}" y1="${y}" x2="${X}" y2="${Y}" stroke="${c}" stroke-width="${w}"/>`
const dot=(x:number,y:number)=>`<circle cx="${x}" cy="${y}" r="7" fill="#b34513" stroke="white" stroke-width="2"/>`
const label=(x:number,y:number,t:string|number,size=17,c='#163640')=>`<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" fill="${c}">${t}</text>`
const band=(x:number,y:number,w:number,h:number)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#b5e3d5"/>`
const dimension=(n:string)=>line(54,66,426,66)+line(54,56,54,98)+line(426,56,426,98)+
 '<path fill="#234650" d="M54 66l16 -4v8zM426 66l-16 -4v8z"/>'+label(240,54,n,24)
function example(id:Id,i:number,u:number){
 if(id==='measureUnits'){
  const c=unitsCases[i],a=units(c)
  const y=(v:number)=>267-2.55*v
  const lo=y(c.minus),hi=y(c.plus),actual=y(a.delta)
  const zoom=c.actual>=a.hi
   ?label(77,446,'×10',20)+band(115,450,235,24)+line(115,450,350,450)+
    label(415,456,mm(a.hi))+dot(230,450-25.5*(c.actual-a.hi))
   :''
  const chart=dimension(mm(c.nominal)+(c.plus===-c.minus?' ± '+mm(c.plus):''))+
   (c.plus===-c.minus?'':label(328,30,'+'+mm(c.plus))+label(328,54,'−'+mm(-c.minus)))+
   '<rect x="54" y="95" width="372" height="42" fill="#e4edef" stroke="#193c45" stroke-width="3"/>'+
   band(114,hi,236,lo-hi)+line(114,hi,350,hi)+line(114,lo,350,lo)+
   line(91,y(0),367,y(0)) + label(53,156,'мкм',15)+label(420,156,T.unitMm,15)+
   [c.plus,0,c.minus].map(v=>label(54,y(v)+6,signed(v))+label(420,y(v)+6,mm(c.nominal+v))).join('')+
   line(230,actual,318,actual,'#b34513',1.5)+dot(230,actual)+label(240,368,mm(c.actual)+' '+T.unitMm+'   ('+signed(a.delta)+' '+'мкм'+')',21,'#a33b0c')+zoom
  return {chart,height:zoom?490:390,lead:'Крышка посадочного места измерена. Сравните её длину с пределами на чертеже.',
   notes:['Размеры указаны в миллиметрах. Оранжевая точка показывает измеренную длину.',
   'Нулевая линия соответствует номиналу. Зелёное поле ограничено предельными отклонениями. В одном миллиметре 1000 микрометров.',
   a.decision==='accept'?T.unitsAcceptWhy:T.unitsRejectWhy],
   facts:row(T.actual,mm(c.actual)+' '+T.unitMm)+row(T.deviation,'('+mm(c.actual)+' − '+mm(c.nominal)+') × 1000 = '+signed(a.delta))+
   row(T.lowerLimit,mm(c.nominal)+' − '+mm(-c.minus)+' = '+mm(a.lo))+row(T.upperLimit,mm(c.nominal)+' + '+mm(c.plus)+' = '+mm(a.hi)),
   result:(a.decision==='accept'?T.accept:T.reject)+' · '+(a.delta===c.plus?'На верхней границе':c.actual-a.hi===1?'Превышение на 1 мкм':mm(c.actual)+' '+T.unitMm)}
 }
 if(id==='readInstrument'){
  const c=instrumentCases[i],a=micrometer(c.actual,c.base),tool=instruments.find(t=>suitable(t,c))!
  const chart=dimension('⌀'+mm((c.expectedMax+c.expectedMin)/2)+' ± '+mm((c.expectedMax-c.expectedMin)/2))+
   '<path d="M54 94H426V137H54Z" fill="#e1ebee" stroke="#193c45" stroke-width="3"/><path d="M30 115H450" stroke="#234650" stroke-dasharray="24 5 4 5"/>'+
   label(240,170,T[tool.id]+'   ·   '+T.resolution+' '+mm(tool.resolution)+' '+T.unitMm,16)+
   '<path d="M18 220H280V320H18Z M280 215L351 194H462V346H351L280 325Z" fill="#dce7eb" stroke="#33515c" stroke-width="2"/>'+
   line(18,270,280,270)+Array.from({length:6},(_,k)=>{
    const v=a.sleeve-500*k,x=280-84*(c.actual-a.base-v)/1000
    return v%1000?line(x,270,x,294):line(x,270,x,243)+label(x,238,v/1000)
   }).join('')+
   Array.from({length:7},(_,k)=>{
    const v=a.divisions+k-3,y=270+(k-3)*19
    return line(282,y,v%5?326:350,y)+(!(v%5)||k===3?label(379,y+6,v,17,k===3?'#a33b0c':'#234650'):'')
   }).join('')+line(18,270,352,270,'#b34513',2)+
   label(240,374,mm(a.base)+' + '+mm(a.sleeve)+' + '+mm(a.divisions*10)+' = '+mm(a.reading),19)
  return {chart,lead:'Измерен наружный диаметр. Выбран микрометр, охватывающий весь диапазон размеров.',
   notes:['Допуск относится к детали. Для прибора отдельно задано разрешение не хуже 0,010 мм.',
   'На стебле сверху отмечены целые миллиметры, снизу — половины. По красной линии считайте деление барабана.',
   'Шкала относительная. К началу диапазона прибавьте отсчёт стебля и вклад барабана.'],
   facts:row('Пределы диаметра',mm(c.expectedMin)+' … '+mm(c.expectedMax)+' '+T.unitMm)+row('Начало диапазона',mm(a.base)+' '+T.unitMm)+row(T.sleeve,mm(a.sleeve))+row(T.thimble,String(a.divisions))+row('Вклад барабана',a.divisions+' × '+mm(10)+' = '+mm(a.divisions*10)+' '+T.unitMm),
   result:T.total+' · '+mm(a.reading)}
 }
 if(id==='repeatMeasure'){
  const c=repeatCases[i],a=repeated(c),max=Math.max(...c.readings),min=Math.min(...c.readings)
  const y=(v:number)=>85+175*(max-v)/a.spread
  const chart=label(240,32,T.spread+'  ·  '+a.spread,21)+band(16,85,444,175)+
   line(16,85,460,85)+line(16,260,460,260)+line(16,y(a.mean),460,y(a.mean),'#007265',2)+
   c.readings.slice(1).map((v,k)=>line(52+94*k,y(c.readings[k]),146+94*k,y(v))).join('')+
   c.readings.map((v,k)=>{
    const x=52+94*k
    return dot(x,y(v))+label(x,y(v)+(v<a.mean?29:-17),mm(v),17)+label(x,315,k+1)
   }).join('')+label(240,360,T.mean+'  ·  '+mm(a.mean),19,'#00695f')
  return {chart,lead:'Одну деталь измерили пять раз. Зелёная полоса охватывает все показания.',
   notes:['Разброс — разность наибольшего и наименьшего показаний. Среднее отмечено зелёной линией.',
   'Ошибка показания равна показанию прибора на известной мере минус размер меры.',
   'Предполагаем, что смещение постоянно. Вычитаем ошибку с её знаком из среднего пяти показаний.'],
   facts:row(T.mean,mm(c.readings.reduce((sum,v)=>sum+v,0))+' ÷ '+c.readings.length+' = '+mm(a.mean))+row(T.refSize+' / '+T.refReading,mm(c.reference)+' / '+mm(c.referenceReading)+' '+T.unitMm)+row(T.spread,'('+mm(max)+' − '+mm(min)+') × 1000 = '+a.spread)+row(T.bias,'('+mm(c.referenceReading)+' − '+mm(c.reference)+') × 1000 = '+signed(a.bias))+row(T.corrected,mm(a.mean)+(a.bias>0?' − ':' + ')+mm(Math.abs(a.bias))+' = '+mm(a.corrected)),
   result:T.corrected+' · '+mm(a.corrected)}
 }
 const c={...conformityCases[i],U:u},a=decide(c),x=(v:number)=>240+(v-10000)*1.22
 const chart=label(240,46,'Пределы допуска',20)+band(x(c.lo),104,x(c.hi)-x(c.lo),166)+
 [c.lo,c.hi].map(v=>line(x(v),92,x(v),286)+label(x(v),81,mm(v))).join('')+
 line(x(a.low),188,x(a.high),188,'#b34513',6)+[a.low,a.high].map(v=>line(x(v),168,x(v),208,'#b34513',3)).join('')+
 dot(x(c.y),188)+label(x(c.y),145,'y = '+mm(c.y))+
 label(240,313,'y ± U = '+mm(c.y)+' ± '+mm(u),21)+label(240,356,'[ '+mm(a.low)+' … '+mm(a.high)+' ] '+T.unitMm,21,'#a33b0c')
 return {chart,lead:'U — расширенная неопределённость. От точки измерения отложите U в обе стороны.',
 notes:['Двигайте ползунок. Точка остаётся на месте, а ширина интервала меняется.',T.conFormula,
 a.decision==='accept'?T.conAcceptWhy:a.decision==='reject'?T.conRejectWhy:T.conReviewWhy],
 facts:row(T.conLow,mm(c.y)+' − '+mm(u)+' = '+mm(a.low))+row(T.conHigh,mm(c.y)+' + '+mm(u)+' = '+mm(a.high)),
 result:a.decision==='accept'?T.conAccept:a.decision==='reject'?T.conReject:T.conReview}
}

export const mount:Mount=(root,ctx)=>{
 const id=ctx.id as Id,count=cases[id],saved=ctx.saved as {caseIndex?:number,step?:number,seen?:number[],completed?:unknown[]}|undefined
 const valid=(n:number)=>Number.isInteger(n)&&n>=0&&n<count
 let i=valid(Number(saved?.caseIndex))?Number(saved?.caseIndex):0
 let step=[0,1,2].includes(saved?.step??-1)?saved!.step!:0
 let u=id==='conformity'?conformityCases[i].U:0
 const seen=new Set(Array.isArray(saved?.seen)?saved.seen.filter(valid):[])
 if(Array.isArray(saved?.completed))saved.completed.forEach((v,k)=>{if(v&&valid(k))seen.add(k)})
 function update(){
  const a=example(id,i,u)
  root.querySelector('.ms-work strong')!.textContent=a.lead
  root.querySelector('.ms-figure')!.innerHTML=`<svg class="ms-svg" viewBox="0 0 480 ${a.height??390}" dir="ltr" role="img" aria-label="${titles[id]} · ${a.result}">${a.chart}</svg>`
  root.querySelector('.ms-detail')!.innerHTML=`<h2>${a.result}</h2><p>${a.notes[step]}</p><dl>${a.facts}</dl>`
  const output=root.querySelector('output')
  if(output)output.textContent=mm(u)+' '+T.unitMm
 }
 function render(){
  const button=(name:string,k:number,title:string,on:boolean)=>`<button class="ms-secondary" data-${name}="${k}" aria-pressed="${on}">${title}</button>`
  root.innerHTML=`<section class="ms"><header class="ms-heading"><div><small>${ctx.mode==='explore'?T.explore:T.guided}</small><h1>${titles[id]}</h1></div></header>
   <div class="ms-tabs">${steps.map((s,k)=>button('step',k,(k+1)+' · '+s,k===step)).join('')}</div>
   <div class="ms-tabs">${Array.from({length:count},(_,k)=>button('case',k,T.case+' '+(k+1)+(seen.has(k)?' ✓':''),k===i)).join('')}</div>
   <div class="ms-grid"><div class="ms-board"><div class="ms-figure"></div>
   ${id==='conformity'?`<label>${T.conU} · <output></output><input type="range" min="1" max="40" value="${u}"></label>`:''}
   </div><div class="ms-work"><strong></strong><div class="ms-detail" aria-live="polite"></div>
   ${step<2?button('step',step+1,steps[step+1]+' →',false):button('case',(i+1)%count,T.case+' '+((i+1)%count+1)+' →',false)}
   <details><summary>${T.scope}</summary>${({measureUnits:T.unitModel,readInstrument:T.instModel,repeatMeasure:T.repeatModel,conformity:T.conModel})[id]}</details></div></div></section>`
  update()
  const slider=root.querySelector('input')
  if(slider)slider.oninput=()=>{u=Number(slider.value);update()}
  root.querySelectorAll('button').forEach(b=>b.onclick=()=>{
   if(b.dataset.case!==undefined){i=Number(b.dataset.case);if(id==='conformity')u=conformityCases[i].U}
   else step=Number(b.dataset.step)
   if(step===2&&ctx.mode==='study')seen.add(i)
   ctx.save({...saved,caseIndex:i,step,seen:[...seen]})
   if(ctx.mode==='study'&&step===2)ctx.progress(Math.floor(100*seen.size/count),T.complete+' · '+seen.size+'/'+count)
   render()
   root.querySelector<HTMLButtonElement>(b.dataset.case!==undefined?'[data-case="'+i+'"]':'[data-step="'+step+'"]')?.focus({preventScroll:true})
  })
 }
 render()
 return ()=>root.replaceChildren()
}
