import {calculations,sectionSketch,heightFigure} from './metrology'
import {drawing} from './diagram'
import {contacts,fmt,g,plate,points,smooth,solve} from './model'
import {depths,escapeText,fit,fromReadings,gauge,holes,match,parts,sampleSection,type Observations} from './workshop'
import type {viewer} from './view'
import './course.css'
import {extraLab,extraReport,loadExperiments,newExperiments,sections,links} from './advanced'
import {formFigure} from './advancedFigures'
import {isExploration,type Exploration} from './exploration'
import {lessons,glossary} from './lesson'
import {attemptMeta,type Attempt} from './attempts'
import './learning.css'

const el=(id:string)=>document.getElementById(id)!
const input=(id:string)=>el(id) as HTMLInputElement
const bind=(id:string,fn:()=>void)=>el(id).onclick=fn
const btn=(id:string,text:string,primary=false,disabled=false)=>'<button id="'+id+'" class="'+(primary?'primary':'')+'" '+(disabled?'disabled':'')+'>'+text+'</button>'
const row=(name:string,value:string)=>'<div class="fact"><span>'+name+'</span><b>'+value+'</b></div>'
const badge=(pass:boolean,s:string)=>'<span class="verdict state'+(pass?0:2)+'">'+s+'</span>'
const field=(id:string,title:string)=>'<label>'+title+'<input id="'+id+'" inputmode="decimal" autocomplete="off" maxlength="16"></label>'
const feedback='<div id="response" role="status"></div>'
const stage=(name:string)=>'<h2>'+name+'</h2>'
function clearanceDetail(reserve:number){
 const edge=160-reserve*3
 return `<svg class="fitDetail" viewBox="0 0 320 82" aria-label="Увеличенная схема левой кромки отверстия H4">
 <rect x="6" y="25" width="${edge-6}" height="32" fill="#9fb7cd"/>
 <rect x="160" y="25" width="154" height="32" fill="#284563"/>
 <rect x="${Math.min(160,edge)}" y="25" width="${Math.abs(edge-160)}" height="32" fill="${reserve<0?'#da3b41':'#ace8cf'}"/>
 <text x="68" y="17">Пластина</text><text x="250" y="17">Штифт</text>
 <text x="160" y="75">Кромка H4 · зазор увеличен</text></svg>`
}
const group=(children:string)=>'<div class="choices">'+children+'</div>'
const pressed=(id:string,on:boolean)=>el(id).setAttribute('aria-pressed',String(on))
const names=['X−','X+','Y−','Y+']
const moves=['Три сдвига и три поворота','Вдоль Y и Z, поворот вокруг X','Только вдоль Z','Свободных движений нет']
const remain=[6,3,1,0]
const steps=['Представьте книгу в руках. Её можно сдвинуть в трёх направлениях и повернуть вокруг каждого из них. Всего шесть независимых движений.','Три точки на левой грани задают плоскость A. Теперь пластина не сдвинется вдоль X и не повернётся вокруг Y или Z.','Две опоры снизу задают B. Они убирают сдвиг вдоль Y и поворот вокруг X. Осталось движение в глубину.','Последняя опора задаёт C. Пластина закреплена. Теперь все измерения начинаются от одних и тех же плоскостей.']

const inRange=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isInteger(v)&&v>=min&&v<=max
const finite=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype
const strings=(v:unknown):v is string=>typeof v==='string'&&v.length<=16384
const intList=(v:unknown,max:number,test:(n:unknown)=>boolean):v is number[]=>Array.isArray(v)&&v.length<=max&&v.every(test)&&new Set(v).size===v.length
/** Reject malformed imported/tab state before touching current lesson variables. */
export function validCourseSnapshot(v:unknown):v is Record<string,any>{
 if(!object(v))return false
 const allowed=['section','free','extension','models','bases','offset','hole','z','examStep','lesson','reading','understood','assemblyReason','gaugeCheck','solvedGauge','pin','shift','side','zero','mounted','gaugeAnswers','forecasts','answers','obs','attempts','examSkipped','examVisited']
 if(!Object.keys(v).every(k=>allowed.includes(k)))return false
 if(!inRange(v.section,0,9)||!inRange(v.lesson,0,lessons.length-1)||!inRange(v.bases,0,3)||!inRange(v.hole,0,3)||!inRange(v.examStep,0,5)||!inRange(v.reading,0,2)||
    !inRange(v.side,0,1)||!([40,60] as unknown[]).includes(v.offset)||!([9980,10000,10020] as unknown[]).includes(v.pin)||!([-100,0,100] as unknown[]).includes(v.shift)||
    !depths.includes(v.z as number))return false
 for(const k of ['free','understood','assemblyReason','gaugeCheck','solvedGauge','zero','mounted'])if(typeof v[k]!=='boolean')return false
 const ordinal=(v.examStep as number)+loadExperiments(v.extension as Parameters<typeof loadExperiments>[0]).oral
 const visited=v.examVisited===undefined?ordinal:v.examVisited
 if(!inRange(visited,ordinal,8))return false
 if(v.examSkipped!==undefined&&!intList(v.examSkipped,8,n=>inRange(n,0,7)&&n<visited))return false
 if(ordinal<visited&&(!Array.isArray(v.examSkipped)||!v.examSkipped.includes(ordinal)))return false
 if(!intList(v.forecasts,2,n=>n===40||n===60)||!intList(v.answers,lessons.length,n=>inRange(n,0,lessons.length-1)))return false
 if(!Array.isArray(v.gaugeAnswers)||v.gaugeAnswers.length>2||!v.gaugeAnswers.every(n=>finite(n,-5,100)))return false
 if(!Array.isArray(v.obs)||v.obs.length!==4||!v.obs.every(rows=>Array.isArray(rows)&&rows.length<=depths.length&&rows.every(row=>Array.isArray(row)&&row.length===2&&depths.includes(row[0])&&Array.isArray(row[1])&&row[1].length<=4&&row[1].every((n:unknown)=>finite(n,-5,100)))))return false
 if(!Array.isArray(v.attempts)||v.attempts.length>2500||!v.attempts.every(r=>object(r)&&Object.keys(r).every(k=>['method','source','response','feedback','kind','stepIndex','outcome'].includes(k))&&
  ['method','source','response','feedback'].every(k=>strings(r[k]))&&(r.kind===undefined||r.kind==='assessment'||r.kind==='tolerance')&&(r.stepIndex===undefined||inRange(r.stepIndex,0,30))&&(r.outcome===undefined||r.outcome==='pass'||r.outcome==='retry'||r.outcome==='info')))return false
 if(v.models!==undefined&&(!Array.isArray(v.models)||v.models.length>lessons.length||!v.models.every(m=>Array.isArray(m)&&m.length===2&&inRange(m[0],0,lessons.length-1)&&isExploration(m[1]))))return false
 return true
}

export function startCourse(view:ReturnType<typeof viewer>|undefined,explain:(title:string,text:string)=>void,leave:()=>void,capture:()=>Exploration|undefined,resume:(step?:number,saved?:Exploration)=>void){
 const menu=el('chapter') as HTMLSelectElement,work=el('work'),art=el('lessonFigure')
 const attempts:Attempt[]=[]
 const obs:Observations[]=holes.map(()=>new Map())
 let section=-1,frame=0,bases=0,offset=40,hole=3,z=2
 let fullMachine=false,realGauge=!!view
 let mounted=false,review=false,pin=9980,shift=0,side=0,zero=false,examStep=0
 let gaugeAnswers:number[]=[]
 const examSkipped=new Set<number>()
 let examVisited=0
 const examPassed=()=>Math.max(0,examVisited-examSkipped.size)
 function setExamQuestion(i:number){examStep=Math.min(i,5);extension.oral=Math.max(0,i-5)}
 function advanceExam(skipped:boolean){
  const i=examStep+extension.oral
  if(skipped)examSkipped.add(i);else examSkipped.delete(i)
  examVisited=Math.max(examVisited,i+1)
  let next=i+1
  while(next<examVisited&&!examSkipped.has(next))next++
  setExamQuestion(next)
  exam();work.parentElement!.scrollTop=0
 }
 const forecasts=new Set<number>()
 const answers=new Set<number>()
 let assemblyReason=false,lesson=0,reading=0,understood=false,gaugeCheck=false,free=false,solvedGauge=false
 let extension=newExperiments()
 const models=new Map<number,Exploration>()
 let restoreFree=false
 const key='position-lesson-26.12.steps.1'
 const params=new URLSearchParams(location.search)
 const directKey=key+'.model'+location.search
 const saveThisTab=!params.has('part')&&!params.has('ends')&&!params.has('study')
 // A same-origin parent can checkpoint the exact tab draft before its journal seals.
 // Use a relative millisecond clock (bounded by journal snapshot validation).
 const clockBase=1577836800000
 const embeddedFrame=parent!==window&&params.has('lab')
 let snapshotEpoch='initial'
 try{snapshotEpoch=localStorage.getItem('metrology.v2.epoch')??'initial'}catch{}
 function storeSnapshot(storageKey:string,state:unknown,channel:'study'|'model'){
  const raw=JSON.stringify(state)
  if(raw===undefined)return
  let at=Math.max(0,Date.now()-clockBase)
  try{
   const previous=JSON.parse(sessionStorage.getItem(storageKey+'.meta')??'null')
   if(previous?.epoch===snapshotEpoch&&Number.isSafeInteger(previous.at)&&previous.at>=0&&previous.at<1e12)at=Math.max(at,previous.at+1)
   sessionStorage.setItem(storageKey,raw)
   if(embeddedFrame)sessionStorage.setItem(storageKey+'.meta',JSON.stringify({epoch:snapshotEpoch,at}))
  }catch{}
  if(embeddedFrame)parent.postMessage({kind:'position-snapshot',channel,state:JSON.parse(raw),epoch:snapshotEpoch,at},location.origin)
 }
 function save(){
  if(!saveThisTab||section<0)return
  try{
   const state={section,free,extension,models:[...models],bases,offset,hole,z,examStep,lesson,reading,understood,assemblyReason,
    gaugeCheck,solvedGauge,pin,shift,side,zero,mounted,gaugeAnswers,forecasts:[...forecasts],answers:[...answers],
    obs:obs.map(o=>[...o]),attempts,examSkipped:[...examSkipped],examVisited}
   storeSnapshot(key,state,'study')
  }catch{ /* A blocked browser store must not interrupt the lesson. */ }
 }
 function restore(){
  if(!saveThisTab)return false
  try{
   const data=JSON.parse(sessionStorage.getItem(key)??'null')
   if(!validCourseSnapshot(data))return false
   ;({section,bases,offset,hole,z,examStep,lesson,reading,understood,assemblyReason,gaugeCheck,solvedGauge,pin,shift,side,zero,mounted,gaugeAnswers}=data)
   const previous=loadExperiments(data.extension)
   extension={holes:previous.holes.map(h=>({x:h.x,y:h.y,d:h.d})),id:previous.id,
    profile:{amp:previous.profile.amp,waves:previous.profile.waves,angle:previous.profile.angle},
    answers:[...previous.answers],observed:[...previous.observed],tested:previous.tested===true,sampled:previous.sampled===true,oral:previous.oral}
   data.forecasts.forEach((n:number)=>forecasts.add(n))
   data.answers.forEach((n:number)=>answers.add(n))
   if(data.examSkipped)data.examSkipped.forEach((n:number)=>examSkipped.add(n))
   examVisited=data.examVisited??examStep+extension.oral
   obs.forEach((_,i)=>obs[i]=new Map(data.obs[i]))
   attempts.push(...data.attempts)
   restoreFree=section===2&&data.free===true
   if(Array.isArray(data.models))for(const entry of data.models){
    if(Array.isArray(entry)&&Number.isInteger(entry[0])&&lessons[entry[0]]&&isExploration(entry[1])){
     models.set(entry[0],entry[1])
    }
   }
   return true
  }catch{return false}
 }
 function rememberModel(){
  if(!free)return
  const state=capture()
  if(state)models.set(lesson,state)
 }
 function checkpointModel(){
  if(!free)return
  rememberModel()
  if(saveThisTab)save()
  // Direct links keep their own state on reload, separate from the course.
  else if(params.has('study')||params.has('ends')){
   try{
    storeSnapshot(directKey,models.get(lesson),'model')
   }catch{}
  }
 }
 window.addEventListener('pagehide',checkpointModel)
 document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='hidden')checkpointModel()
 })
 function progress(){
  return [assemblyReason&&forecasts.size===2,bases===3,answers.size===lessons.length,understood&&bases===3&&
   obs.every((o,i)=>!!fromReadings(i,o)),gaugeCheck&&solvedGauge,examVisited===8&&!examSkipped.size,false,extension.answers[0],extension.answers[1]&&extension.tested,extension.answers[2]&&extension.sampled]
 }
 function firstMissing(){
  const flags=progress()
  return sections.find(i=>!flags[i])??6
 }
 function menuState(){
  const flags=progress()
  Array.from(menu.options).forEach((opt,i)=>{
   opt.textContent=(flags[+opt.value]?'✓ ':'')+(i+1)+' · '+parts[+opt.value]
  })
  const missed=firstMissing()
  const back=el('resumePath')
  back.hidden=!free&&sections.indexOf(section)<=sections.indexOf(missed)
  back.innerText=free?'К вопросам':'Вернуться к шагу '+(sections.indexOf(missed)+1)
  save()
 }
 function focusAction(id:string){
  const node=el(id)
  if(!node)return
  node.focus({preventScroll:true})
  node.scrollIntoView({block:'nearest'})
 }
 function task(message:string,label:string,action:()=>void){
  el('stepText').innerText=message
  el('next').innerText=label
  bind('next',action)
  const skip=el('skipStep')
  const nextSection=sections[sections.indexOf(section)+1]
  skip.hidden=free||section===6||nextSection===undefined||progress()[section]||(section===2&&answers.has(lesson))||(section===5&&examStep===5&&extension.oral===3)
  skip.onclick=()=>{
   if(section===2){
    attempts.push({method:'Переход без зачёта',source:lessons[lesson].question,response:'',feedback:'Задание осталось незавершённым.',kind:'tolerance',stepIndex:lesson,outcome:'info'})
    if(lesson<lessons.length-1){lesson++;teach()}else nav(3)
    return
   }
   if(section===5){
    const i=examStep+extension.oral
    attempts.push({method:'Переход без зачёта',source:'Зачёт '+(i+1),response:Array.from(work.querySelectorAll('input')).map(x=>x.value).join(' / '),feedback:'Задание осталось незавершённым.',kind:'assessment',stepIndex:i,outcome:'info'})
    advanceExam(true);return
   }
   attempts.push({method:'Переход без зачёта',source:parts[section],response:'',feedback:'Задание осталось незавершённым.',outcome:'info'})
   nav(nextSection)
  }
  menuState()
 }
 function advance(target:number){
  nav(target)
 }
 function checkpoint(title:string,options:string[],right:number,why:string,hint:string,pass:()=>void){
  work.querySelector('.checkpoint')?.remove()
  const block=document.createElement('div')
  block.className='checkpoint'
  block.innerHTML='<h3>'+title+'</h3>'+group(options.map((n,i)=>btn('verify'+i,n)).join(''))+'<p role="status" id="verdict"></p>'
  work.append(block)
  options.forEach((value,i)=>bind('verify'+i,()=>{
   const ok=i===right
   attempts.push({method:parts[section],source:title,response:value,feedback:ok?why:hint,outcome:ok?'pass':'retry'})
   el('verdict').innerText=ok?why:hint
   if(ok){
    block.querySelectorAll('button').forEach(b=>b.disabled=true)
    el('verdict').className='successNote'
    pass()
   }else el('verdict').className='retry'
   el('verdict')?.scrollIntoView({block:'nearest'})
   save()
  }))
  task('Объясните результат опыта.', 'К вопросу',()=>focusAction('verify0'))
 }
 function teach(){
  const q=lessons[lesson]
  const solved=answers.has(lesson)
  const last=lesson===lessons.length-1
  showArt('<div class="lessonArt">'+q.figure+'</div>')
  explain(q.title,q.caption)
  work.innerHTML='<div class="lessonCount">Разбор '+(lesson+1)+' из '+lessons.length+'</div>'+stage(q.title)+
   '<div class="lessonText">'+q.body+'</div><h3>'+q.question+'</h3>'+
   '<div class="quiz">'+q.answers.map((v,i)=>btn('pick'+i,v,false,solved)).join('')+'</div>'+
   '<div id="verdict" role="status"></div>'+btn('openModel','Исследовать модель')
  bind('openModel',()=>nav(2,true,lesson))
  const passed=()=>{
   el('verdict').innerText=q.why
   el('verdict').className='successNote'
   el('pick'+q.right).classList.add('correct')
   work.querySelectorAll<HTMLButtonElement>('.quiz button').forEach(b=>b.disabled=true)
   task(last?'Перейдём от расчёта к измерению щупом.':'Ответ принят. Можно переходить дальше.',last?'К измерениям':'Дальше ›',()=>{
    if(last){advance(3);return}
    lesson++;teach()
   })
  }
  if(solved)passed()
  else{
   task('Выберите ответ и разберите свой вывод.','К вопросу',()=>focusAction('pick0'))
   q.answers.forEach((v,i)=>bind('pick'+i,()=>{
    const ok=i===q.right
    attempts.push({method:'Допуск '+(lesson+1),source:q.question,response:v,feedback:ok?q.why:q.hint,kind:'tolerance',stepIndex:lesson,outcome:ok?'pass':'retry'})
    if(ok){answers.add(lesson);passed()}
    else {
     el('verdict').className='retry'
     el('verdict').innerText=q.hint+' Попробуйте ещё раз.'
     save()
    }
    el('verdict').scrollIntoView({block:'nearest'})
   }))
  }
  el('prev').innerText=lesson?'‹ Назад':'‹ Базы'
  bind('prev',()=>{if(lesson){lesson--;teach()}else nav(1)})
  work.parentElement!.scrollTop=0
  if(matchMedia('(max-width:900px)').matches)el('lessonFigure').scrollIntoView({block:'start'})
 }
 const log=(method:string,source:string,response:string,feedback:string,details?:Pick<Attempt,'kind'|'stepIndex'|'outcome'>)=>{
  attempts.push({method,source,response,feedback,...details})
  save()
  if(document.getElementById('response'))el('response').innerText=feedback
 }
 const showArt=(html:string)=>{
  el('space').hidden=true;art.hidden=false;art.innerHTML=html
 }
 const use3D=()=>{
  art.hidden=!!view;el('space').hidden=!view
  if(!view)showArt(drawing(hole,-1))
 }
 function animate(ms:number,draw:(t:number)=>void,done:()=>void){
  cancelAnimationFrame(frame)
  if(input('still').checked){draw(1);done();return}
  const start=performance.now()
  const tick=(time:number)=>{
   const t=Math.min(1,Math.max(0,(time-start)/ms))
   draw(t)
   if(t<1)frame=requestAnimationFrame(tick)
   else done()
  }
  frame=requestAnimationFrame(tick)
 }
 function nav(i:number,explore=false,step?:number){
  cancelAnimationFrame(frame)
  rememberModel()
  if(section===2||section===-1)leave()
  review=false
  el('rigViews').hidden=true
  document.body.classList.remove('realGauge','dualView','expandedMachine')
  el('cmmSketch').hidden=true
  document.body.classList.remove('measuring','reviewAxis')
  document.body.classList.toggle('heightLab',i===4)
  section=i;menu.value=String(i)
  free=i===2&&explore
  const active=!free
  document.body.classList.toggle('guidedTheory',i===2&&active)
  document.body.classList.toggle('guided',active)
  document.body.classList.toggle('firstLesson',i===0)
  el('prev').hidden=i===0
  const sequence=sections.indexOf(i)
  const prev=sections[Math.max(0,sequence-1)]
  bind('prev',()=>nav(prev))
  document.body.classList.toggle('additional',i>=7)
  document.body.classList.toggle('caliber',i===8)
  el('extraTable').hidden=i!==8
  document.body.classList.toggle('activity',active)
  document.body.classList.toggle('showReport',i===6)
  work.hidden=!active;el('study').hidden=active;el('journey').hidden=!active
  el('study').parentElement!.scrollTop=0
  if(i>=0){
   el('prev').innerText=i?'‹ '+parts[prev]:'К допуску'
   el('next').innerText=i===6?'К началу':parts[sections[sequence+1]]+' ›'
  }
  art.hidden=true
  menuState()
  if(!active){
   resume(step,models.get(lesson))
   rememberModel()
   save()
   return
  }
  document.body.classList.remove('split')
  for(const id of ['entryControls','axisControls','axisKey','magnify','graphic'])el(id).hidden=true
  use3D()
  if(i===0){view?.setup(false);assembly()}
  if(i===1){view?.setup(true);datum()}
  if(i===2)teach()
  if(i===3){if(bases===3){view?.cmmView(hole,fullMachine);cmm()}else{view?.setup(true);datum()}}
  if(i===4){height();if(realGauge)view?.gaugeView()}
  if(i===5)exam()
  if(i===6)report()
  if(i>=7)extraLab(i,extension,{view,art:showArt,use3D,explain,animate,cancel:()=>cancelAnimationFrame(frame),nav,save:menuState,task,checkpoint,log})
  work.parentElement!.scrollTop=0
  if(matchMedia('(max-width:900px),(max-height:600px)').matches)window.scrollTo({top:0})
 }
 function assembly(){
  const m=fit(offset)
  const draw=(t:number)=>view?.update(3,[offset,0],g.diameter,false,-1,null,null,{kind:'pins',gap:20-(m.pass?20:8)*smooth(t)})
  draw(0)
  explain('Почему отверстие верного размера может не подойти?','Внизу четыре металлических стержня — штифта. Вверху пластина. Основание поднимается прямо, сдвинуть его вбок нельзя. Меняем положение только отверстия H4 в синем кольце.')
  work.innerHTML=stage('Наденется ли пластина?')+'<p>Сегодня вы научитесь отличать размер отверстия от его положения и проверите, где проходит его ось.</p><p><b>Ø — диаметр</b>, расстояние через центр круга от края до края. Все размеры в миллиметрах. 0,040 мм — четыре сотых.</p>'+
   row('Отверстие','Ø10,000 мм')+row('Штифт','Ø9,900 мм')+
   '<p>Если центры совпадают, половина разницы диаметров остаётся с каждой стороны. Это зазор.</p><div class="mathLine">(10,000 − 9,900) / 2 = 0,050 мм</div>'+
   '<svg class="gapSketch" viewBox="0 0 320 57" role="img" aria-label="Штифт посередине, одинаковый зазор слева и справа"><path stroke="#446078" stroke-width="4" d="M12 4v26M308 4v26"/><rect x="14" y="6" width="292" height="22" fill="#b1eed6"/><rect x="67" y="6" width="186" height="22" fill="#536e85"/><text x="160" y="22" style="fill:white">Штифт</text><text x="40" y="46">0,050</text><text x="280" y="46">0,050</text><text x="160" y="46">Зазор увеличен</text></svg>'+
   '<h3>Сдвиг центра вправо по оси X</h3>'+group([40,60].map(n=>btn('dx'+n,fmt(n/1000)+' мм'+(forecasts.has(n)?' ✓':''))).join(''))+
   '<h3>Ваш прогноз</h3>'+group(btn('fits','Наденется')+btn('stuck','Застрянет'))+feedback+'<div id="fitResult"></div>'
  function assemblyNext(){
   if(forecasts.size===2){
    const pass=()=>task('Как задать начало отсчёта, чтобы измерить сдвиг?', 'К базам ›',()=>nav(1))
    if(assemblyReason)pass()
    else checkpoint('Почему при сдвиге 0,060 мм штифт упёрся в пластину?',
     ['Отверстие стало меньше','Сдвиг больше зазора с одной стороны'],1,
     'Да. Диаметр остался прежним, а центр сместился на 0,010 мм дальше, чем позволял зазор.',
     'Сравните 0,060 с 0,050 мм. Диаметр отверстия в обоих опытах одинаков.',
     ()=>{assemblyReason=true;pass()})
   }
   else if(forecasts.has(offset)){
    const other=offset===40?60:40
    task('Сравните результат со вторым сдвигом.', 'Проверить '+fmt(other/1000)+' мм',()=>{offset=other;assembly();focusAction('fits')})
   }else task('Сравните сдвиг с зазором и выберите прогноз.', 'К прогнозу',()=>focusAction('fits'))
  }
  assemblyNext()
  for(const n of [40,60]){
   pressed('dx'+n,n===offset)
   bind('dx'+n,()=>{cancelAnimationFrame(frame);offset=n;assembly()})
  }
  for(const prediction of [true,false])bind(prediction?'fits':'stuck',()=>{
   for(const id of ['fits','stuck'])(el(id) as HTMLButtonElement).disabled=true
   task('Наблюдайте за штифтом под H4.', 'Идёт сборка…',()=>{})
   animate(1450,draw,()=>{
    forecasts.add(offset)
    el('dx'+offset).innerText=fmt(offset/1000)+' мм ✓'
    const text=(prediction===m.pass?'Верно. ':'Проверьте зазор. ')+(m.pass?'Пластина села на основание.':'Штифт упёрся в кромку отверстия.')
    log('Сборка','ΔX = '+fmt(offset/1000),prediction?'Наденется':'Застрянет',text)
    el('fitResult').innerHTML=clearanceDetail(m.reserve)+row(m.pass?'Остаток зазора':'Перекрытие',fmt(Math.abs(m.reserve)/1000)+' мм')+
     '<p>'+fmt(offset/1000)+' мм '+(m.pass?'меньше':'больше')+' зазора 0,050 мм. '+(forecasts.size===2?'Диаметр в обоих опытах одинаков. Сборке помешало смещение центра.':'Теперь проверьте другой сдвиг.')+'</p>'+btn('again','Повторить')
    bind('again',assembly)
    assemblyNext()
    el('fitResult').scrollIntoView({block:'nearest'})
   })
  })
 }
 function datum(){
  view?.update(3,[0,0],10,false,-1,null,null,{kind:'bases',count:bases})
  explain('Как исключить лишние движения?',steps[bases])
  const ready=()=>section===3?nav(3):advance(2)
  if(bases<3)task('Читайте буквы в рамке слева направо. Выберите следующую базу.', 'К опорам',()=>focusAction('seat'+g.datums[bases]))
  else task('Начало отсчёта установлено.',section===3?'К измерению':'К чертежу ›',ready)
  work.innerHTML=stage(section===3?'Установка для КИМ':'Как зафиксировать деталь?')+
   '<p>Если приложить линейку от разных краёв, отсчёты нельзя сравнить. База здесь — плоскость, от которой ведут отсчёт. Опоры помогают каждый раз одинаково поставить деталь.</p>'+
   '<p>На чертеже X идёт вправо от A, Y — вверх от B, глубина Z — от лицевой поверхности C.</p><div class="mathLine">⌖　Ø0,2　A　B　C</div>'+
   '<p>Три буквы справа показывают порядок установки. Нажимайте их по очереди.</p>'+
   '<div class="baseDots">'+['A · 3 точки','B · 2 точки','C · 1 точка'].map((name,i)=>'<b data-set="'+(i<bases?'yes':'no')+'">'+name+'</b>').join('')+'</div>'+
   group(['C','A','B'].map(k=>btn('seat'+k,k,false,g.datums.indexOf(k)<bases)).join(''))+
   row('Установлены',g.datums.slice(0,bases).join(' → ')||'Нет')+
   row('Свободных движений',String(remain[bases]))+'<p>'+moves[bases]+'.</p>'+
   '<p>Каждое независимое движение называют степенью свободы. Опоры снимают их по схеме 3 → 2 → 1.</p>'+feedback+
   group(btn('undo','Снять опору',false,!bases)+(bases===3?btn('ready',section===3?'К измерению':'К допуску',true):''))
  for(const k of g.datums)bind('seat'+k,()=>{
   if(k!==g.datums[bases]){
    log('Базирование','Выбор базы '+(bases+1),k,'Сначала установите '+g.datums[bases]+'. Посмотрите порядок букв в рамке.')
    el('response').scrollIntoView({block:'nearest'});return
   }
   bases++;datum()
   const count=bases
   for(const k of g.datums)(el('seat'+k) as HTMLButtonElement).disabled=true
   animate(350,t=>view?.update(3,[0,0],10,false,-1,null,null,{kind:'bases',count:count-1+t}),()=>{
    if(count===bases)for(const k of g.datums)(el('seat'+k) as HTMLButtonElement).disabled=g.datums.indexOf(k)<bases
   })
  })
  bind('undo',()=>{
   cancelAnimationFrame(frame)
   bases--
   understood=false;reading=0
   const stale=obs.some(o=>o.size)
   if(stale){
    obs.forEach(o=>o.clear())
    log('Базы','Снятие опоры','Установка изменена','Прежние отсчёты КИМ утратили силу.')
   }
   datum()
   if(stale)el('response').innerText='Установка изменилась. Повторите измерения КИМ. Прежние отсчёты остались в истории.'
  })
  if(bases===3)bind('ready',ready)
 }
 function goToBore(i:number,n:number){
  cancelAnimationFrame(frame)
  const from=hole,wasReview=review
  review=false;hole=i;z=n;use3D()
  view?.cmmView(i,fullMachine);cmm()
  if(from!==i&&!wasReview&&view&&!input('still').checked){
   for(const k of ['probe','sweep']){
    const b=el(k) as HTMLButtonElement|null
    if(b)b.disabled=true
   }
   view.moveCmm(from,i,0)
   animate(680,t=>view.moveCmm(from,i,smooth(t)),cmm)
  }
 }
 function cmmNext(){
  const aimed=[3,0,1,2].find(i=>!fromReadings(i,obs[i]))
  const groupDone=aimed===undefined
  const guideTo=(i:number,n:number)=>{
   goToBore(i,n)
   work.parentElement!.scrollTop=0
   if(matchMedia('(max-width:900px)').matches)el('space').scrollIntoView({block:'start'})
  }
  const after=()=>task('Возьмём H4. Как измерить центр без координатной машины?', 'К высотомеру ›',()=>advance(4))
  const checkAxis=()=>{
   if(understood){after();return}
   if(hole!==2){
    task('Вернитесь к отверстию с наклоном.', 'К H3',()=>guideTo(2,4));return
   }
   const both=[2,4].every(n=>obs[2].get(n)?.length===4)
   checkpoint((both?'У H3 на 2 и 4 мм центры внутри зоны, но на выходе':'У H3 на входе E = 0,0447 мм, а на выходе')+' E = 0,2474 мм. Какой вывод верен?',
    ['Учитываем только два измеренных среза','Ось выходит за допуск','Нужно усреднить три значения'],1,
    'Да. Вся ось должна остаться в цилиндре. Даже одного выхода за границу достаточно.',
    'Сравните выход с Ø0,200 мм. Среднее скрыло бы нарушение в конце отверстия.',
    ()=>{understood=true;after()})
  }
  const route=()=>{
   if(reading===1&&fromReadings(3,obs[3])){
    if(hole!==3){task('Найдите положение оси H4.', 'К H4',()=>guideTo(3,2));return}
    if(!review){task('Два центра известны. Как по ним найти вход и выход?', 'Расчёт H4',()=>el('showCalc').click());return}
    checkpoint('Почему у H4 на входе и выходе получились одинаковые координаты?',
     ['Щуп измерил обе грани','Оба измеренных центра совпали по X и Y','Диаметр равен 10 мм'],1,
     'Верно. Прямая ось проходит без наклона. Теперь сравните с тремя другими отверстиями.',
     'Сравните X и Y в двух измеренных сечениях. В какую сторону сдвинулся центр?',
     ()=>{reading=2;route()})
    return
   }
   if(groupDone){checkAxis();return}
   const order=aimed===2?[2,4,6]:[2,6,4]
   const n=order.find(k=>obs[aimed].get(k)?.length!==4)!
   const count=obs[aimed].get(n)?.length??0
   const target='H'+(aimed+1)+' на '+n+' мм'
   const intro=['Теперь проверьте нижний левый угол.','Теперь проверьте нижнее правое отверстие H2.','Проверьте, не скрывает ли наклон нарушение.','Сначала найдём центр знакомого H4.'][aimed]
   if(hole!==aimed||z!==n||review){
    const same=hole===aimed&&!review
    task(same?'Через одну точку можно провести много прямых. Нужен ещё один центр.':intro,
     'К '+target,()=>guideTo(aimed,n))
   }else{
    task((count?'Касаний '+count+' из 4. ':intro+' ')+target+'.', count?'Завершить срез':'Измерить срез',()=>el('sweep')?.click())
   }
  }
  if(!reading&&[...obs[3].values()].some(c=>c.length===4)){
   if(hole!==3){task('По касаниям H4 найдите середину.', 'К H4',()=>guideTo(3,[...obs[3]].find(([,c])=>c.length===4)![0]));return}
   checkpoint('У H4 отсчёты по X равны 35,060 и 45,060 мм. Где середина?',
    ['10,000 мм','45,060 мм','40,060 мм'],2,
    'Верно. (35,060 + 45,060) / 2 = 40,060 мм. Так же находим Y.',
    'Разность даёт ширину. Чтобы найти середину, сложите два отсчёта и разделите на два.',
    ()=>{reading=1;route()})
  }else route()
 }
 function cmm(){
  const a=holes[hole],done=obs[hole].get(z)??[]
  const raw=sampleSection(hole,z)
  const result=fromReadings(hole,obs[hole])
  const sketch=sectionSketch(hole,z,obs[hole])
  const hasCenter=[...obs[hole].values()].some(c=>c.length===4)
  if(!hasCenter)review=false
  document.body.classList.toggle('measuring',!review)
  document.body.classList.toggle('reviewAxis',review)
  el('rigViews').hidden=!view||review
  el('gaugeViews').hidden=true
  el('bridgeView').hidden=false
  el('rigHome').hidden=false
  document.body.classList.toggle('dualView',!review&&!fullMachine&&!!view)
  document.body.classList.toggle('expandedMachine',!review&&fullMachine&&!!view)
  el('bridgeView').innerText=fullMachine?'К щупу и схеме':'Вся КИМ'
  bind('bridgeView',()=>{
   fullMachine=!fullMachine
   document.body.classList.toggle('dualView',!fullMachine)
   document.body.classList.toggle('expandedMachine',fullMachine)
   el('bridgeView').innerText=fullMachine?'К щупу и схеме':'Вся КИМ'
   view?.cmmView(hole,fullMachine)
  })
  bind('rigHome',()=>view?.cmmView(hole,fullMachine))
  el('cmmSketch').hidden=review
  if(review){
   showArt('<article class="working"><div class="row"><h2>Расчёт H'+(hole+1)+'</h2>'+btn('returnProbe','К щупу')+'</div>'+sketch+calculations(hole,obs[hole])+'</article>')
   art.scrollTop=0
   bind('returnProbe',()=>{review=false;cmm();view?.cmmView(hole,fullMachine)})
  }else{
   use3D()
   el('cmmSketch').innerHTML=sketch
  }
  const draw=(touch:number|null)=>{if(!review)view?.update(hole,a,10,false,-1,null,touch,{kind:'cmm',depth:z})}
  draw(null)
  explain('Координатно-измерительная машина (КИМ)','Щуп — стержень с красным шариком. Прибор учитывает его радиус и даёт координаты стенок. Слева и справа — X− и X+, снизу и сверху — Y− и Y+.')
  work.innerHTML=stage('Измерение H'+(hole+1))+
   group(holes.map((_,i)=>btn('bore'+i,'H'+(i+1)+(fromReadings(i,obs[i])?' ✓':''))).join(''))+
   '<p>Это одна учебная пластина с четырьмя разными отверстиями. От C до выхода '+plate.depth+' мм. Измерьте два уровня внутри, третий оставьте для проверки.</p><h3>Глубина касаний от C</h3>'+group(depths.map(n=>btn('plane'+n,n+' мм'+(obs[hole].get(n)?.length===4?' ✓':''))).join(''))+
   '<div class="contacts">'+names.map((n,i)=>row(n,i<done.length?fmt(done[i],5):'—')).join('')+'</div>'+
   (done.length<4?group(btn('probe','Касание '+names[done.length],true)+btn('sweep',done.length?'Остальные касания':'Все 4 касания')):
    row('Центр (X; Y)',fmt(solve(done,hole).x)+'; '+fmt(solve(done,hole).y))+row('E в сечении',solve(done,hole).display+' мм'))+
   (result?'<h3>По измеренным центрам</h3>'+row('Вход, расчёт',result.entry.display+' мм')+row('Выход, расчёт',result.exit.display+' мм')+
   row('Вся ось',badge(result.max.state!==2,result.max.label)):'<p>Сумма противоположных отсчётов, делённая на два, даёт координату центра. Чтобы провести прямую, найдите два центра на разных глубинах.</p>')+
   (hasCenter?btn('showCalc',review?'Вернуться к щупу':result?'Как найти вход и выход?':'Как найти центр?',true):'')+
   group(btn('clearPlane','Сброс сечения')+btn('setup','К базам'))+'<p>Отверстий с оценкой оси — '+obs.filter((o,i)=>fromReadings(i,o)).length+' из 4.</p>'
  cmmNext()
  if(hasCenter)bind('showCalc',()=>{
   cancelAnimationFrame(frame);review=!review;cmm()
   if(review)el('returnProbe').focus({preventScroll:true})
   else view?.cmmView(hole,fullMachine)
   if(matchMedia('(max-width:900px)').matches)el('lessonFigure').parentElement!.scrollIntoView()
  })
  holes.forEach((_,i)=>{
   pressed('bore'+i,hole===i)
   bind('bore'+i,()=>goToBore(i,z))
  })
  depths.forEach(n=>{
   pressed('plane'+n,z===n)
   bind('plane'+n,()=>{cancelAnimationFrame(frame);z=n;cmm()})
  })
  bind('setup',()=>nav(1))
  bind('clearPlane',()=>{cancelAnimationFrame(frame);obs[hole].delete(z);cmm()})
  const hit=(all:boolean)=>{
   if(review){review=false;cmm()}
   work.querySelectorAll<HTMLButtonElement>('.checkpoint button').forEach(b=>b.disabled=true)
   for(const k of ['probe','sweep'])(el(k) as HTMLButtonElement).disabled=true
   task('Щуп касается стенки и отходит к центру.','Идёт измерение…',()=>{})
   animate(all?640:1300,t=>draw(done.length+.999*t),()=>{
    done.push(raw[done.length])
    obs[hole].set(z,done)
    if(done.length===4){
     const c=solve(done,hole)
     log('КИМ H'+(hole+1),'Глубина '+z+' мм',done.map(v=>fmt(v,5)).join(' / '),'Центр ('+fmt(c.x)+'; '+fmt(c.y)+'), E = '+c.display)
    }
    cmm()
    if(all&&done.length<4)hit(true)
   })
  }
  if(done.length<4){bind('probe',()=>hit(false));bind('sweep',()=>hit(true))}
 }
 function height(){
  const result=gauge(pin,shift)
  const along=side?'Y':'X',base=side?'B':'A'
  const finished=gaugeAnswers.length===2
  el('rigViews').hidden=!view
  el('bridgeView').hidden=true;el('gaugeViews').hidden=false
  el('rigHome').hidden=!realGauge
  document.body.classList.toggle('realGauge',realGauge)
  pressed('deviceView',realGauge);pressed('diagramView',!realGauge)
  bind('rigHome',()=>view?.gaugeView())
  const switchGauge=(state:boolean)=>{
   if(realGauge===state)return
   realGauge=state
   const answer=input('center')?.value
   height()
   if(realGauge)view?.gaugeView()
   if(answer&&input('center'))input('center').value=answer
  }
  bind('deviceView',()=>switchGauge(true));bind('diagramView',()=>switchGauge(false))
  const draw=(pose:{turn?:number,lower?:number,initialShift?:number,insert?:number}={})=>{
   const state={pin,shift:pose.initialShift??shift,side,mounted,zero,...pose}
   const figure=heightFigure(state)
   const svg=art.querySelector('.instrument')
   if(svg&&Object.keys(pose).length)svg.outerHTML=figure
   else showArt(figure)
   if(realGauge&&view){
    el('space').hidden=false
    view.update(3,holes[3],g.diameter,false,-1,null,null,{kind:'height',state})
   }
  }
  draw()
  const renderBelow=(message:string)=>{
   el('lessonFigure').insertAdjacentHTML('beforeend','<div class="gaugeCaption">'+message+'</div>')
  }
  renderBelow(mounted?
   '<b>L = '+along+' + d/2</b><span>От плиты до верха штифта</span><b>'+along+' = L − d/2</b><span>От плиты до центра штифта</span>':
   '<b>Штифт → H4</b><span>Щуп коснётся верхней точки выступающего конца штифта.</span>')
  explain(mounted?'Почему вычитаем радиус?':'Как измерить центр пустого отверстия?',
   mounted?'L — высота верхней точки штифта от плиты. Чтобы спуститься к центру, отнимите радиус, то есть половину диаметра d. Если штифт сместился, его центр не совпадёт с центром отверстия.':
   'В сборке штифты были закреплены на основании. Сейчас вставляем в H4 отдельный цилиндр известного диаметра. Измерим высоту его верхней точки над плитой.')
  const reading=result?fmt(result.readings[side]):''
  work.innerHTML=stage(finished?'Итог измерения':(side?'2 из 2 · Координата Y':'1 из 2 · Координата X'))+
   (side?'<div class="successNote" role="status">✓ X = '+fmt(gaugeAnswers[0])+' мм сохранён. Пластина повёрнута на 90°. Теперь снизу база B.</div>':'')+
   '<p>База '+base+' на плите. '+(mounted?'В H4 установлен штифт Ø'+fmt(pin/1000)+' мм.':'Диаметр H4 равен 10,000 мм. Выберите диаметр штифта.')+'</p>'+
   (!mounted?group([9980,10000,10020].map(n=>btn('pin'+n,'Ø'+fmt(n/1000))).join('')):'')+
   (result?row('Радиальный люфт',fmt(result.play/1000)+' мм'):'<p role="alert">Штифт больше отверстия. Установка невозможна.</p>')+
   (!mounted&&result?'<p>('+fmt(g.diameter)+' − '+fmt(pin/1000)+') / 2 = '+fmt(result.play/1000)+' мм. Это предельное смещение центра штифта в одну сторону.</p>'+btn('mount','Вставить штифт в H4',true):'')+
   (mounted&&!finished&&result?.play?'<h3>Смоделируйте люфт</h3>'+
   group([-100,0,100].map((n,i)=>btn('bias'+n,['Вниз','По центру','Вверх'][i])).join(''))+
   '<p class="hint">'+(shift===0?'Между штифтом и стенкой есть зазор. «Вниз» и «Вверх» — два предела смещения, «По центру» — идеальная установка.':shift<0?'Штифт опирается на нижнюю стенку. Центр ниже на '+fmt(result.play/1000)+' мм.':'Штифт прижат к верхней стенке. Центр выше на '+fmt(result.play/1000)+' мм.')+' На схеме размеров зазор увеличен.</p>':'')+
   (mounted&&!finished&&!result?.play?'<p>В идеальной модели зазора нет, центры совпадают.</p>':'')+
   (mounted&&!finished&&!zero?btn('zero','Обнулить и измерить '+along,true):'')+
   (mounted&&!finished&&zero?row('Высота до верха L',reading+' мм')+
    '<div class="substitute">'+along+' = '+reading+' − '+fmt(pin/1000)+' / 2</div>'+
    '<form id="gaugeForm">'+field('center',along+' штифта, мм')+
    btn('record',side===0?'Проверить X и повернуть на 90°':'Проверить Y и сравнить',true)+'</form>':'')+
   feedback+'<div id="outcome"></div>'+
   (mounted?btn('restartGauge',finished?'Новый опыт':'Сменить штифт и начать заново'):'')
  const finishGauge=()=>task('Что изменится, если связать размер и положение знаком Ⓜ?', 'К опыту 7 ›',()=>advance(7))
  if(!mounted)task('Для первого опыта выберите Ø9,980 мм.',result?'Вставить в H4':'Выбрать Ø9,980',()=>el(result?'mount':'pin9980').click())
  else if(!finished){
   task(zero?'Найдите высоту центра. Можно вводить с точкой или запятой.':'Обнулите прибор на плите, затем коснитесь штифта.',zero?'К ответу':'Измерить '+along,
    ()=>zero?focusAction('center'):el('zero').click())
  }
  const reset=()=>{side=0;zero=false;mounted=false;shift=0;gaugeAnswers=[];height()}
  for(const k of ['deviceView','diagramView'])(el(k) as HTMLButtonElement).disabled=false
  if(!mounted){
   for(const n of [9980,10000,10020]){
    pressed('pin'+n,pin===n)
    bind('pin'+n,()=>{pin=n;reset()})
   }
   if(result)bind('mount',()=>{
    mounted=true
    if(!realGauge){height();return}
    for(const b of document.querySelectorAll<HTMLButtonElement>('#work button,#gaugeViews button'))b.disabled=true
    task('Совмещаем ось штифта с H4 и вводим его в отверстие.','Установка…',()=>{})
    animate(1150,t=>draw({insert:t}),height)
   })
   return
  }
  bind('restartGauge',reset)
  if(!result)return
  if(finished){
   const [x,y]=gaugeAnswers
   const center=points[3].map((n,k)=>n+holes[3][k]/1000)
   el('outcome').innerHTML=row('Центр штифта',fmt(x)+' / '+fmt(y))+
    row('Центр отверстия в модели',fmt(center[0])+' / '+fmt(center[1]))+
    row('Разность по X и Y',fmt((Math.round(x*1000)-Math.round(center[0]*1000))/1000)+' / '+fmt((Math.round(y*1000)-Math.round(center[1]*1000))/1000))+
    '<p>'+(result.play?'Без центрирования одного штифта недостаточно для точного определения центра отверстия. В каждой установке возможна ошибка до '+fmt(result.play/1000)+' мм.':'Для идеальных цилиндров без зазора центры совпадают.')+'</p>'
   solvedGauge=true
   if(gaugeCheck)finishGauge()
   else checkpoint('Если штифт меньше отверстия и лежит на нижней стенке, что даст L − d/2?',
    ['Точный центр отверстия','Центр штифта ниже центра отверстия','Диаметр отверстия'],1,
    'Верно. Формула находит именно центр штифта. При зазоре нужно учитывать, куда он сместился.',
    'Представьте маленький круг внутри большого. При касании снизу их центры находятся на разной высоте.',
    ()=>{gaugeCheck=true;finishGauge()})
   return
  }
  if(result.play)for(const n of [-100,0,100]){
   pressed('bias'+n,shift===n)
   bind('bias'+n,()=>{shift=n;height()})
  }
  const lock=()=>document.querySelectorAll('#work button,#work input,#gaugeViews button').forEach(b=>(b as HTMLButtonElement).disabled=true)
  if(!zero)bind('zero',()=>{
   lock()
   animate(750,t=>draw({lower:smooth(t)}),()=>{
    zero=true;height();input('center').focus({preventScroll:true})
    el('gaugeForm').scrollIntoView({block:'nearest'})
   })
  })
  if(zero)el('gaugeForm').onsubmit=e=>{
   e.preventDefault()
   const value=input('center').value
   const correct=match(value,result.centers[side])
   const help=value.trim()?'Вычтите радиус '+fmt(pin/2000)+' мм из '+reading+' мм. Повторите ввод для '+along+'.':'Введите координату '+along+' в мм, затем нажмите «Проверить».'
   log('Высотомер '+along,'L = '+reading+', d = '+fmt(pin/1000)+', смещение '+fmt(shift*result.play/100000),value,correct?'Координата штифта верна.':help)
   if(!correct){input('center').select();el('response').scrollIntoView({block:'nearest'});return}
   gaugeAnswers[side]=result.centers[side]
   if(side===0){
    lock()
    const initialShift=shift
    side=1;zero=false;shift=0;save()
    el('response').innerText='Верно. Отводим щуп и поворачиваем деталь с базы A на базу B.'
    animate(1900,t=>draw({turn:t,initialShift}),()=>{
     height();el('work').parentElement!.scrollTop=0
     el('zero').focus({preventScroll:true})
     el('lessonFigure').scrollIntoView({block:'nearest'})
    })
   }else{height();el('outcome').scrollIntoView({block:'nearest'})}
  }
 }
 function exam(){
  showArt(drawing(1,-1))
  const data=contacts(1,80,60,10),key=solve(data,1)
  const tasks=[
   ['Введите буквы баз по порядку и координаты центра H2 по чертежу',field('abc','Базы')+field('x','X₀, мм')+field('y','Y₀, мм'),'Читайте буквы слева направо. Для нижнего ряда вычтите шаг из 40.'],
   ['Определите измеренный центр H2',field('x','X, мм')+field('y','Y, мм'),'Сложите два противоположных отсчёта и разделите на два.'],
   ['Найдите диаметральное отклонение',field('e','E, мм'),'Удвойте расстояние между центрами.'],
   ['Параллельная ось. Какой вывод верен?',group(btn('opt0','Строго внутри')+btn('opt1','На границе, входит')+btn('opt2','За границей')),'Сравните E с диаметром зоны. Равенство входит в допуск.'],
   ['Параллельность неизвестна. Что можно доказать одним сечением?',group(btn('opt0','Вся ось в зоне')+btn('opt1','Вся ось вне зоны')+btn('opt2','Для вывода по оси данных недостаточно')),'Представьте, что другой конец отверстия смещён.']
  ]
  explain('Новая деталь · отверстие H2','Чертёж остался тем же, но перед вами другая пластина. Используйте только отсчёты этого задания. Измерено одно сечение.')
  if(examStep===5&&extension.oral<3){
   const n=extension.oral
   const tests=[
    ['На отдельном листе Ø0,200 Ⓜ. Для отверстия Ø10,000 мм какой предел E?', ['0,100 мм','0,200 мм','0,300 мм'],2,'Добавка равна 10,000 − 9,900. Сложите её с 0,200.'],
    ['Какой идеальный штифт нужен при минимальном отверстии Ø9,900 и допуске Ø0,200 Ⓜ?', ['Ø9,700 мм','Ø9,900 мм','Ø10,100 мм'],0,'Для внутреннего элемента вычитаем 0,200 из 9,900.'],
    ['Изменился результат при повороте мест касания. Что проверить?', ['Только цвет детали','Форму стенки и распределение точек','Ничего, хватит четырёх точек'],1,'Представьте выступ между двумя касаниями. Повторите опыт с другой плотностью точек.']
   ] as const
   if(n<2)showArt(drawing(3,-1,true))
   else showArt(formFigure({amp:40,waves:3,angle:0},36,true))
   explain('Зачёт · отдельные условия',n<2?'Только здесь действует знак Ⓜ. Размер Ø10,000 ± 0,100 мм.':'Вопрос о стратегии измерений. Требование Ⓜ здесь не применяем.')
   const [q,opts,correct,hint]=tests[n]
   work.innerHTML=stage('Шаг '+(n+6)+' из 8')+'<h3>'+q+'</h3>'+group(opts.map((s,i)=>btn('extraAnswer'+i,s)).join(''))+feedback
   task('Используйте условия этого вопроса.','К ответу',()=>focusAction('extraAnswer0'))
   opts.forEach((s,i)=>bind('extraAnswer'+i,()=>{
    log('Зачёт '+(6+n),q,s,i===correct?'Верно':hint,{kind:'assessment',stepIndex:5+n,outcome:i===correct?'pass':'retry'})
    if(i===correct)advanceExam(false)
   }))
   return
  }
  if(examStep===5){
   work.innerHTML=stage(examSkipped.size?'Задание не зачтено':'Зачёт получен')+(examSkipped.size?'<p>Есть незавершённые этапы. Вернитесь к ним для зачёта.</p>':'<p>Все восемь действий выполнены.</p>')+'<p> В первом примере E = '+key.display+' мм. Центр сечения на границе, но без условия параллельности одного сечения недостаточно.</p>'+btn('again',examSkipped.size?'К незавершённому этапу':'Пройти заново')
   bind('again',()=>{if(examSkipped.size)setExamQuestion(Math.min(...examSkipped));else{setExamQuestion(0);examVisited=0}exam()})
   task(examSkipped.size?'Есть незавершённые этапы. Вернитесь к ним для зачёта.':'Восемь шагов выполнены. Посмотрите, где понадобилась подсказка.','К отчёту ›',()=>nav(6))
   return
  }
  const [q,controls,hint]=tasks[examStep]
  const carry=(examStep?row('По чертежу H2','(40; 10) мм'):'')+
   (examStep>=2?row('Центр по отсчётам','(40,080; 10,060) мм'):'')+
   (examStep>=3?row('E в сечении',key.display+' мм'):'')
  task('Шаг '+(examStep+1)+' из 8. '+(examStep===2?'Ответ в мм до четырёх знаков.':'Используйте данные задания.'),'К ответу',()=>focusAction(['abc','x','e','opt0','opt0'][examStep]))
  work.innerHTML=stage('Шаг '+(examStep+1)+' из 8')+'<p>Отсчёты на стенках H2, мм</p><div class="contacts">'+data.map((n,i)=>row(names[i],fmt(n))).join('')+'</div>'+carry+'<h3>'+q+'</h3>'+controls+(examStep<3?btn('grade','Проверить',true):'')+feedback
  const check=(option:number)=>{
   const text=(id:string)=>input(id).value
   const given=option>=0?el('opt'+option).innerText:Array.from(work.querySelectorAll('input')).map(i=>i.value).join(' / ')
   const ok=examStep===0?text('abc').toUpperCase().replace(/[ ,–-]/g,'').replace(/\u0410/g,'A').replace(/\u0412/g,'B').replace(/\u0421/g,'C')==='ABC'&&match(text('x'),40)&&match(text('y'),10):
    examStep===1?match(text('x'),key.x)&&match(text('y'),key.y):
    examStep===2?match(text('e'),key.e,4):option===(examStep===3?1:2)
   let reason=hint
   if(!ok&&examStep===0){
    reason=!match(text('x'),40)||!match(text('y'),10)?'H2 справа внизу. От A вправо до него 40 мм. От B до верхнего ряда 40 мм, нижний на 30 мм ближе.': 'Прочитайте три буквы после Ø0,2 в рамке слева направо.'
   }
   if(!ok&&examStep===1)reason='Начните с X. Между 35,080 и 45,080 ровно 10 мм. Прибавьте к меньшему половину разности. Повторите для Y.'
   if(!ok&&examStep===2)reason=match(text('e'),key.e/2,4)?'Это радиус r. Удвойте его, чтобы сравнить результат с диаметром зоны.':'Отнимите номинал от центра. Получится 0,080 и 0,060 мм. Сумма квадратов равна 0,0100. Извлеките корень и удвойте его.'
   log('Зачёт '+(examStep+1),q,given,ok?'Верно':reason,{kind:'assessment',stepIndex:examStep,outcome:ok?'pass':'retry'})
   if(ok)advanceExam(false)
   else el('response').scrollIntoView({block:'nearest'})
  }
  if(examStep<3)bind('grade',()=>check(-1))
  else for(const i of [0,1,2])bind('opt'+i,()=>check(i))
 }
 function report(){
  const complete=obs.filter((o,i)=>fromReadings(i,o)).length
  const invalid=obs.some((o,i)=>fromReadings(i,o)?.max.state===2)
  const table=(headers:string[],rows:string[][])=>'<table><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(data=>'<tr>'+data.map(t=>'<td>'+escapeText(t)+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
  showArt('<article><h2>Отчёт по измерениям</h2><p>Учебная модель идеальной геометрии · мм · ⌖ Ø'+fmt(g.T,1)+' A B C</p>'+
   '<h3>КИМ · проверено '+complete+' из 4</h3>'+
   table(['Отверстие','Глубины','Размер¹','E вход','E выход','Положение'],obs.map((o,i)=>{
    const m=fromReadings(i,o)
    return ['H'+(i+1),depths.filter(n=>o.get(n)?.length===4).join(', ')||'—',m?'10,000 · в допуске':'—',m?.entry.display??'—',m?.exit.display??'—',m?.max.label??'Недостаточно данных']
   }))+'<p>¹ Диаметр задан моделью отдельно. Вход и выход рассчитаны по центрам внутренних сечений прямого отверстия.</p><b>'+
   (invalid?'Есть выход за пределы зоны.':complete===4?'Положение всех четырёх осей в пределах допуска.':'Нет данных для вывода по всей пластине.')+
   '</b>'+extraReport(extension)+'<h3>Попытки и подсказки</h3>'+(attempts.length?table(['Операция','Условия','Ответ или отсчёты','Разбор'],attempts.map(r=>[r.method,r.source,r.response,r.feedback])):'<p>Пока нет попыток.</p>')+
   '<p>Зачёт · '+examPassed()+' из 8</p></article>')
  const missed=firstMissing()
  const done=missed===6
  const reviewTopics=new Set<number>()
  for(const attempt of attempts){
   const meta=attemptMeta(attempt)
   if(meta.kind==='tolerance'&&meta.index!==undefined){
    const checked=attemptMeta(attempt,lessons[meta.index]?.hint)
    if(checked.outcome==='retry'&&lessons[meta.index])reviewTopics.add(meta.index)
   }
   if(meta.kind==='assessment'&&meta.outcome==='retry'&&meta.index!==undefined){
    const mapped=[0,2,3,4,7][meta.index]
    if(mapped!==undefined)reviewTopics.add(mapped)
   }
  }
  const retry=attempts.filter(r=>{const meta=attemptMeta(r);return meta.kind==='assessment'&&meta.outcome==='retry'}).length
  work.innerHTML=stage(done?'Урок пройден':'Что осталось?')+
   (done?'<p>Теперь ответим на первый вопрос. У отверстия правильного размера ось может оказаться не там, где её ждёт штифт. Для сборки важен зазор, для проверки по чертежу — вся ось внутри цилиндра допуска.</p>':'<p>Первый незавершённый раздел — '+parts[missed]+'. Вернитесь к нему кнопкой внизу. Результаты остальных разделов сохранятся.</p>')+
   row('Подсказок в зачёте',String(retry))+row('Проверено осей',complete+' из 4')+row('Зачёт',examPassed()+' из 8')+
   '<p>'+(saveThisTab?(params.has('lab')?'Результаты сохраняются в журнале курса.':'Результаты сохраняются в этой вкладке.'):'Вы открыли отдельное упражнение. Сохраните отчёт перед перезагрузкой.')+' В окне печати выберите сохранение в PDF.</p>'+btn('print','Распечатать отчёт',true)
  task(done?'Сохраните отчёт или повторите нужный раздел.':'Переход по меню не заменяет выполнение задания.',done?'К началу':parts[missed]+' ›',()=>nav(done?0:missed))
  if(reviewTopics.size){
   const list=document.createElement('div')
   list.className='repeatLessons'
   list.innerHTML='<h3>Вернуться к трудным местам</h3>'
   for(const i of reviewTopics){
    const button=document.createElement('button')
    button.innerText=lessons[i].title
    button.onclick=()=>{lesson=i;nav(2)}
    list.append(button)
   }
   work.append(list)
  }
  bind('print',()=>window.print())
  explain('','')
 }
 menu.innerHTML=sections.map((i,order)=>'<option value="'+i+'">'+(order+1)+' · '+parts[i]+'</option>').join('')
 el('example').addEventListener('change',()=>{if(input('example').value==='mmc')nav(7)})
 menu.onchange=()=>nav(+menu.value)
 bind('resumePath',()=>nav(free?2:firstMissing()))
 bind('toCmm',()=>nav(3))
 el('memo').innerHTML=glossary
 const media=matchMedia('(prefers-reduced-motion: reduce)')
 let override:string|null=null
 try{override=sessionStorage.getItem('position-no-motion')}catch{}
 input('still').checked=override===null?media.matches:override==='yes'
 media.addEventListener('change',e=>{if(override===null)input('still').checked=e.matches})
 input('still').onchange=()=>{
  override=input('still').checked?'yes':'no'
  try{sessionStorage.setItem('position-no-motion',override)}catch{}
 }
 bind('reference',()=>{(el('book') as HTMLDialogElement).showModal()})
 const cinema=el('cinema') as HTMLDialogElement
 const playLesson=el('present')
 playLesson.onclick=()=>{
  const frame=document.createElement('iframe')
  frame.title='Позиционный допуск · показ 2 мин 5 с'
  frame.src='?show=0'+(input('still').checked?'&still':'')
  cinema.replaceChildren(frame)
  cinema.showModal()
 }
 cinema.addEventListener('close',()=>cinema.replaceChildren())
 window.addEventListener('message',e=>{
  if(!cinema.open||e.origin!==location.origin||e.source!==cinema.querySelector('iframe')?.contentWindow)return
  if(e.data?.type==='leave-show')cinema.close()
  if(e.data?.type==='take-part'&&Number.isInteger(e.data.part)&&parts[e.data.part]){
   cinema.close()
   nav(e.data.part)
  }
 })
 if(restore())nav(section,restoreFree,restoreFree?lesson:undefined)
 else if(params.has('study')||params.has('ends')){
  const navigation=performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming|undefined
  if(navigation?.type==='reload'){
   try{
    const direct=JSON.parse(sessionStorage.getItem(directKey)??'null')
    if(isExploration(direct))models.set(lesson,direct)
   }catch{ /* Use the values from the link when storage is unavailable. */ }
  }
  nav(2,true)
 }
 else nav(Math.max(0,links.indexOf(params.get('part')??'')))
}
