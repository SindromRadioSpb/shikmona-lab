import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {cutSiteVolume} from './campusCourt'
import {surveyedPoint} from './campusSurvey'
import frontUrl from './field-wall.jpg'
import flankUrl from './field-return.jpg'
import ceilingUrl from './field-soffit.jpg'
import pierUrl from './field-pier.jpg'
import treadUrl from './field-path.jpg'
import concreteUrl from './concrete_wall_006-diff.jpg'
import normalUrl from './concrete_wall_006-nor_gl.jpg'

const along=new T.Vector3(.145,0,-.98943).normalize(),inward=new T.Vector3(along.z,0,-along.x)
const upright=new T.Vector3(0,1,0)
const origin=new T.Vector3(11.9,0,2.65)
const pos=(s:number,y:number,t:number)=>origin.clone().addScaledVector(along,s).addScaledVector(inward,t).setY(y)
const rotation=new T.Matrix4().makeBasis(along,upright,inward.clone().negate())

export const passageEntry=.49
export function passageEye(fraction:number){
 if(fraction<=.30)return pos(3.15,1.73,T.MathUtils.lerp(6.35,1.70,fraction/.30))
 if(fraction<.45){
  const u=(fraction-.30)/.15
  return pos(3.15+.85*u*u,1.73,.85+.85*(1-u)*(1-u))
 }
 return pos(T.MathUtils.lerp(4.,11.20,(fraction-.45)/.55),1.73,.85)
}
export const passageAim=pos(13.9,1.69,1.37)
export const windowAim=pos(4.64,1.90,4.63)

export function cutPassageDaylight(model:T.Object3D){
 const s0=12.55,s1=23,t0=.38,t1=2.72,low=-1.,high=2.35
 const plane=(axis:T.Vector3,at:number,sign:number)=>[sign*axis.x,sign*axis.y,sign*axis.z,-sign*(origin.dot(axis)+at)]
 const planes=[plane(along,s0,1),plane(along,s1,-1),plane(inward,t0,1),plane(inward,t1,-1),[0,1,0,-low],[0,-1,0,high]]
 const box=new T.Box3()
 for(const s of [s0,s1])for(const t of [t0,t1])for(const y of [low,high])box.expandByPoint(pos(s,y,t))
 cutSiteVolume(model,box,planes,'passageCut')
}

export function outsidePassageWall(eye:T.Vector3){
 if(eye.y>3.78)return
 const dx=eye.x-origin.x,dz=eye.z-origin.z
 const s=dx*along.x+dz*along.z,t=dx*inward.x+dz*inward.z
 if(s<=4.48||s>=13.91||t<=1.90||t>=7.62)return
 const gaps=[s-4.48,13.91-s,t-1.9,7.62-t]
 const i=gaps.indexOf(Math.min(...gaps))
 eye.addScaledVector(i<2?along:inward,(i%2?1:-1)*gaps[i])
}

/** Remove only the two circular rings of the former inferred foundation. Six supporting piles remain. */
export function removeCircularFoundation(model:T.Object3D){
 const rings=[[-.8,7],[1.4,7],[1.52,6.82],[3.8,6.82],[3.8,7.12],[4.23,7.12]]
 model.traverse(object=>{
  if(!(object instanceof T.Mesh)||Array.isArray(object.material)||!/IOLR \/ (concrete|soaked)$/.test(object.material.name))return
  const geometry=object.geometry,index=geometry.index,position=geometry.getAttribute('position')
  if(!index||!position)return
  const ring=new Uint8Array(position.count)
  for(let i=0;i<ring.length;i++){
   const radius=Math.hypot(position.getX(i)-14,position.getZ(i)-2),y=position.getY(i)
   const distalPile=Math.abs(position.getX(i)-22)<.64&&Math.abs(position.getZ(i)+6)<.75&&y<5.84
   ring[i]=Number(distalPile||rings.some(([h,r])=>Math.abs(h-y)<.008&&Math.abs(r-radius)<.012))
  }
  const keep:number[]=[]
  for(let i=0;i<index.count;i+=3){
   const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
   if(!(ring[a]&&ring[b]&&ring[c]))keep.push(a,b,c)
  }
  if(keep.length<index.count)geometry.setIndex(keep)
 })
}

export async function fieldPassage(){
 const loader=new T.TextureLoader()
 const [front,side,ceiling,tread,concrete,normal,pier]=await Promise.all([frontUrl,flankUrl,ceilingUrl,treadUrl,concreteUrl,normalUrl,pierUrl].map(url=>loader.loadAsync(url)))
 for(const tex of [front,side,ceiling,tread,concrete,normal,pier]){tex.anisotropy=8;tex.wrapS=tex.wrapT=T.RepeatWrapping}
 for(const tex of [front,side,ceiling,tread,concrete,pier])tex.colorSpace=T.SRGBColorSpace
 const surface=(map:T.Texture,roughness:number,color=0xffffff)=>new T.MeshStandardMaterial({map,roughness,color,side:T.DoubleSide})
 const north=surface(front,.85),sea=surface(side,.78),soffit=surface(ceiling,.88,0xccc9c0)
 const walkway=surface(tread,.36,0xbdbbb1),form=surface(concrete,.79,0xccccbd)
 walkway.normalMap=normal;walkway.normalScale.setScalar(.22)
 const wetPost=surface(pier,.72),chalk=new T.MeshStandardMaterial({color:0xcecfc4,roughness:.84}),dark=new T.MeshStandardMaterial({color:0x26322f,roughness:.66})
 const glass=new T.MeshStandardMaterial({color:0x56736e,roughness:.20,metalness:.38})
 const steel=new T.MeshStandardMaterial({color:0x6b5c4a,roughness:.77,metalness:.38})
 // Sky and surf illuminate these shaded walls from the open end of the bay.
 for(const m of [north,sea,soffit,form,walkway,wetPost]){
  m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
   reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.34,.39,.40);`)}
 }
 const batches=new Map<T.Material,T.BufferGeometry[]>()
 const store=(m:T.Material,g:T.BufferGeometry)=>{
  if(!batches.has(m))batches.set(m,[])
  const part=g.index?g.toNonIndexed():g;batches.get(m)!.push(part);if(part!==g)g.dispose()
 }
 function box(s:number,y:number,t:number,l:number,h:number,w:number,m:T.Material){
  store(m,new T.BoxGeometry(l,h,w).applyMatrix4(rotation).translate(...pos(s,y,t).toArray()))
 }
 function quad(a:T.Vector3,b:T.Vector3,c:T.Vector3,d:T.Vector3,m:T.Material,uv=[0,0,1,1]){
  const g=new T.BufferGeometry(),[u0,v0,u1,v1]=uv
  g.setAttribute('position',new T.Float32BufferAttribute([a,b,c,a,c,d].flatMap(v=>v.toArray()),3))
  g.setAttribute('uv',new T.Float32BufferAttribute([u0,v0,u1,v0,u1,v1,u0,v0,u1,v1,u0,v1],2));g.computeVertexNormals();store(m,g)
 }
 const bottom=-.26,top=3.74,sn=4.60,ss=13.80,t0=2.02,t1=7.50
 const face=(u:number,v:number)=>pos(sn,bottom+(top-bottom)*v,t1-(t1-t0)*u)
 // A wall of actual thickness around both windows. The photographed writing is registered to this plane.
 const x=[0,.11,.25,.55,.80,1],y=[0,.40,.74,1]
 for(let j=0;j<y.length-1;j++)for(let i=0;i<x.length-1;i++){
  if(j===1&&(i===1||i===3))continue
  quad(face(x[i],y[j]),face(x[i+1],y[j]),face(x[i+1],y[j+1]),face(x[i],y[j+1]),north,[x[i],y[j],x[i+1],y[j+1]])
 }
 for(const [l,r] of [[.11,.25],[.55,.80]]){
  const mid=t1-(l+r)*.5*(t1-t0),w=(r-l)*(t1-t0),low=bottom+(top-bottom)*.4,high=bottom+(top-bottom)*.74
  for(const t of [mid-w/2,mid+w/2])box(sn+.095,(low+high)/2,t,.24,high-low+.09,.09,chalk)
  for(const h of [low,high])box(sn+.095,h,mid,.28,.095,w+.09,chalk)
  box(sn+.225,(low+high)/2,mid,.045,high-low,w,dark)
  box(sn+.195,(low+high)/2,mid,.021,high-low-.13,w-.13,glass)
 }
 quad(pos(sn,bottom,t0),pos(ss,bottom,t0),pos(ss,top,t0),pos(sn,top,t0),sea)
 quad(pos(ss,bottom,t0),pos(ss,bottom,t1),pos(ss,top,t1),pos(ss,top,t0),form,[0,0,2,1])
 quad(pos(ss,bottom,t1),pos(sn,bottom,t1),pos(sn,top,t1),pos(ss,top,t1),form,[0,0,3,1])
 // Raised, wet curb returns around the corner of the enclosed bay.
 box(6.90,.12,1.19,15.05,.40,1.72,walkway)
 box(sn-.77,.12,4.76,1.57,.40,5.64,walkway)
 for(let s=1.20;s<14;s+=2.9)box(s,.323,1.19,.012,.009,1.72,dark)
 // Cross beam and short pier at the far end frame daylight beyond the passage.
 box(13.68,2.99,1.03,.78,1.49,2.56,wetPost)
 box(13.86,2.61,.25,1.09,6.18,1.11,wetPost)
 box(16.42,.08,1.49,5.57,.43,2.28,walkway)
 box(14.67,1.23,.756,1.87,2.0,.08,sea)
 box(14.67,2.27,1.41,1.87,.08,1.29,soffit)
 // Follow the underside of the original, skewed slab, including the plan hinge.
 for(const [xa,xb] of [[-6.45,4.6],[4.6,22.44]]){
  const q=(xx:number,zz:number)=>surveyedPoint(new T.Vector3(xx,3.728,zz))
  quad(q(xa,8.06),q(xb,8.06),q(xb,-8.06),q(xa,-8.06),soffit,[xa/5.7,0,xb/5.7,2.7])
 }
 for(const s of [3.9,7.9,11.2]){
  const ring=new T.TorusGeometry(.045,.010,6,18).translate(...pos(s,3.665,1.53).toArray())
  store(steel,ring)
 }
 const group=new T.Group();group.name='Seaward passage and recessed windows — field study 152'
 for(const [m,parts] of batches){
  const merged=mergeGeometries(parts);const mesh=new T.Mesh(merged,m);mesh.castShadow=mesh.receiveShadow=true;group.add(mesh)
  parts.forEach(g=>g.dispose())
 }
 return group
}
