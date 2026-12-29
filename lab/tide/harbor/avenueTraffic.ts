import * as T from 'three'
import {boulevard} from './distantTerrain'
import {coveredSamples} from './distantCentroid'

type RoadHeight=(x:number,z:number)=>number
type Point=[number,number,number]
type Style=0|1|2
const palette=[0xdedcd2,0x777d81,0xbeb9b2,0x5d6d76,0x4b5358,0x837066,0x683e39,0x384952,0xeeeae5]
const lanes=[{offset:6.10,speed:15.74,n:16},{offset:2.65,speed:19.53,n:9},
 {offset:-2.65,speed:-20.68,n:10},{offset:-6.10,speed:-16.22,n:14}]
const start=-660,stop=610
export function avenueProfile(height:RoadHeight,offset:number){
 // Regular distance samples follow the revised alignment including the
 // two transitions under the bridge. Heights come from the actual triangles.
 const points:T.Vector3[]=[],s=[0]
 for(let t=start;t<=stop;t+=2){
  const [x,z]=boulevard(t,offset)
  const p=new T.Vector3(x,height(x,z),z)
  if(points.length)s.push(s.at(-1)!+p.distanceTo(points.at(-1)!))
  points.push(p)
 }
 const length=s.at(-1)!
 function sample(d:number,out:T.Vector3){
  let i=0,j=s.length-1
  while(j>i+1){const mid=(i+j)>>1;if(s[mid]<d)i=mid;else j=mid}
  out.lerpVectors(points[i],points[j],T.MathUtils.clamp((d-s[i])/(s[j]-s[i]),0,1))
  return out
 }
 return {length,sample}
}

export function trafficSchedule(height:RoadHeight){
 let seed=8507
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296
 return lanes.flatMap(({offset,n,speed},lane)=>{
  const {sample,length}=avenueProfile(height,offset)
  const phase=random()
  return Array.from({length:n},(_,i)=>{
   const gap=(i+phase+.64*(random()-.5))*length/n
   const style:Style=Math.abs(offset)>4&&i%7===2?2:random()<.41?1:0
   const tint=new T.Color(palette[Math.floor(random()*palette.length)])
   if(style===2)tint.set(0xb5bab9)
   return {lane,offset,length,speed,style,tint,sample,scale:.94+.12*random(),
    distance:(t:number)=>T.MathUtils.euclideanModulo(gap+t*speed,length)}
  })
 })
}

// Only distant in the reachable world. A different silhouette, window
// belt and headlamp position distinguish each type at telephoto scale.
function outline(style:Style){
 const verts:number[]=[],colors:number[]=[],indices:number[]=[]
 function polygon(points:Point[],c:Point){
  const k=verts.length/3
  for(const p of points){verts.push(...p);colors.push(...c)}
  for(let i=1;i<points.length-1;i++)indices.push(k,k+i,k+i+1)
 }
 const glass:Point=[.114,.172,.214],body:Point=[.84,.836,.82],roof:Point=[1,1,1]
 const tail:Point=[.42,.038,.02],lens:Point=[1.36,1.37,1.28],tire:Point=[.021,.021,.024]
 const back=style===2?-2.72:-2.08,front=style===2?2.43:2.06
 // y, half width, rear, nose
 const hull:[number,number,number,number][]=[
  [.115,.74,back+.18,front-.18],[.38,.877,back,front],[.78,.86,back+.017,front-.06],[.904,.818,back+.14,front-.37],
  [.95,.794,style===0?-1.61:back+.144,1.19],
  [style===2?1.76:1.36,.705,style===0?-1.07:back+.224,.56],
  [style===2?1.94:1.467,.664,style===0?-.98:back+.28,.426]]
 const rings=hull.map(([y,x,a,b]):Point[]=>[[-x,y,a],[-x,y,b],[x,y,b],[x,y,a]])
 for(let r=1;r<rings.length;r++){
  const a=rings[r-1],b=rings[r]
  for(let j=0;j<4;j++){
   const k=(j+1)%4
   polygon([a[j],a[k],b[k],b[j]],r===5?glass:r===1?[.21,.223,.24]:body)
  }
 }
 polygon(rings.at(-1)!,roof)
 for(const side of [-1,1]){
  const x=.907*side
  for(const axle of [back+.76,front-.686]){
   const circle:Point[]=[]
   for(let j=0;j<10;j++){
    const a=j*Math.PI/5
    circle.push([x,.326+.318*Math.sin(a),axle+.318*Math.cos(a)])
   }
   polygon(circle,tire)
   polygon(circle.map(([,y,z])=>[x+.012*side,.326+(y-.326)*.46,axle+(z-axle)*.46]),[.44,.45,.46])
  }
  // Recessed belt, slim sill and door glass dividers read at about
  // ten projected pixels long. The grille follows the front station.
  polygon([[side*.883,.29,back+.23],[side*.883,.29,front-.31],[side*.883,.34,front-.31],[side*.883,.34,back+.23]],[.08,.09,.1])
  polygon([[side*.825,.897,back+.21],[side*.825,.897,front-.52],[side*.825,.938,front-.52],[side*.825,.938,back+.21]],[.135,.149,.17])
  const h=hull[5][0]
  for(const z of style===2?[-1.084,.15]:[-.25]){
   polygon([[side*.803,.94,z],[side*.803,.94,z+.09],[side*.713,h,z+.11],[side*.713,h,z]],body)
  }
  for(const [z,c] of [[back-.014,tail],[front+.012,lens]] as [number,Point][]){
   polygon([[.42*side,.58,z],[.81*side,.58,z],[.81*side,.749,z],[.42*side,.749,z]],c)
  }
 }
 polygon([[-.405,.42,front+.02],[.405,.42,front+.02],[.405,.642,front+.02],[-.405,.642,front+.02]],tire)
 polygon([[-.193,.39,back-.035],[.193,.39,back-.035],[.193,.51,back-.035],[-.193,.51,back-.035]],[.77,.56,.14])
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.setIndex(indices);g.computeVertexNormals()
 return g
}

export function coastalTraffic(root:T.Group,height:RoadHeight){
 const plans=trafficSchedule(height)
 const material=new T.MeshStandardMaterial({name:'Avenue / traffic',vertexColors:true,roughness:.45,metalness:.19,side:T.DoubleSide})
 material.onBeforeCompile=coveredSamples
 const bounds=new T.Sphere(new T.Vector3(-280,12,16),923)
 const batches=([0,1,2] as const).map(kind=>{
  const batch=new T.InstancedMesh(outline(kind),material,plans.filter(p=>p.style===kind).length)
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
  batch.boundingSphere=bounds.clone();batch.name='Coastal road / '+kind
  root.add(batch);return batch
 })
 const shade=new T.InstancedMesh(new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),
  new T.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:`
   varying vec2 patchUV;
   void main(){patchUV=position.xz;gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 patchUV;void main(){
    gl_FragColor=vec4(.014,.016,.019,(1.-smoothstep(.17,1.,dot(patchUV,patchUV)))*.65);}`}),plans.length)
 shade.name='Avenue / contact';shade.boundingSphere=bounds.clone()
 shade.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(shade)
 const frame=new T.Matrix4(),p=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3()
 const right=new T.Vector3(),up=new T.Vector3(),forward=new T.Vector3(),vertical=new T.Vector3(0,1,0)
 const scale=new T.Vector3(),tint=new T.Color(),counts=[0,0,0]
 function update(time:number){
  counts.fill(0)
  for(let i=0;i<plans.length;i++){
   const v=plans[i],d=v.distance(time),direction=Math.sign(v.speed)
   v.sample(d,p);v.sample(d-1.58*direction,a);v.sample(d+1.58*direction,b)
   forward.subVectors(b,a).normalize()
   right.crossVectors(vertical,forward).normalize()
   up.crossVectors(forward,right)
   // Fade the traffic into the two shoulders where detailed road paint ends.
   const extent=v.scale*T.MathUtils.smoothstep(Math.min(d,v.length-d),0,75)
   const index=counts[v.style]++
   const shadow=1-.42*(1-T.MathUtils.smoothstep(Math.abs((p.x+293.25)*-.72514+(p.z-62.23)*.68860+2.8-.738*(14.66-p.y)),1.42,2.18))
   batches[v.style].setColorAt(index,tint.copy(v.tint).multiplyScalar(shadow))
   p.y=Math.max(p.y,.5*(a.y+b.y))+.034
   frame.makeBasis(right,up,forward).scale(scale.setScalar(Math.max(.0001,extent))).setPosition(p)
   batches[v.style].setMatrixAt(index,frame)
   frame.scale(scale.set(1.48,1,v.style===2?3.96:3.13))
   shade.setMatrixAt(i,frame)
  }
  for(const mesh of batches){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor!.needsUpdate=true}
  shade.instanceMatrix.needsUpdate=true
 }
 update(0)
 return update
}
