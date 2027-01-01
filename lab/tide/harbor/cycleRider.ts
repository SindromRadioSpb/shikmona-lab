import * as T from 'three'
import type {GLTF} from 'three/addons/loaders/GLTFLoader.js'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {coveredSamples} from './distantCentroid'
import {ink,sides,type Point} from './roadBody'
import {Parts,cycleFinish,type bicycle,machine} from './cycleBike'

const X=new T.Vector3(1,0,0),Y=new T.Vector3(0,1,0)
const vector=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const point=(o:T.Object3D)=>o.getWorldPosition(vector())
const orientation=(o:T.Object3D)=>o.getWorldQuaternion(new T.Quaternion())

/** All constraints are expressed in the bicycle frame, before inclination
 * or the route transform. The lengths and bind orientation come from the
 * actual CC0 rider model. Rotation is solved anew and never accumulates. */
function hinge(upper:T.Object3D,lower:T.Object3D,end:T.Object3D,pole:T.Vector3){
 const base=point(upper),pivot=point(lower),tip=point(end)
 const parentInv=orientation(upper.parent!).invert()
 const u0=pivot.clone().sub(base),u1=tip.clone().sub(pivot)
 const lengthA=u0.length(),lengthB=u1.length()
 const q0=orientation(upper),q1=orientation(lower)
 u0.normalize();u1.normalize()
 const line=vector(),bend=vector(),aim=vector(),joint=vector()
 const first=new T.Quaternion(),second=new T.Quaternion()
 function solve(goal:T.Vector3,rotation:T.Quaternion){
  line.subVectors(goal,base)
  const d=T.MathUtils.clamp(line.length(),Math.abs(lengthA-lengthB)+.00001,lengthA+lengthB-.00001)
  line.normalize()
  const projection=(lengthA*lengthA-lengthB*lengthB+d*d)/(2*d)
  const height=Math.sqrt(Math.max(0,lengthA*lengthA-projection*projection))
  bend.copy(pole).addScaledVector(line,-pole.dot(line)).normalize()
  joint.copy(base).addScaledVector(line,projection).addScaledVector(bend,height)
  first.setFromUnitVectors(u0,aim.subVectors(joint,base).normalize()).multiply(q0)
  second.setFromUnitVectors(u1,aim.subVectors(goal,joint).normalize()).multiply(q1)
  upper.quaternion.multiplyQuaternions(parentInv,first)
  lower.quaternion.copy(first).invert().multiply(second)
  end.quaternion.copy(second).invert().multiply(rotation)
 }
 return {solve,base,lengthA,lengthB}
}

function helmet(){
 const m=new Parts(),shell=0xe7e6d9,band=0x283139
 // A continuous liner closes the elongated vent channels. Each channel
 // follows the curvature of the hard shell over the crown.
 const cap=new T.SphereGeometry(1,56,21,0,2*Math.PI,0,1.681).scale(.125,.132,.17)
 const p=cap.attributes.position
 for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)+.146*p.getZ(i))
 cap.translate(0,1.689,-.018)
 m.add(cap,shell,.33)
 const dome=(x:number,angle:number):Point=>{
  const r=Math.sqrt(1-x*x),z=.173*r*Math.sin(angle)
  return [.128*x,1.691+.135*r*Math.cos(angle)+.146*z,z-.018]
 }
 for(const s of sides)for(const [x,width,tip,finish,c] of [
  [.115,.052,-1.67,1.65,0x009398],[.281,.083,-1.18,1.21,band],[.583,.092,-1.09,1.04,band],
  [.79,.074,-1.21,1.19,band],[.931,.031,-1.19,.81,band]]){
  const edge=(k:number,side:number)=>{
   const t=k/28
   const f=c===band?.074+.926*Math.sqrt(Math.max(0,Math.sin(Math.PI*t))):1
   return dome(s*(x+width*f*side),tip+(finish-tip)*t)
  }
  for(let k=0;k<28;k++)m.panel([edge(k,-1),edge(k,1),edge(k+1,1),edge(k+1,-1)],c,.48)
 }
 // Short peak and a wrapped sun lens.
 m.oval(0,1.701,.119,.113,.0078,.073,0x313839)
 // A shallow V at the nose, two convex blue-coated lenses, and a
 // single upper brow. The bridge clears the profile of the nose.
 for(const s of sides){
  const lens=(i:number,h:number):Point=>{
   const t=i/20,u=.011+.074*t,w=Math.pow(Math.sin(Math.PI*t),.43)
   const band=.039*(.085+.915*w)
   return [s*u,1.64+band*(h-.49)+.003*t,.124-.043*(u/.091)**2+.004*Math.sin(h*Math.PI)]
  }
  for(let i=0;i<20;i++){
   for(let j=0;j<4;j++)m.panel([lens(i,j/4),lens(i+1,j/4),lens(i+1,(j+1)/4),lens(i,(j+1)/4)],
    [0x15212d,0x204451,0x357083,0x4892ad][j],.112)
   m.rod(lens(i,1),lens(i+1,1),.0027,ink,5)
  }
 }
 m.cable([[-.022,1.654,.122],[0,1.657,.127],[.022,1.654,.122]],.0038,0x303038)
 for(const s of sides){
  m.cable([[s*.08,1.651,.082],[s*.094,1.635,.069],[s*.093,1.633,-.002]],.0048,0x151b1f)
  m.cable([[s*.106,1.704,.049],[s*.094,1.618,.042],[s*.075,1.555,.046],[s*.037,1.498,.049],[0,1.494,.056]],.0062,ink)
  m.cable([[s*.092,1.669,-.106],[s*.091,1.592,-.041],[s*.075,1.555,.046]],.0055,ink)
 }
 return m.mesh('vented helmet and sun glasses',cycleFinish())
}

/** The waiting passenger retains his original geometry and garments.
 * Only a private copy receives bent fingers, a cycling jersey and gloves.
 * Work in metres because the packed positions are in quantised units. */
function kit(mesh:T.SkinnedMesh,hands:T.Object3D[]){
 const glove=new Parts()
 glove.add(new T.SphereGeometry(1,18,11).scale(.048,.033,.054).rotateX(.178).translate(0,-.004,.014),0x1e2228,.73)
 glove.add(new T.SphereGeometry(1,18,11).scale(.046,.036,.031).rotateX(.274).translate(0,.003,-.017),0x30353b,.63)
 const cuff=glove.mesh('padded riding glove',cycleFinish())
 for(const hand of hands){
  const piece=cuff.clone()
  piece.position.copy(point(hand));hand.attach(piece)
 }
 const g=mesh.geometry.clone(),p=g.attributes.position,count=p.count
 const rest=new Float32Array(count*3),vertices=new Float32Array(count*3)
 // gltfpack folds the centimetre-to-metre scale into each inverse bind
 // matrix. The raw mesh transform still carries its author's scale.
 const metric=mesh.skeleton.bones[0].matrixWorld.clone().multiply(mesh.skeleton.boneInverses[0]).multiply(mesh.bindMatrix)
 const local=metric.clone().invert(),v=vector()
 const wrist=hands.map(point)
 for(let i=0;i<count;i++){
  v.fromBufferAttribute(p,i).applyMatrix4(metric)
  v.toArray(rest,3*i)
  const side=v.x>0?1:-1,w=wrist[side>0?1:0]
  const reach=w.y-v.y
  if(Math.abs(v.x)>.39&&reach>0&&reach<.213){
   // Fold the open fingers around the 38 mm handlebar grip. Blend
   // across the heel of the palm and keep the existing wrist weights.
   const f=T.MathUtils.smoothstep(reach,.003,.046)
   const u=Math.min(reach/.093,1),a=Math.max(0,reach-.093)/.031
   const thick=T.MathUtils.clamp(Math.abs(v.x)-Math.abs(w.x)-.048*Math.min(1,reach/.108),-.015,.018)
   const r=.031+thick
   v.x=T.MathUtils.lerp(v.x,w.x+(v.z-w.z)*side*.91,f)
   v.y=T.MathUtils.lerp(v.y,w.y-.046*u+Math.cos(a)*r*u,f)
   v.z=T.MathUtils.lerp(v.z,w.z+.065*u+Math.sin(a)*r,f)
  }
  v.applyMatrix4(local).toArray(vertices,3*i)
 }
 g.setAttribute('position',new T.BufferAttribute(vertices,3))
 g.setAttribute('tailor',new T.BufferAttribute(rest,3))
 // Do not accumulate float face normals in the source INT8 attribute.
 g.deleteAttribute('normal');g.computeVertexNormals()
 const original=mesh.geometry.attributes.normal
 for(let i=0;i<count;i++)if(Math.abs(rest[3*i])<.39||rest[3*i+1]>.947)
  g.attributes.normal.setXYZ(i,original.getX(i),original.getY(i),original.getZ(i))
 mesh.geometry=g
 const mat=(mesh.material as T.MeshStandardMaterial).clone()
 mat.name='Humphrey / woven cycling jersey'
 mat.roughness=.868;mat.metalness=0;mat.envMapIntensity=.65;mat.side=T.DoubleSide
 mat.onBeforeCompile=s=>{
  coveredSamples(s)
  const header='centroid varying vec3 cloth;\n'
  s.vertexShader=header+'attribute vec3 tailor;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncloth=tailor;')
  s.fragmentShader=header+s.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   vec3 original=diffuseColor.rgb;
   float side=abs(cloth.x),y=cloth.y;
   float light=clamp(.4+5.3*dot(original,vec3(.30,.58,.12)),.24,1.13);
   float shirt=smoothstep(.941,.981,y)*(1.-smoothstep(1.448,1.486,y));
   shirt*=1.-smoothstep(.012,.048,original.r-original.b);
   if(y>1.259&&y<1.387&&side>.145&&side<.301)shirt=1.;
   float tape=1.-smoothstep(.008,.012,abs(y-1.258-.073*side));
   float line=1.-smoothstep(.002,.004,abs(y-1.234-.073*side));
   vec3 fabric=mix(vec3(.865,.139,.025),vec3(.044,.085,.096),smoothstep(1.274,1.303,y));
   fabric=mix(fabric,vec3(.94,.85,.67),max(tape,line));
   fabric*=light*(1.+.012*sin(303.*cloth.y));
   diffuseColor.rgb=mix(original,fabric,shirt);
   if(side>.39&&y<.965)diffuseColor.rgb=mix(original,vec3(.016,.024,.027),.954);
   if(y<.165)diffuseColor.rgb=mix(original,vec3(.105,.127,.138)*light,.76);
  `)
 }
 mesh.material=mat;mesh.frustumCulled=false
}

export function cycleRider(source:GLTF,cycle:ReturnType<typeof bicycle>){
 const person=clone(source.scene)
 const bone=(k:string)=>person.getObjectByName(k)!
 person.updateMatrixWorld(true)
 const mesh=person.getObjectByProperty('isSkinnedMesh',true) as T.SkinnedMesh
 const hands=[bone('RightHand'),bone('LeftHand')]
 kit(mesh,hands)
 const cap=helmet()
 bone('Head').attach(cap)
 const footRest=[bone('RightFoot'),bone('LeftFoot')].map(orientation)
 const handRest=hands.map(orientation)
 const sole=sides.map(s=>{
  const leg=s>0?'Left':'Right',ankle=point(bone(leg+'Foot')),toe=point(bone(leg+'ToeBase'))
  // Sole relief differs slightly between the two shoes on the scan.
  return toe.sub(ankle).setY(-ankle.y-(s>0?.0001:.0011))
 })
 const hips=bone('Hips'),neck=bone('neck'),head=bone('Head')
 hips.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(X,.614))
 neck.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(X,-.406))
 head.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(X,-.146))
 person.updateMatrixWorld(true)
 const midpoint=point(bone('LeftUpLeg')).lerp(point(bone('RightUpLeg')),.5)
 person.position.add(vector(0,.978,-.164).sub(midpoint))
 person.updateMatrixWorld(true)
 const legs:ReturnType<typeof hinge>[]=[],arms:ReturnType<typeof hinge>[]=[]
 for(const s of sides){
  const side=s>0?'Left':'Right'
  legs.push(hinge(bone(side+'UpLeg'),bone(side+'Leg'),bone(side+'Foot'),vector(s*.123,.01,1)))
  arms.push(hinge(bone(side+'Arm'),bone(side+'ForeArm'),bone(side+'Hand'),vector(s*.37,-.84,-.72)))
 }
 // A small shoulder sway is solved in the spine's neutral frame.
 // Transform the grip constraints by its inverse so both hands stay put.
 const spine=bone('Spine02'),chest=point(spine),basis=orientation(spine.parent!)
 const bend=new T.Quaternion(),unbend=new T.Quaternion(),spineRest=spine.quaternion.clone()
 const neckRest=neck.quaternion.clone(),look=new T.Quaternion()
 const goal=vector(),orientationNow=new T.Quaternion(),delta=new T.Quaternion()
 const twist=sole.map(s=>-Math.atan2(s.x,s.z))
 function update(turn:number,steer:number){
  bend.setFromAxisAngle(X,.012*Math.sin(turn*2)).multiply(look.setFromAxisAngle(Y,.026*Math.cos(turn)))
  unbend.copy(bend).invert()
  spine.quaternion.copy(basis).invert().multiply(bend).multiply(basis).multiply(spineRest)
  for(let i=0;i<2;i++){
   const pedal=cycle.pedals[i],pitch=.068+.084*Math.cos(turn)*sides[i]
   delta.setFromAxisAngle(Y,twist[i]).premultiply(orientationNow.setFromAxisAngle(X,pitch))
   pedal.rotation.x=pitch
   goal.copy(sole[i]).applyQuaternion(delta).negate().add(pedal.position)
   goal.y+=.0115*Math.cos(pitch)
   goal.z+=.0115*Math.sin(pitch)
   legs[i].solve(goal,orientationNow.multiplyQuaternions(delta,footRest[i]))
   goal.set(0,.046,-.065).applyQuaternion(cycle.steering.quaternion).add(cycle.grips[i])
   goal.sub(chest).applyQuaternion(unbend).add(chest)
   arms[i].solve(goal,orientationNow.multiplyQuaternions(cycle.steering.quaternion,handRest[i]).premultiply(unbend))
  }
  neck.quaternion.copy(neckRest).multiply(look.setFromAxisAngle(Y,steer*1.58+.035*Math.sin(turn*.264)))
 }
 person.name='Cycle / rider'
 return {person,update,sole,hands,footRest,handRest,legs,arms}
}
