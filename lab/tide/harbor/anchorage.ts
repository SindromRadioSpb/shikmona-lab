import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {marineFog} from './marineSeaOuter'

/** Merchant-ship silhouettes at the apparent angular sizes visible in the user's sea study, 028. */
export function anchorage(){
 const root=new T.Group(),parts:T.BufferGeometry[]=[]
 const contact:number[]=[],shadow:number[]=[]
 const bearing=T.MathUtils.degToRad(38)
 const offshore=new T.Vector3(Math.cos(bearing),0,-Math.sin(bearing)),cross=new T.Vector3(-offshore.z,0,offshore.x)
 const sources=[
  [-.72,1450,19,.2],[-.39,1290,31,-.25],[-.33,1360,21,.45],[-.14,1000,44,.07],
  [-.05,1500,25,-.35],[.11,1380,36,.15],[.18,1190,48,-.24],[.34,1550,19,.35],[.53,1290,33,-.25],[.81,1330,26,.23]
 ]
 for(const [i,[span,range,length,turn]] of sources.entries()){
  const position=offshore.clone().multiplyScalar(range).addScaledVector(cross,span*range)
  const yaw=Math.atan2(-cross.z,cross.x)+turn
  const transform=new T.Matrix4().makeRotationY(yaw).setPosition(position)
  const add=(colour:number,g:T.BufferGeometry)=>{
   const part=g.index?g.toNonIndexed():g
   if(g.index)g.dispose()
   const c=new T.Color(colour),count=part.getAttribute('position').count
   const rgb=new Float32Array(count*3)
   for(let k=0;k<count;k++)c.toArray(rgb,k*3)
   part.setAttribute('color',new T.BufferAttribute(rgb,3))
   part.deleteAttribute('uv')
   parts.push(part.applyMatrix4(transform))
  }
  // Approximate coasters and service craft, not identified ships.
  // Scale the stations and the height of the working deck independently.
  const tug=length<27,w=length*(tug?.231:.171),h=length*(.059+.006*(i%4))
  const paint=[0x304858,0x66372d,0x323b43,0x383e49,0x404b41][i%5]
  const deck=0xa9a49b,bridge=0xd9d7c8,glass=0x34414d
  const station=(colour:number,x:number,y:number,z:number,l:number,rise:number,b:number)=>{
   add(colour,new T.BoxGeometry(l*length,rise*h,b*w).translate(x*length,y*h,z*w))
  }
  const hull=(height:number,bottom:number,s:number,colour:number)=>{
   const shape=new T.Shape()
   shape.moveTo(-.5*length,-.31*w*s)
   for(const [a,b] of [[-.437,-.485],[.258,-.50],[.38,-.39],[.47,-.14],[.5,0],[.47,.14],[.38,.39],[.258,.50],[-.437,.485],[-.5,.31]])
    shape.lineTo(a*length,b*w*s)
   shape.closePath()
   const skin=new T.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false})
   add(colour,skin.rotateX(-Math.PI/2).translate(0,bottom,0))
  }
  hull(h*.27+.27,-.27,.96,0x482b29)
  hull(h*.68,.27*h,1,paint)
  hull(h*.061,.95*h,1.012,deck)
  // Weather deck, pilot house, tinted bridge, funnel and mast.
  const x=tug?.09:-.34+.034*(i%3),y=tug?1.96:1.69
  station(bridge,x,y,0,tug?.26:.132,2*(y-1),.79)
  station(glass,x+.024,2*y-1,0,.126,.24,.86)
  station(bridge,x+.024,2*y-.82,0,.143,.11,.89)
  station(paint,x-.107,1.73,0,.043,1.51,.26)
  station(glass,x-.107,2.61,0,.049,.29,.29)
  station(deck,x+.04,2*y-.31,0,.009,.94,.047)
  station(deck,x+.04,2*y-.05,0,.024,.064,.31)
  station(paint,.365,1.107,0,.102,.22,.62)
  if(!tug){
   for(let j=0;j<3;j++){
    const cx=-.108+.17*j
    station(0x7b7469,cx,1.093,0,.142,.185,.76)
    if(i%3===0){
     // Deck cargo in muted, weathered colours.
     for(let side=-1;side<=1;side+=2)
      station([0x7b5640,0x3a5267,0x847d68][(j+i+side+1)%3],cx,1.43,side*.204,.133,.476,.372)
    }else if(j<2){
     station(deck,cx+.084,1.54,0,.025,1.08,.115)
     const jib=new T.BoxGeometry(length*.164,h*.096,w*.07)
     add(deck,jib.rotateZ(-.19).translate((cx+.155)*length,h*1.89,0))
    }
   }
  }
  // Thin contact penumbra at the waterline. No wake on anchored ships.
  const a=new T.Vector3()
  function patch(angle:number,intensity:number){
   const x=length*.59*Math.cos(angle),z=w*.96*Math.sin(angle)
   a.set(intensity?0:x,.035,intensity?0:z).applyMatrix4(transform)
   contact.push(a.x,a.y,a.z);shadow.push(.028,.042,.061,intensity)
  }
  for(let k=0;k<20;k++){
   patch(0,.72);patch((k+1)*Math.PI/10,0);patch(k*Math.PI/10,0)
  }
 }
 const ships=new T.Mesh(mergeGeometries(parts),new T.MeshLambertMaterial({vertexColors:true}))
 parts.forEach(part=>part.dispose())
 ships.name='Anchorage / coasters and service craft'
 const footprint=new T.BufferGeometry()
 footprint.setAttribute('position',new T.Float32BufferAttribute(contact,3))
 footprint.setAttribute('color',new T.Float32BufferAttribute(shadow,4))
 const shade=new T.Mesh(footprint,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}))
 for(const m of [shade.material,ships.material])m.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',marineFog)
 }
 shade.layers.set(3)
 shade.name='Anchorage / waterline'
 root.add(ships,shade)
 return root
}
