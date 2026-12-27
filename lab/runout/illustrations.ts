import {stations,range,read,type Exercise,type Measurements,type Station} from './physics'
import {fmt,place} from './model'

const tints=['#006c63','#8356aa','#ad4804']
const dashes=['none','10 3','3 4']
const rad=(n:number)=>n*Math.PI/180
const line=(x:number,y:number,a:number,b:number,other='')=>`<path d="M${x} ${y}L${a} ${b}" ${other}/>`
const text=(x:number,y:number,label:string,anchor='middle',extra='')=>`<text x="${x}" y="${y}" text-anchor="${anchor}" ${extra}>${label}</text>`
const circle=(x:number,y:number,r:number,style='')=>`<circle cx="${x}" cy="${y}" r="${r}" ${style}/>`
const round=(n:number)=>Math.round(n*100)/100
export const color=(x:Station)=>tints[stations.indexOf(x)]

export function tracePath(samples:readonly number[],x:Station){
 return '<path class="ro-wave" stroke="'+color(x)+'" stroke-dasharray="'+dashes[stations.indexOf(x)]+'" d="'+samples.map((v,i)=>(i?'L':'M')+round(57+i*526/360)+' '+round(135-(v-55)*.421)).join('')+'"/>'
}
export function axes(){
 let out=''
 for(const v of [100,150,200,250,300]){
  const y=round(135-(v-55)*.421)
  out+=line(57,y,583,y,'stroke="#d8e1e4"')+text(47,y+5,fmt(v).slice(0,-1),'end')
 }
 for(const u of [0,90,180,270,360])out+=text(round(57+u*526/360),151,u+'°')
 return out
}
export function chartCursor(x:Station,deg:number,reading:number){
 const px=round(57+deg*526/360),py=round(135-(reading-55)*.421)
 return line(px,8,px,132,'stroke="#648394" stroke-dasharray="4 4"')+circle(px,py,5.2,'stroke="#fff" fill="'+color(x)+'"')
}
export function legend(total:boolean,x:Station,measured:Measurements,pending:boolean,showDelta:boolean){
 return stations.filter(n=>total||n===x).map(n=>{
  const values=measured[n],title=pending&&x===n?'не завершён':values?(showDelta?'размах '+fmt(range(values).delta)+' мм':'измерено'):'нет замера'
  const index=stations.indexOf(n)
  return '<span><i style="border-top-color:'+color(n)+';border-top-style:'+['solid','dashed','dotted'][index]+'"></i>'+place(n)+' мм · '+title+'</span>'
 }).join('')
}

// The same magnification is applied to radius drift and centre offset. The probe
// intersects the exaggerated profile, while the live readout always uses µm.
export function sectionDiagram(c:Exercise,x:Station,deg:number){
 const mid=198,cy=179,zoom=30
 const e=c.eccentricity/1000*zoom*9
 const radius=90+c.rise*x/160000*zoom*9
 const angle=rad(deg)
 const centerX=mid+e*Math.sin(angle),centerY=cy-e*Math.cos(angle)
 const edge=centerY-Math.sqrt(radius*radius-(centerX-mid)**2)
 return `<svg viewBox="0 0 526 324" class="ro-section" aria-label="Сечение. Центр оправки смещён на ${fmt(c.eccentricity)} мм от оси вращения. Показание ${fmt(read(c,x,deg))} мм." role="img" fill="none">
  <defs><linearGradient id="ro-steel" x1="0" y1="0" x2="1" y2=".73"><stop stop-color="#c4d2d6"/><stop offset=".45" stop-color="#f2f5f6"/><stop offset=".95" stop-color="#a6b8be"/></linearGradient></defs>
  ${circle(centerX,centerY,radius,'fill="url(#ro-steel)" stroke="#273e4a" stroke-width="2"')}
  ${circle(mid,cy,90,'stroke="#426787" stroke-dasharray="6 3"')}
  ${line(mid,edge,mid,286,'stroke="#28648a" stroke-dasharray="6 3 2 3"')}
  ${line(82,cy,317,cy,'stroke="#28648a" stroke-dasharray="6 3 2 3"')}
  ${line(mid,cy,centerX,centerY,'stroke="#ac500b" stroke-width="2.3"')}
  ${circle(mid,cy,5,'fill="#145790" stroke="white"')}
  ${circle(centerX,centerY,4,'fill="#d46312" stroke="white"')}
  <path d="M${mid-6} 10h12V${edge-14}l-6 14 -6 -14Z" stroke="#0f534f" stroke-width="1.5" fill="#407a77"/>
  ${line(mid+5,edge,327,48,'stroke="#1e5c59"')}
  ${circle(mid,edge,4.5,'fill="#006b61" stroke="white"')}
  ${text(335,52,'Касание','start')}
  ${circle(338,123,5,'fill="#145790"')}${text(351,128,'Ось вращения','start')}
  ${circle(338,166,5,'fill="#d46312"')}${text(351,171,'Центр среза','start')}
  ${text(335,219,'Смещение центра','start')}${text(335,241,fmt(c.eccentricity)+' мм','start','font-weight="bold"')}
  ${text(263,312,'Отклонения на схеме увеличены ×30')}
 </svg>`
}
