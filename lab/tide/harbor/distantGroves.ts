import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import grovesUrl from './distant-groves.glb?url'
import twigsURL from './foliage.png'
import {canopyGeometry,treeFinish} from './carmelCrowns'
import {avenuePalm,avenuePalmMaterial} from './avenuePalm'
import {boulevard} from './distantTerrain'
import {parkedTraffic} from './avenueTraffic'
import {roadside} from './roadside'
import type {Terrain} from './landscapeHabitat'
import type {RidgeContact} from './ridgeContact'
import houses from './landscapeCity.json'

type Plant='Pine'|'Carob'|'RoadPalm'|'Cypress'
type Sample={matrix:T.Matrix4,color:T.Color}
type Footprint=[number,number,number[][]]

export async function groveStudies(){
 const [asset,twigs]=await Promise.all([
  new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(grovesUrl),
  new T.TextureLoader().loadAsync(twigsURL)
 ])
 twigs.colorSpace=T.SRGBColorSpace
 function mesh(key:Plant|'Estate'){
  const part=asset.scene.getObjectByName(key)
  if(!(part instanceof T.Mesh))throw Error('Missing district study '+key)
  return part.geometry as T.BufferGeometry
 }
 const compact=matchMedia('(pointer: coarse)').matches||innerWidth<650
 const tree=(kind:'Pine'|'Carob'|'Cypress')=>canopyGeometry(mesh(kind),kind,compact)
 return {twigs,Pine:tree('Pine'),Carob:tree('Carob'),Cypress:tree('Cypress'),RoadPalm:avenuePalm(compact),Estate:mesh('Estate')}
}

export function districtGroves(studies:Awaited<ReturnType<typeof groveStudies>>,floor:Terrain,
 blocked:(x:number,z:number)=>number,shade:RidgeContact,bark:T.Texture,leafAtlas:T.Texture,wind:{value:number}){
 const root=new T.Group()
 root.name='distant · Carmel districts'
 const compact=matchMedia('(pointer: coarse)').matches||innerWidth<650
 const samples=new Map<string,{kind:Plant|'Estate',items:Sample[]}>()
 const q=new T.Quaternion(),p=new T.Vector3(),scale=new T.Vector3(),angle=new T.Euler()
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
  const color=new T.Color(.68,.91,.74).lerp(palm?new T.Color(.98,.95,.84):new T.Color(1.12,1.0,.80),Math.min(1,salt+.66*rand()))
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
 roadside(root,floor,shade)
 const canopy=treeFinish(bark,leafAtlas,studies.twigs,wind)
 const streetPalm=avenuePalmMaterial(wind)
 for(const {kind,items} of samples.values()){
  if(kind==='Estate'){parkedTraffic(root,items,floor,shade);continue}
  const batch=new T.InstancedMesh(studies[kind],kind==='RoadPalm'?streetPalm:canopy,items.length)
  batch.name='distant · '+kind
  items.forEach(({matrix,color},i)=>{batch.setMatrixAt(i,matrix);batch.setColorAt(i,color)})
  batch.computeBoundingSphere()
  batch.boundingSphere!.radius+=2
  root.add(batch)
 }
 samples.clear();nearby.clear()
 return root
}
