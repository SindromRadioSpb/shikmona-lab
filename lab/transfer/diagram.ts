import {ui,lessons,type OriginalLessonId} from './model'
import {lessonText} from '../language'
const point=(x:number,y:number)=>'<circle class="tr-di-point" cx="'+x+'" cy="'+y+'" r="4"/>'
const annotate=(x:number,y:number,s:string)=>'<text x="'+x+'" y="'+y+'" class="tr-di-label" text-anchor="middle">'+s+'</text>'
const dash=(d:string)=>'<path d="'+d+'" class="tr-di-dash"/>'
const path=(d:string,kind='tr-di-shape')=>'<path d="'+d+'" class="'+kind+'"/>'
const arrow=(x1:number,y1:number,x2:number,y2:number)=>'<path class="tr-di-contact" d="M'+x1+' '+y1+'L'+x2+' '+y2+'" marker-end="url(#tr-arrow)"/>'
const ellipse=(x:number,y:number,rx:number,ry:number)=>'<ellipse class="tr-di-shape" cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'"/>'
const axes=(x:number,y:number)=>dash('M'+(x-80)+' '+y+'H'+(x+80)+'M'+x+' '+(y-63)+'V'+(y+63))
// Drawings indicate controlled features, not measured outcomes.
export function diagram(id:OriginalLessonId){
 const kind=lessons[id].diagram
 let shape=''
 switch(kind){
  case 'plate':
   shape=path('M60 95L175 95L260 72L145 72Z')+path('M60 95V126L175 126V95M175 126L260 103V72')+
   dash('M46 138H272')+annotate(277,134,'A')+[74,116,158].map(x=>arrow(x,38,x,92)+point(x,95)).join('');break
  case 'fixture':
   shape=path('M90 55L220 55L265 84L135 84Z')+path('M90 55V117L135 146V84M135 146H265V84')+
   [107,142,233].map(x=>path('M'+(x-8)+' 149H'+(x+8)+'L'+x+' 136Z','tr-di-support')).join('')+
   [160,232].map(x=>arrow(x,20,x,54)).join('')+arrow(45,102,85,102)+annotate(188,170,'A')+annotate(205,29,'B')+annotate(50,92,'C');break
  case 'line':
   shape=path('M52 101L267 101V121H52Z')+path('M52 101L260 101','tr-di-dash')+
    [58,160,260].map(x=>arrow(x,45,x,96)+point(x,101)).join('')+dash('M49 133H270')+annotate(160,155,'x');break
  case 'grid':
   shape=path('M55 67L206 40L266 105L115 132Z')+path('M55 67V90L115 155V132M115 155L266 128V105')+
   dash('M105 58L165 123M155 49L215 114M75 89L226 62M95 111L246 84')+
   [[55,67],[206,40],[266,105],[115,132],[160,86]].map(([x,y])=>point(x,y)).join('')+arrow(160,22,160,80);break
  case 'angle':
   shape=path('M93 32H121V129H261V152H93Z')+dash('M78 154H277')+annotate(278,145,'A')+
   [51,81,111].map(y=>arrow(59,y,89,y)+point(93,y)).join('')+path('M128 125V112H140','tr-di-measure')+annotate(148,108,'90°');break
  case 'bevel':
   shape=path('M63 140L257 28V140Z')+dash('M53 142H274')+annotate(280,135,'A')+
   [[95,121],[160,84],[225,46]].map(([x,y])=>arrow(x-30,y-53,x-3,y-5)+point(x,y)).join('')+
   path('M100 140Q104 125 111 113','tr-di-measure')+annotate(129,131,'30°');break
  case 'profile':
   shape=path('M70 124A94 94 0 0 1 250 124')+dash('M160 145V29M53 125H267')+
   [[94,65],[160,34],[226,65]].map(([x,y])=>arrow(x+(x-160)*.23,y-32,x,y-3)+point(x,y)).join('')+
   path('M160 125L226 65','tr-di-measure')+point(160,125)+annotate(215,100,'R');break
  case 'circle':
   shape=ellipse(160,89,70,70)+ellipse(160,89,44,44)+axes(160,89)+point(160,89)+
   [arrow(160,10,160,18),arrow(248,89,234,89),arrow(160,169,160,160),arrow(72,89,86,89)].join('')+
   annotate(243,106,'X')+annotate(175,17,'Y');break
  case 'shaft':
  case 'runout':
   shape=path('M69 65H250V113H69Z')+ellipse(69,89,17,24)+ellipse(250,89,17,24)+dash('M39 89H281')+
   path('M51 79L25 89L51 99M267 79L293 89L267 99','tr-di-support')+
   (kind==='shaft'?[93,160,227]:[160]).map(x=>arrow(x,26,x,61)+point(x,65)).join('')+annotate(291,105,'A')+path('M135 121Q160 145 185 121','tr-di-contact');break
  case 'slot':
   shape=path('M58 38H262V142H58ZM124 54H196V126H124Z')+dash('M160 28V155')+
   arrow(110,90,123,90)+arrow(210,90,197,90)+point(124,90)+point(196,90)+annotate(160,166,'A');break
  case 'position':
   shape=path('M70 35H250V145H70Z')+ellipse(115,66,20,20)+ellipse(205,66,20,20)+ellipse(115,114,20,20)+ellipse(205,114,20,20)+
   dash('M184 114H228M205 92V136')+point(205,114)+annotate(62,89,'A')+annotate(168,154,'B')+annotate(258,41,'C')+arrow(247,137,226,125);break
  case 'pin':
   shape=ellipse(160,89,75,75)+ellipse(160,89,57,57)+axes(160,89)+point(160,89)+
   path('M104 89H216','tr-di-measure')+arrow(160,89,213,89)+annotate(192,78,'Ø');break
  case 'wall':
   shape=path('M56 29H256V151H56Z')+ellipse(179,90,54,54)+axes(179,90)+point(179,90)+
   path('M235 90H255','tr-di-contact')+annotate(246,82,'s')+dash('M255 23V157')+annotate(269,30,'X');break
 }
 const box=document.createElementNS('http://www.w3.org/2000/svg','svg')
 box.setAttribute('viewBox','0 0 320 180')
 box.setAttribute('role','img')
 box.setAttribute('aria-label',lessonText(ui.diagram))
 box.setAttribute('class','tr-diagram')
 box.innerHTML='<defs><marker id="tr-arrow" markerWidth="7" markerHeight="7" refX="5" refY="3" orient="auto" markerUnits="strokeWidth"><path d="M0 0L6 3L0 6Z" fill="currentColor"/></marker></defs>'+shape
 return box
}
