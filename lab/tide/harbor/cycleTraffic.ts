import * as T from 'three'
import {cycleStart,cycleEnd,cyclePoint} from './cycleProfile'
import {detailedCars} from './roadDetail'
import {distantCar,roadFinish,vehicleContact,vehicles,type Car} from './roadBody'
import type {Weather} from './cycleStreet'

// Four widely spaced passes on Hubert Humphrey Street. The first two
// vehicles go south on the sea side. Neither lane enters the cycleway.
export const humphreyTraffic=[
 {style:'Hatchback',tint:0xd2d6d8,start:757,speed:-11.81},
 {style:'Saloon',tint:0x3a5362,start:206,speed:-11.81},
 {style:'Estate',tint:0xded7cb,start:789,speed:10.85},
 {style:'Saloon',tint:0x793733,start:439,speed:10.85}
] as const
export const streetDistance=(v:typeof humphreyTraffic[number],time:number)=>
 cycleStart+T.MathUtils.euclideanModulo(v.start+v.speed*time-cycleStart,cycleEnd-cycleStart)
export const carOffset=(speed:number)=>speed>0?7.09:3.683
export function streetPose(){
 const a=new T.Vector3(),b=new T.Vector3(),forward=new T.Vector3(),side=new T.Vector3(),up=new T.Vector3()
 const p=new T.Vector3(),frame=new T.Matrix4(),vertical=new T.Vector3(0,1,0)
 return (style:Car,d:number,speed:number)=>{
  const [rear,front]=vehicles[style].axles,s=Math.sign(speed),cross=carOffset(speed)
  cyclePoint(d+s*rear,cross,a);cyclePoint(d+s*front,cross,b)
  forward.subVectors(b,a).normalize()
  side.crossVectors(forward,vertical).normalize();side.y=s*.014
  up.crossVectors(side,forward).normalize();side.crossVectors(forward,up)
  p.lerpVectors(a,b,-rear/(front-rear));p.y+=.071
  return frame.makeBasis(forward,up,side).setPosition(p)
 }
}

export function humphreyStreet(terrain:T.Group,yard:T.Object3D|undefined,wet:Weather){
 const root=new T.Group();root.name='Cycle / Hubert Humphrey Street'
 terrain.add(root)
 const material=roadFinish(wet),plans=humphreyTraffic
 const detail=detailedCars(root,yard,plans.length,material,wet)
 const {shade,params}=vehicleContact(plans.length,wet)
 shade.frustumCulled=false;root.add(shade)
 const shapes=new Map<Car,T.BufferGeometry>()
 const jobs=plans.map(({style,tint},i)=>{
  const {length,width,height,axles}=vehicles[style]
  params.setXYZW(i,length/2,width/2,height,.5*(axles[1]-axles[0]))
  if(!shapes.has(style))shapes.set(style,distantCar(style))
  const mesh=new T.InstancedMesh(shapes.get(style)!,material,1)
  mesh.name='Humphrey / '+style;mesh.frustumCulled=false
  const colour=new T.Color(tint)
  mesh.setColorAt(0,colour)
  root.add(mesh)
  return {colour,mesh}
 })
 const poseAt=streetPose(),p=new T.Vector3(),bounds=new T.Sphere(p,3.6)
 const view=new T.Matrix4(),volume=new T.Frustum(),scale=new T.Vector3()
 const eye=new T.Vector3()
 return (t:number,cam:T.PerspectiveCamera)=>{
  eye.copy(cam.position).applyMatrix4(view.copy(terrain.matrixWorld).invert())
  volume.setFromProjectionMatrix(view.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).multiply(terrain.matrixWorld))
  detail?.reset();shade.count=0
  const focal=Math.tan(cam.fov*Math.PI/360)
  for(let i=0;i<plans.length;i++){
   const v=plans[i],{colour,mesh}=jobs[i],d=streetDistance(v,t)
   mesh.visible=false
   const pose=poseAt(v.style,d,v.speed)
   p.setFromMatrixPosition(pose)
   const range=p.distanceTo(eye)
   if(!volume.intersectsSphere(bounds)||range*focal>224)continue
   // The illustrated roadway continues round the bend off the detail
   // strip. Taper vehicles only there, never within the tracking shot.
   const extent=T.MathUtils.smoothstep(Math.min(d-cycleStart,cycleEnd-d),3,19)
   if(extent<.001)continue
   pose.scale(scale.setScalar(extent))
   if(detail&&range*focal<31&&range<126){
    detail.place(v.style,pose,colour,-Math.sign(v.speed)*d/vehicles[v.style].radius,i+28)
   }else{
    mesh.visible=true;mesh.setMatrixAt(0,pose);mesh.instanceMatrix.needsUpdate=true
   }
   pose.elements[13]+=.018
   const {length,width,height,axles}=vehicles[v.style]
   params.setXYZW(shade.count,length/2,width/2,height,.5*(axles[1]-axles[0]))
   shade.setMatrixAt(shade.count++,pose)
  }
  detail?.flush()
  shade.visible=shade.count>0
  shade.instanceMatrix.needsUpdate=params.needsUpdate=true
 }
}
