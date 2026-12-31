import * as T from 'three'
import {districtFinish} from './distantFacades'
import {coveredSamples} from './distantCentroid'

type Batch={poses:number[],colors:number[],styles:number[]}
const empty=():Batch=>({poses:[],colors:[],styles:[]})

// Shader codes for small fittings. Geometry is instanced by neighbourhood,
// not material, so a mixed row of balconies still needs a single draw.
export const Panel={
 masonry:0,glass:1,shutters:2,collector:3,fan:4,steel:5,canopy:6,
 entrance:7,rail:8,solar:9,box:10,screen:11,planter:12,cornice:13
} as const
export class HouseDetails {
 private readonly blocks=new Map<number,Batch>()
 private readonly tanks=empty()
 private readonly plants=empty()
 private readonly dishes=empty()
 private readonly linen=empty()
 private readonly along=new T.Vector3(1,0,0)
 private readonly delta=new T.Vector3()
 private readonly position=new T.Vector3()
 private readonly scale=new T.Vector3()
 private readonly rotation=new T.Quaternion()
 private readonly euler=new T.Euler()
 private readonly matrix=new T.Matrix4()
 private readonly color=new T.Color()
 private append(batch:Batch,paint:number,style:number){
  this.matrix.compose(this.position,this.rotation,this.scale).toArray(batch.poses,batch.poses.length)
  const p=this.position
  const weather=.84+.20*Math.abs(Math.sin(p.x*3.78+p.z*1.21+p.y*.42))
  this.color.setHex(paint).multiplyScalar(weather).toArray(batch.colors,batch.colors.length)
  batch.styles.push(style)
 }
 private block(x:number,z:number){
  const key=Math.floor(x/440)*1000+Math.floor(z/465)
  let batch=this.blocks.get(key)
  if(!batch){batch=empty();this.blocks.set(key,batch)}
  return batch
 }
 box(x:number,y:number,z:number,w:number,h:number,d:number,a:number,paint:number,style:number=Panel.masonry,pitch=0){
  this.position.set(x,y,z);this.scale.set(w,h,d)
  this.rotation.setFromEuler(this.euler.set(-pitch,-a,0,'YXZ'))
  this.append(style===Panel.planter?this.plants:this.block(x,z),paint,style)
 }
 beam(x:number,y:number,z:number,X:number,Y:number,Z:number,width:number,color:number){
  const v=this.delta.set(X-x,Y-y,Z-z),length=v.length()
  if(length<.01)return
  this.position.set((x+X)*.5,(y+Y)*.5,(z+Z)*.5)
  this.scale.set(length,width,width)
  this.rotation.setFromUnitVectors(this.along,v.normalize())
  this.append(this.block(x,z),color,Panel.steel)
 }
 dish(x:number,y:number,z:number,a:number){
  this.position.set(x,y,z);this.scale.setScalar(.92)
  this.rotation.setFromEuler(this.euler.set(-.96,a,0,'YXZ'))
  this.append(this.dishes,0xccc8b9,0)
  this.beam(x,y-.21,z,x,y+.17,z-.42,.036,0x464841)
 }
 cloth(x:number,y:number,z:number,w:number,h:number,a:number,paint:number){
  this.position.set(x,y-h*.5,z)
  this.rotation.setFromAxisAngle(this.delta.set(0,1,0),-a)
  this.scale.set(w,h,1)
  this.append(this.linen,paint,0)
 }
 boiler(x:number,y:number,z:number,h:number,r:number,a:number,paint:number,vertical:boolean){
  this.position.set(x,y,z);this.scale.set(r,h,r)
  this.rotation.setFromEuler(this.euler.set(0,-a,vertical?0:Math.PI*.5,'YXZ'))
  this.append(this.tanks,paint,0)
 }
 mesh(wear:T.Texture,gust:{value:number}){
  const root=new T.Group()
  const mat=districtFinish(wear,gust)
  function batchMesh(batch:Batch,g:T.BufferGeometry,material:T.Material){
   const mesh=new T.InstancedMesh(g,material,batch.styles.length)
   mesh.instanceMatrix.array.set(batch.poses)
   mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(batch.colors),3)
   mesh.name=material.name
   root.add(mesh)
  }
  for(const batch of this.blocks.values()){
   const g=new T.BoxGeometry()
   g.setAttribute('usePanel',new T.InstancedBufferAttribute(new Float32Array(batch.styles),1))
   batchMesh(batch,g,mat)
  }
  this.blocks.clear()
  if(this.plants.styles.length){
   const pot=new T.MeshStandardMaterial({name:'distant · window boxes',roughness:.93,flatShading:true})
   // Use a distinct shape; the shore LOD reserves icosahedra for stone.
   batchMesh(this.plants,new T.DodecahedronGeometry(.58,0),pot)
  }
  if(this.dishes.styles.length){
   const enamel=new T.MeshStandardMaterial({name:'distant · roof dishes',side:T.DoubleSide,roughness:.58})
   // Shallow cap, concave face towards the sky.
   const reflector=new T.SphereGeometry(1,10,3,0,2*Math.PI,Math.PI-.54,.54)
   reflector.translate(0,1,0)
   batchMesh(this.dishes,reflector,enamel)
  }
  if(this.linen.styles.length){
   const fabric=new T.MeshStandardMaterial({name:'distant · drying sheets',side:T.DoubleSide,roughness:.97})
   fabric.onBeforeCompile=s=>{
    coveredSamples(s)
    s.uniforms.clothesTime=gust
    s.vertexShader='uniform float clothesTime;centroid varying float crease;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
     float loose=1.-uv.y;
     float phase=.53*instanceMatrix[3].x+.39*instanceMatrix[3].z;
     float breeze=clothesTime*2.74+phase+1.79*loose;
     float rib=uv.x*17.+phase+.44*loose*sin(breeze);
     transformed.z+=loose*(.026*cos(rib)+.077*sin(breeze));
     transformed.y+=loose*(.019*cos(rib)+.016*cos(breeze));
     crease=.89+.108*cos(rib);`)
    s.fragmentShader='centroid varying float crease;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=crease;')
   }
   batchMesh(this.linen,new T.PlaneGeometry(1,1,6,4),fabric)
  }
  if(this.tanks.styles.length){
   const cylinder=new T.MeshStandardMaterial({name:'distant · rooftop cylinders',roughness:.55,metalness:.07})
   cylinder.onBeforeCompile=s=>{
    coveredSamples(s)
    s.vertexShader='centroid varying vec2 drum;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ndrum=uv;')
    s.fragmentShader='centroid varying vec2 drum;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     float edge=min(drum.y,1.-drum.y);
     float clear=1.-smoothstep(.087,.39,max(fwidth(drum.y),fwidth(drum.x)));
     float rim=(1.-smoothstep(.014,.046,edge))*clear;
     vec2 q=abs(fract(drum*vec2(2.,1.))-.5);
     float label=(1.-smoothstep(.114,.15,q.x))*(1.-smoothstep(.068,.11,q.y))*clear;
     diffuseColor.rgb*=mix(vec3(1.),vec3(.19,.34,.43),label);
     diffuseColor.rgb*=mix(vec3(1.),vec3(.47,.41,.34),rim);
     diffuseColor.rgb*=.61+.42*smoothstep(.0,.49,drum.y);`)
   }
   batchMesh(this.tanks,new T.CylinderGeometry(1,1,1,8),cylinder)
  }
  return root
 }
}
