import * as T from 'three'
import {flowerGeometry,throatOffset} from './seaDaffodilModel'
import {daffodilMaterial} from './seaDaffodilLight'

type Floor=(x:number,z:number)=>number
// World metres. The main bulb is above the swash line. Other groups
// follow the dry berm and the outside edges of both paths on the tell.
export const lilySites=[
 [38,-98,1,0],[37.827,-97.684,.704,1.38],[37.775,-97.535,.58,-.617],
 [40.24,-110.95,.79,1.21],[40.324,-111.27,.68,-.63],
 [46.86,-120.97,.81,-1.68],[47.081,-121.479,.735,2.46],[47.142,-121.171,.57,1.57],
 [52.489,-132.657,.81,.733],[52.341,-133.16,.675,-2.146],
 [49.424,-173.72,.95,.377],[49.184,-173.409,.633,-.763],
 [25.1,-89.655,.866,2.61],[25.31,-89.86,.73,1.33],[25.803,-89.77,.61,-1.23],
 // Taller flowering stalks rise above the longer grass on the tell.
 [15.336,-117.81,1.104,-1.568,3],[15.621,-117.43,1.027,-.802,4],
 [29.104,-146.872,1.034,.315,3],[28.831,-146.64,.947,-.591,4]
] as const

// Soft occlusion underneath the folded basal leaves. The concentric
// triangles sample the same undulating sand as the roots. One draw for
// all sites and no shadow-map refresh when the upper stem bends.
function rootShade(floor:Floor){
 const pos:number[]=[],colour:number[]=[],indices:number[]=[]
 const n=13
 for(const [x,z,s,yaw] of lilySites){
  const start=pos.length/3
  pos.push(x,floor(x,z)+.0026,z);colour.push(.012,.009,.007,.73)
  for(let k=0;k<2;k++)for(let j=0;j<n;j++){
   const a=j*Math.PI*2/n
   const r=s*(k?.151:.039)*(1+.17*Math.sin(3*a+yaw)+.21*Math.cos(7*a+yaw))
   const u=x+r*Math.cos(a),v=z+r*Math.sin(a)
   pos.push(u,floor(u,v)+.0026,v)
   colour.push(.012,.011,.008,k?0:.384)
   const i=start+1+k*n+j,h=start+1+k*n+(j+1)%n
   if(!k)indices.push(start,h,i)
   else indices.push(i-n,h-n,i,h-n,h,i)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colour,4));g.setIndex(indices)
 const shade=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}))
 shade.name='Sea daffodil / rosettes'
 return shade
}

export function seaDaffodils(floor:Floor,gust:{value:number},rain:{value:number}){
 const group=new T.Group()
 group.name='Shikmona / Pancratium maritimum'
 const forms=[0,1,2,3,4].map(id=>flowerGeometry(false,undefined,id)),mat=daffodilMaterial(gust,rain)
 const roots=lilySites.map(([x,z,s,yaw,variant],i)=>{
  const bulb=new T.Mesh(forms[variant??i%3],mat)
  bulb.name='Sea daffodil / '+i
  bulb.position.set(x,floor(x,z),z)
  bulb.rotation.y=yaw;bulb.scale.setScalar(s)
  bulb.castShadow=true
  group.add(bulb)
  return bulb
 })
 const hero=roots[0],{x,y,z}=hero.position
 const close=new T.Mesh(hero.geometry,mat)
 const contact=rootShade(floor)
 close.name='Sea daffodil / macro'
 close.position.copy(hero.position)
 close.castShadow=true
 close.visible=false
 group.add(close,contact)
 const centre=throatOffset.clone().add(hero.position)
 group.userData.throat=centre.toArray()
 function update(cam:T.PerspectiveCamera){
  const focal=Math.tan(cam.fov*Math.PI/360)
  contact.visible=false
  for(const root of roots){
   const span=cam.position.distanceToSquared(root.position)*focal*focal
   root.visible=span<22*22
   if(span<4.5*4.5)contact.visible=true
  }
  close.visible=cam.position.distanceTo(centre)*focal<.92
  if(close.visible){
   // Avoid constructing or uploading the detailed mesh on unrelated
   // opening views. Keep it resident for the duration of this visit.
   if(close.geometry===hero.geometry)close.geometry=flowerGeometry(true,(u,v)=>floor(x+u,z+v)-y)
   hero.visible=false
  }
 }
 return {group,update}
}
