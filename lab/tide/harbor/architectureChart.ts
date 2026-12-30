import * as T from 'three'
import profile from './landscapeShoreline.json'

export function coastEtching(){
 const canvas=document.createElement('canvas');canvas.width=768;canvas.height=384
 const c=canvas.getContext('2d')!
 c.fillStyle='#ddd0b1';c.fillRect(0,0,768,384)
 // Decorative contours are offsets of the existing coastline only.
 // No labels, depth numbers or implied hydrographic survey.
 const mid=profile.slice(0,240)
 const colors=['#90b7ba','#75a1ac','#537e8e','#436b80','#2a526b','#1f465b']
 for(let j=0;j<6;j++){
  c.beginPath();c.moveTo(0,384)
  for(let i=0;i<mid.length;i++){
   const x=i*768/(mid.length-1),y=127-3*(mid[i]-25)+j*26+j*6*Math.sin(i*.043+j*.13)
   c.lineTo(x,y)
  }
  c.lineTo(768,384);c.closePath()
  c.fillStyle=colors[j];c.fill()
  c.strokeStyle='#e9e1ca';c.lineWidth=1.5;c.stroke()
 }
 c.strokeStyle='rgba(239,243,232,.29)'
 for(let k=0;k<12;k++){
  c.beginPath();c.moveTo(32+64*k,0);c.lineTo(32+64*k,384);c.stroke()
  if(k<6){c.beginPath();c.moveTo(0,32+64*k);c.lineTo(768,32+64*k);c.stroke()}
 }
 c.strokeStyle='#625949';c.lineWidth=2
 c.beginPath();c.arc(658,72,33,0,Math.PI*2);c.stroke()
 for(let i=0;i<4;i++){
  c.save();c.translate(658,72);c.rotate(i*Math.PI/2)
  c.beginPath();c.moveTo(0,-42);c.lineTo(-6,0);c.lineTo(0,5);c.closePath();c.fillStyle='#524838';c.fill()
  c.restore()
 }
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return map
}
