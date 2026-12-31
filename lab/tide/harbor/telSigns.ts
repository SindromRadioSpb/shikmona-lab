import * as T from 'three'
import {telPath} from './telPath'
import shore from './landscapeShoreline.json'

// Original, illustrative panels for the model. No photograph of a real
// sign, institutional wording or official branding is reproduced here.
import panels from './telPanels.json'
const {topics,notes}=panels

export function interpretiveMap(){
 const canvas=document.createElement('canvas')
 canvas.width=1536;canvas.height=960
 const g=canvas.getContext('2d')!
 const sea='#4f8c95',blue='#234e55',purple='#824141',rock='#c1a079',sand='#e5d3ae',white='#faf7ee'
 const lang=document.documentElement.lang,rtl=lang==='he',local=rtl?2:lang==='en'?1:0
 function line(points:number[][],colour:string,w:number,fill=false){
  g.beginPath()
  for(const [i,[x,y]] of points.entries())if(i)g.lineTo(x,y);else g.moveTo(x,y)
  g.lineWidth=w;g.strokeStyle=g.fillStyle=colour
  if(fill)g.fill()
  else g.stroke()
 }
 function oval(x:number,y:number,a:number,b:number,c:string,tilt=0){
  g.fillStyle=c;g.beginPath();g.ellipse(x,y,a,b,tilt,0,Math.PI*2);g.fill()
 }
 function rect(x:number,y:number,w:number,h:number,c:string){
  g.fillStyle=c;g.fillRect(x,y,w,h)
 }
 function text(t:string,x:number,y:number,font:string,c:string,align:CanvasTextAlign='left'){
  g.fillStyle=c;g.textAlign=align;g.font=font;g.fillText(t,x,y,680)
 }
 for(let k=0;k<4;k++){
  g.save();g.translate(k%2*768,Math.floor(k/2)*480)
  g.direction=rtl?'rtl':'ltr'
  rect(0,0,768,480,white);rect(34,34,700,3,blue)
  text('TEL SHIKMONA   /   HAIFA',35,69,'bold 19px Arial',blue)
  text('0'+(k+1),732,70,'bold 26px Arial',purple,'right')
  text(topics[k][local],rtl?732:35,130,'bold 48px Arial',blue,rtl?'right':'left')
  g.save();g.translate(35,158);g.beginPath();g.rect(0,0,698,222);g.clip()
  rect(0,0,698,222,'#e8e6d6')
  if(k===0){
   // Orientation along the path, with the building at the right.
   const pos=(x:number,z:number)=>[605+z*2.79,158-1.62*x]
   const coast=[[-5,-10],[-5,65]]
   for(let z=-207;z<=40;z++)coast.push(pos(z< -132?57.8:shore[Math.min(shore.length-1,Math.round((z+132)*2))],z))
   line([...coast,[704,-10]],sea,0,true)
   oval(248,150,122,54,sand,-.22)
   for(let i=0;i<3;i++)oval(241,149,104-i*17,41-i*6,['#d4bb93','#cdac82',rock][i],-.24)
   const path:number[][]=[]
   for(let s=0;s<=telPath.length;s+=1){
    const p=telPath.sample(s)
    path.push(pos(p.x,p.z))
   }
   line(path,white,12);line(path,purple,5)
   const top=telPath.sample(telPath.summit),[u,v]=pos(top.x,top.z)
   oval(u,v,13,13,white);oval(u,v,8.7,8.7,purple)
   rect(541,139,95,38,blue);rect(584,120,33,81,blue)
   line([[566,155],[633,155]],white,3)
   line([[572,177],[482,211],[396,221]],'#ae9979',7)
   for(let j=0;j<5;j++)line([[28,19+j*7],[43,15+j*7],[58,19+j*7],[73,15+j*7],[88,19+j*7]],white,1.5)
   text('IOLR',643,169,'bold 18px Arial',blue)
  }else if(k===1){
   for(let n=0;n<6;n++){
    const row=Array.from({length:35},(_,i)=>[21*i,202-(138-n*17)*Math.exp(-(((i-16)/12)**4))+4*Math.sin(i*.81+n*2)])
    line([...row,[710,242],[-4,242]],['#a99172','#dac297','#bea37e','#d6b281','#a88c74','#c69e78'][n],1,true)
   }
   for(let level=0;level<3;level++){
    for(let i=0;i<12-3*level;i++){
     rect(167+34*i+30*level,52-15*level,31,13,i%2?blue:'#48635d')
    }
   }
   for(let j=0;j<17;j++)oval(122+29*j,107+j%4*19,9,4,white,j%3*.48)
  }else if(k===2){
   rect(0,80,698,144,sea)
   for(let n=0;n<4;n++)line(Array.from({length:52},(_,i)=>[14*i,135+n*12+6*Math.sin(i*.51+n*.5)]),n===3?sand:white,4)
   line([[0,168],[176,158],[450,177],[700,171],[700,240],[0,240]],sand,1,true)
   for(const [x,y] of [[141,85],[341,126],[496,68]]){
    for(const end of [-1,1])line([[x+end*8,y+16],[x+end*18,y+62],[x+end*18+18,y+65]],blue,3)
    line([[x-72,y-10],[x+31,y-18],[x,y+20]],blue,0,true)
    oval(x,y,50,24,blue,-.07);oval(x+43,y-25,19,18,blue)
    oval(x-3,y+5,43,16,'#87a5a0');oval(x+49,y-29,3,3,white)
    line([[x+54,y-27],[x+93,y-18],[x+54,y-21]],blue,0,true)
   }
  }else{
   rect(0,149,698,74,sea)
   for(let i=0;i<7;i++)rect(190+i*51,115,15,58,blue)
   rect(93,51,431,75,rock);rect(138,37,419,84,sand)
   for(let j=0;j<3;j++){
    rect(138,51+25*j,419,12,blue)
    for(let i=0;i<23;i++)rect(148+i*18,51+25*j,2,12,sand)
   }
   rect(446,15,24,25,blue);oval(458,14,21,12,purple)
   for(let n=0;n<3;n++)line(Array.from({length:52},(_,i)=>[14*i,176+n*13+5*Math.sin(i*.7+n*.52)]),white,2)
  }
  g.restore()
  text(notes[k][local],rtl?732:35,436,'25px Arial',blue,rtl?'right':'left')
  rect(34,453,700,2,'#bfc1b7');g.restore()
 }
 const texture=new T.CanvasTexture(canvas)
 texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=8
 return texture
}
