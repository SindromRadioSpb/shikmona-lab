import * as T from 'three'
import {cars,deckShade,ink,RoadMesh,seated,sides,vehicles,type Car,type RoadWeather} from './roadBody'

/** Fictional SH registrations and the Hebrew taxi sign. One 512-pixel
 * sheet is shared by the close bodies and independent of their paint. */
function registrations(capacity:number,wet:RoadWeather){
 if(typeof document==='undefined')return
 const image=document.createElement('canvas')
 image.width=image.height=512
 const ctx=image.getContext('2d')!
 ctx.textAlign='center';ctx.textBaseline='middle'
 for(let i=0;i<60;i++){
  const x=128*(i%4),y=32*Math.floor(i/4)
  ctx.fillStyle='#edae25';ctx.fillRect(x,y,128,32)
  ctx.fillStyle='#1c4c86';ctx.fillRect(x+1,y+1,14,30)
  ctx.fillStyle='#e6ebfc';ctx.font='bold 9px Arial';ctx.fillText('IL',x+8,y+21)
  ctx.fillStyle='#231f1d';ctx.font='bold 23px monospace'
  ctx.fillText('SH-'+(124+13*i)+'-'+((17*i+3)%10),x+72,y+17,104)
 }
 ctx.fillStyle='#24231e';ctx.font='bold 30px Arial';ctx.fillText('מונית',64,496,110)
 ctx.fillStyle='#11161d';ctx.font='bold 29px Arial';ctx.fillText('מונית',192,495,122)
 ctx.fillStyle='#ad3e26';ctx.fillRect(143,508,97,3)
 const map=new T.CanvasTexture(image);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const mat=new T.MeshStandardMaterial({map,roughness:.38,alphaTest:.35})
 mat.onBeforeCompile=shader=>{
  deckShade(shader,wet)
  shader.vertexShader='attribute float mark;\n'+shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
   vec2 corner=vec2(mod(mark,4.),15.-floor(mark/4.));
   vMapUv=(corner+vec2(.012,.053)+uv*vec2(.976,.894))/vec2(4.,16.);`)
 }
 const g=new T.PlaneGeometry(1,1)
 const labels=new T.InstancedBufferAttribute(new Float32Array(capacity*6),1)
 labels.setUsage(T.DynamicDrawUsage);g.setAttribute('mark',labels)
 return {mat,g,labels}
}

/** Reuse the exact geometry already loaded for the institute forecourt.
 * Source models by w1379, Edinburgh Through the Lens, CC BY 4.0.
 * See docs/WORLD-VEHICLES-RU.md and docs/ROAD-TRAFFIC.md for attribution. */
export function detailedCars(root:T.Group,yard:T.Object3D|undefined,capacity:number,finish:T.Material,wet:RoadWeather){
 const parking=yard?.getObjectByName('Shikmona parking')
 if(!parking)return
 const meshes:T.InstancedMesh[]=[]
 function batch(g:T.BufferGeometry,mat:T.Material,name:string,n:number){
  const mesh=new T.InstancedMesh(g,mat,n)
  mesh.name='Avenue / '+name
  mesh.boundingSphere=new T.Sphere(new T.Vector3(-280,12,16),940)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  meshes.push(mesh);root.add(mesh)
  return mesh
 }
 function part(key:string,kind:string){
  const source=parking!.getObjectByName('Parking · '+key+'_'+kind) as T.InstancedMesh<T.BufferGeometry,T.MeshStandardMaterial>
  const mat=source.material.clone()
  const wheel=key.endsWith('Wheel')
  // Keep forecourt glass, tread and enamel finishes. Apply the bridge to
  // all parts, including glass, and brighten only the actual lamp lenses.
  mat.onBeforeCompile=(shader,renderer)=>{
   source.material.onBeforeCompile(shader,renderer)
   deckShade(shader,wet)
   if(kind==='Metal'&&!wheel){
    const mask='centroid varying vec3 housing;varying float lightsOn;\n'
    shader.vertexShader=mask+shader.vertexShader
     .replace('#include <begin_vertex>','#include <begin_vertex>\nhousing=position;lightsOn=step(.98,instanceColor.r);')
    shader.fragmentShader=mask+shader.fragmentShader
     .replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      float lampMask=step(1.88,housing.x)*step(.49,housing.y)*step(housing.y,.717)*step(.426,abs(housing.z));
      float lens=lampMask*smoothstep(.23,.48,diffuseColor.b);
      float tail=step(housing.x,-1.91)*step(.58,housing.y)*step(.415,abs(housing.z))*step(diffuseColor.b*4.,diffuseColor.r);
      totalEmissiveRadiance+=lightsOn*(vec3(1.,.944,.861)*lens*(.76+.63*roadRain)+vec3(.44,.014,.005)*tail);`)
   }
  }
  // The same GLSL wrapper closes over four independent material shaders.
  mat.customProgramCacheKey=()=>source.material.customProgramCacheKey()+'/avenue/'+kind+(wheel?'/wheels':'')
  return batch(source.geometry,mat,key+' '+kind,capacity*(wheel?4:1))
 }
 const shells=new Map(cars.map(kind=>[kind,{
  paint:part(kind,'Paint'),trim:part(kind,'Trim'),metal:part(kind,'Metal'),glass:part(kind,'Glazing')
 }]))
 const wheels=['Wheel','CompactWheel'].map(name=>[part(name,'Metal'),part(name,'Trim')])
 const fittings=(kind:Car)=>{
  const m=new RoadMesh()
  // Obscured through two glossy surfaces, the dark driver and wheel
  // still prevent the sky showing all the way across the cabin.
  const x=kind==='Hatchback'?.173:.298
  seated(m,x,1.012,-.375,0x40465a,0x312a28,true)
  return batch(m.build(),finish,kind+' detail',capacity)
 }
 const details=new Map(cars.map(kind=>[kind,fittings(kind)]))
 const wheel=new T.Matrix4(),rotation=new T.Matrix4()
 const sheet=registrations(capacity,wet)
 const signs=sheet?batch(sheet.g,sheet.mat,'registration',capacity*6):undefined
 const tag=new T.Matrix4(),size=new T.Vector3()
 function mark(pose:T.Matrix4,id:number,x:number,y:number,z:number,w:number,h:number,angle:number){
  if(!signs||!sheet)return
  tag.makeRotationY(angle).scale(size.set(w,h,1)).setPosition(x,y,z)
  sheet.labels.setX(signs.count,id)
  signs.setMatrixAt(signs.count++,tag.premultiply(pose))
 }
 function reset(){for(const mesh of meshes)mesh.count=0}
 const ignition=new T.Color(1,1,1),off=new T.Color(.965,.965,.965)
 for(const shell of shells.values())shell.metal.setColorAt(0,ignition)
 function place(style:Car,pose:T.Matrix4,tint:T.Color,turn:number,id:number,taxi=false,parked=false){
  const shell=shells.get(style)!
  shell.paint.setColorAt(shell.paint.count,tint)
  shell.paint.setMatrixAt(shell.paint.count++,pose)
  shell.trim.setMatrixAt(shell.trim.count++,pose)
  shell.glass.setMatrixAt(shell.glass.count++,pose)
  shell.metal.setColorAt(shell.metal.count,parked?off:ignition)
  shell.metal.setMatrixAt(shell.metal.count++,pose)
  const detail=details.get(style)!
  if(!parked)detail.setMatrixAt(detail.count++,pose)
  const model=vehicles[style],pair=wheels[style==='Hatchback'?1:0]
  const x=model.length*.5
  mark(pose,id%60,x+.034,.426,0,.539,.115,Math.PI/2)
  mark(pose,id%60,-x+.015,.643,0,.539,.115,-Math.PI/2)
  if(taxi)for(const s of sides){
   mark(pose,60,-.162+s*.113,1.514,0,.325,.098,s*Math.PI/2)
   mark(pose,61,-.696,.578,.91*s,.474,.128,s>0?0:Math.PI)
  }
  for(const s of sides){
   wheel.makeRotationZ(turn)
   if(s>0)wheel.multiply(rotation.makeRotationY(Math.PI))
   for(let j=0;j<2;j++){
    wheel.setPosition(model.axles[j],model.radius,s*model.tracks[j]*.5)
    rotation.multiplyMatrices(pose,wheel)
    for(const mesh of pair)mesh.setMatrixAt(mesh.count++,rotation)
   }
  }
 }
 function flush(){
  if(sheet)sheet.labels.needsUpdate=true
  for(const mesh of meshes){
   mesh.visible=mesh.count>0
   if(!mesh.visible)continue
   mesh.instanceMatrix.needsUpdate=true
   if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
  }
 }
 return {reset,place,flush}
}

export function taxiMark(){
 const m=new RoadMesh()
 m.box(-.162,1.447,0,.24,.056,.395,ink)
 m.box(-.162,1.514,0,.212,.114,.36,0xffbd27,-.21)
 return m.build()
}
