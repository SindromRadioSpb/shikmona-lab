import '@fontsource-variable/manrope'
import '@fontsource/ibm-plex-mono/500.css'
import 'katex/dist/katex.min.css'
import katex from 'katex'
import './style.css'
import type {Exploration} from './exploration'
import {startCourse} from './course'
import {axis,plate,examples,g,points,fmt,contacts,solve,smooth,chapters} from './model'
import {viewer} from './view'
import {drawing,plot,profile} from './diagram'

const el=(id:string)=>document.getElementById(id)!
const input=(id:string)=>el(id) as HTMLInputElement
const click=(id:string,f:()=>void)=>el(id).onclick=f
const names=['Чертёж','Базы','Измерение','Расчёт','Проверка','Наклон']
const notes=[
 ['Как задано положение отверстия?','От A до центра H4 по X — 40 мм, от B по Y — 40 мм. Если каждое смещение меньше 0,1 мм, хватит ли этого?'],
 ['Три базы задают систему отсчёта','A задаёт начало по X, B — по Y. От плоскости C отсчитываем глубину отверстия.'],
 ['Четыре касания щупа','Сначала измерим две противоположные точки по X, затем две по Y. Полусумма каждой пары даёт координату центра.'],
 ['Почему умножаем на два?','Расстояние между центрами — радиус. В рамке указан диаметр зоны, поэтому сравниваем с ним удвоенное расстояние.'],
 ['Достаточно ли проверить X и Y отдельно?','При смещениях 0,08 и 0,08 мм центр остаётся в квадрате, но выходит из круга. Положение вне допуска.'],
 ['Можно ли судить по одному сечению?','На входе ось внутри цилиндра. На выходе отклонение достигает 0,2474 мм. Проверьте глубину в разрезе.']]
const d=g.diameter
let savedTilt:number[]|undefined
let dimension:{axis:string,value:number}|undefined
let id=3,a=[60,40],s=0,mode=0,ghost=false,base=-1,zoom=50
let lastDepth=plate.depth/2
let time=0,playing=false,movie=false,lab=false,hits=0,touch:number|null=null,start=0,raf=0
let view:ReturnType<typeof viewer>|undefined
const chaptersAt=(t:number)=>Math.max(0,chapters.slice(0,6).filter(c=>t>=c).length-1)
const explain=(title:string,note:string)=>{el('heading').innerText=title;el('description').innerText=note}
const opts=(arr:string[])=>arr.map((n,i)=>'<option value="'+i+'">'+n+'</option>').join('')
el('example').innerHTML=opts(['1 · В центре','2 · Внутри','3 · Граница','4 · За границей','5 · Другой знак','6 · Наклон','Свои значения'])
el('marks').innerHTML=names.map((n,i)=>'<button data-ch="'+i+'">'+n+'</button>').join('')
el('marks').onclick=e=>{const c=(e.target as HTMLElement).dataset.ch;if(c!==undefined){pause();show(chapters[+c])}}
el('frame').innerHTML='<nav>'+['<svg width="18" height="18" viewBox="0 0 20 20" aria-label="Положение" stroke="currentColor" fill="none" stroke-width="1.5"><circle cx="10" cy="10" r="6"/><path d="M0 10h20M10 0v20"/></svg>','Ø '+fmt(g.T,1),...g.datums].map((v,i)=>'<button data-f="'+i+'">'+v+'</button>').join('')+'</nav><select aria-label="Увеличение сечения" id="zoom">'+[1,10,50,100].map(z=>'<option value="'+z+'">×'+z+'</option>').join('')+'</select>'
if(!location.search.includes('film')){
 const extra=new Option('7 · Максимум Ⓜ','mmc')
 input('example').insertBefore(extra,input('example').lastElementChild)
}
input('zoom').value='50'
input('zoom').onchange=()=>{manual();zoom=+input('zoom').value;refresh()}
el('frame').onclick=e=>{
 const f=(e.target as Element).closest('button')?.dataset.f;if(!f)return
 manual();base=+f-2
 if(base>=0)mode=0
 refresh()
 explain(['Положение','Цилиндрическая зона','База A','База B','База C'][+f],['Теоретически точный центр задан размерами в рамках. Для ближнего ряда вычитаем 30 из 40.','Ось должна оставаться в цилиндре диаметром '+fmt(g.T,1)+' мм. Зелёный круг показывает его сечение.','Левая грань задаёт начало X. Первичная опора ограничивает три движения.','Нижняя грань задаёт начало Y. Вторая опора ограничивает ещё два движения.','Лицевая плоскость задаёт отсчёт по глубине. Последняя опора фиксирует оставшееся движение.'][+f])
}
function slider(i:number,name:string,lo=-200,hi=200){
 return '<label><span>'+name+'</span><input type="range" aria-label="'+name+'" min="'+lo+'" max="'+hi+'" id="r'+i+'"><input aria-label="'+name+' в миллиметрах" inputmode="decimal" id="n'+i+'"></label>'
}
el('sliders').innerHTML=slider(0,'Вход ΔX')+slider(1,'Вход ΔY')
el('tilt').innerHTML=slider(2,'Выход ΔX')+slider(3,'Выход ΔY')
el('depth').innerHTML=slider(4,'Глубина',0,plate.depth*1000)
function chooseMode(tilt:boolean){
 if(tilt===(a.length===4))return
 manual()
 if(tilt){
  // Restore a previous exit only while the entry coordinates are unchanged.
  a=savedTilt&&savedTilt[0]===a[0]&&savedTilt[1]===a[1]?[...savedTilt]:[...a,...a]
  s=lastDepth
 }else{
  savedTilt=[...a]
  a=a.slice(0,2)
  s=0
 }
 refresh()
}
click('shift',()=>chooseMode(false))
click('incline',()=>chooseMode(true))
el('sections').onclick=e=>{
 const z=(e.target as HTMLElement).dataset.z
 if(z!==undefined){manual();s=z==='custom'?lastDepth:+z;refresh()}
}
for(let i=0;i<5;i++){
 const range=input('r'+i),n=input('n'+i)
 function set(v:number){
 manual()
 if(i===4)s=v/1000
 else {
 if(i>=2&&a.length===2)return
 a[i]=v
 }
 refresh()
 }
 range.oninput=()=>set(+range.value)
 n.onchange=()=>{
 const v=fieldValue(i)
 if(v!==undefined)set(v)
 else{refresh();explain('Проверьте число','Введите значение от '+fmt(+range.min/1000)+' до '+fmt(+range.max/1000)+' мм.')}
 }
 n.onkeydown=e=>{if(e.key==='Enter')n.blur()}
}
function fieldValue(i:number){
 const range=input('r'+i),text=input('n'+i).value.trim()
 const v=Math.round(Number(text.replace(',','.'))*1000)
 return text&&v>=+range.min&&v<=+range.max?v:undefined
}
function captureModel():Exploration|undefined{
 if(lab)return
 // F5 can precede the change/blur event of a valid typed number.
 const offsets=a.map((value,i)=>fieldValue(i)??value)
 const depth=(fieldValue(4)??s*1000)/1000
 return {id,offsets,savedTilt:savedTilt?.slice(),depth,lastDepth,mode,ghost,base,zoom,time,movie,pose:view?.pose()}
}
function restoreModel(saved:Exploration){
 manual()
 lastDepth=saved.lastDepth
 if(saved.movie){show(saved.time);return}
 id=saved.id
 a=saved.offsets.slice()
 savedTilt=saved.savedTilt?.slice()
 s=saved.depth
 mode=saved.mode
 ghost=saved.ghost
 base=saved.base
 zoom=saved.zoom
 time=saved.time
 input('zoom').value=String(zoom)
 if(saved.pose)view?.restorePose(saved.pose)
 else view?.home()
 refresh()
}
function pause(){
 playing=false;cancelAnimationFrame(raf);el('play').innerText='▶';el('play').setAttribute('aria-label','Воспроизвести')
}
function manual(){pause();movie=false;base=-1;touch=null;dimension=undefined;view?.dimension()}
function select(i:number){
 if(lab||document.body.classList.contains("activity"))return
 manual();id=i;view?.home();refresh()
}
try{view=viewer(el('space'),el('labels'),select,()=>{if(!lab){pause();movie=false}})}
catch{mode=1;el('volume').innerText='3D недоступно';(el('volume') as HTMLButtonElement).disabled=true}
const eq=katex.renderToString('E = 2\\sqrt{\\Delta X^2 + \\Delta Y^2}')
function calculation(M:ReturnType<typeof axis>,X:number,Y:number){
 const {dx,dy,cut}=M
 const fractional=!Number.isInteger(dx)||!Number.isInteger(dy)
 // With 1 µm inputs and an 8 mm thickness every interpolated coordinate
 // terminates within nine places. Round the offset and origin consistently.
 const num=(n:number)=>fmt(n,9).replace(/([.,]\d{3}\d*?)0+$/,'$1').replace('-','−')
 const squared=(n:number)=>{
 const v=num(n).replace('−','-').replace(',','{,}')
 return (n<0?'('+v+')':v)+'^2'
 }
 const radical=katex.renderToString('r = \\sqrt{'+squared(dx/1000)+' + '+squared(dy/1000)+'}')
 const radius=fmt(cut.e/2,cut.display.length>6?8:5)
 const sub=(letter:string,origin:number,delta:number)=>
 '<div>Δ'+letter+' = '+letter+' − '+letter+'₀ = '+num(origin+delta)+' − '+origin+' = '+num(delta)+'</div>'
 return '<div class="general">'+eq+'</div>'+
 sub('X',X,dx/1000)+sub('Y',Y,dy/1000)+
 '<div class="substitution">'+radical+' <span>≈ '+radius+' мм</span></div>'+
 '<div><b>E</b> = 2 × r ≈ 2 × '+radius+' ≈ <b>'+cut.display+' мм</b></div>'+
 (fractional?'<small>Сравнение до округления.</small>':'')
}
function endpoint(name:string,result:ReturnType<typeof axis>['entry']){
 return '<b>'+name+'</b><span>E = '+result.display+' '+['&lt;','=','&gt;'][result.state]+' '+fmt(g.T)+' мм</span><b class="state'+result.state+'">'+result.label+'</b>'
}
function refresh(){
 const M=axis(a,s),m=M.max,c=chaptersAt(time)
 const tilted=a.length===4
 const split=mode===2&&!lab
 if(s>0&&s<plate.depth)lastDepth=s
 const move=(child:string,slot:string)=>{
 const node=el(child),parent=el(slot)
 if(node.parentElement!==parent)parent.append(node)
 }
 move('controls',split?'entryFields':'controlSlot')
 move('tilt',split?'exitFields':'controls')
 el('entryControls').hidden=!split
 el('axisControls').hidden=!split||!tilted
 el('tilt').hidden=!tilted
 if(split){
 el('entryE').innerHTML=endpoint(tilted?'На входе':'По всей глубине',M.entry)
 el('exitE').innerHTML=endpoint('На выходе',M.exit)
 }
 document.body.classList.toggle('split',split)
 el('axisKey').hidden=!split
 el('depthBar').hidden=!tilted
 el('shift').setAttribute('aria-pressed',String(!tilted))
 el('incline').setAttribute('aria-pressed',String(tilted))
 for(const i of [0,1]){
 const name=(tilted?'Вход ':'')+(i?'ΔY':'ΔX')
 const field=input('r'+i)
 if(field.getAttribute('aria-label')!==name){
  field.previousElementSibling!.textContent=name
  field.setAttribute('aria-label',name)
  input('n'+i).setAttribute('aria-label',name+' в миллиметрах')
 }
 }
 el('guide').innerText=tilted?'Задайте вход и выход независимо.':'Ось смещается целиком, без наклона.'
 for(const btn of el('sections').querySelectorAll('button')){
 const custom=btn.dataset.z==='custom'
 const depth=custom?lastDepth:Number(btn.dataset.z)
 btn.setAttribute('aria-pressed',String(depth===s))
 if(custom){
 btn.title='Вернуться на глубину '+fmt(depth)+' мм'
 btn.setAttribute('aria-label','На глубине '+fmt(depth)+' мм')
 }
 }
 if(!view&&mode===0)mode=1
 el('magnify').hidden=mode!==0||!ghost||lab
 el('space').hidden=mode!==0;el('graphic').hidden=mode===0
 if(mode===0)view?.update(id,a,d,ghost,base,movie?time:null,touch)
 else el('graphic').innerHTML=mode===1?drawing(id,base,false,!movie):profile(a,s)
 ;['volume','plan','slice','ghost'].forEach((k,i)=>el(k).setAttribute('aria-pressed',String(i===3?ghost&&mode===0:i===mode)))
 if(lab)return
 const [X,Y]=points[id]
 el('hole').innerText='Отверстие H'+(id+1)
 el('nominal').innerText='Центр ('+X+'; '+Y+') мм'
 el('diameter').innerText='Ø'+fmt(g.diameter,1)+' ± '+fmt(g.sizeTolerance,1)
 const ex=examples.findIndex(v=>v.join()===a.join())
 input('example').value=String(ex===-1?6:ex)
 el('plot').innerHTML=plot(a,s,zoom)
 el('what').innerText=tilted?'Отклонение E на глубине '+fmt(s)+' мм':'Отклонение E'
 el('limit').innerText=tilted?'Вся ось · максимум '+(M.entry.e===M.exit.e?'на обоих концах':M.worst===0?'на входе':'на выходе'):'Сравнение с допуском Ø'+fmt(g.T)+' мм'
 el('cutStatus').hidden=!tilted
 el('cutStatus').innerHTML='<span>Сечение · '+M.cut.display+' '+['&lt;','=','&gt;'][M.cut.state]+' '+fmt(g.T)+' мм</span><b class="state'+M.cut.state+'">'+M.cut.label+'</b>'
 el('value').innerText=tilted?m.display+' мм':m.display+' '+['<','=','>'][m.state]+' '+fmt(g.T)+' мм'
 el('result').innerText=m.label;el('result').className='state'+m.state
 const key=[X,Y,M.dx,M.dy].join('/')
 if(el('formula').dataset.key!==key){
 const formula=calculation(M,X,Y)
 el('formula').innerHTML=formula
 el('formula').dataset.key=key
 }
 ;[a[0],a[1],a[2]??a[0],a[3]??a[1],s*1000].forEach((v,i)=>{input('r'+i).value=String(v);input('n'+i).value=fmt(v/1000)})
 input('seek').value=String(time)
 el('clock').innerText=Math.floor(time/60)+':'+String(Math.floor(time%60)).padStart(2,'0')+' / 1:15'
 Array.from(el('marks').children).forEach((b,i)=>b.classList.toggle('on',movie&&c===i))
 if(movie){
 explain(...notes[c] as [string,string])
 if(g.T!==0.2){
 if(c===0)explain(notes[0][0],'От A до центра H4 по X — 40 мм, от B по Y — 40 мм. Радиус зоны составляет '+fmt(g.T/2)+' мм.')
 if(c===4)explain(notes[4][0],'Сравните удвоенное расстояние между центрами с диаметром зоны '+fmt(g.T)+' мм. '+m.label+'.')
 if(c===5)explain(notes[5][0],'Сравните сечения по глубине. Максимальное отклонение '+m.display+' мм. '+m.label+'.')
 }
 if(c===2){
 const list=contacts(id,a[0],a[1],d)
 el('description').innerText=list.map((v,i)=>['X−','X+','Y−','Y+'][i]+'  '+(time>=23.5+3*i?fmt(v):'…')).join('     ')+(time>=33?'   →   (40,060; 40,040) мм':'')
 }
 }else if(mode===2)explain(tilted&&m.state===2&&M.cut.state!==2?'Здесь точка в допуске, но ось выходит из зоны':'Ось по глубине отверстия',
 'Полосы показывают X и Y отдельно. Шкала между ними проверяет обе координаты вместе на каждой глубине.')
 else if(mode===1)explain('Размеры в рамках','Дальний ряд находится в 40 мм от базы. Нажмите на отверстие или размер 30 или 40, чтобы увидеть его в модели.')
 else explain('Где проходит ось отверстия?','Вращайте деталь и меняйте ΔX и ΔY. В сечении синий центр задан чертежом, оранжевый — измерен. Зелёный круг показывает допустимую зону.')
}
function show(t:number){
 if(lab)exitLab()
 if(dimension){dimension=undefined;view?.dimension()}
 time=Math.min(75,Math.max(0,t));movie=true;id=3;savedTilt=undefined
 mode=time<10?1:time>=67?2:0
 ghost=time>=36;base=time>=10&&time<22?Math.floor((time-10)/4):-1
 touch=time>=22&&time<34?(time-22)/3:null
 zoom=50;input('zoom').value='50'
 const mix=smooth((time-50)/4),tilt=smooth((time-62)/4)
 a=time<62?[60+Math.round(20*mix),40+Math.round(40*mix)]:[20,10,20+Math.round(100*tilt),10+Math.round(20*tilt)]
 s=Math.round(8000*smooth((time-67)/6))/1000
 document.body.dataset.scene=String(chaptersAt(time))
 refresh()
}
function tick(now:number){show((now-start)/1000);if(time>=75)pause();else raf=requestAnimationFrame(tick)}
click('play',()=>{
 if(playing)return pause()
 if(lab)exitLab()
 if(time>=75)time=0
 playing=true;start=performance.now()-time*1000;el('play').innerText='Ⅱ';el('play').setAttribute('aria-label','Пауза')
 raf=requestAnimationFrame(tick)
})
click('back',()=>{pause();show(chapters[chaptersAt(time)])})
input('seek').oninput=()=>{pause();show(+input('seek').value)}
function sample(i:number){
 manual();a=[...examples[i]];s=0
 savedTilt=undefined
 if(i===5)mode=2
 refresh()
}
input('example').onchange=()=>{if(+input('example').value<6)sample(+input('example').value)}
function chooseDrawing(target:EventTarget|null){
 const item=(target as Element)?.closest<SVGGElement>('[data-id],[data-dimension]')
 if(!item)return
 if(item.dataset.id!==undefined){select(Number(item.dataset.id));return}
 const value=Number(item.dataset.dimension),axis=item.dataset.axis!
 manual();mode=0;ghost=false
 dimension={axis,value}
 view?.home()
 view?.dimension(dimension)
 refresh()
 explain('Точный размер '+value+' мм по '+axis,value===g.pitch?'Это расстояние между двумя центрами. До ближнего ряда от базы остаётся '+(g.far-g.pitch)+' мм.':'Размер задан от базы '+(axis==='X'?'A':'B')+' до дальнего ряда центров. В рамке указано теоретически точное значение.')
}
el('graphic').onclick=e=>chooseDrawing(e.target)
el('graphic').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();chooseDrawing(e.target)}}
;['volume','plan','slice'].forEach((k,i)=>click(k,()=>{manual();mode=i;view?.home();refresh()}))
click('ghost',()=>{manual();mode=0;ghost=!ghost;if(ghost)view?.focus(id);else view?.home();refresh()})
click('home',()=>{manual();mode=0;view?.home();refresh()})
click('reset',()=>{exitLab();id=3;ghost=false;time=0;lastDepth=plate.depth/2;mode=0;zoom=50;input('zoom').value='50';view?.home();sample(1)})
function exitLab(){
 manual();lab=false;el('study').hidden=false;el('exercise').hidden=true
 document.body.classList.remove('lab');el('lab').innerText='Измерить самому'
}
click('lab',()=>{
 if(lab){exitLab();view?.home();refresh();return}
 manual();if(a.length===4)savedTilt=[...a];lab=true;hits=0;mode=0;s=0;ghost=false
 a=a.slice(0,2)
 view?.home()
 document.body.classList.add('lab');el('lab').innerText='К модели'
 view?.focus(id)
 el('study').hidden=true;el('exercise').hidden=false
 const c=contacts(id,a[0],a[1],d),key=solve(c,id)
 el('exercise').innerHTML='<h2>КИМ · H'+(id+1)+'</h2><p>Короткая тренировка без наклона. КИМ — координатно-измерительная машина. X− и X+ обозначают левую и правую стенки, Y− и Y+ — нижнюю и верхнюю. Отсчёты уже учитывают радиус щупа.</p><div id="samples"></div><button id="hit" class="primary">Касание X−</button><form hidden><p>Сложите два отсчёта по X и разделите на 2. Повторите по Y. E — удвоенное расстояние от центра до точки ('+points[id].join('; ')+').</p>'+['X','Y','E'].map(k=>'<label>'+k+', мм<input id="ans'+k+'" required inputmode="decimal" autocomplete="off"></label>').join('')+'<select id="answer" aria-label="Положение" required><option value="">Положение оси…</option>'+opts(['Внутри зоны','На границе','Вне зоны'])+'</select><button class="primary">Проверить</button></form><p role="status" id="feedback"></p>'
 const signs=['X−','X+','Y−','Y+']
 const readings=()=>el('samples').innerHTML=c.map((v,i)=>'<p>'+signs[i]+'<b>'+(hits>i?fmt(v):'—')+'</b></p>').join('')
 readings()
 explain('Измерьте положение центра','Система A, B, C уже установлена. Выполните четыре касания, затем рассчитайте положение оси при допуске Ø'+fmt(g.T,1)+' мм.')
 refresh()
 const hit=el('hit') as HTMLButtonElement,form=el('exercise').querySelector('form')!
 hit.onclick=()=>{
 hit.disabled=true;const then=performance.now()
 function move(now:number){
 const progress=input('still').checked?1:Math.min(1,(now-then)/1150)
 touch=hits+progress;refresh()
 if(progress<1){raf=requestAnimationFrame(move);return}
 hits++;readings();hit.disabled=false;touch=null
 if(hits===4){hit.hidden=true;form.hidden=false;input('ansX').focus()}
 else hit.innerText='Касание '+signs[hits]
 }
 raf=requestAnimationFrame(move)
 }
 form.onsubmit=e=>{
 e.preventDefault()
 const [x,y,v]=['X','Y','E'] .map(k=>{const n=input('ans'+k).value.trim();return n?Number(n.replace(',','.')):NaN})
 el('feedback').innerText=![x,y,v].every(Number.isFinite)?'Введите три числа.':
 Math.abs(x-key.x)>.0010001||Math.abs(y-key.y)>.0010001?'Для центра сложите два отсчёта по одной оси и разделите на два.':
 fmt(v,4)!==fmt(key.e,4)?'E = 2 × √(ΔX² + ΔY²). Проверьте множитель 2 и округлите до четырёх знаков.':
 +input('answer').value!==key.state?'Сравните E с диаметром зоны. Граница входит в зону.':
 'Верно! E = '+key.display+' мм. '+key.label+'. Это тренировочная попытка. Полное измерение будет в разделе «КИМ».'
 }
})
if(location.search.includes('film'))document.body.classList.add('film')
// Reopen a specific cross-section without changing the default lesson.
const params=new URLSearchParams(location.search)
const values=params.get('ends')?.split(',').map(Number)
const z=Number(params.get('depth'))
if(values?.length===4&&values.every(n=>Number.isInteger(n)&&Math.abs(n)<=200)&&z>=0&&z<=plate.depth){
 a=values;s=Math.round(z*1000)/1000;mode=2
 if(params.get('zoom')==='100'){zoom=100;input('zoom').value='100'}
}
Object.assign(window,{seekFrame:show})
refresh()
if(params.has('show')){
 import('./story').then(({player})=>player(view))
}else if(!params.has('film'))startCourse(view,explain,()=>{
 if(lab)exitLab()
 manual()
},captureModel,(step,saved)=>{
 if(saved){restoreModel(saved);return}
 if(step!==undefined){
  zoom=50;input('zoom').value='50'
  lastDepth=plate.depth/2
  id=step===1?1:3
  mode=step<2?1:step===7?2:0
  ghost=step>=2&&step<7
  time=0
  view?.home()
  sample(Math.max(0,step-2))
  if(ghost)view?.focus(id)
 }else{view?.home();refresh()}
})
