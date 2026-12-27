import {fmt,levels,reference,series,value,barrel,ready,type State,type Step} from './physics'
const short=(n:number)=>Math.round(n*100)/100
const dots=(x:number,y:number,r=5,fill='var(--fo-accent)')=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="#fff" stroke-width="1.5"/>'
const txt=(x:number,y:number,s:string,anchor='middle')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'">'+s+'</text>'
const path=(points:number[][],attrs='stroke="#153e49" stroke-width="3"')=>'<path d="M'+points.map(([x,y])=>short(x)+' '+short(y)).join('L')+'" '+attrs+' fill="none"/>'
const gray='stroke="#718588" stroke-dasharray="6 4" stroke-width="1.5"'
const green='stroke="#00766c" stroke-width="2"'
const fill='fill="#42b395" fill-opacity=".18" stroke="#128c7a"'
const line=(x:number,y:number,a:number,b:number,style=gray)=>path([[x,y],[a,b]],style)
const ring=(r:number,x:number,y:number,extra:string)=>'<circle r="'+r+'" cx="'+x+'" cy="'+y+'" '+extra+'/>'
const svg=(width:number,h:number,inner:string,description:string)=>'<svg role="img" aria-label="'+description+'" viewBox="0 0 '+width+' '+h+'">'+inner+'</svg>'
const strip=(x:number,y:number,width:number,height:number)=>'<rect x="'+x+'" y="'+y+'" width="'+width+'" height="'+height+'" '+fill+'/>'
export function diagram(s:State){
 const {id,params:p,at}=s
 const {low}=reference(id,p)
 const aligned=s.aligned
 let out=''
 const label=aligned?'Зелёная полоса показывает допуск':'Установка детали до измерения'
 if(id==='roundness'){
  const cx=191,cy=156,scale=Math.min(.30,30/Math.max(1,p.limit-p.amp))
  const r=(v:number)=>98+(v-25000)*scale
  const dx=aligned?0:p.bias*.37
  if(aligned)out+=ring(r(low)+p.limit*scale/2,cx,cy,'fill="none" stroke="#42b395" stroke-opacity=".28" stroke-width="'+(p.limit*scale)+'"')+
    [r(low),r(low+p.limit)].map(rad=>ring(rad,cx,cy,'fill="none" '+green)).join('')
  out+=line(44,cy,340,cy)+line(cx,15,cx,296)
  const xy=(i:number)=>{
   const a=(i-at)*Math.PI/180,d=r(value(id,p,i,1))
   return [cx+dx+d*Math.cos(a),cy+d*Math.sin(a)]
  }
  out+=path(Array.from({length:361},(_,a)=>xy(a)))+dots(cx,cy,6,'#236b9c')+dots(cx+dx,cy,3.7,'#c44716')
  const hit=xy(at)
  if(aligned)out+=line(cx,cy,hit[0],cy,green)+dots(hit[0],cy,6,'#c14022')
  out+=dots(357,88,5,'#236b9c')+txt(370,93,'Ось стола','start')+dots(357,115,5,'#c44716')+txt(370,120,'Центр среза','start')
  out+=txt(355,171,aligned?'Радиус':'Смещение','start')+txt(355,194,fmt(aligned?value(id,p,at,1):p.bias)+' мм','start')
  out+=txt(355,243,'Вид сверху','start')
 }else if(id==='straightness'){
  const scale=Math.min(.88,125/p.limit)
  const y=(v:number)=>171-(v-20000)*scale
  const point=(n:number)=>[49+4.4*n,y(value(id,p,n,1)+(aligned?0:p.bias*(n/100-.5)))]
  if(aligned)out+=strip(49,y(low+p.limit),440,p.limit*scale)
  out+=line(34,171,505,171)+path(Array.from({length:101},(_,n)=>point(n)))
  for(const n of [0,50,100]){
   const [x,h]=point(n);out+=line(x,h+7,x,262)+dots(x,h)+txt(x,284,n+' мм')
  }
  const [x,h]=point(at)
  if(aligned)out+=line(x,h-40,x,h,'stroke="#486471" stroke-width="5"')+dots(x,h,6,'#c14022')
  out+=txt(268,30,aligned?'Щуп над одной дорожкой':'Края различаются по высоте на '+fmt(Math.abs(p.bias))+' мм')
 }else{
  const px=(v:number)=>138+(v-25000)*.52
  const cx=66
  out+=line(cx,25,cx,286)+line(cx,35,cx+px(barrel(p,1)),35)+line(cx,275,cx+px(barrel(p,-1)),275)
  out+=strip(cx+px(low),35,p.limit*.52,240)
  out+=path(Array.from({length:101},(_,i)=>[cx+px(barrel(p,i/50-1)),275-2.4*i]))
  for(const j of [0,1,2] as const){
   const y=275-j*120,x=cx+px(barrel(p,j-1))
   out+=line(cx,y,x,y,j===s.station?green:gray)+dots(x,y,5,j===s.station?'#c14022':'#34545e')
   out+=txt(28,y+5,levels[j]+'')+txt(349,y+5,s.turns.includes(j)?fmt(barrel(p,j-1))+' мм':'Срез '+levels[j]+' мм','start')
  }
  out+=txt(cx,299,'Ось')+txt(28,20,'мм')
 }
 return svg(540,330,out+txt(270,321,label),label+'. Изменения размеров увеличены.')
}
export function profile(s:State){
 const {id,params:p,at,station}=s
 const extent=reference(id,p)
 const current=value(id,p,at,station)
 const mid=Math.round((extent.low+extent.high)/2)
 const range=Math.max(40,Math.ceil(extent.width/20)*10+10)
 const y=(v:number)=>81-54*(v-mid)/range
 const x=(i:number)=>84+434*i/(id==='straightness'?100:360)
 let out=''
 for(const v of [mid-range,mid,mid+range])out+=line(84,y(v),518,y(v),'stroke="#cfdbdf"')+txt(76,y(v)+5,fmt(v),'end')
 for(const i of [0,1,2,3,4])out+=txt(84+434*i/4,160,id==='straightness'?i*25+'':i*90+'°')
 for(const j of [0,1,2] as Step[]){
  const done=s.turns.includes(j)
  if(!done&&(s.station!==j||!s.partial))continue
  const data=series(id,p,j,done?undefined:s.at)
  out+=path(data.map((v,i)=>[x(i),y(v)]),'stroke="'+['#884e96','#007669','#ac531a'][j]+'" stroke-width="3.3" stroke-dasharray="'+['9 3','none','3 3'][j]+'"')
 }
 if(s.aligned)out+=line(x(at),15,x(at),137)+dots(x(at),y(current),5.4,'#b64c20')
 if(!s.turns.length&&!s.partial)out+=txt(298,63,s.aligned?'Здесь появится запись щупа':'Сначала настройте стенд')
 return svg(550,172,out,'Запись щупа. '+(ready(s)?'Серия завершена':'Измерение не завершено'))
}
