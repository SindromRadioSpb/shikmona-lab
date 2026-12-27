import {calculate,mm,stages,supports,offsetsFor,type Task,type Inputs} from './model'
const green='#007668',blue='#345a85',ink='#283c4a',orange='#ba5919',bad='#ba3324'
const label=(x:number,y:number,s:string,color=ink,size=16)=>'<text x="'+x+'" y="'+y+'" fill="'+color+'" font-size="'+size+'" text-anchor="middle">'+s+'</text>'
const line=(x:number,y:number,u:number,v:number,color=ink,dash='',width=2)=>'<line x1="'+x+'" x2="'+u+'" y1="'+y+'" y2="'+v+'" stroke="'+color+'" stroke-width="'+width+'" stroke-dasharray="'+dash+'"/>'
const circle=(x:number,y:number,r:number,stroke:string,fill='none',width=2)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'"/>'
const dot=(x:number,y:number,c=orange)=>circle(x,y,5,'white',c,1.5)
function coordinatePlot(k:Task,v:Inputs,step:number){
 const a=calculate(k,v)
 const scale=.85,x=148,y=155,X=x+v.x*scale,Y=y-v.y*scale
 const showY=step>=2
 const reveal=step>=2
 const radius=a.allowance/2*scale
 let body=line(x-118,y,x+118,y,blue,'6 4',1)+line(x,y-118,x,y+118,blue,'6 4',1)+label(269,y+20,'X',blue)+label(x+16,43,'Y',blue)
 body+=circle(x,y,radius,green,'#00766815')
 if(step>=1&&k==='concentricity')body+=line(X,y-110,X,y+110,orange,'3 4',1.5)
 if(reveal)body+=line(x,y,X,Y,orange,'',2)+line(X,y,X,Y,orange,'4 4',1)+dot(X,Y,a.inZone?green:bad)
 body+=circle(x,y,3,blue,blue,1)
 body+=label(x,299,'Смещения увеличены',blue,14)
 const right=418
 body+=label(right,62,'Зона центра',green,18)
 body+=label(right,95,k==='concentricity'?'⌀0,080 мм':step===3?'⌀'+mm(a.allowance)+' мм':'⌀ зависит от размера',green,16)
 body+=label(right,145,k==='concentricity'?'База A · (0, 0)':'Ось B · (0, 0)',blue)
 body+=label(right,192,'Смещение, мм')
 body+=label(right,222,'ΔX = '+(step>=2||k==='concentricity'&&step>=1?mm(v.x):'…'),ink,19)
 body+=label(right,251,'ΔY = '+(showY?mm(v.y):'…'),ink,19)
 return body
}
export function plot(k:Task,v:Inputs,step:number){
 const a=calculate(k,v)
 let b=''
 if(k==='intro'){
  const y=(n:number)=>150-(n-10000)*.39
  const edge=y(v.d),top=y(v.d+v.x)
  const pts=[[58,edge],[241,top],[424,edge]]
  b+=label(275,30,'Толщина пластины · поперечный разрез')
  b+='<path d="M58 252V'+edge+'L241 '+top+'L424 '+edge+'V252Z" fill="#cbd6dc" stroke="'+ink+'" stroke-width="2"/>'
  for(const [n,m] of [[9900,'9,900'],[10100,'10,100']] as const){
   b+=line(20,y(n),435,y(n),blue,'5 4',1)+label(491,y(n)+5,m+' мм',blue,17)
  }
  if(step===3){
   for(const h of [top,edge])b+=line(44,h,433,h,a.inZone?green:bad,'5 3')
  }
  pts.forEach(([x,h],i)=>{b+=dot(x,h,i<step?orange:ink)+label(x,279,i<step?mm(i===1?v.d+v.x:v.d):'…')})
  b+=label(275,305,'Отсчёты в мм · перепад увеличен',ink,14)
 }else if(k==='datums'){
  b+=label(275,30,'Вид сверху · опоры A под пластиной')
  const offset=offsetsFor(step)
  const mapX=(v:number)=>264+v*3,mapY=(v:number)=>152-v*3
  const left=mapX(offset.x-40),top=mapY(offset.y+25)
  b+='<rect x="'+left+'" y="'+top+'" width="240" height="150" rx="2" stroke="'+ink+'" fill="#d9e1e5"/>'
  b+=circle(mapX(offset.x+8),mapY(offset.y+4),15,ink,'white',1.5)
  for(const [i,coords] of supports.entries()){
   const c=i<step?green:'#647787'
   for(const [x,y] of coords)b+=circle(mapX(x),mapY(y),9,c,c,0)+label(mapX(x),mapY(y)+4.5,'ABC'[i],'white',13)
  }
  b+=line(452,205,520,205,blue)+line(452,205,452,130,blue)+label(524,192,'X',blue)+label(474,140,'Y',blue)
  b+='<path d="M520 205l-11 -5v10ZM452 130l-5 11h10Z" fill="'+blue+'"/>'
  b+=label(275,276,'Свободных движений осталось '+(6-stages[step].locks.length),green,19)
 }else if(k==='lmc'){
  const z=90
  const x=(u:number)=>85+(u-4700)*.31
  const left=x(v.d/2+v.x),right=x(6000)
  b+=label(275,31,'От центра к правому краю · фрагмент')
  b+='<rect x="'+left+'" y="76" width="'+(right-left)+'" height="150" fill="#b3c2cb" stroke="'+ink+'" stroke-width="2"/>'
  b+=line(x(5100),65,x(5100),237,green,'7 3',3)
  b+=label(57,z+38,'Отверстие',ink,15)+label(358,z+38,'Металл')+label(right,61,'Край')
  b+=line(left,180,right,180,ink)+label((left+right)/2,169,step===3?'Стенка '+mm(a.wall,4)+' мм':'Стенка s')
  b+=label(x(5100),264,'Граница Ⓛ · 5,100 мм',green)+label(right-11,264,'6,000 мм')
  const remaining=(a.boundary-a.envelope)/2
  if(step===3&&remaining<0){
   const right=v.x>=0
   const delta=right?v.x+v.d/2:v.x-v.d/2
   b+=label(274,301,(right?'Справа':'Слева')+' X = '+mm(delta,4)+' мм · выход на '+mm(-remaining,4)+' мм',bad,17)
  }else b+=label(274,301,'Координата X от номинального центра',ink,15)
 }else b=coordinatePlot(k,v,step)
 return '<svg viewBox="0 0 550 320" role="img" aria-label="Расчётная схема. Точные отсчёты приведены рядом.">'+b+'</svg>'
}
