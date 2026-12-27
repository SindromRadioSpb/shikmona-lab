import type {Task} from './model'
const ink='#253e4a',blue='#2b6894',accent='#017867'
const p=(d:string,color=ink,fill='none',w=1.8)=>'<path d="'+d+'" stroke="'+color+'" fill="'+fill+'" stroke-width="'+w+'"/>'
const text=(x:number,y:number,s:string,col=ink,n=17)=>'<text x="'+x+'" y="'+y+'" fill="'+col+'" text-anchor="middle" font-size="'+n+'">'+s+'</text>'
const rect=(x:number,y:number,w:number,h:number,fill='white',col=ink)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" stroke="'+col+'" stroke-width="2" fill="'+fill+'"/>'
const circle=(x:number,y:number,r:number,fill='#fff')=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+ink+'" stroke-width="2"/>'
const center=(d:string)=>'<path stroke="'+blue+'" fill="none" stroke-width="1.5" stroke-dasharray="15 4 3 4" d="'+d+'"/>'
const datum=(lbl:string,x:number,y:number,angle:number)=>{
 const offset=angle===90&&y===180?29:angle===90&&y===255?31:angle===90&&y===246?36:42,ai=angle*Math.PI/180
 const X=x+Math.cos(ai)*offset,Y=y+Math.sin(ai)*offset
 return '<g transform="translate('+x+' '+y+') rotate('+angle+')">'+p('M0 -7 L12 0 L0 7 Z',ink,ink)+p('M12 0H'+(offset-14))+'</g>'+rect(X-14,Y-14,28,28)+text(X,Y+6,lbl)
}
const note=(x:number,y:number,n:string)=>rect(x-20,y-13,40,26)+text(x,y+6,n)
const hdim=(x0:number,x1:number,y:number)=>{
 const d=Math.min(9,(x1-x0)/5)
 return p('M'+x0+' '+y+'H'+x1)+p('M'+x0+' '+y+'l'+d+' -3v6Z M'+x1+' '+y+'l-'+d+' -3v6Z',ink,ink,1)
}
const vdim=(y0:number,y1:number,x:number)=>'<g transform="translate('+x+' 0) rotate(90)">'+hdim(y0,y1,0)+'</g>'
const axisCaption=(heading:string,desc:string)=>text(273,29,heading,accent,20)+text(274,318,desc,ink,15)
export function sketch(k:Task){
 let b=''
 if(k==='intro'){
  b=axisCaption('Размер и форма','Наклонный параллелограмм обозначает плоскостность.')
  b+=rect(70,150,336,70,'#e1eaee')+p('M406 150H469 M406 220H469')+vdim(150,220,447)
  b+='<g transform="translate(439 185) rotate(-90)">'+text(0,0,'10 ±0,1',ink,15)+'</g>'
  b+=rect(135,55,118,37)+p('M174 55V92 M145 80h17l5 -13h-17Z')+text(213,80,'0,050')
  b+=p('M253 73H292V150')+p('M292 150l-4 -13h8Z',ink,ink,1)+p('M71 150H405',accent,'none',3)
  b+=text(222,194,'Вид сбоку')
 }else if(k==='datums'){
  b=axisCaption('Три базовые плоскости','A — низ детали, B — передняя грань, C — левый торец.')
  b+=rect(124,56,241,124,'#e1eaee')+circle(268,106,15)+center('M268 78V134 M240 106H296')
  b+=datum('C',124,100,180)+datum('B',196,180,90)
  b+=rect(124,224,241,22,'#e1eaee')+datum('A',305,246,90)
  b+=text(445,127,'Вид сверху')+text(450,240,'Вид спереди')
 }else if(k==='concentricity'){
  b=axisCaption('Центр наружной окружности задаёт A','Обе окружности показаны в одной плоскости.')
  b+=circle(218,154,92,'#e1eaee')+circle(218,154,46)+center('M218 43V265 M103 154H335')
  b+=p('M126 154V280 M310 154V280')+hdim(126,310,267)+text(218,261,'⌀20')+datum('A',310,267,0)
  b+=p('M250 121L318 72H493')+p('M250 121l6 -11l6 7Z',ink,ink,1)
  b+=text(399,65,'Отверстие ⌀10')+text(416,151,'Номинальные')+text(416,173,'центры совпадают')
 }else if(k==='shaftMMC'){
  b=axisCaption('Палец и опорный фланец','A — опорный торец. B — ось наружной поверхности фланца.')
  b+=p('M96 196H186V88H354V196H444V236H96Z',ink,'#e3ecef')
  b+=center('M270 45V245')+p('M186 88V48 M354 88V48')+hdim(186,354,72)
  b+=rect(189,45,162,23,'white','white')+text(270,62,'⌀9,900…10,000',ink,16)
  b+=p('M96 236V278 M444 236V278')+hdim(96,444,265)+rect(220,250,98,27,'white','white')+text(270,270,'⌀20')+datum('B',444,265,0)
  b+=p('M53 236H96')+datum('A',63,236,90)+text(269,150,'Палец')+text(363,222,'Фланец')
 }else{
  b=axisCaption('Отверстие у края · вид сверху','A — нижняя грань. От номинального центра до края 6 мм.')
  b+=rect(126,63,216,192,'#e1eaee')+circle(270,159,60.6)
  b+=center('M270 48V271 M175 159H410')
  b+=datum('B',196,255,90)+datum('C',126,159,180)
  b+=p('M126 63V42 M270 63V42')+hdim(126,270,49)+note(198,49,'12')
  b+=p('M342 255H403')+vdim(159,255,390)+note(390,207,'8')
  b+=p('M313 116L361 76H528')+p('M313 116l7 -12l4 6Z',ink,ink,1)+text(441,67,'⌀10,000…10,100',ink,16)
 }
 return '<svg viewBox="0 0 550 325" role="img" aria-label="Учебный эскиз условия, без масштаба">'+b+'</svg>'
}
