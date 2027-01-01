import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

/** Mast, cable ladder and hatch of the tower. Its concrete is part of institute.glb. */
export function fieldTower(){
 const group=new T.Group(),rods:T.BufferGeometry[]=[]
 function rod(batch:T.BufferGeometry[],a:T.Vector3,b:T.Vector3,r:number){
  const delta=b.clone().sub(a),g=new T.CylinderGeometry(r,r,delta.length(),7)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize()))
  batch.push(g.translate(...a.clone().lerp(b,.5).toArray()))
 }
 function put(batch:T.BufferGeometry[],color:number,roughness:number,metalness:number){
  const mesh=new T.Mesh(mergeGeometries(batch),new T.MeshStandardMaterial({color,roughness,metalness}))
  mesh.castShadow=true;group.add(mesh);batch.forEach(g=>g.dispose())
 }
 const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
 // The weatherproof access hatch on the landward, sheltered side.
 const tray=(x:number,y:number,z:number,w:number,h:number,d:number)=>rods.push(new T.BoxGeometry(w,h,d).translate(x,y,z))
 for(const z of [-1.5,-1.37]){
  rod(rods,v(2.93,19.4,z),v(2.93,22.3,z),.032)
  for(const y of [19.8,20.9,22.0])tray(2.955,y,z,.05,.066,.119)
 }
 for(const [x,z] of [[3.43,-1.2],[4.74,-1.0],[4.99,-.73]]){
  tray(x,26.07,z,.172,.113,.189)
  for(const y of [26.28,27.26])rod(rods,v(x,y,z),v(x,y+.091,z),.052)
 }
 rod(rods,v(3.43,26.04,-1.2),v(3.43,28.24,-1.20),.023);rod(rods,v(3.43,28.24,-1.20),v(4.55,28.14,-1.16),.022)
 rod(rods,v(4.55,28.14,-1.16),v(4.55,27.54,-1.16),.022);rod(rods,v(4.74,26.01,-1.0),v(4.74,27.92,-.98),.021)
 rod(rods,v(3.15,27.33,-1.19),v(4.90,27.33,-1.15),.024);rod(rods,v(4.99,26.05,-.73),v(4.99,27.63,-.73),.017)
 put(rods,0x858683,.49,.64);return group
}
