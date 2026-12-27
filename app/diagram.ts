import {axis,segments,fmt,plate,g,points} from './model'
const line=(x:number,y:number,u:number,v:number,style='')=>'<path d="M'+x+' '+y+'L'+u+' '+v+'" '+style+'/>'
const txt=(x:number,y:number,t:string,style='')=>'<text x="'+x+'" y="'+y+'" '+style+'>'+t+'</text>'
const circle=(x:number,y:number,r:number,style='')=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" '+style+'/>'
const dash='stroke-dasharray="6 3 1 3"'
const blue='#1559ca',orange='#ea6509',green='#008466'
function svg(w:number,h:number,body:string){
 return '<svg viewBox="0 0 '+w+' '+h+'" stroke="#213953" fill="none">'+body+'</svg>'
}
export function drawing(id:number,base:number,mmr=false,interactive=false){
 const target=(name:string)=>interactive?' tabindex="0" role="button" aria-label="'+name+'"':''
 const dimension=(v:number,axis:string)=>'<g data-dimension="'+v+'" data-axis="'+axis+'"'+target('Размер '+v+' по '+axis)+'>'
 let body='<rect x="117" y="80" width="300" height="300"/><rect x="477" y="80" width="48" height="300"/>'
 points.forEach(([x,y],i)=>{
 const X=117+6*x,Y=380-6*y
 body+='<g data-id="'+i+'" class="bore"'+target('Отверстие H'+(i+1))+'>'+circle(X,Y,3*g.diameter,i===id?'fill="#daeaff" stroke="#1559ca" stroke-width="2.5"':'fill="white"')+line(X-41,Y,X+41,Y,dash)+line(X,Y-41,X,Y+41,dash)+txt(X+(i===2?-29:23),Y-32,'H'+(i+1))+'</g>'
 if(i%2)body+=line(470,Y,535,Y,dash)+line(477,Y-30,525,Y-30,dash)+line(477,Y+30,525,Y+30,dash)
 })
 for(const [i,x,y] of [[0,77,98],[1,405,411],[2,565,220]]){
 const triangle=['M117 91v14l-12 -7Z','M398 380h14l-7 12Z','M525 213v14l12 -7Z'][i]
 body+='<path class="base-tip" fill="#213953" d="'+triangle+'"/>'+line(x,y,[105,405,537][i],[98,392,220][i])+'<rect x="'+(x-12)+'" y="'+(y-12)+'" width="24" height="24" fill="'+(base===i?'#ffce57':'white')+'"/>'+txt(x,y+5,g.datums[i])
 }
 function dim(a:number,b:number,y:number,v:number){
 return dimension(v,"X")+line(a,y,b,y)+line(a,375,a,y+6)+line(b,375,b,y+6)+'<path fill="#213953" d="M'+a+' '+y+'l8 -3v6z M'+b+' '+y+'l-8 -3v6z"/><rect x="'+((a+b)/2-14)+'" y="'+(y-10)+'" width="28" height="20" fill="white"/>'+txt((a+b)/2,y+5,String(v))+'</g>'
 }
 body+=dim(177,357,410,g.pitch)+dim(117,357,442,g.far)

 for(const [x,y,d] of [[78,320,g.pitch],[42,380,g.far]]){
 body+=dimension(d,"Y")+line(x,140,x,y)+line(x-6,140,166,140)+line(x-6,y,y===320?166:117,y)+'<path fill="#213953" d="M'+x+' 140l-3 8h6z M'+x+' '+y+'l-3 -8h6z"/><rect x="'+(x-14)+'" y="'+((140+y)/2-10)+'" width="28" height="20" fill="white"/>'+txt(x,(140+y)/2+5,String(d))+'</g>'
 }
 return svg(600,470,body+'<path fill="#213953" d="M193 115l3 -11 5 3Z"/>'+line(193,115,240,38)+line(240,38,414,38)+txt(325,30,'4 × Ø'+g.diameter+' ± '+fmt(g.sizeTolerance,1))+'<g class="tolerance" stroke-width="1.3"><path d="M247 38v27h166V38M277 38v27M341 38v27M365 38v27M389 38v27"/>'+
 circle(262,51.5,7)+line(251,51.5,273,51.5)+line(262,41,262,62)+
 txt(mmr?302:309,57,'Ø'+fmt(g.T,1))+(mmr?circle(330,51,8)+txt(330,56,'M'):'')+g.datums.map((name,i)=>txt(353+24*i,57,name)).join('')+'</g>')
}
export function plot(a:number[],s:number,zoom:number){
 const {dx,dy,cut}=axis(a,s)
 const k=Math.min(82/(5000/zoom),84/Math.max(...a.map(Math.abs),g.T*500))
 const r=g.T*500*k,x=180+k*dx,y=106-k*dy
 let b=''
 for(let i=-4;i<=4;i++)b+=line(180+20*i,14,180+20*i,198,'stroke="#e5ebf2"')+line(88,106+20*i,272,106+20*i,'stroke="#e5ebf2"')
 b+='<rect x="'+(180-r)+'" y="'+(106-r)+'" width="'+(2*r)+'" height="'+(2*r)+'" stroke="#97a9bd" stroke-dasharray="4 4"/>'
 b+=circle(180,106,r,'fill="#00b57a13" stroke="'+green+'" stroke-width="1.8"')
 b+=line(66,106,294,106,dash)+line(180,6,180,206,dash)+txt(309,111,'X')+txt(165,14,'Y')
 b+=line(180,106,x,106,'stroke="#df7631" stroke-width="2"')+line(x,106,x,y,'stroke="#df7631" stroke-width="2"')+line(180,106,x,y,'stroke="'+blue+'" stroke-width="2"')
 // Clip the entire stroke, not just its centreline, to the outside of the circle.
 const R=r+.9
 b+='<defs><clipPath id="beyondZone"><path clip-rule="evenodd" d="M0 0H360V212H0Z M'+(180-R)+' 106a'+R+' '+R+' 0 1 0 '+(2*R)+' 0a'+R+' '+R+' 0 1 0 '+(-2*R)+' 0Z"/></clipPath></defs>'
 const outside='clip-path="url(#beyondZone)" stroke="#bd203e"'
 if(a.length===4){
 const [p,q,u,v]=a
 const at=(t:number)=>[180+k*(p+(u-p)*t),106-k*(q+(v-q)*t)]
 for(const part of segments(a)){
 const [x1,y1]=at(part.start),[x2,y2]=at(part.end)
 b+=line(x1,y1,x2,y2,(part.outside?outside:'stroke="#506780"')+' stroke-width="2.5" stroke-dasharray="5 3"')
 }
 for(const t of [0,1]){
 const [X,Y]=at(t)
 const fail=axis(a,t*plate.depth).cut.state===2
 const lx=X<180?37:323,ly=t?152:54
 b+=line(X,Y,lx+(X<180?29:-29),ly-4,'stroke="#536e85"')+txt(lx,ly,t?'Выход':'Вход')+circle(X,Y,4,'stroke="#236457" stroke-width="2" fill="white"')
 if(fail)b+=circle(X,Y,4,outside+' stroke-width="2"')
 }
 }
 b+=circle(180,106,4,'fill="'+blue+'" stroke="white"')+circle(x,y,5,'fill="'+orange+'" stroke="white"')
 if(cut.state===2)b+=circle(x,y,9,outside+' stroke-width="2"')
 return svg(360,212,b+txt(45,201,'Ø'+fmt(g.T,3))+(k<82/(5000/zoom)?txt(315,201,'авто'):''))
}
// Split at the two projected edges. The joint radial test belongs to the depth scale.
function projectedAxis(i:number,c:number,r:number,x0:number,x1:number){
 const left=c-r,right=c+r,dx=x1-x0
 const breaks=dx===0?[]:[(left-x0)/dx,(right-x0)/dx].filter(t=>t>0&&t<1).sort((a,b)=>a-b)
 const ends=[0,...breaks,1]
 const x=(t:number)=>x0+dx*t
 const y=(t:number)=>36+235*t
 // Prevent the width of a diagonal dash from bleeding through the strip edge.
 const clip='projectionExterior'+i
 let markup='<defs><clipPath id="'+clip+'"><rect x="0" y="0" width="'+left+'" height="310"/><rect x="'+right+'" y="0" width="'+(660-right)+'" height="310"/></clipPath></defs>'
 for(let j=1;j<ends.length;j++){
  const start=ends[j-1],end=ends[j],middle=x((start+end)/2)
  const outside=middle<left||middle>right
  const style=outside?'class="projection excess" stroke="#bd203e" stroke-dasharray="7 4" clip-path="url(#'+clip+')"':'class="projection" stroke="#465f79"'
  markup+=line(x(start),y(start),x(end),y(end),style+' stroke-width="4"')
 }
 return markup
}
export function profile(a:number[],s:number){
 const scale=116/Math.max(g.T*500,...a.map(Math.abs))
 const r=g.T*500*scale,M=axis(a,s)
 const at=(t:number)=>36+235*t
 const sy=at(s/plate.depth)
 let b='<defs><pattern id="breach" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="#ffe2df"/><rect width="3" height="7" fill="#b6223a"/></pattern></defs>'
 // The two rectangles are independent coordinate projections. Only the middle
 // scale evaluates the joint X/Y condition along the bore.
 for(const [i,c] of [[0,144],[1,516]]){
 const u=a[i],v=a[i+2]??u
 b+=txt(c,21,i?'Проекция Y':'Проекция X')
 b+='<rect x="'+(c-r)+'" y="36" width="'+2*r+'" height="235" stroke="'+green+'" fill="#00aa8a15"/>'
 b+=line(c,30,c,278,dash+' stroke="'+blue+'" stroke-width="2"')
 b+=projectedAxis(i,c,r,c+u*scale,c+v*scale)
 b+=line(c-126,sy,c+126,sy,'stroke="#475d76" stroke-dasharray="4 4"')
 b+=circle(c+scale*(i?M.dy:M.dx),sy,6,'fill="'+orange+'" stroke="white" stroke-width="1.5"')
 }
 b+=txt(330,21,'По X и Y')
 for(const part of segments(a)){
 const y=at(part.start),h=at(part.end)-y
 b+='<rect class="'+(part.outside?'outside':'inside')+'" x="312" y="'+y+'" width="16" height="'+h+'" fill="'+(part.outside?'url(#breach)':'#008466')+'" stroke="none"/>'
 if(part.start>0)b+=line(310,y,335,y,'stroke="#213953" stroke-width="1.4"')
 }
 b+=line(301,sy,336,sy,'stroke="#1b354c" stroke-width="2"')+circle(320,sy,5,'fill="'+orange+'" stroke="white"')
 b+=txt(354,46,'0 мм')+txt(354,271,plate.depth+' мм')
 return svg(660,310,b+txt(330,300,'Глубина '+fmt(s)+' мм · смещения увеличены'))
}
