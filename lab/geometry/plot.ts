import {isOriented,isProfile,mm,type Id,type Result,type Config} from './model'
import {lessons} from './lessons'
import {outline} from './bench'
const tag=(x:number,y:number,txt:string,anchor='middle',extra='')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" '+extra+'>'+txt+'</text>'
const path=(a:number,b:number,c:number,d:number,attr='')=>'<path d="M'+a+' '+b+'L'+c+' '+d+'" '+attr+'/>'
export function section(id:Id,c:Config,m:Result,index:number){
 const hit=m.contacts[index]
 const y=hit.point[1]
 const scale=id==='perpendicularity'?5.6:7
 const x=(a:number)=>300+a*scale,z=(a:number)=>292-a*scale
 const pt=(a:number,b:number)=>x(a)+','+z(b)
 const poly=outline(id,c,y).map(([a,b])=>pt(a,b)).join(' ')
 const guide='stroke="#175888" stroke-dasharray="8 4 2 4" stroke-width="2"'
 const dim='stroke="#335d74" stroke-width="1.6" fill="none"'
 const [u,,w]=hit.point
 const [nx,,nz]=hit.normal
 const ball=[x(u+nx),z(w+nz)]
 let lines='',labels=''
 if(isProfile(id)){
  lines+=path(x(0),z(8),x(u+nx*4),z(w+nz*4),guide)+path(x(-22),z(8),x(0),z(8),guide)
  lines+='<circle cx="300" cy="'+z(8)+'" r="4" fill="#175888"/>'
  labels+=tag(300,z(8)+23,'O')+tag(223,z(8)-8,'22')+tag(x(-22)-13,z(4)+5,'B','end')+tag(66,140,'R 20')
  lines+=path(92,136,x(-14),z(22),dim)
 }else if(id==='symmetry'){
  lines+=path(x(0),z(-1),x(0),z(26),guide)+path(x(0),z(12),x(u),z(12),dim)
  labels+=tag(x(0),z(27),'A · X = 0')+tag(x(-22),317,'−22')+tag(x(22),317,'+22')
  labels+=tag(198,z(11),'Левая')+tag(402,z(11),'Правая')
 }else if(id==='angularity'){
  lines+=path(x(-23),z(18-23/Math.sqrt(3)),x(23),z(18+23/Math.sqrt(3)),guide)
  lines+=path(x(0),z(18),x(20),z(18),guide)+path(x(0),z(18),x(0),z(0),guide)
  lines+='<path d="M365 166A65 65 0 0 0 356.29 133.5" '+dim+'/>'
  labels+=tag(389,149,'30°')+tag(287,181,'O')+tag(282,z(9),'18')
 }else{
  lines+=path(x(20),z(0),x(20),z(42),guide)
  lines+=path(x(16),z(0),x(16),z(4),dim)+path(x(16),z(4),x(20),z(4),dim)
  labels+=tag(x(12),z(3.5),'90°')+tag(x(22),63,'X = 20','start')
 }
 if(id!=='symmetry')labels+=tag(300,317,'Основание A')
 const shaftX=ball[0]+(id==='perpendicularity'?93:0),shaftY=ball[1]-(id==='perpendicularity'?0:95)
 if(id==='angularity')lines+=path(x(u+nx*6),z(w+nz*6),x(u-nx*8),z(w-nz*8),guide)
 lines+='<line x1="'+shaftX+'" x2="'+ball[0]+'" y1="'+shaftY+'" y2="'+ball[1]+'" stroke="#324a5d" stroke-width="'+(scale*1.4)+'"/><circle cx="'+ball[0]+'" cy="'+ball[1]+'" r="'+scale+'" fill="#bd0c40" stroke="white"/>'
 return '<svg viewBox="0 0 600 336" role="img" aria-label="Поперечный разрез при Y = '+y+' мм. Красный шарик у поверхности."><polygon points="'+poly+'" fill="#cbdce4" stroke="#31495b" stroke-width="2.6"/>'+lines+labels+tag(32,81,'Z')+path(32,90,32,292,dim)+path(32,292,553,292,dim)+tag(567,297,'X')+'</svg>'
}
export function deviations(id:Id,m:Result,mask:number,index:number,row?:number):string{
 const all=mask===m.mask
 const orient=isOriented(id)
 const visible=m.values.map((v,i)=>id==='symmetry'?(mask&(3<<(2*i)))===(3<<(2*i)):!!(mask&(1<<i)))
 const hasBand=!orient||all
 const group=id==='profileSurface'&&row===undefined
 const inView=(i:number)=>row===undefined||Math.floor(i/3)===row
 const high=m.center+30,low=m.center-30
 const visibleMax=Math.max(0,...m.values.map((v,i)=>visible[i]?Math.abs(v.d):0))
 const lim=Math.max(45,visibleMax,hasBand?Math.abs(m.center)+30:0)
 const Y=(d:number)=>98-d*63/lim
 const X=(i:number)=>group?98+61*i+24*Math.floor(i/3):145+i%3*168
 const label=(k:number)=>lessons[id].axis[k%3]
 const fit=(i:number)=>i===Math.floor(index/(id==='symmetry'?2:1))
 let svg='<svg class="'+(group?'gm-multi':'')+'" viewBox="0 0 660 215" role="img" aria-label="Отклонения со знаком. Допуск выделен светлым фоном.">'
 if(hasBand){
  svg+='<rect x="76" y="'+Y(high)+'" width="558" height="'+(Y(low)-Y(high))+'" fill="#e0f3ed"/>'
  for(const d of [high,low]){
   svg+=path(76,Y(d),634,Y(d),'stroke="#117363" stroke-width="1.8" stroke-dasharray="6 3"')
   svg+=tag(70,Y(d)+4,mm(d,d%1===0?3:4),'end')
  }
 }
 svg+=path(76,98,634,98,'stroke="#768990" stroke-dasharray="3 5"')
 if(!hasBand||Math.min(Math.abs(low),Math.abs(high))*63/lim>15)svg+=tag(70,102,'0','end')
 svg+=tag(16,18,id==='symmetry'?'m, мм':'d, мм','start')
 if(group)for(let j=0;j<3;j++)svg+=tag(X(j*3+1),18,'Y = '+(5+15*j)+' мм')
 if(row!==undefined)svg+=tag(330,20,'Y = '+(5+row*15)+' мм')
 m.values.forEach(({d},i)=>{
  if(!inView(i))return
  const x=X(i),y=Y(d)
  if(i%3===0&&group&&i)svg+=path(x-43,25,x-43,185,'stroke="#b5c5ca"')
  svg+=tag(x,207,label(i))
  if(!visible[i]){svg+=tag(x,102,'?');return}
  if(i%3&&visible[i-1])svg+=path(X(i-1),Y(m.values[i-1].d),x,y,'stroke="#285a8b" stroke-width="2.5"')
 })
 m.values.forEach(({d},i)=>{
  if(!visible[i]||!inView(i))return
  const x=X(i),y=Y(d)
  const outside=hasBand&&(d<low||d>high)
  const color=outside?'#b22c27':'#285a8b'
  if(fit(i))svg+='<circle cx="'+x+'" cy="'+y+'" r="9" fill="none" stroke="#c0570d" stroke-width="2"/>'
  svg+='<circle cx="'+x+'" cy="'+y+'" r="5.4" fill="'+color+'" stroke="white" stroke-width="1.4"/>'
  svg+=tag(x,y>64?y-14:y+24,(outside?'× ':'')+mm(d),'middle','style="fill:'+color+'"')
 })
 return svg+'</svg>'+(group?'<div class="gm-stack">'+[0,1,2].map(n=>deviations(id,m,mask,index,n)).join('')+'</div>':'')
}
