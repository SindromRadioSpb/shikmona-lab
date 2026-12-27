import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {fmt,plate,points,smooth} from './model'
import {gauge,holes} from './workshop'
import type {GaugePose} from './metrology'

type Parent=T.Object3D
const halfPi=Math.PI/2
const surface=(color:number,metalness=.25,roughness=.38)=>new T.MeshStandardMaterial({color,metalness,roughness})
const enamel=surface(0xeeeef1,.29,.29),night=surface(0x15283e,.4,.33),blue=surface(0x1555a8,.38,.28)
const black=surface(0x151a24,.21,.44),inox=surface(0xb4c0d1,.88,.23),alloy=surface(0x94a3b6,.72,.36)
const brass=surface(0xc98742,.79,.3),rubber=surface(0x242934,.1,.59)
const green=new T.MeshBasicMaterial({color:0x36f5b0,toneMapped:false})
const red=new T.MeshPhysicalMaterial({color:0xd5103d,roughness:.13,metalness:.24,clearcoat:1})
const colors=[surface(0x1b67c7),surface(0x00a78b),surface(0xe28b27)]
const cylinder=new T.CylinderGeometry(1,1,1,64).rotateX(halfPi)
const hexagon=new T.CylinderGeometry(1,1,1,6).rotateX(halfPi)
const sphere=new T.SphereGeometry(1,48,28)
const plane=new T.PlaneGeometry()
const boxes=new Map<string,T.BufferGeometry>()
function group(parent:Parent,x=0,y=0,z=0){
 const g=new T.Group()
 g.position.set(x,y,z);parent.add(g)
 return g
}
function part(parent:Parent,shape:T.BufferGeometry,material:T.Material,x:number,y:number,z:number){
 const ob=new T.Mesh(shape,material)
 ob.position.set(x,y,z)
 ob.castShadow=ob.receiveShadow=true
 parent.add(ob)
 return ob
}
function box(parent:Parent,m:T.Material,x:number,y:number,z:number,w:number,d:number,h:number,r=.35){
 const key=[w,d,h,r].join()
 if(!boxes.has(key))boxes.set(key,r?new RoundedBoxGeometry(w,d,h,2,Math.min(w/2,d/2,h/2,r)):new T.BoxGeometry(w,d,h))
 return part(parent,boxes.get(key)!,m,x,y,z)
}
function shaft(parent:Parent,m:T.Material,x:number,y:number,z:number,r:number,h:number,axis:'x'|'y'|'z'='z'){
 const c=part(parent,cylinder,m,x,y,z)
 c.scale.set(r,r,h)
 if(axis==='x')c.rotation.y=halfPi
 if(axis==='y')c.rotation.x=halfPi
 return c
}
function screw(parent:Parent,x:number,y:number,z:number,r=1.2){
 shaft(parent,black,x,y,z,r,.12)
 shaft(parent,alloy,x,y,z+.07,r*.82,.15)
 part(parent,hexagon,night,x,y,z+.16).scale.set(r*.44,r*.44,.05)
}
function decal(parent:Parent,x:number,y:number,z:number,w:number,h:number,front=true){
 const surface=document.createElement('canvas')
 surface.width=512;surface.height=Math.round(512*h/w)
 const ctx=surface.getContext('2d')!
 const tex=new T.CanvasTexture(surface)
 tex.colorSpace=T.SRGBColorSpace
 tex.anisotropy=4
 const mat=new T.MeshBasicMaterial({map:tex,transparent:true,toneMapped:false,depthWrite:false})
 const label=part(parent,plane,mat,x,y,z)
 label.scale.set(w,h,1)
 label.castShadow=false
 label.renderOrder=3
 if(front)label.rotation.x=halfPi
 let last=''
 return (text:string,fg='#ffffff',bg='transparent')=>{
  if(text===last)return
  last=text
  ctx.clearRect(0,0,surface.width,surface.height)
  ctx.fillStyle=bg;ctx.fillRect(0,0,surface.width,surface.height)
  ctx.fillStyle=fg
  ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.font='bold '+Math.floor(surface.height*.71)+'px Consolas, monospace'
  ctx.fillText(text,surface.width/2,surface.height*.53,surface.width*.96)
  tex.needsUpdate=true
 }
}
function stone(){
 const size=512,data=new Uint8Array(size*size*4)
 let seed=23
 for(let j=0;j<data.length;j+=4){
  seed=seed*48271%2147483647
  const v=32+Math.pow(seed/2147483647,3)*66
  data.set([v,v+5,v+11,255],j)
 }
 const tex=new T.DataTexture(data,size,size)
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.repeat.set(2,2)
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
 tex.generateMipmaps=tex.needsUpdate=true
 tex.colorSpace=T.SRGBColorSpace
 return new T.MeshStandardMaterial({color:0xafbac6,map:tex,metalness:.08,roughness:.47})
}
const granite=stone()
// Soft ambient occlusion at the interfaces. Projection is local to each
// support plane and follows the tool rather than the camera.
function footprint(parent:Parent,x:number,y:number,z:number,w:number,h:number,opacity:number,round=false){
 const map=new T.CanvasTexture(document.createElement('canvas'))
 const canvas=map.image as HTMLCanvasElement
 canvas.width=256;canvas.height=256
 const ctx=canvas.getContext('2d')!
 ctx.filter='blur(13px)'
 ctx.fillStyle='#08131e'
 if(round){ctx.beginPath();ctx.arc(128,128,96,0,Math.PI*2);ctx.fill()}
 else ctx.fillRect(32,32,192,192)
 map.needsUpdate=true
 const contact=new T.Mesh(plane,new T.MeshBasicMaterial({map,transparent:true,opacity,depthWrite:false,toneMapped:false}))
 contact.position.set(x,y,z);contact.scale.set(w*1.34,h*1.34,1)
 parent.add(contact)
 return contact
}
function slab(root:Parent,x:number,y:number,z:number,w:number,d:number,h:number){
 box(root,granite,x,y,z-h/2,w,d,h,1.1)
 footprint(root,x,y,z-h-6.65,w,d,.25)
 box(root,night,x,y,z-h-1,w-4,d-4,2,.55)
 for(const xx of [-1,1])for(const yy of [-1,1]){
  const fx=x+xx*(w/2-10),fy=y+yy*(d/2-9)
  shaft(root,inox,fx,fy,z-h-2.8,5,1.6)
  shaft(root,rubber,fx,fy,z-h-4.1,5.4,1.2)
 }
}
function stylus(parent:Parent){
 const g=group(parent)
 part(g,sphere,red,0,0,0).scale.setScalar(.72)
 shaft(g,inox,0,0,6.1,.23,11.3)
 shaft(g,black,0,0,12,.93,2)
 shaft(g,brass,0,0,13,1.4,.55)
 shaft(g,inox,0,0,15.3,1.65,4.25)
 shaft(g,night,0,0,20,2.9,5.7)
 shaft(g,green,0,0,21.65,2.93,.25)
 shaft(g,alloy,0,0,26,3.1,7)
 for(let i=0;i<4;i++)shaft(g,black,0,0,24.3+i*.5,3.15,.2)
 return g
}
export function machine(){
 const root=new T.Group()
 const z=-plate.depth
 slab(root,0,0,z,184,145,22)
 footprint(root,0,0,z+.025,52,52,.8)
 for(const x of [-51,-34,0,34,51])for(const y of [-54,-35,35,54]){
  shaft(root,alloy,x,y,z+.025,1.75,.08);shaft(root,black,x,y,z+.09,1.12,.08)
 }
 const bridge=group(root)
 const slider=group(bridge)
 const spindle=group(slider)
 for(const side of [-1,1]){
  const x=side*74
  box(root,alloy,x,0,z+1,14,140,2)
  box(root,inox,x,0,z+2.4,6,138,1)
  for(const y of [-60,-44,44,60])screw(root,x+side*4.9,y,z+2,.85)
  box(bridge,night,x,0,z+7,23,49,8,1.2)
  box(bridge,blue,x,0,z+12,22,46,4,1)
  box(bridge,enamel,x,5,48,18,25,86,2.3)
  box(bridge,blue,x,-7.65,49,7,.5,79,.2)
  box(bridge,night,x,5,87,20,27,5,1)
  for(const a of [-1,1])for(const b of [-1,1])screw(bridge,x+7*a,18*b,z+14,1)
 }
 box(bridge,enamel,0,16,99,168,20,22,2)
 box(bridge,night,0,6,92,155,2.2,4,.45)
 box(bridge,blue,0,5.85,107,164,1.2,3,.4)
 box(bridge,inox,0,5,95.5,150,1,1.5)
 decal(bridge,-48,5.75,101,28,6)('CMM  /  03','#183f70')
 box(slider,night,0,-.3,99,24,19,32,1.8)
 box(slider,blue,0,-10,100,20,4,28,1.2)
 box(slider,green,0,-12.1,90,8,.25,.7,.1)
 box(slider,alloy,0,0,115,16,16,2)
 box(spindle,inox,0,0,94,10,10,118,.6)
 box(spindle,night,0,0,153,11,11,4,.7)
 shaft(spindle,night,0,0,33,5.5,7)
 shaft(spindle,inox,0,0,29,4,.9)
 stylus(spindle)
 return {root,place(x:number,y:number,h:number){
  bridge.position.y=y
  slider.position.x=x
  spindle.position.z=h
 }}
}
export function tooling(diameter=9.9){
 const root=new T.Group()
 footprint(root,0,0,-8.16,64,64,.27)
 box(root,night,0,0,-5.1,62,62,4,1)
 box(root,blue,0,0,-3,61.8,61.8,.65,.3)
 box(root,basePaint,0,0,-1.5,62,62,2.65,.55)
 box(root,alloy,0,0,-.15,51,51,.3,.15)
 for(const [x,y] of points){
  const px=x-plate.side/2,py=y-plate.side/2
  footprint(root,px,py,.025,10.4,10.4,.72,true)
  shaft(root,inox,px,py,6,diameter/2,12)
  shaft(root,alloy,px,py,11.996,diameter/2-.23,.01)
 }
 for(const x of [-27,27])for(const y of [-27,27])screw(root,x,y,-.1,1.75)
 for(const x of [-25,25])for(const y of [-25,25])shaft(root,rubber,x,y,-7.65,3,1.1)
 decal(root,0,-31.05,-5.1,12,2.3)('4 × Ø'+fmt(diameter,2))
 return root
}
const basePaint=surface(0x324864,.62,.34)
export function locators(){
 const root=new T.Group()
 const sets=[group(root),group(root),group(root)]
 box(root,basePaint,0,0,-17,80,80,3,.75)
 box(root,night,0,0,-19,78,78,1,.4)
 footprint(root,0,0,-19.6,80,80,.26)
 for(const x of [-34,34])for(const y of [-34,34])screw(root,x,y,-15.5,1.5)
 // Local Z of each plunger is its approach direction, with the button face at Z=0.
 function locator(index:number,x:number,y:number,z:number){
  const body=group(sets[index],x,y,z)
  if(index===0)body.rotation.y=halfPi
  if(index===1)body.rotation.x=-halfPi
  if(index===2)body.rotation.x=Math.PI
  shaft(body,inox,0,0,-.65,1.46,1.30)
  shaft(body,colors[index],0,0,-2.9,1.66,3.2)
  shaft(body,alloy,0,0,-4.6,2.05,.65)
  shaft(body,night,0,0,-5.15,2.25,.55)
  shaft(body,inox,0,0,-6.9,1.24,3.3)
  box(body,basePaint,0,0,-9,5.2,5.2,4,.5)
  shaft(body,colors[index],0,0,-11.15,2.4,.65)
  part(body,hexagon,inox,0,0,-12).scale.set(1.75,1.75,1.2)
 }
 locator(0,-25,-19,-6);locator(0,-25,19,-6);locator(0,-25,0,-2)
 locator(1,-17,-25,-4);locator(1,17,-25,-4)
 locator(2,0,0,0)
 for(const y of [-19,0,19])box(sets[0],night,-34,y,-8.6,4,5,10,.4)
 for(const x of [-17,17])box(sets[1],night,x,-34,-9,5,4,9,.4)
 box(sets[0],basePaint,-34,0,-14,9,49,3,.6)
 box(sets[1],basePaint,0,-34,-14,45,9,3,.6)
 for(const d of [-1,1]){
  screw(sets[0],-34,d*13,-12.4,1.4)
  screw(sets[1],d*10,-34,-12.4,1.4)
 }
 box(sets[2],basePaint,0,15.5,9,5,34,4,.5)
 box(sets[2],basePaint,0,31,-2.25,6,6,26.5,.55)
 screw(sets[2],0,31,11,1.5)
 return {root,place(count:number){
  sets.forEach((set,i)=>{
   const f=1-smooth(count-i)
   set.visible=i<count
   set.position.set(i===0?-8*f:0,i===1?-8*f:0,i===2?8*f:0)
  })
 }}
}
export function heightGauge(){
 const root=new T.Group()
 slab(root,10,-3,0,124,84,11)
 const occlusion=footprint(root,0,4,.025,52,10,.96)
 footprint(root,48,-10,.025,32.5,39,.92)
 const pinContact=footprint(root,-35,-27,.02,5,28,.78)
 const slide=group(root,48,-12,60)
 box(root,night,48,-10,3.6,31,37,7.2,1.8)
 box(root,blue,48,-10,7.4,26,31,1.2,.55)
 box(root,alloy,48,-10,9,21,23,2,1)
 box(root,inox,48,-10,45,9,7,76,.35)
 box(root,night,48,-10,83,10,8,3,.7)
 box(root,black,48,-13.6,46,6,.24,69,.08)
 // Engraved ruler, with 1 mm ticks and a longer division every 5 mm.
 const ticks=new T.InstancedMesh(new T.BoxGeometry(1,.15,.16),enamel,70)
 for(let i=0;i<70;i++){
  const width=(i+11)%5?2.2:4.3
  ticks.setMatrixAt(i,new T.Matrix4().makeScale(width,1,1).setPosition(45+width/2,-13.8,i+11))
 }
 root.add(ticks)
 for(const x of [39,57])for(const y of [-22,2])screw(root,x,y,8)
 box(slide,night,0,1,2,21,16,20,1.5)
 box(slide,blue,0,-7,2,25,4,18,1.2)
 box(slide,black,0,-9.15,4,22,.6,9,.45)
 const display=decal(slide,0,-9.51,4,21,7)
 for(const [i,m] of [green,enamel,enamel,orange].entries())shaft(slide,m,i*5-7.5,-9.5,-3,1.22,.85,'y')
 shaft(slide,inox,12,1,5,4,6,'x')
 shaft(slide,night,15,1,5,3,.5,'x')
 const arm=group(slide)
 const beam=box(arm,inox,0,0,2.8,1,3,3,.1)
 const tip=box(arm,black,0,0,.65,5,2.5,1.3,.2)
 const plug=shaft(root,inox,0,0,0,5,28,'y')
 const plugFace=shaft(root,alloy,0,0,0,4.85,.04,'y')
 const stripe=shaft(root,brass,0,0,0,5,.8,'y')
 const h4=group(root),a=group(root),b=group(root)
 decal(a,0,-.07,0,4,3.5)('A','#ffffff','#1553a9')
 decal(b,0,-.07,0,4,3.5)('B','#ffffff','#006c57')
 const label=decal(h4,0,-.07,0,6.5,3.2)
 label('H4','#163863')
 const offset=points[3].map((n,k)=>n-plate.side/2+holes[3][k]/1000)
 return {root,place(body:T.Mesh,state:GaugePose){
  const {side,pin,shift,zero,turn,lower,mounted}=state
  const reading=gauge(pin,shift)
  const moving=turn!==undefined
  const t=moving?smooth((turn-.30)/.57):side
  const angle=(1-t)*halfPi
  const lift=moving?13*Math.sin(Math.PI*t):0
  body.rotation.set(halfPi,0,angle)
  body.position.set(0,0,plate.side/2+lift)
  const x=offset[0]*Math.cos(angle)-offset[1]*Math.sin(angle)
  const z=body.position.z+offset[0]*Math.sin(angle)+offset[1]*Math.cos(angle)
  const center=z+(reading?.play??0)*shift/100000*(moving?1-smooth((turn-.2)/.1):1)
  const placed=mounted&&!!reading
  const radius=pin/2000
  plug.scale.set(radius,radius,28)
  plugFace.scale.set(radius-.12,radius-.12,.04)
  stripe.scale.set(radius+.01,radius+.01,.8)
  const u=state.insert??(placed?1:0)
  const align=smooth((u-.15)/.48)
  occlusion.material.opacity=.96*(1-lift/13)
  pinContact.material.opacity=.78*(1-smooth(u/.24))
  const py=-27+26*smooth((u-.63)/.37)
  plug.position.set(-35+(x+35)*align,py,radius+(center-radius)*smooth(u/.59))
  plugFace.position.copy(plug.position);plugFace.position.y-=14
  stripe.position.copy(plug.position);stripe.position.y-=12.3
  const read=zero&&placed&&!moving
  const contact=moving?1-smooth(turn/.18):lower??(read?1:0)
  const retract=moving?smooth((turn-.16)/.14)*(1-smooth((turn-.87)/.13)):1-smooth((u-.7)/.3)
  slide.position.z=65+(center+radius-65)*contact
  const tipX=x+(34-x)*retract
  tip.position.x=tipX-48
  beam.position.x=(tipX-48)/2
  beam.scale.x=48-tipX
  display(read?fmt(reading.readings[side]):'— — —','#162835','#bce8d6')
  h4.position.set(x,0,z-10)
  a.position.set(-22*Math.cos(angle),0,body.position.z-22*Math.sin(angle))
  b.position.set(22*Math.sin(angle),0,body.position.z-22*Math.cos(angle))
  h4.visible=a.visible=b.visible=!moving
 }}
}
const orange=surface(0xf27519,.3,.31)
