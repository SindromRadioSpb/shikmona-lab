import * as T from 'three'
import {gardenRandom} from './gardenSprigs'
import type {Margin,Terrain} from './landscapeHabitat'

// Work from the planted edge toward the pale walking line. Short fragments
// lie in elongated pockets, every base placed on the final DEM triangles.
export function pathDeposits(floor:Terrain,measure:(x:number,z:number)=>Margin,road:(x:number,z:number)=>number,compact:boolean){
 const root=new T.Group(),rand=gardenRandom(1501041)
 const g=new T.BufferGeometry()
 const points:number[]=[],rgb:number[]=[],faces:number[]=[]
 for(let j=0;j<2;j++)for(let i=0;i<6;i++){
  const a=i*Math.PI/3,r=(.84+.25*rand())*(j?.69:1)
  points.push(Math.cos(a)*r+j*.11,j?.33+rand()*.34:-.43,Math.sin(a)*r)
  const b=j?.63+.31*rand():.19
  rgb.push(b,b,b)
  if(j){
   const k=6+i,l=6+(i+1)%6
   faces.push(k-6,k,l,l,l-6,k-6,k,12,l)
  }
 }
 points.push(.26,1,.09);rgb.push(1.15,1.08,1.03)
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 g.setIndex(faces);g.computeVertexNormals()
 const distance=compact?7:12
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.92,envMapIntensity:.43})
 mat.onBeforeCompile=s=>{
  s.uniforms.gritLimit={value:distance}
  s.vertexShader='uniform float gritLimit;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    float fade=distance(cameraPosition,(modelMatrix*instanceMatrix[3]).xyz)/gritLimit;
    transformed*=1.-smoothstep(.57,1.,fade);`)
 }
 const tileSize=12
 type Tile={origin:T.Vector3,rows:number[],colors:number[]}
 const tiles=new Map<number,Tile>()
 const p=new T.Vector3(),scale=p.clone(),e=new T.Euler(),q=new T.Quaternion(),matrix=new T.Matrix4(),paint=new T.Color()
 const mica=new T.Color(0xd5c195),iron=new T.Color(0x6f5b44)
 const straw=new T.Color(0xb29265),olive=new T.Color(0x5b542e)
 for(let i=0;i<(compact?1950:3300);i++){
  const u=rand()*76-50,v=-97+rand()*55
  const x=9+.78801075*u-.61566148*v,z=6+.61566148*u+.78801075*v
  const {setback}=measure(x,z)
  if(setback<8||floor(x,z)<.73)continue
  const path=road(x,z)
  const fringe=1-Math.min(1,Math.abs(path-.49)*2)
  const span=.26+rand()*.74
  const yaw=(rand()-.5)*2.9
  const count=2+Math.floor((3+fringe*14)*rand())
  for(let j=0;j<count;j++){
   const along=(rand()-.5)*span,cross=(rand()-.5)*.28
   const X=x+along*Math.cos(yaw)-cross*Math.sin(yaw)
   const Z=z+along*Math.sin(yaw)+cross*Math.cos(yaw)
   const a=Math.floor(X/tileSize),b=Math.floor(Z/tileSize),key=a*100+b
   if(!tiles.has(key))tiles.set(key,{origin:new T.Vector3((a+.5)*tileSize,1.5,(b+.5)*tileSize),rows:[],colors:[]})
   const tile=tiles.get(key)!
   const leaf=rand()<.31*(1-path)
   const r=(leaf?.016:.008)+rand()**1.41*(leaf?.066:.039)
   const dir=leaf?yaw+.86*(rand()-.5):rand()*Math.PI*2
   const y=floor(X,Z)
   const grade=(floor(X+r*Math.cos(dir),Z+r*Math.sin(dir))-y)/r
   p.set(X,y+.0008,Z).sub(tile.origin)
   q.setFromEuler(e.set(.61*(rand()-.5),-dir,Math.atan(grade),'YXZ'))
   scale.set(r,r*(leaf?.085:.23+.23*rand()),r*(leaf?.12+.18*rand():.47+.41*rand()))
   tile.rows.push(...matrix.compose(p,q,scale).elements)
   paint.copy(leaf?olive:iron).lerp(leaf?straw:mica,rand()**1.41).multiplyScalar(.51+.61*rand())
   tile.colors.push(paint.r,paint.g,paint.b)
  }
 }
 for(const {origin,rows,colors} of tiles.values()){
  const lod=new T.LOD(),batch=new T.InstancedMesh(g,mat,rows.length/16)
  batch.instanceMatrix.array.set(rows)
  batch.instanceColor=new T.InstancedBufferAttribute(new Float32Array(colors),3)
  batch.name='Path litter'
  batch.layers.set(3);batch.receiveShadow=true
  lod.position.copy(origin)
  lod.addLevel(batch,0)
  lod.addLevel(new T.Group(),distance+9)
  root.add(lod)
 }
 tiles.clear()
 return root
}
