import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

/** Merchant-ship silhouettes at the apparent angular sizes visible in the user's sea study, 028. */
export function anchorage(){
 const root=new T.Group(),parts=new Map<string,T.BufferGeometry[]>()
 const bearing=T.MathUtils.degToRad(38)
 const offshore=new T.Vector3(Math.cos(bearing),0,-Math.sin(bearing)),cross=new T.Vector3(-offshore.z,0,offshore.x)
 const sources=[
  [-.72,1450,19,.2],[-.39,1290,31,-.25],[-.33,1360,21,.45],[-.14,1130,44,.07],
  [-.05,1500,25,-.35],[.11,1380,36,.15],[.18,1190,48,-.24],[.34,1550,19,.35],[.53,1290,33,-.25],[.81,1330,26,.23]
 ]
 for(const [span,range,length,turn] of sources){
  const position=offshore.clone().multiplyScalar(range).addScaledVector(cross,span*range)
  const yaw=Math.atan2(-cross.z,cross.x)+turn
  const transform=new T.Matrix4().makeRotationY(yaw).setPosition(position)
  const add=(key:string,g:T.BufferGeometry)=>{
   if(!parts.has(key))parts.set(key,[])
   g.applyMatrix4(transform)
   parts.get(key)!.push(g.index?g.toNonIndexed():g);if(g.index)g.dispose()
  }
  const w=length*.16,h=length*.074
  const footprint=new T.Shape()
  footprint.moveTo(-length*.50,0);footprint.lineTo(-length*.41,-w*.53);footprint.lineTo(length*.38,-w*.53);footprint.lineTo(length*.50,0);footprint.lineTo(length*.32,w*.53);footprint.lineTo(-length*.41,w*.53);footprint.closePath()
  const hull=new T.ExtrudeGeometry(footprint,{depth:h,bevelEnabled:false,curveSegments:1});hull.rotateX(-Math.PI/2).translate(0,-.42,0)
  add('hull',hull)
  add('deck',new T.BoxGeometry(length*.36,h*.35,w*.78).translate(-length*.02,h*.96,0))
  add('bridge',new T.BoxGeometry(length*.10,h*1.18,w*.76).translate(-length*.30,h*1.39,0))
  add('hull',new T.BoxGeometry(length*.033,h*.68,w*.23).translate(-length*.35,h*2.12,0))
 }
 const colors:Record<string,number>={hull:0x393e47,deck:0x68605d,bridge:0xafbbc0}
 for(const [key,geos] of parts){
  // At this distance the silhouette and haze carry the form.
  const m=new T.Mesh(mergeGeometries(geos),new T.MeshLambertMaterial({color:colors[key]}))
  root.add(m);geos.forEach(g=>g.dispose())
 }
 return root
}
