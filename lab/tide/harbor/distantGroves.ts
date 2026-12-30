import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import grovesUrl from './distant-groves.glb?url'
import {coveredSamples} from './distantCentroid'
import {boulevard} from './distantTerrain'
import type {Terrain} from './landscapeHabitat'
import type {RidgeContact} from './ridgeContact'
import houses from './landscapeCity.json'

type Plant='Pine'|'Carob'|'RoadPalm'|'Cypress'
type Sample={matrix:T.Matrix4,color:T.Color}
type Footprint=[number,number,number[][]]

export async function groveStudies(){
 const asset=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(grovesUrl)
 function mesh(key:Plant|'Estate'){
  const part=asset.scene.getObjectByName(key)
  if(!(part instanceof T.Mesh))throw Error('Missing district study '+key)
  return part.geometry as T.BufferGeometry
 }
 return {Pine:mesh('Pine'),Carob:mesh('Carob'),Cypress:mesh('Cypress'),RoadPalm:mesh('RoadPalm'),Estate:mesh('Estate')}
}

export function districtGroves(studies:Awaited<ReturnType<typeof groveStudies>>,floor:Terrain,
 blocked:(x:number,z:number)=>number,shade:RidgeContact,bark:T.Texture,leafAtlas:T.Texture){
 const root=new T.Group()
 root.name='distant · Carmel districts'
 const compact=matchMedia('(pointer: coarse)').matches||innerWidth<650
 const samples=new Map<string,{kind:Plant|'Estate',items:Sample[]}>()
 const poles:T.Matrix4[]=[]
 const up=new T.Vector3(0,1,0),q=new T.Quaternion(),p=new T.Vector3(),scale=new T.Vector3(),angle=new T.Euler()
 let state=115100
 const rand=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296
 const nearby=new Set<number>()
 const cell=(x:number,z:number)=>Math.floor(x/4)*2000+Math.floor(z/4)
 function instance(kind:Plant|'Estate',color:T.Color){
  const near=kind==='Carob'||kind==='Pine'
  const key=near?kind+':'+Math.floor(p.x/387)+':'+Math.floor(p.z/451):kind
  let batch=samples.get(key)
  if(!batch){batch={kind,items:[]};samples.set(key,batch)}
  batch.items.push({matrix:new T.Matrix4().compose(p,q,scale),color})
 }
 function plant(kind:Plant,x:number,z:number,h:number,salt=0){
  if(nearby.has(cell(x,z))||blocked(x,z))return
  const y=floor(x,z)
  if(y<1.65||Math.hypot(x,z)<164)return
  if(x< -747&&z>41&&z<214&&Math.abs((x+1089)*.138+(z-159)*.99)<58)return
  nearby.add(cell(x,z))
  const palm=kind==='RoadPalm',slender=kind==='Cypress'
  const w=h*(.75+.42*rand())
  p.set(x,y-.031*h,z)
  q.setFromEuler(angle.set(.085*rand()-.035,rand()*Math.PI*2,.09*rand()-.048,'YXZ'))
  scale.set(w,h,w*(.73+.33*rand()))
  const color=new T.Color(.68,.91,.74).lerp(new T.Color(1.33,1.07,.81),Math.min(1,salt+.66*rand()))
  instance(kind,color.multiplyScalar(.64+.53*rand()))
  const width=w*(palm?.24:slender?.21:.58)
  shade.plant(x,z,width*.79,width*.67,.74)
  shade.plant(x-h*.58,z+h*.19,width*1.29,width*1.18,.93)
 }
 const colours=[0xeeeeeb,0xddddd6,0x2a3439,0x89939b,0x516476,0xa9a9a6,0x797677,0xe5dec8]
 function parked(x:number,z:number,direction:number){
  const y=floor(x,z)
  if(y<2.1||blocked(x,z)||nearby.has(cell(x,z)))return
  const dx=Math.cos(direction)*1.51,dz=Math.sin(direction)*1.51
  const grade=(floor(x+dx,z+dz)-floor(x-dx,z-dz))/3.02
  if(Math.abs(grade)>.081||blocked(x+dx,z+dz)||blocked(x-dx,z-dz))return
  nearby.add(cell(x,z))
  p.set(x,y-.035,z)
  q.setFromEuler(angle.set(0,-direction,Math.atan(grade),'YZX'))
  scale.set(.84+.31*rand(),.87+.24*rand(),.94+.14*rand())
  instance('Estate',new T.Color(colours[Math.floor(rand()*colours.length)]))
  shade.plant(x,z,3.6,2.7,.92)
 }
 // Existing footprints determine the direction of residential gardens.
 // Stagger their entrances, cypress groups and exposed parking bays.
 for(const [,seed,polygon] of houses as Footprint[]){
  const [x0,z0]=polygon[0],distance=Math.hypot(x0,z0)
  if(distance>(compact?758:977))continue
  const area=T.ShapeUtils.area(polygon.map(([x,z])=>new T.Vector2(x,z)))
  for(let j=0;j<polygon.length;j++){
   const [x,z]=polygon[j],[endX,endZ]=polygon[(j+1)%polygon.length]
   const l=Math.hypot(endX-x,endZ-z)
   if(l<8)continue
   const u=(endX-x)/l,v=(endZ-z)/l,nx=area>0?v:-v,nz=area>0?-u:u
   const cool=rand()>.46
   for(let a=2+rand()*6;a<l-1;a+=5+rand()*8){
    const r=6.1+rand()*7.24
    const X=x+u*a,Z=z+v*a
    if(cool||rand()>.32){
     const species=(seed+j)%8===0?'Cypress':rand()>.63?'Pine':'Carob'
     if(!compact||rand()>.23)plant(species,X+r*nx,Z+r*nz,4.8+rand()*6.8,.09)
    }
    if(!cool&&distance<710){
     const yaw=Math.atan2(v,u)
     for(let k=0;k<2;k++)if(rand()>.26)parked(X+5.3*nx+u*k*4.89,Z+5.3*nz+v*k*4.89,yaw)
    }
   }
  }
 }
 // Tall pines punctuate the lee sides of gullies below the upper streets.
 // The telephoto camera on Carmel retains its unobstructed sea sightline.
 for(let i=0;i<(compact?117:179);i++){
  const x=-268-rand()*562,z=-770+rand()*1380
  if(floor(x,z)<12)continue
  const terrain=floor(x+16,z)-floor(x-16,z)
  for(let j=0;j<5;j++){
   const X=x+(rand()-.5)*39,Z=z+(rand()-.5)*26
   plant(j===2?'Carob':'Pine',X,Z,3.9+rand()*5.91,Math.abs(terrain)>4.12?.36:.09)
  }
 }
 // Two planted verges and slender service lights in 085. The surveyed
 // railway and the span of its footbridge remain in yardSurveyTransit.ts.
 for(let along=-561;along<448;along+=17+rand()*18){
  for(const offset of [-12.36,13.82]){
   const t=along+rand()*7
   if(t> -18&&t<43)continue
   const [x,z]=boulevard(t,offset)
   const h=7.1+rand()*3.3
   plant(rand()>.28?'RoadPalm':'Carob',x,z,h)
  }
 }
 for(let t=-581;t<471;t+=31){
  if(t> -19&&t<31)continue
  const [x,z]=boulevard(t,0),y=floor(x,z),h=7.73
  p.set(x,y+h*.49,z);q.identity();scale.set(.133,h,.133)
  poles.push(new T.Matrix4().compose(p,q,scale))
  p.y=y+h-.13;q.setFromAxisAngle(up,-.81);scale.set(3.51,.14,.18)
  poles.push(new T.Matrix4().compose(p,q,scale))
 }
 const lamp=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({name:'distant · roadside lights',color:0x858680,roughness:.73}),poles.length)
 poles.forEach((pose,i)=>lamp.setMatrixAt(i,pose));lamp.name=lamp.material.name
 root.add(lamp)
 const canopy=new T.MeshStandardMaterial({name:'distant · mixed groves',side:T.DoubleSide,alphaToCoverage:true,alphaTest:.29,vertexColors:true,roughness:.91,envMapIntensity:.48,map:bark})
 canopy.onBeforeCompile=s=>{
  coveredSamples(s)
  s.uniforms.sprayAtlas={value:leafAtlas}
  s.vertexShader='centroid varying vec3 crownPoint; centroid varying float clusterLeaf;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   clusterLeaf=step(color.r,color.g);
   vec3 foot=instanceMatrix[3].xyz;
   float variant=fract(dot(foot.xz,vec2(.87,-.93)));
   float lean=position.y*position.y;
   transformed.x+=lean*(variant-.51)*.19;
   transformed.z+=lean*(.42-fract(foot.z*.931))*.14;
   crownPoint=(instanceMatrix*vec4(transformed,1.)).xyz;`)
  s.fragmentShader='uniform sampler2D sprayAtlas;centroid varying vec3 crownPoint; centroid varying float clusterLeaf;\n'+s.fragmentShader.replace('#include <map_fragment>',`
   vec2 p=vec2(crownPoint.x+.68*crownPoint.z,crownPoint.y+.31*crownPoint.z)*.16;
   // Different cross sections of the same canopy are visible to the
   // eye and water. Rough silhouettes are independent of view azimuth.
   vec3 grain=texture2D(map,p*.52,-1.58).rgb;
   vec3 cut=texture2D(map,p*.118+grain.gr*.021,-1.63).rgb;
   float edge=1.-abs(dot(normalize(vNormal),normalize(vViewPosition)));
   // Break up the canopy using the existing local crown study. Two
   // non-aligned phases keep the coarser branch structure at long range.
   vec2 fold=vec2(crownPoint.x-.42*crownPoint.z,crownPoint.y+.61*crownPoint.z);
   vec2 canopyTile=vec2(.621,.894)+vec2(.075,.057)*sin(fold*1.47+grain.rg*.87);
   vec4 sprays=texture2D(sprayAtlas,canopyTile,-1.09);
   vec2 broadTile=vec2(.122,.892)+vec2(.071,.058)*sin(fold*.69+cut.gr*1.91);
   vec4 broad=texture2D(sprayAtlas,broadTile,-1.24);
   float twig=clamp(1.42*sprays.g+1.01*broad.g+.31*sprays.a+.33*broad.a,.03,1.43);
   float opening=clamp(.44+.51*twig+3.07*(grain.g-.135)+1.63*(cut.r-.117)-.68*edge,0.,1.);
   float leaf=clusterLeaf;
   diffuseColor.a*=mix(1.,opening,leaf);
   float canopyShade=clamp(.08+2.73*grain.g+2.13*cut.r,.31,1.21);
   float sprayLight=clamp(1.+4.31*(sprays.g-.092)+3.92*(broad.g-.097),.42,1.66);
   diffuseColor.rgb*=canopyShade*vec3(.99,1.,.93)*mix(.89,(.37+1.08*twig)*sprayLight,leaf);`)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    vec3 lobe=vec3(grain.r-cut.r,sprays.g-broad.g,twig-.79)*2.79*clusterLeaf;
    normal=normalize(normal+lobe-dot(lobe,normal)*normal);`)
   .replace('#include <opaque_fragment>',`
    outgoingLight+=vec3(.009,.013,.006)*min(1.24,twig);
    #include <opaque_fragment>`)
 }
 const streetPalm=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.83,envMapIntensity:.76,name:"distant · avenue palms"})
 streetPalm.onBeforeCompile=coveredSamples
 const vehicle=new T.MeshStandardMaterial({flatShading:true,name:'distant · parked vehicles',side:T.DoubleSide,vertexColors:true,roughness:.48})
 vehicle.onBeforeCompile=coveredSamples
 for(const {kind,items} of samples.values()){
  const batch=new T.InstancedMesh(studies[kind],kind==='Estate'?vehicle:kind==='RoadPalm'?streetPalm:canopy,items.length)
  batch.name='distant · '+kind
  items.forEach(({matrix,color},i)=>{batch.setMatrixAt(i,matrix);batch.setColorAt(i,color)})
  batch.computeBoundingSphere()
  batch.boundingSphere!.radius+=2
  root.add(batch)
 }
 samples.clear();poles.length=0;nearby.clear()
 return root
}
