import katex from 'katex'
import {axis,fmt,plate,points,solve,g,smooth} from './model'
import {depths,gauge,reconstruction,type Observations} from './workshop'

const math=(tex:string)=>katex.renderToString(tex)
const f=(v:number,d=3)=>fmt(Math.abs(v)<.5*10**-d?0:v,d).replace(',','{,}')
const term=(v:number,d=3)=>v<0?'('+f(v,d)+')':f(v,d)
const pair=(x:number,y:number)=>'('+fmt(x)+'; '+fmt(y)+')'
const text=(x:number,y:number,label:string,cls='')=>`<text x="${x}" y="${y}" class="${cls}">${label}</text>`
const measured=(z:number,obs:Observations)=>obs.get(z)?.length===4

export function sectionSketch(i:number,z:number,obs:Observations){
 const model=reconstruction(i,obs)
 const H=plate.depth
 const levels=[0,...depths,H]
 const top=48,h=168
 const y=(n:number)=>top+h*n/H
 const cx=[212,396]
 const scale=65/Math.max(g.T*500,...(model?.offsets??[]).map(Math.abs),...depths.flatMap(n=>{
  if(!measured(n,obs))return []
  const p=solve(obs.get(n)!,i)
  return [Math.abs(p.x-points[i][0])*1000,Math.abs(p.y-points[i][1])*1000]
 }))
 const r=scale*g.T*500
 const x=(k:number,n:number)=>{
  if(model){
   const m=axis(model.offsets,n)
   return cx[k]+scale*(k?m.dy:m.dx)
  }
  const p=solve(obs.get(n)!,i)
  return cx[k]+scale*1000*((k?p.y:p.x)-points[i][k])
 }
 const label=(n:number)=>n===0?'Вход':n===H?'Выход':n+' мм'
 let body=text(62,22,'Глубина')+text(cx[0],22,'Смещение X')+text(cx[1],22,'Смещение Y')+text(594,22,'Центр (X; Y), мм')
 body+='<path d="M14 '+y(z)+'H710" stroke="#d2e4ff" stroke-width="31"/>'
 for(const [k,c] of cx.entries()){
  body+=`<rect x="${c-r}" y="${top}" width="${2*r}" height="${h}" fill="#d7eee8" fill-opacity=".8" stroke="#489f90"/>
  <path d="M${c} ${top-6}v${h+12}" stroke="#175dd4" stroke-dasharray="6 3 1 3"/>`
  if(model){
   const line=(a:number,b:number,dotted:boolean)=>`<path d="M${x(k,a)} ${y(a)} L${x(k,b)} ${y(b)}" stroke="#314e69" stroke-width="2.6" ${dotted?'stroke-dasharray="5 3"':''}/>`
   body+=line(0,model.z0,true)+line(model.z0,model.z1,false)+line(model.z1,H,true)
  }
 }
 for(const n of levels){
  const face=n===0||n===H
  const done=measured(n,obs)
  const p=done?solve(obs.get(n)!,i):null
  const m=face&&model?axis(model.offsets,n):null
  const value=p?pair(p.x,p.y):m?pair(points[i][0]+m.dx/1000,points[i][1]+m.dy/1000):face?'Расчёт':'Нет отсчётов'
  body+=`<path d="M127 ${y(n)}H473" stroke="${face?'#475f77':'#758da2'}" stroke-dasharray="${face?'none':'4 4'}"/>`
  body+=text(62,y(n)+6,face?label(n)+' · '+n:label(n),n===z?'selected':'')+text(594,y(n)+6,value,face?'estimated':done?'observed':'')
  if(m||p)for(const k of [0,1]){
   const X=x(k,n),Y=y(n)
   body+=face?`<path class="calculatedPoint" d="M${X} ${Y-6}l6 6 -6 6 -6 -6Z" fill="white" stroke="#1555b9" stroke-width="2.5"/>`:
    `<circle class="measuredPoint" cx="${X}" cy="${Y}" r="5" fill="#cf580a" stroke="white" stroke-width="1.5"/>`
  }
 }
 return `<div class="axisPicture"><div class="axisTitle">H${i+1} · Толщина пластины ${H} мм <span>Смещения увеличены</span></div>
 <svg viewBox="0 0 728 235" role="img" aria-label="От входа на базе C до выхода ${H} мм. Выбранное сечение ${z} мм.">${body}</svg>
 <div class="key"><span>● По касаниям щупа</span><span>◇ Расчёт на грани</span></div></div>`
}

export function calculations(i:number,obs:Observations){
 const model=reconstruction(i,obs)
 const H=plate.depth
 const [X,Y]=points[i]
 let html='<h3>1. Найдём центры измеренных сечений</h3><p>Щуп касается стенки с двух сторон по каждой координате. Центр находится посередине между противоположными точками. Все размеры даны в миллиметрах.</p>'
 for(const n of depths){
  if(!measured(n,obs))continue
  const c=obs.get(n)!,p=solve(c,i)
  const average=(letter:string,k:number,v:number)=>math(letter+'('+n+')=('+f(c[k],5)+'+'+f(c[k+1],5)+')/2='+f(v))
  html+='<h4>Глубина '+n+' мм</h4><div>'+average('X',0,p.x)+'</div><div>'+average('Y',2,p.y)+'</div>'
 }
 if(!model)return html+'<p>Через одну точку проходит много прямых. Измерьте ещё одно сечение, чтобы найти наклон.</p>'
 const {z0,z1,start,end,slope,offsets,result}=model
 const ratio=(letter:string,a:number,b:number,v:number)=>math('k_'+letter+'=('+f(b)+'-'+f(a)+')/('+z1+'-'+z0+')='+f(v,4))
 html+='<h3>2. Определим наклон оси</h3><p>Берём два самых удалённых друг от друга измеренных сечения. За '+(z1-z0)+' мм глубины координаты меняются от '+pair(start.x,start.y)+' до '+pair(end.x,end.y)+'. Делим каждую разность на расстояние между сечениями.</p>'+
 '<div>'+ratio('X',start.x,end.x,slope.x)+'</div><div>'+ratio('Y',start.y,end.y,slope.y)+'</div>'+
 '<p>'+(slope.x===0&&slope.y===0?'Оба изменения равны нулю. В нашей модели ось параллельна номинальной, поэтому во всех сечениях центр имеет одинаковые X и Y. Сравните с H3, где ось наклонена.':'Это изменение X и Y на 1 мм глубины. Знак показывает направление смещения.')+'</p>'
 if(obs.get(4)?.length===4&&z0===2&&z1===6){
  const mid=solve(obs.get(4)!,i)
  html+='<p>Проверка на 4 мм. На прямой получаем '+pair(start.x+2*slope.x,start.y+2*slope.y)+', по щупу '+pair(mid.x,mid.y)+'.</p>'
 }
 html+='<h3>3. Продлим прямую до двух граней</h3><p>Толщина учебной пластины задана равной '+H+' мм. От базы C отсчитываем глубину z. Для любой грани берём первый измеренный центр и прибавляем изменение на расстоянии z − '+z0+'.</p>'
 for(const n of [0,H]){
  const k=n===0?0:2,dx=offsets[k]/1000,dy=offsets[k+1]/1000
  const m=n===0?result.entry:result.exit
  const coord=(letter:string,v:number,rate:number,total:number)=>math(letter+'('+n+')='+f(v)+'+'+term(rate,4)+'\\cdot('+n+'-'+z0+')='+f(total))
  html+='<h4>'+(n===0?'Вход':'Выход')+' · z = '+n+' мм</h4><div>'+coord('X',start.x,slope.x,X+dx)+'</div><div>'+coord('Y',start.y,slope.y,Y+dy)+'</div>'+
   '<div>'+math('\\Delta X='+f(X+dx)+'-'+X+'='+f(dx))+'</div><div>'+math('\\Delta Y='+f(Y+dy)+'-'+Y+'='+f(dy))+'</div>'+
   '<div>'+math('E_{'+n+'}=2\\sqrt{'+term(dx)+'^2+'+term(dy)+'^2}\\approx '+m.display.replace(',','{,}'))+' мм</div>'
 }
 return html+'<h3>4. Проверим всю ось</h3><p>Для прямого отрезка наибольшее расстояние до номинальной оси достигается на одном из концов.</p>'+
 '<b>Emax = max('+result.entry.display+'; '+result.exit.display+') = '+result.max.display+' мм</b><p>Допуск Ø'+fmt(g.T)+' мм. '+result.max.label+'. Сравниваем до округления. Для произвольной реальной поверхности двух сечений недостаточно.</p>'
}

export type GaugePose={side:number,pin:number,shift:number,mounted:boolean,zero:boolean,turn?:number,lower?:number,insert?:number}
export function heightFigure({side,pin,shift,mounted,zero,turn,lower}:GaugePose){
 const result=gauge(pin,shift)
 const installed=mounted&&!!result
 const moving=turn!==undefined
 const progress=moving?smooth((turn-.30)/.57):side
 const angle=-90+90*progress
 // Lift by at least the added height of the square's lower corner.
 const lift=moving?65*Math.sin(Math.PI*progress):0
 const theta=angle*Math.PI/180
 const px=285+78*(Math.cos(theta)+Math.sin(theta))
 const py=273-lift+78*(Math.sin(theta)-Math.cos(theta))
 const radius=pin===10000?26:21
 const cy=py-shift/100*(26-radius)*(moving?1-smooth((turn-.2)/.1):1)
 const top=cy-radius
 const read=zero&&installed&&!moving
 const coord=side?'Y':'X',base=side?'B':'A'
 const pos=moving?1-smooth(turn/.18):lower??(read?1:0)
 const tip=81+(top-81)*pos
 const line=(x:number,y:number,x1:number,y1:number,stroke:string,attr='')=>
  `<path d="M${x} ${y}L${x1} ${y1}" stroke="${stroke}" stroke-width="1.5" ${attr}/>`
 const txt=(x:number,y:number,label:string,color='#243f58')=>
  `<text x="${x}" y="${y}" style="fill:${color}">${label}</text>`
 const blue='#1558b7',orange='#ad4307',slate='#405770'
 function dimension(x:number,y:number,bottom:number,color:string,name:string){
  return line(x,y,x,bottom,color)+
  `<path d="M${x} ${y}l-4 9h8Z M${x} ${bottom}l-4 -9h8Z" fill="${color}"/>`+
  (name?'<g transform="translate('+(x-11)+' '+((bottom+y)/2)+') rotate(-90)">'+txt(0,0,name,color)+'</g>':'')
 }
 const labels=installed&&!moving?line(28,top,px,top,blue,'stroke-dasharray="5 4"')+
 line(28,403,164,403,slate)+line(108,cy,476,cy,orange,'stroke-dasharray="6 4"')+
 line(px,top,476,top,orange,'stroke-dasharray="4 4"')+
 dimension(45,top,403,blue,read?'L = '+fmt(result.readings[side]):'L · до верха')+
 dimension(116,cy,403,slate,coord+' · до центра')+
 dimension(455,top,cy,orange,'')+line(455,cy,480,cy+40,orange)+txt(481,cy+61,'d/2',orange)+txt(481,cy+84,fmt(pin/2000),orange)+
 `<circle cx="${px}" cy="${cy}" r="4.5" fill="${orange}" stroke="white"/>`+
 (read?`<circle cx="${px}" cy="${top}" r="5" fill="${blue}" stroke="white"/>`:''):''
 const plate=`<g class="rotatingPlate" transform="translate(285 ${273-lift}) rotate(${angle})">
 <rect x="-130" y="-130" width="260" height="260" rx="2" fill="url(#aluminium)" stroke="#526f89" stroke-width="2"/>
 ${[-78,78].flatMap(x=>[-78,78].map(y=>`<circle cx="${x}" cy="${y}" r="26" fill="#f9fcff" stroke="${x===78&&y===-78?blue:'#526f89'}" stroke-width="2"/>`)).join('')}
 <path d="M-130 -129V130" stroke="#1264cd" stroke-width="4"/>
 <path d="M-128 130H129" stroke="#008564" stroke-width="4"/>
 ${txt(-112,5,'A',blue)}${txt(0,122,'B','#00674f')}
 </g>`
 const pinFace=installed?`<circle class="pinFace" cx="${px}" cy="${cy}" r="${radius}" fill="url(#rail)" stroke="#364963" stroke-width="1.6"/>`:''
 const loose=!installed&&!moving?`<g transform="translate(246 56)">
 <rect width="124" height="34" fill="url(#barrel)" stroke="#64809a"/>
 <ellipse cx="0" cy="17" rx="10" ry="17" fill="url(#rail)" stroke="#64809a"/>
 <path d="M124 0a10 17 0 0 1 0 34" fill="#9fb1c5" stroke="#64809a"/>
 ${txt(60,-12,'Штифт Ø'+fmt(pin/1000))}
 </g><path d="M240 92 L${px} 158l-6 -12 6 12 8 -10" stroke="${blue}" stroke-width="2" fill="none"/>`:''
 const retract=moving?smooth((turn-.16)/.14)*(1-smooth((turn-.87)/.13)):installed?0:1
 const armX=px-10+retract*(510-px+10)
 return `<svg class="instrument" viewBox="0 0 750 465" role="img" aria-label="Пластина на базе ${base}. Высота L от плиты до верха штифта равна высоте центра плюс радиус.">
 <defs>
 <linearGradient id="rail"><stop stop-color="#63819d"/><stop offset=".46" stop-color="#f1f8ff"/><stop offset="1" stop-color="#8ca7bb"/></linearGradient>
 <linearGradient id="aluminium" x2=".8" y2="1"><stop stop-color="#e6eff9"/><stop offset="1" stop-color="#a8bfd6"/></linearGradient>
 <linearGradient id="barrel" x2="0" y2="1"><stop stop-color="#55738e"/><stop offset=".33" stop-color="#ecf5fc"/><stop offset="1" stop-color="#69869f"/></linearGradient>
 </defs>
 <rect x="22" y="403" width="705" height="30" rx="3" fill="#263d54"/>
 ${plate}${pinFace}${loose}
 ${moving?'':txt(px,py+53,'H4',blue)}
 <rect x="570" y="22" width="40" height="375" fill="url(#rail)"/>
 <rect x="516" y="378" width="154" height="25" rx="3" fill="#405d79"/>
 ${Array.from({length:34},(_,i)=>line(570,32+10*i,570+(i%5?9:20),32+10*i,slate)).join('')}
 <g class="stylus" transform="translate(0 ${tip})">
 <path d="M${armX} 0V-5l32 -9H614V0Z" fill="#435e72"/>
 <rect x="520" y="-29" width="197" height="52" rx="7" fill="#203d56"/>
 <rect x="530" y="-21" width="177" height="36" rx="3" fill="#d9f2de"/>
 ${txt(618,5,read?fmt(result.readings[side])+' мм':'— мм')}</g>
 ${labels}
 ${txt(375,456,moving?'Поворот на 90° · щуп отведён':'Плита · база '+base+' внизу · размеры в мм')}
 </svg>`
}
