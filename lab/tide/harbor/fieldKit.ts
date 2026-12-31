import * as T from 'three'
import type {equipment} from './fieldShade'
import type {Surface} from './navigation'
import {gardenRandom} from './gardenSprigs'

const blue=0x2c5166,cream=0xe4d7b3,alloy=0x909597,grip=0x242728,amber=0xe27625
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)

/** A hard survey case and lightweight folding table with a field journal,
 * a mug and a half-opened padded bag. The local +X side faces the water. */
export function fieldKit({box,rod,part}:ReturnType<typeof equipment>,floor:Surface){
 const random=gardenRandom(3654)
 const base=(x:number,z:number,w:number,d:number)=>Math.max(...[-1,1].flatMap(a=>[-1,1].map(b=>floor(x+a*w,z+b*d))))
 const x=-.34,z=.39,h=base(x,z,.273,.398)+.704
 // X frames cross at the rivets. Each foot follows the real ground sample.
 for(const side of [-1,1]){
  const at=z+side*.375
  for(const sign of [-1,1]){
   const tx=x+sign*.261,tz=at+sign*.012
   const a=v(tx,floor(tx,tz)-.016,tz),b=v(x-sign*.261,h-.03,tz)
   rod(alloy,a,b,.012,.76);rod(grip,a,a.clone().lerp(b,.076),.014)
  }
  rod(grip,v(x,h*.5,at-.04),v(x,h*.5,at+.04),.018,.5)
  box(0x253335,x,h-.04,at,.614,.048,.037,.006)
 }
 for(const dx of [-.255,.255]){
  rod(alloy,v(x+dx,h-.033,z-.412),v(x+dx,h-.033,z+.412),.014,.78)
 }
 for(let i=0;i<13;i++)box(i%3?0xb8b5ab:0xc2bfb6,x,h-.012,z+(i-6)*.068,.631,.025,.064,.004,.41,.51)
 // Open book with a narrow spine and two facing pages on the slatted top.
 box(blue,x,h+.012,z-.031,.271,.021,.393,.009)
 for(const sign of [-1,1]){
  box(cream,x,h+.027,z-.031+sign*.088,.251,.012,.173,.003)
  for(let i=1;i<12;i++){
   const width=.073+random()*.059
   box(i===1?blue:0x938d79,x+.111-i*.018,h+.034,z-.031+sign*.088,.0016,.0006,width)
  }
 }
 rod(0xe29727,v(x+.171,h+.006,z-.21),v(x+.134,h+.006,z-.04),.005)
 function flask(x:number,y:number,z:number){
  rod(0x38565d,v(x,y,z),v(x,y+.22,z),.047,.44)
  rod(0x8a9e9d,v(x,y+.22,z),v(x,y+.252,z),.047,.71,.031)
  rod(grip,v(x,y+.252,z),v(x,y+.294,z),.032,.14)
  rod(alloy,v(x,y+.268,z),v(x,y+.274,z),.033,.55)
  rod(grip,v(x,y+.001,z),v(x,y+.012,z),.048)
 }
 flask(x+.164,h+.001,z+.342)
 rod(0xe8e4db,v(x+.071,h,z+.28),v(x+.071,h+.084,z+.28),.045,.36,.049)
 rod(0x3e3023,v(x+.071,h+.084,z+.28),v(x+.071,h+.085,z+.28),.044)
 part(new T.TorusGeometry(.028,.006,7,18).translate(x+.125,h+.046,z+.28),cream)
 // A small field instrument on a hard shell case.
 const bx=.026,bz=-.655,by=base(bx,bz,.257,.337)-.026
 box(grip,bx,by+.124,bz,.475,.248,.655,.04)
 box(0x484b48,bx,by+.249,bz,.507,.047,.683,.016)
 box(0x302e28,bx,by+.302,bz,.488,.082,.663,.021)
 for(const k of [-1,1]){
  box(0xb15c1f,bx+.263,by+.232,bz+.204*k,.035,.102,.082,.012)
  box(amber,bx+.284,by+.237,bz+.204*k,.009,.077,.066,.004)
  for(const xx of [-.14,-.088,.088,.14])box(0x3c3e38,bx+xx,by+.148,bz+k*.329,.023,.161,.026,.007)
  box(0x424544,bx+.274,by+.184,bz+k*.085,.069,.024,.023,.005)
 }
 rod(grip,v(bx+.304,by+.184,bz-.1),v(bx+.304,by+.184,bz+.1),.022)
 for(const k of [-.26,-.212,.212,.26])box(0x3a3c36,bx,by+.346,bz+k,.422,.019,.014,.004)
 const unit=by+.352
 box(0xa3aeab,bx+.021,unit+.041,bz,.231,.09,.329,.023)
 box(0xe0b34d,bx,unit+.086,bz,.18,.023,.279,.009)
 box(0x28414a,bx-.018,unit+.101,bz-.041,.106,.009,.136,.003,.22,.39)
 for(const t of [-1,0,1])rod(t?0x6d6857:grip,v(bx+t*.047,unit+.096,bz+.071),v(bx+t*.047,unit+.111,bz+.071),.013)
 const cable=[]
 for(let i=0;i<=74;i++){
  const a=i*Math.PI/12
  cable.push(v(bx-.16+.056*Math.sin(a),unit+.015+.0004*i,bz+.104*Math.cos(a)))
 }
 part(new T.TubeGeometry(new T.CatmullRomCurve3(cable),72,.006,5,false),0x171f1f)
 // A compressed backpack, stitched webbing and visible outer pocket.
 const dx=-.13,dz=1.065,dy=base(dx,dz,.124,.183)-.042
 box(0x1e3437,dx,dy+.086,dz,.28,.166,.41,.064)
 box(0x44757a,dx,dy+.303,dz,.259,.446,.37,.095)
 box(0x2a5158,dx+.121,dy+.207,dz,.144,.265,.328,.061)
 box(0x162930,dx+.123,dy+.297,dz,.137,.025,.335,.012)
 for(const sign of [-1,1]){
  const band=new T.CatmullRomCurve3([v(dx-.076,dy+.045,dz+.13*sign),v(dx-.235,dy+.294,dz+.149*sign),v(dx-.103,dy+.482,dz+.086*sign),v(dx+.063,dy+.523,dz+.092*sign),v(dx+.137,dy+.32,dz+.106*sign)])
  part(new T.TubeGeometry(band,21,.017,6,false),grip)
  box(grip,dx+.196,dy+.184,dz+.103*sign,.015,.179,.029,.006)
  box(0xcf7734,dx+.206,dy+.239,dz+.103*sign,.023,.042,.034,.005)
 }
 // Low woven mat shaped to the sand, including the curled windward hem.
 const mat=new T.PlaneGeometry(1.327,2.38,46,68)
 const p=mat.getAttribute('position')
 for(let i=0;i<p.count;i++){
  const u=p.getX(i),b=p.getY(i),x=u-.217+.034*Math.sin(b*3.8),z=b
  const curl=.058*T.MathUtils.smoothstep(u,.578,.664)*(.61+.37*Math.sin(b*12))
  p.setXYZ(i,x,floor(x,z)+.008+curl+.005*Math.sin(42*x+3*z)*Math.sin(16*z),z)
 }
 mat.computeVertexNormals()
 const cloth=new T.MeshStandardMaterial({color:0xeee4ca,roughness:.94,side:T.DoubleSide})
 cloth.onBeforeCompile=s=>{
  s.vertexShader='varying vec2 fieldUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfieldUV=uv;')
  s.fragmentShader='varying vec2 fieldUV;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 d=min(fieldUV,1.-fieldUV);
   float crossThread=sin(fieldUV.x*440.)*sin(fieldUV.y*912.);
   float blue=step(.62,fract(13.*fieldUV.y));
   float edge=step(min(d.x,d.y),.024);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.043,.18,.207),max(edge,blue));
   diffuseColor.rgb*=.85+.085*crossThread;
   diffuseColor.rgb*=1.-.28*exp(-11.*length((fieldUV-vec2(.67,.236))*vec2(1.,.66)));`)
 }
 const towel=new T.Mesh(mat,cloth)
 towel.name='Field camp / woven ground cloth'
 towel.receiveShadow=true
 return towel
}
