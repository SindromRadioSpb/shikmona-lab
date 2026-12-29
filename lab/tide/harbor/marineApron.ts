import * as T from 'three'
import {coastalRock} from './beachWrack'
import type {Specimens} from './littoral'

type Spot=(s:number,y:number,t:number)=>T.Vector3

// The southern lip is reconstructed below the photographed opening in 152.
// The apron remains walkable. The undercut outside its edge stays below
// the navigation datum, even when the water is drawn at the wave trough.
export function marineApron(pos:Spot,mat:T.MeshStandardMaterial){
 let state=15237
 const random=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296
 const group=new T.Group();group.name='South apron / tidal edge'
 const positions:number[]=[],uv:number[]=[],indices:number[]=[]
 const rows=24,cols=38
 const put=(s:number,y:number,t:number)=>{
  positions.push(...pos(s,y,t).toArray());uv.push(s*.52+t*.15,t*.52+y*.59)
  return positions.length/3-1
 }
 const face=(a:number,b:number,c:number,d:number)=>indices.push(a,b,c,a,c,d)
 for(let j=0;j<=rows;j++){
  const f=j/rows
  for(let i=0;i<=cols;i++){
   const k=i/cols
   const wave=.5+.27*Math.sin(i*.63)+.14*Math.sin(i*.21)+.11*random()
   const s=14.425+k*4.78-Math.pow(k,8)*(.29*Math.pow(1-f,6)+.098*random()+.053*Math.sin(15*f))
   const t=.35+2.28*f+Math.pow(1-f,9)*(.1*wave+.035*random())
   const h=.292-.04*k-.05*k**9*(.4+.6*random())-.037*(1-f)**8*wave+.006*random()
   const a=put(s,h,t)
   if(i&&j)face(a-cols-2,a-cols-1,a,a-1)
  }
 }
 // Continuous angled fracture around the outer corner with three
 // levels of lost mortar and a darker, submerged footing.
 const perimeter=[...Array.from({length:cols+1},(_,i)=>i),...Array.from({length:rows},(_,i)=>(i+2)*(cols+1)-1)]
 let last=perimeter
 for(const [level,cut] of [[.171,-.05],[.063,-.16],[-.12,.025],[-.39,.27]]){
  const ring=perimeter.map(k=>{
   const p=pos(0,0,0).sub(new T.Vector3().fromArray(positions,3*k))
   const d=cut*(.6+.6*random()),u=Math.min(1,Math.max(0,(k-cols+3)/5))
   return put(-.145*p.x+.98943*p.z+d*u,level+.04*random(),.98943*p.x+.145*p.z-d*(1-u))
  })
  for(let i=1;i<ring.length;i++)face(last[i-1],ring[i-1],ring[i],last[i])
  last=ring
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals()
 const lip=new T.Mesh(g,mat);lip.name='Return / storm damage';lip.receiveShadow=lip.castShadow=true;group.add(lip)

 return group
}
export function talus(pos:Spot,floor:(x:number,z:number)=>number,maps:{capping:T.Texture,rockNormal:T.Texture,specimens:Specimens}){
 const group=new T.Group()
 let state=15298
 const random=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296
 const mat=coastalRock(maps.capping,maps.rockNormal)
 const shapes=[maps.specimens.bed,maps.specimens.notch,maps.specimens.flake]
 // The same Blender specimens, wet contact band and projected grain as the beach.
 for(let batch=0;batch<3;batch++){
  const mesh=new T.InstancedMesh(shapes[batch],mat,[33,32,128][batch])
  const m=new T.Object3D()
  mesh.name=['Submerged rubble','Worn apron stones','Crumbled cement'][batch];mesh.receiveShadow=mesh.castShadow=true
  for(let i=0;i<mesh.count;i++){
   const main=batch<2,small=!main
   const r=main?.12+random()*.309:.003+random()**3*.035
   const atEnd=random()>.52
   const s=atEnd?19.09+random()**2*(small?.32:1.41):15.1+4*random()
   const t=atEnd?-1.68+random()*1.86:.38-random()**2*(small?.28:1.05)
   const h=main?r*(.3+.21*random()):r*(.38+.48*random())
   const above=small&&random()<.67
   if(above){
    const ss=14.64+random()*4.1
    const bend=Math.sin(ss*2.7)*.09
    const tt=random()<.62?1.93-.39*random()**2+bend:.52+.41*random()**3-bend*.5
    m.position.copy(pos(ss,.294-.04*(ss-14.425)/4.78,tt))
   }else m.position.copy(pos(s,main?-.031+.04*random():.006,t))
   m.rotation.set(.25*(random()-.5),random()*6.28,.26*(random()-.5),'YXZ');m.scale.set(r,h,r*(.48+.56*random()));m.updateMatrix()
   mesh.setMatrixAt(i,m.matrix)
   mesh.setColorAt(i,new T.Color(above?0xd6c3a9:main?0xc7b7a2:0x978161).multiplyScalar(.58+.56*random()))
  }
  group.add(mesh)
 }
 const drift=new T.InstancedMesh(maps.specimens.flake,mat,480)
 drift.name='Shell wrack / southern beach';drift.receiveShadow=true
 const item=new T.Object3D()
 let count=0
 for(let cluster=0;cluster<40;cluster++){
  const cx=1.1+random()*17.8,cz=-14.2-random()*12.1
  const reach=.27+random()*.84
  for(let j=0;j<12;j++){
   const x=cx+reach*(random()+random()-1),z=cz+(random()-.5)*reach*.91
   if(x<4.69&&x>.12&&z< -15.72&&z> -18.84||x>11.3&&z> -16.8)continue
   const h=floor(x,z)
   if(h<.08)continue
   const r=.007+random()**4*.078
   item.position.set(x,h-.07*r,z)
   item.scale.set(r,r*(.29+.27*random()),r*(.46+.39*random()))
   item.rotation.set(.23*(random()-.5),random()*6.28,.21*(random()-.5),'YXZ')
   item.updateMatrix()
   drift.setMatrixAt(count,item.matrix)
   drift.setColorAt(count++,new T.Color(0xc3b39d).multiplyScalar(.52+random()*.81))
  }
 }
 drift.count=count;group.add(drift)
 return group
}
