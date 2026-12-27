import {fmt} from './model'
import {basic,inspect,sampleProfile,polar,nominalR,trueX,type Profile,type Hole} from './limits'
const mm=(n:number)=>fmt(n/1000)
const text=(x:number,y:number,t:string,cls='')=>`<text class="${cls}" x="${x}" y="${y}">${t}</text>`
const line=(x:number,y:number,u:number,v:number,style='')=>`<path d="M${x} ${y}L${u} ${v}" ${style}/>`
const circle=(x:number,y:number,r:number,style:string)=>`<circle cx="${x}" cy="${y}" r="${r}" ${style}/>`
const svg=(w:number,h:number,d:string,content:string)=>`<svg class="instrumentPlot" viewBox="0 0 ${w} ${h}" role="img" aria-label="${d}" fill="none" stroke="#7590a7">${content}</svg>`
export function tolerancePlot(hole:Hole,withM=true){
 const m=inspect(hole,withM)
 const k=.626,cx=218,cy=191,x=cx+k*hole.x,y=cy-k*hole.y
 const limit=m.valid?m.limit:basic
 const plain=basic*k/2
 const extra=withM&&m.valid&&m.allowance>0
 let b=text(cx,27,withM?'С требованием Ⓜ':'Без модификатора','title')
 if(extra)b+=circle(cx,cy,limit*k/2,'fill="#c1eadd" stroke="#007a62" stroke-width="2.3"')
 b+=circle(cx,cy,plain,'fill="#d6e8ff" stroke="#255ccc" stroke-width="2"'+(extra?' stroke-dasharray="5 3"':''))
 b+=line(41,cy,394,cy,'stroke-dasharray="6 3"')+line(cx,41,cx,341,'stroke-dasharray="6 3"')
 b+=text(405,cy+5,'X')+text(cx-14,56,'Y')
 b+=line(cx,cy,x,y,'stroke="#345570" stroke-width="2"')
 b+=circle(cx,cy,4,'fill="#1d58cf" stroke="white"')+circle(x,y,6,'fill="#ec670c" stroke="white"')
 if(m.valid&&m.position.state===2)b+=circle(x,y,10,'stroke="#b3203c" stroke-width="2"')
 b+=text(cx,369,'E = '+m.position.display+' мм','title')
 b+=text(cx,399,m.valid?'Предел Ø'+mm(limit)+' мм':'Размер вне допуска',!m.valid?'fail':'')
 b+=text(cx,429,!m.valid?'Сначала проверьте D':m.position.label,!m.valid||m.position.state===2?'fail':'pass')
 return svg(436,450,'Сечение зоны положения. '+(withM?'С требованием максимума материала.':'Независимый допуск.'),b)
}
export function mmFigure(hole:Hole){
 return '<div class="pairPlot">'+tolerancePlot(hole,false)+tolerancePlot(hole,true)+'</div>'
}
export function formPlot(model:Profile,count:4|32,visible:number=count,outline=true){
 const fit=sampleProfile(model,count),cx=197,cy=191,scale=680
 const radius=123
 const at=(t:number,r:number)=>[cx+(radius+(r-nominalR)*scale)*Math.cos(t),cy-(radius+(r-nominalR)*scale)*Math.sin(t)]
 let path=''
 for(let j=0;j<360;j++){
  const t=j*Math.PI/180,[x,y]=at(t,polar(model,t))
  path+=(j?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)
 }
 let b=text(cx,24,count===4?'4 касания':'32 касания','title')+
  circle(cx,cy,radius,'stroke="#68829c" stroke-dasharray="5 4"')+
  line(29,cy,365,cy,'stroke="#c1d2de"')+line(cx,35,cx,347,'stroke="#c1d2de"')
 if(outline)b+='<path d="'+path+'Z" stroke="#167c70" fill="#48a89910" stroke-width="2.8"/>'
 if(visible>=count){
  // Apply the same radial exaggeration to the fitted locus and the data.
  const x=fit.cx-trueX,y=fit.cy
  let fitted=''
  for(let j=0;j<360;j++){
   const t=j*Math.PI/180,along=x*Math.cos(t)+y*Math.sin(t)
   const dist=along+Math.sqrt((fit.diameter/2)**2-x*x-y*y+along*along)
   const [u,v]=at(t,dist)
   fitted+=(j?'L':'M')+u.toFixed(2)+' '+v.toFixed(2)
  }
  b+='<path d="'+fitted+'Z" stroke="#2647ad" stroke-width="1.8" stroke-dasharray="8 4"/>'
  b+=circle(cx+(fit.cx-trueX)*scale,cy-fit.cy*scale,5,'fill="#254fd5" stroke="white"')
 }
 for(const {t,r} of fit.samples.slice(0,visible)){
  const [x,y]=at(t,r)
  b+=circle(x,y,4.8,'class="samplePoint" fill="#d95e10" stroke="white" stroke-width="1.2"')
 }
 b+=text(cx,371,visible>=count?'E ≈ '+fmt(fit.e,4)+' мм':visible+' из '+count,'title')
 b+=text(cx,400,visible>=count?'Размах '+fmt(fit.span,4)+' мм':'Сбор точек')
 return svg(394,420,'Контур и окружность по '+count+' точкам. Отклонение формы увеличено.',b)
}
export function formFigure(p:Profile,n:number,outline:boolean){
 return '<div class="pairPlot">'+formPlot(p,4,Math.min(4,n),outline)+formPlot(p,32,Math.max(0,n-4),outline)+'</div>'
}
