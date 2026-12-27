import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Fixed assemblies may be batched only within one moving frame. Exclude the
// deforming specimen, probe and stylus, and any instanced / textured inserts.
export function batchCastings(parent:T.Object3D,materials:T.Material[],moving:T.Object3D[]=[]){
 const sets=new Map<T.Material,T.Mesh[]>()
 function collect(node:T.Object3D){
  if(moving.includes(node))return
  if(node instanceof T.Mesh&&!(node instanceof T.InstancedMesh)&&materials.includes(node.material)){
   if(!sets.has(node.material))sets.set(node.material,[])
   sets.get(node.material)!.push(node)
  }
  node.children.forEach(collect)
 }
 collect(parent)
 parent.updateWorldMatrix(true,true)
 const origin=parent.matrixWorld.clone().invert()
 for(const [material,items] of sets){
  if(items.length<2)continue
  const parts=items.map(mesh=>{
   const g=mesh.geometry
   const data=g.index?g.toNonIndexed():g
   data.applyMatrix4(new T.Matrix4().multiplyMatrices(origin,mesh.matrixWorld))
   mesh.removeFromParent()
   if(data!==g)g.dispose()
   return data
  })
  const composite=new T.Mesh(mergeGeometries(parts),material)
  composite.castShadow=true;composite.receiveShadow=true
  parent.add(composite)
  parts.forEach(g=>g.dispose())
 }
}

export const slope=.14
// Side outline of the console. The sole and the rear deck are horizontal.
// The inclined part of the deck is coplanar with the membrane keyboard.
export function upperCover(){
 const top=(z:number)=>-90-Math.max(0,z-8)*slope
 const section=new T.Shape()
 section.moveTo(-107,-149)
 section.lineTo(236,-149)
 section.quadraticCurveTo(242,-149,242,-143)
 section.lineTo(239,top(239)-8)
 section.quadraticCurveTo(238,top(238)-3,231,top(231)-3)
 section.lineTo(8,top(8)-3)
 section.lineTo(-102,-93)
 section.quadraticCurveTo(-110,-93,-110,-101)
 section.lineTo(-112,-144)
 section.quadraticCurveTo(-112,-149,-107,-149)
 const g=new T.ExtrudeGeometry(section,{depth:444,bevelSegments:4,bevelThickness:3,bevelSize:3,curveSegments:5})
 g.rotateY(-Math.PI/2);g.translate(331,0,0)
 const p=g.getAttribute('position'),uv=g.getAttribute('uv'),n=g.getAttribute('normal')
 for(let i=0;i<p.count;i++){
  uv.setXY(i,(Math.abs(n.getX(i))>.5?p.getZ(i):p.getX(i))/99,
   (Math.abs(n.getY(i))>.5?p.getZ(i):p.getY(i))/99)
 }
 return g
}

// Leave the X endpoints and the entire measurement lane untouched. Only the
// four longitudinal edges of the bar have a 0.30 mm break.
export function groundBar(){
 const bar=new T.BoxGeometry(100,20,30,100,3,3)
 const p=bar.getAttribute('position')
 for(let i=0;i<p.count;i++){
  const y=p.getY(i),z=p.getZ(i)
  const bevel=Math.abs(y)>9.98&&Math.abs(z)>14.98
  p.setY(i,Math.sign(y)*(Math.abs(y)>9.98?(bevel?9.91:10):9.7))
  p.setZ(i,Math.sign(z)*(Math.abs(z)>14.98?(bevel?14.91:15):14.7))
 }
 return bar
}

// Genuine turned chamfers and a shallow countersunk centre. Height and radius
// remain nominal all the way between the three measurement belts.
export function groundCylinder(){
 const section=[[0,-50],[24.4,-50],[24.5,-49.96],[24.96,-49.5],[25,-49.42]]
 for(let y=-49;y<=49;y++)section.push([25,y])
 section.push([25,49.42],[24.96,49.5],[24.5,49.96],[24.4,50],[23.9,50],
  [4.15,50],[3.94,50],[3.81,49.94],[2.06,48.19],[2,48.04],[2,45.2],[0,44])
 return new T.LatheGeometry(section.map(([r,y])=>new T.Vector2(r,y)),144)
}

// The duplicate vertices at U=0 and U=1 share the same normal. Keeping both
// UVs prevents the final strip of the cylinder from stretching the texture.
export function weldLatheSeam(g:T.LatheGeometry){
 const n=g.getAttribute('normal'),rows=g.parameters.points.length
 const first=new T.Vector3(),last=new T.Vector3()
 for(let i=0;i<rows;i++){
  const j=n.count-rows+i
  first.fromBufferAttribute(n,i).add(last.fromBufferAttribute(n,j)).normalize()
  n.setXYZ(i,first.x,first.y,first.z);n.setXYZ(j,first.x,first.y,first.z)
 }
 n.needsUpdate=true
}
