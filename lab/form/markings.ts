import * as T from 'three'

type Art=(g:CanvasRenderingContext2D)=>void
export function print(w:number,h:number,draw:Art){
 const c=document.createElement('canvas');c.width=w;c.height=h
 draw(c.getContext('2d')!)
 const map=new T.CanvasTexture(c)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return map
}
const gray='#d3d2cb',ink='#171a1f',accent='#e6661b'
function rect(g:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,r:number,color:string){
 g.fillStyle=color
 g.beginPath();g.roundRect(x,y,w,h,r);g.fill()
}

// The console describes the setup. No synthetic readings or simulated
// measurement result: the lesson supplies the actual values above the view.
export function consolePanel(){
 return print(1020,1200,g=>{
  rect(g,0,0,1020,1200,0,'#26272c')
  g.textBaseline='middle'
  g.font='700 37px Arial';g.fillStyle=accent;g.fillText('FORM',55,57)
  g.font='bold 21px Arial';g.fillStyle=gray
  g.fillText('ROUNDNESS    /    CYLINDRICITY',208,57)
  g.font='21px Consolas';g.fillText('Ø 150  mm',838,57)
  rect(g,90,101,840,465,18,'#47474c')
  rect(g,94,104,832,454,14,'#0e1014')
  const bg=g.createLinearGradient(0,120,70,524)
  bg.addColorStop(0,'#4d7777');bg.addColorStop(.29,'#98bbab');bg.addColorStop(1,'#c3c5a9')
  g.fillStyle=bg;g.fillRect(127,132,766,394)
  g.fillStyle='#263f43';g.font='bold 28px Consolas'
  g.fillText('PROFILE    R / θ',157,177)
  g.font='24px Consolas';g.fillText('µm',823,176)
  g.fillRect(146,204,722,2)
  g.strokeStyle='#6e938b';g.lineWidth=1.6
  for(let i=0;i<3;i++){
   g.beginPath();g.arc(295,352,30+36*i,0,Math.PI*2);g.stroke()
  }
  g.fillRect(169,351,252,2);g.fillRect(294,226,2,252)
  for(let i=0;i<=12;i++)g.fillRect(472+31*i,244,1,207)
  for(let i=0;i<=6;i++)g.fillRect(472,244+34*i,373,1)
  g.fillRect(472,344,373,3)
  g.fillText('0°',463,481);g.fillText('180°',639,481);g.fillText('360°',792,481)
  for(let i=133;i<526;i+=4)rect(g,127,i,766,1,0,'#112e361b')
  const key=(name:string,x:number,y:number,w=82,h=76,color='#c2c3c0')=>{
   rect(g,x-4,y-3,w+8,h+12,10,'#0e0f12')
   rect(g,x,y,w,h,8,color)
   rect(g,x+4,y+3,w-8,3,2,'#ffffffa1')
   g.fillStyle=ink;g.textAlign='center';g.font='bold 24px Arial'
   g.fillText(name,x+w/2,y+h/2+2,w-9)
  }
  for(const [i,v] of ['F1','F2','F3','F4','F5','F6','F7','F8','F9'].entries())key(v,62+i*102,598)
  for(const [j,row] of [['R','Z','7','8','9'],['θ','Ø','4','5','6'],['−','+','1','2','3'],['C','±','0','.','↵']].entries()){
   for(const [i,v] of row.entries())key(v,57+i*98,744+j*102,79,73,i<2?'#9da8a9':'#cbcac4')
  }
  key('ESC',847,743,113);key('↑',847,846,113);key('↓',847,948,113)
  key('SET',847,1050,113,76,'#6dabae')
  g.fillStyle=gray;g.font='bold 18px Arial';g.fillText('−                 +',690,751)
  rect(g,0,1177,1020,23,0,accent)
 })
}

export function carriagePlate(){
 return print(920,224,g=>{
  rect(g,0,0,920,224,0,'#d9d6cd')
  g.fillStyle=accent;g.font='bold 95px Arial';g.fillText('FORM',40,140)
  g.fillStyle=ink;g.font='bold 64px Arial'
  g.fillText('Z',445,84);g.fillText('X',445,184)
  g.font='bold 44px Arial'
  g.fillText('UP    ↶  ↷    DOWN',553,77)
  g.fillText('IN     ↶  ↷    OUT',553,175)
  g.fillRect(424,103,449,4)
  rect(g,0,210,920,14,0,accent)
 })
}

export function settingLabel(){
 return print(416,192,g=>{
  rect(g,0,0,416,192,0,'#adb6ba')
  g.fillStyle='#141b22'
  for(let i=-8;i<=8;i++)g.fillRect(205+i*21,21,5,i%4===0?73:45)
  g.fillStyle='#047482'
  g.beginPath();g.moveTo(207,89);g.lineTo(235,136);g.lineTo(179,136);g.fill()
  g.fillRect(179,134,56,49)
  g.fillStyle='#162127';g.font='bold 54px Arial'
  g.fillText('−',34,154);g.fillText('+',344,154)
 })
}

export function stopLabel(){
 return print(256,256,g=>{
  g.fillStyle='#f8f7f3'
  g.beginPath();g.arc(128,128,127,0,Math.PI*2);g.fill()
  // Hand above the edge of the rotating disk.
  for(let i=0;i<4;i++)rect(g,91+i*18,51+Math.abs(i-1)*8,16,71,7,ink)
  rect(g,91,101,70,56,9,ink);rect(g,108,145,44,19,3,ink)
  g.save();g.translate(65,92);g.rotate(-.61);rect(g,0,0,18,65,8,ink);g.restore()
  rect(g,55,173,146,10,0,ink)
  g.lineWidth=18;g.strokeStyle='#b4241d'
  g.beginPath();g.arc(128,128,110,0,Math.PI*2);g.stroke()
  g.beginPath();g.moveTo(50,50);g.lineTo(206,206);g.stroke()
 })
}

export function degreeNumbers(){
 return print(1536,1536,g=>{
  g.translate(768,768);g.fillStyle='#21211f'
  g.font='41px Arial';g.textAlign='center';g.textBaseline='middle'
  // Positive rotation brings the mark at +Z to the probe on +X.
  for(let i=0;i<360;i+=30){
   g.save();g.rotate((i-90)*Math.PI/180)
   g.fillText(String(i)+'°',0,625);g.restore()
  }
 })
}

export function barrelDial(){
 return print(1536,160,g=>{
  g.fillStyle=gray;g.font='34px Arial';g.textAlign='center'
  for(let i=0;i<60;i++){
   const x=i*25.6
   g.fillRect(x,120,3,i%5===0?40:22)
   if(i%5===0)g.fillText(String(i*6)+'°',x,92)
  }
 })
}

export function profilerFace(){
 return print(912,438,g=>{
  rect(g,0,0,912,438,0,'#2a2b2f')
  g.fillStyle=gray;g.font='bold 41px Arial';g.fillText('PROFILE',45,61)
  g.font='28px Consolas';g.fillText('X   100 mm',693,58)
  rect(g,34,87,842,203,11,'#525255')
  rect(g,36,89,838,196,9,'#0f1112')
  const lcd=g.createLinearGradient(0,109,0,258)
  lcd.addColorStop(0,'#637b74');lcd.addColorStop(.27,'#a4b8a7');lcd.addColorStop(1,'#c8d0b2')
  g.fillStyle=lcd;g.fillRect(57,108,794,155)
  g.fillStyle='#1b3431';g.font='bold 49px Consolas'
  g.fillText('H (x)',95,198)
  g.font='bold 39px Consolas';g.fillText('µm',295,198)
  g.strokeStyle='#233d3a';g.lineWidth=5
  g.beginPath();g.moveTo(424,222);g.lineTo(792,222)
  g.moveTo(424,184);g.bezierCurveTo(536,132,668,132,792,184);g.stroke()
  for(let i=0;i<155;i+=5)rect(g,57,108+i,794,1,0,'#1d372e23')
  g.textAlign='center';g.textBaseline='middle'
  for(const [i,key] of ['ON','X','Z','−','+','◀','▶','SET'].entries()){
   const x=50+i*103
   rect(g,x-3,313,89,80,10,'#171719')
   rect(g,x,314,83,69,7,i===0?accent:'#c3c3be')
   rect(g,x+4,316,75,3,2,'#ffffff8a')
   g.font='bold 33px Arial';g.fillStyle=ink;g.fillText(key,x+41,351)
  }
  rect(g,0,425,912,13,0,accent)
 })
}

export function profilePlate(){
 return print(840,162,g=>{
  rect(g,0,0,840,162,0,'#303237')
  g.fillStyle=gray;g.font='bold 47px Arial';g.fillText('LINE PROFILE',45,75)
  g.font='37px Consolas';g.fillText('100 × 20 × 30 mm',437,74)
  rect(g,45,95,752,5,0,accent)
  g.font='29px Arial';g.fillText('X    0 – 100 mm',45,140)
  g.fillText('Z    µm',702,140)
 })
}
