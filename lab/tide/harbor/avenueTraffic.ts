import * as T from 'three'
import {boulevard} from './distantTerrain'
import {cars,distantCar,roadFinish,vehicleContact,vehicles,type RoadStyle,type RoadWeather} from './roadBody'
import {busFleet} from './haifaBus'
import {busStops,paveAvenue} from './roadside'
import {detailedCars,taxiMark} from './roadDetail'
import type {RidgeContact} from './ridgeContact'

type RoadHeight=(x:number,z:number)=>number
const palette=[0xdedcd2,0x777d81,0xbeb9b2,0x40576c,0xd7dad9,0x303539,0x683e39,0x384952,0xeeeae5,
 0xf2f3ef,0xa2abb1,0x932826,0xe5e7e1,0x385e67,0x33323a,0xbdbdba,0x334a62,0xd0c9ba,0x434952]
const lanes=[{offset:6.39,speed:14.13,n:20},{offset:2.65,speed:18.22,n:14},
 {offset:-2.65,speed:-18.74,n:15},{offset:-6.39,speed:-14.54,n:19}]
const start=-660,stop=610

export function avenueProfile(height:RoadHeight,offset:number){
 // Arc length, not the longitudinal survey parameter, controls speed.
 // Precompute road camber at the tyres from the actual rendered mesh.
 const points:T.Vector3[]=[],s=[0],roll:number[]=[]
 for(let t=start;t<=stop;t+=2){
  const [x,z]=boulevard(t,offset)
  const p=new T.Vector3(x,height(x,z),z)
  if(points.length)s.push(s.at(-1)!+p.distanceTo(points.at(-1)!))
  points.push(p)
 }
 const f=new T.Vector3()
 for(let i=0;i<points.length;i++){
  const p=points[i]
  f.subVectors(points[Math.min(i+1,points.length-1)],points[Math.max(i-1,0)]).normalize()
  roll.push((height(p.x-f.z,p.z+f.x)-height(p.x+f.z,p.z-f.x))*.5)
 }
 const length=s.at(-1)!
 function sample(d:number,out:T.Vector3){
  const i=interval(d)
  return out.lerpVectors(points[i],points[i+1],T.MathUtils.clamp((d-s[i])/(s[i+1]-s[i]),0,1))
 }
 // Keep the sample index of the bank interpolation separate from sample()
 // so scrubbing, resuming, and switching cameras all produce the same pose.
 function interval(d:number){
  let i=0,j=s.length-1
  while(j>i+1){const mid=(i+j)>>1;if(s[mid]<d)i=mid;else j=mid}
  return i
 }
 function bank(d:number){
  const i=interval(d)
  return T.MathUtils.lerp(roll[i],roll[i+1],T.MathUtils.clamp((d-s[i])/(s[i+1]-s[i]),0,1))
 }
 const at=(along:number)=>s[Math.round((along-start)*.5)]
 return {length,sample,bank,at}
}

// Use a time coordinate in free-running metres. The first B metres of it
// represent constant acceleration, the last B constant deceleration.
// Both cover B/2 physical metres. The remaining time is spent at the kerb.
function localService(length:number,speed:number,stop:number,first:number){
 const v=Math.abs(speed),direction=Math.sign(speed)
 const B=v*v/1.67,dwell=4.8,cycle=length+B+v*dwell
 const headway=T.MathUtils.euclideanModulo((first-stop)*direction,length)
 const phase=headway<B/2?Math.sqrt(2*B*headway):headway+B/2
 const tick=(t:number)=>T.MathUtils.euclideanModulo(phase+v*t,cycle)
 function travelled(u:number){
  if(u<B)return u*u/(2*B)
  if(u<length)return u-.5*B
  const braking=Math.max(0,length+B-u)
  return length-braking*braking/(2*B)
 }
 function doors(t:number){
  const elapsed=(tick(t)-length-B)/v
  return T.MathUtils.smoothstep(elapsed,.43,1.25)*(1-T.MathUtils.smoothstep(elapsed,dwell-1.31,dwell-.45))
 }
 // Most following cars continue at cruise. The nearest vehicles
 // absorb more of the bus delay, without overtaking in the same lane.
 function distance(t:number,index:number,gap:number){
  const u=tick(t),cruise=(u+.5*v*dwell)*length/cycle
  const d=cruise+Math.exp(-.267*index)*(travelled(u)-cruise)-gap
  return T.MathUtils.euclideanModulo(stop+direction*d,length)
 }
 // Lights follow the physical braking and departure ramps.
 const braking=(t:number)=>tick(t)>=length
 function indicator(t:number){
  const u=tick(t)
  if(u>=length+.19*B&&u<length+B)return 1
  if(u>=cycle-.72*v||u<.67*B)return -1
  return 0
 }
 return {doors,distance,stop,period:cycle/v,braking,indicator}
}

export function trafficSchedule(height:RoadHeight){
 let seed=8507
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296
 return lanes.flatMap(({offset,n,speed},lane)=>{
  const {sample,bank,length,at}=avenueProfile(height,offset)
  const outside=Math.abs(offset)>4
  const first=at([32,-32,-20,228][lane])
  const service=outside?localService(length,speed,at(busStops[lane===0?0:1]),first):undefined
  return Array.from({length:n},(_,i)=>{
   // Right-hand traffic. Local buses keep to the rightmost lanes,
   // while the inner lanes pass them. The larger gap ahead of the bus
   // absorbs the maximum relative displacement of its braking cycle.
   const jitter=i?((service?.195:.32)*(random()-.5)):0
   const gap=(i+jitter)*(service?(length-139)/(n-1):length/n)
   const taxi=outside?i===4||i===13:i===7
   const draw=random()
   const style:RoadStyle=outside&&!i?'Bus':taxi||draw<.423?'Saloon':draw<.779?'Hatchback':'Estate'
   const tint=new T.Color(palette[Math.floor(random()*palette.length)])
   if(style==='Bus')tint.set(0xffffff)
   if(taxi)tint.set(0xf6f5ef)
   const phase=i?random()*Math.PI*2:0,rate=.206+.106*random()
   const scale=style==='Bus'?1:.969+.061*random()
   function distance(time:number){
    const variation=2.4*Math.sin(phase+rate*time)
    if(service)return service.distance(time,i,gap+(i?variation:0))
    return T.MathUtils.euclideanModulo(first+gap+time*speed+variation,length)
   }
   return {lane,offset,length,speed,style,taxi,tint,sample,bank,scale,distance,service}
  })
 })
}

// Six degrees of freedom are resolved from two axle contacts and the
// crossfall. The unscaled X axis points forward and Z points right.
function roadFrame(){
 const right=new T.Vector3(),up=new T.Vector3(),forward=new T.Vector3(),vertical=new T.Vector3(0,1,0)
 const dimension=new T.Vector3(),centre=new T.Vector3(),pose=new T.Matrix4()
 return (rear:T.Vector3,front:T.Vector3,camber:number,style:RoadStyle,scale:number)=>{
  forward.subVectors(front,rear).normalize()
  right.crossVectors(forward,vertical).normalize()
  right.y=camber
  up.crossVectors(right,forward).normalize()
  right.crossVectors(forward,up)
  const axles=vehicles[style].axles
  centre.lerpVectors(rear,front,-axles[0]/(axles[1]-axles[0]))
  centre.y+=.002
  return pose.makeBasis(forward,up,right).scale(dimension.setScalar(scale)).setPosition(centre)
 }
}

/** The housing survey supplies candidate sites and street directions.
 * Keep each accepted bay clear of adjacent vehicles and sharp slopes. */
export function parkedTraffic(root:T.Group,sites:{matrix:T.Matrix4,color:T.Color}[],height:RoadHeight,shade:RidgeContact){
 const material=roadFinish({value:0},true)
 const batches=cars.map(kind=>{
  const mesh=new T.InstancedMesh(distantCar(kind,true),material,sites.length)
  mesh.geometry.setAttribute('nearCar',new T.InstancedBufferAttribute(new Float32Array(sites.length),1))
  mesh.name='Haifa / parked '+kind;mesh.count=0
  return mesh
 })
 const occupied:T.Vector3[]=[],frame=roadFrame()
 const dir=new T.Vector3(),p=new T.Vector3(),rear=new T.Vector3(),front=new T.Vector3()
 const corner=new T.Vector3()
 for(let i=0;i<sites.length;i++){
  const {matrix,color}=sites[i],k=i%3,style=cars[k]
  const {axles,tracks}=vehicles[style]
  p.setFromMatrixPosition(matrix)
  if(occupied.some(q=>(p.x-q.x)**2+(p.z-q.z)**2<4.84**2))continue
  dir.setFromMatrixColumn(matrix,0);dir.y=0;dir.normalize()
  if(i%5===0||i%5===3)dir.negate()
  rear.copy(p).addScaledVector(dir,axles[0]);rear.y=height(rear.x,rear.z)
  front.copy(p).addScaledVector(dir,axles[1]);front.y=height(front.x,front.z)
  const bank=.5*(height(p.x-dir.z,p.z+dir.x)-height(p.x+dir.z,p.z-dir.x))
  if(Math.abs(bank)>.109||Math.abs(front.y-rear.y)>.235)continue
  const pose=frame(rear,front,bank,style,1)
  let error=0
  for(const side of [-1,1])for(const j of [0,1]){
   corner.set(axles[j],0,side*.5*tracks[j]).applyMatrix4(pose)
   error=Math.max(error,Math.abs(height(corner.x,corner.z)-corner.y))
  }
  if(error>.044)continue
  occupied.push(p.clone())
  const mesh=batches[k]
  mesh.setColorAt(mesh.count,color);mesh.setMatrixAt(mesh.count++,pose)
  shade.plant(p.x,p.z,3.3,2.61,.91)
 }
 for(const mesh of batches){
  mesh.computeBoundingSphere()
  root.add(mesh)
 }
}

export function coastalTraffic(root:T.Group,height:RoadHeight,observer?:T.PerspectiveCamera,wet:RoadWeather={value:0},yard?:T.Object3D,slab?:T.Texture){
 if(slab)paveAvenue(root,slab,wet)
 const plans=trafficSchedule(height),finish=roadFinish(wet)
 const bounds=new T.Sphere(new T.Vector3(-280,12,16),941)
 const batches=cars.map(kind=>{
  const batch=new T.InstancedMesh(distantCar(kind),finish,plans.filter(p=>p.style===kind).length)
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
  batch.boundingSphere=bounds.clone();batch.name='Coastal road / '+kind
  root.add(batch);return batch
 })
 const fleet=new T.Group();fleet.name='Avenue / local fleet';root.add(fleet)
 const details=detailedCars(fleet,yard,plans.length+8,finish,wet)
 const parking=cars.flatMap(kind=>{
  const mesh=root.getObjectByName('Haifa / parked '+kind)
  if(!(mesh instanceof T.InstancedMesh))return []
  const level=mesh.geometry.attributes.nearCar as T.InstancedBufferAttribute
  const poses=Array.from({length:mesh.count},(_,i)=>{
   const pose=new T.Matrix4(),color=new T.Color()
   mesh.getMatrixAt(i,pose);mesh.getColorAt(i,color)
   return {pose,color,centre:new T.Vector3().setFromMatrixPosition(pose)}
  })
  return [{level,poses,kind}]
 })
 const bus=busFleet(fleet,plans.filter(v=>v.style==='Bus').length,finish,wet)
 const taxi=new T.InstancedMesh(taxiMark(),finish,plans.filter(v=>v.taxi).length)
 taxi.name='Haifa / taxi';taxi.boundingSphere=bounds.clone();fleet.add(taxi)
 const {shade,params}=vehicleContact(plans.length,wet)
 shade.boundingSphere=bounds.clone();fleet.add(shade)
 for(let i=0;i<plans.length;i++){
  const {length,width,height,axles}=vehicles[plans[i].style]
  params.setXYZW(i,length*.5,width*.5,height,.5*(axles[1]-axles[0]))
 }
 const frame=roadFrame(),p=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3()
 const eye=new T.Vector3(),inverse=new T.Matrix4(),steer=new T.Matrix4()
 const frustum=new T.Frustum(),boundsCar=new T.Sphere(new T.Vector3(),3.5)
 const close=(p:T.Vector3,limit:number)=>{
  if(eye.distanceToSquared(p)>=limit*limit)return false
  boundsCar.center.copy(p)
  return frustum.intersectsSphere(boundsCar)
 }
 const compact=typeof matchMedia!=='undefined'&&(matchMedia('(pointer: coarse)').matches||innerWidth<650)
 const profile=plans.map(v=>v.style==='Bus'?undefined:batches[cars.indexOf(v.style)])
 function update(time:number,camera=observer){
  // Near bodies use the already resident institute models. Outside their
  // useful angular size the entire four-lane flow needs only three shells.
  let limit=0
  if(camera&&details){
   eye.copy(camera.position).applyMatrix4(inverse.copy(root.matrixWorld).invert())
   camera.updateMatrixWorld()
   frustum.setFromProjectionMatrix(inverse.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(root.matrixWorld))
   limit=Math.min(compact?66:118,(compact?19:32)/Math.tan(camera.fov*Math.PI/360))
  }
  details?.reset()
  for(const mesh of batches)mesh.count=0
  let buses=0,taxis=0
  for(let i=0;i<plans.length;i++){
   const v=plans[i],d=v.distance(time),direction=Math.sign(v.speed)
   const {axles,radius}=vehicles[v.style]
   v.sample(d,p)
   v.sample(d+axles[0]*v.scale*direction,a)
   v.sample(d+axles[1]*v.scale*direction,b)
   // Taper only outside the visible core of the illustrated road.
   const extent=v.scale*Math.max(.0001,T.MathUtils.smoothstep(Math.min(d,v.length-d),0,66))
   const pose=frame(a,b,direction*v.bank(d),v.style,extent)
   const wheelAngle=-direction*d/(radius*v.scale)
   if(v.style==='Bus'){
    const service=v.service!
    // Ease up to the kerb over the last 23 m. A 19 cm horizontal gap
    // remains between the swept door sill and the raised platform.
    const progress=T.MathUtils.clamp((Math.abs(d-service.stop)-4)/23,0,1)
    const toward=.516*(1-T.MathUtils.smoothstep(progress,0,1))
    for(let j=0;j<3;j++)pose.elements[12+j]+=toward*pose.elements[8+j]
    const turn=.516*6*progress*(1-progress)*direction*Math.sign(d-service.stop)/23
    pose.multiply(steer.makeRotationY(Math.atan(turn)))
    const flash=Math.sin(time*8.65)>0?service.indicator(time):0
    bus.set(buses++,pose,wheelAngle,service.doors(time),service.braking(time),flash)
   }
   else if(details&&close(p,limit))details.place(v.style,pose,v.tint,wheelAngle,i,v.taxi)
   else{
    const batch=profile[i]!
    batch.setColorAt(batch.count,v.tint)
    batch.setMatrixAt(batch.count++,pose)
   }
   if(v.taxi)taxi.setMatrixAt(taxis++,pose)
   pose.elements[13]+=.019
   shade.setMatrixAt(i,pose)
  }
  for(const mesh of batches){
   mesh.instanceMatrix.needsUpdate=true
   if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
  }
  if(details){
   let slots=compact?3:8
   for(const {level,poses,kind} of parking){
    let changed=false
    for(let i=0;i<poses.length;i++){
     const {centre,pose,color}=poses[i]
     const show=slots>0&&close(centre,limit*.72)
     if(show){details.place(kind,pose,color,0,plans.length+i,false,true);slots--}
     if(!!level.getX(i)!==show){level.setX(i,show?1:0);changed=true}
    }
    if(changed)level.needsUpdate=true
   }
  }
  taxi.instanceMatrix.needsUpdate=true
  shade.instanceMatrix.needsUpdate=true
  details?.flush()
  bus.flush()
 }
 update(0)
 return update
}
