import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoadMesh,sides,ink,steel,tyre,type Point} from './roadBody'
import {coveredSamples} from './distantCentroid'

// Upright 700C commuter. Local +Z points forwards, +X to the rider's
// left. The steering head, wheel centres, pedals and grip points are
// shared with the inverse kinematics in cycleRider.ts.
export const machine={
 radius:.351,rear:-.442,front:.646,crank:.17,bracket:.289,pedal:.129,
 seat:[0,.889,-.17] as Point,handle:[0,1.049,.451] as Point,
 grip:.311,frontTeeth:42,rearTeeth:19
}
const {radius,rear,front,bracket,seat,grip,handle}=machine
const enamel=0x007f87,marine=0x073c4d,black=0x202329,metal=0x787c7e,silver=0xc3c9ca
const pi=Math.PI
function finish(){
 const mat=new T.MeshStandardMaterial({name:'Humphrey / cycle enamel and alloys',
  side:T.DoubleSide,vertexColors:true,roughness:.46,metalness:.23})
 mat.onBeforeCompile=shader=>{
  coveredSamples(shader)
  const common='centroid varying float satin;\n'
  shader.vertexShader=common+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsatin=uv.y;')
  shader.fragmentShader=common+shader.fragmentShader
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(abs(satin),.17,.94);')
   .replace('#include <metalnessmap_fragment>','float metalnessFactor=.09+.49*(1.-smoothstep(.24,.56,abs(satin)));')
   .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=diffuseColor.rgb*max(0.,-satin);')
 }
 return mat
}

export function cycleFinish(){return finish()}

/** Accumulate static fittings per moving part. Torus and extrusion
 * sections join vertex-coloured tube and ellipsoid pieces in one draw. */
export class Parts extends RoadMesh{
 readonly extras:T.BufferGeometry[]=[]
 ring(x:number,y:number,z:number,r:number,tube:number,c:number,finish=.27,n=48){
  const g=new T.TorusGeometry(r,tube,10,n).rotateY(pi*.5).translate(x,y,z)
  this.add(g,c,finish)
 }
 add(g:T.BufferGeometry,c:number,roughness=.38){
  const tint=new T.Color(c),count=g.attributes.position.count
  const rgb=new Float32Array(count*3),uv=new Float32Array(count*2)
  for(let i=0;i<count;i++){tint.toArray(rgb,i*3);uv[i*2+1]=roughness}
  g.setAttribute('color',new T.BufferAttribute(rgb,3));g.setAttribute('uv',new T.BufferAttribute(uv,2))
  this.extras.push(g)
 }
 cable(points:Point[],radius:number,tint=ink){
  this.add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),18,radius,6),tint,.56)
 }
 mesh(name:string,mat:T.Material){
  const base=this.build()
  const geometry=this.extras.length?mergeGeometries([base,...this.extras]):base
  if(geometry!==base){base.dispose();for(const piece of this.extras)piece.dispose()}
  const part=new T.Mesh(geometry,mat)
  part.name='Cycle / '+name;part.receiveShadow=true
  return part
 }
}

const polar=(x:number,r:number,a:number):Point=>[x,r*Math.cos(a),r*Math.sin(a)]
function wheel(mat:T.Material){
 const m=new Parts()
 m.ring(0,0,0,radius-.021,.021,tyre,.846,64)
 m.ring(0,0,0,.321,.012,0x272c30,.37,64)
 for(const s of sides){
  m.ring(.009*s,0,0,.316,.0034,silver,.24,64)
  m.ring(.019*s,0,0,.325,.0021,0xae9261,.647,64)
  m.ring(.029*s,0,0,.024,.0046,steel,.26,24)
  m.disc([.042*s,0,0],0,.013,black)
 }
 m.rod([-.041,0,0],[.041,0,0],.017,0x555959,12)
 // Alternating crossed spokes and inner vented brake rotor.
 for(let j=0;j<32;j++){
  const a=j*pi/16,s=j%2?1:-1
  m.rod(polar(s*.029,.02,a+(j%4<2?.67:-.67)),polar(.003*s,.312,a),.00127,0x5a6367,4)
 }
 m.ring(.034,0,0,.074,.0066,0x9a9c9c,.26,40)
 for(let j=0;j<6;j++){
  const a=j*pi/3
  m.rod(polar(.034,.021,a),polar(.034,.071,a+.36),.007,steel)
 }
 m.rod([0,.27,0],[0,.319,0],.0031,black)
 for(const s of sides){
  m.box(0,.221*s,0,.015,.024,.067,0xe68e2c,.26)
  m.box(0,.225*s,0,.016,.005,.065,0xf7cc72,.36)
 }
 return m.mesh('spoked wheel',mat)
}

function frame(mat:T.Material){
 const f=new Parts(),bottom:Point=[0,bracket,0]
 const head:Point=[0,.887,.451],down:Point=[0,.727,.517]
 // Tapered top tube and hydroformed down tube.
 f.rod(bottom,down,.031,enamel,14)
 f.rod([0,.782,-.139],head,.022,enamel,14)
 f.rod(bottom,[0,.814,-.152],.022,marine,14)
 f.rod(down,head,.0285,marine,14)
 f.rod([0,.811,-.151],seat,.0147,black,12)
 f.rod([0,.806,-.15],[0,.829,-.157],.0246,steel,12)
 f.rod([-.074,bracket,0],[.074,bracket,0],.034,black,16)
 for(const s of sides){
  f.rod([s*.012,.758,-.137],[s*.061,radius,rear],.0127,enamel,9)
  f.rod([s*.027,bracket,0],[s*.061,radius,rear],.0146,marine,9)
  f.rod([s*.018,.657,.427],[s*.029,.693,.473],.007,0xebd467)
  f.rod([s*.013,.842,-.217],[s*.013,.862,-.088],.0044,metal)
 }
 f.oval(0,.876,-.226,.078,.028,.097,ink,.0,.72)
 f.oval(0,.88,-.146,.04,.021,.116,0x292729,0,.72)
 // Seat pack, rear flasher and an alloy bottle cage.
 f.box(0,.816,-.243,.092,.067,.097,black)
 f.box(0,.821,-.296,.067,.034,.016,0xcc1607,-1.45)
 f.rod([0,.389,.025],[0,.551,.195],.033,0xe8e4d9,14)
 f.rod([0,.542,.187],[0,.57,.216],.031,marine,14)
 f.rod([0,.565,.211],[0,.581,.229],.012,ink,12)
 for(const s of sides){
  f.cable([[s*.012,.4,.127],[s*.042,.413,.078],[s*.034,.51,.136],[s*.014,.506,.206]],.0037,0xb8bfc3)
 }
 f.cable([[.016,.826,.444],[.029,.644,.43],[.032,.377,.092],[.06,.297,-.097],[.066,.344,-.385]],.0026)
 f.box(.052,.422,-.409,.035,.052,.054,black)
 // The chain follows the two pitch circles. The rear freewheel is on
 // the right-hand side; the disc brake stays on the opposite side.
 const b=.0127*machine.rearTeeth/(2*pi)
 f.rod([-.067,radius,rear],[-.09,radius,rear],b,metal,18)
 f.disc([-.092,radius,rear],0,b,0x3d4246,.4,22)
 return f.mesh('touring frame',mat)
}

function fork(mat:T.Material){
 const f=new Parts()
 for(const s of sides){
  f.cable([[s*.055,radius,front],[s*.055,.485,.575],[s*.049,.685,.536],[s*.02,.729,.514]],.0149,marine)
  f.rod([s*.056,radius,front],[s*.056,.417,.611],.0196,enamel,10)
  // Shifter, bell lever and bar-end plug.
  f.rod([s*.25,handle[1],handle[2]],[s*.37,handle[1],handle[2]],.019,ink,14)
  f.rod([s*.236,handle[1],handle[2]],[s*.253,handle[1],handle[2]],.023,metal,12)
  f.rod([s*.252,1.045,.464],[s*.267,1.019,.529],.006,black)
  f.rod([s*.266,1.019,.529],[s*.344,1.011,.522],.005,metal)
  f.cable([[s*.246,1.037,.476],[s*.164,.996,.567],[s*.08,.826,.58],[s*.025,.801,.465]],.0023)
 }
 f.rod([0,.884,.45],[0,1.018,.39],.019,black,12)
 f.rod([0,1.012,.391],handle,.018,metal,12)
 f.rod([-grip,handle[1],handle[2]],[grip,handle[1],handle[2]],.0134,black,14)
 f.oval(.21,1.072,.452,.022,.021,.022,0x353d41)
 f.rod([0,.96,.446],[0,.96,.513],.026,black,14)
 f.disc([0,.96,.516],2,.022,0xfaf5c7,-2.42,16)
 f.box(.055,.427,.598,.034,.052,.051,black)
 return f.mesh('fork and controls',mat)
}
function cranks(mat:T.Material){
 const m=new Parts()
 const r=.0127*machine.frontTeeth/(2*pi)
 m.ring(-.085,0,0,r,.006,steel,.26)
 m.ring(-.09,0,0,.074,.004,black,.52)
 for(let i=0;i<5;i++)m.rod([-.083,0,0],polar(-.084,r,i*.4*pi),.0067,metal)
 for(let i=0;i<machine.frontTeeth;i++){
  const a=2*pi*i/machine.frontTeeth
  m.rod(polar(-.085,r,a),polar(-.085,r+.007,a),.0022,metal,4)
 }
 for(const s of sides){
  m.rod([s*.096,0,0],[s*.096,s*machine.crank,0],.0135,black,10)
  m.rod([s*.094,s*machine.crank,0],[s*.15,s*machine.crank,0],.0061,steel,8)
 }
 return m.mesh('crankset',mat)
}

// The upper run leaves the rear sprocket towards the cranks. Use the
// external tangents of the two pitch circles, including the small change
// in axle height. Each roller travels the same distance as the chainring.
function transmission(mat:T.Material){
 const pitch=.0127,drive=pitch*machine.frontTeeth/(2*pi),hub=pitch*machine.rearTeeth/(2*pi)
 const theta=Math.atan2(-rear,bracket-radius),half=Math.acos((hub-drive)/Math.hypot(rear,bracket-radius))
 const top=theta-half,bottom=theta+half
 const straight=Math.sqrt(rear*rear+(bracket-radius)**2-(drive-hub)**2)
 const arc=2*half*drive,total=straight*2+arc+(2*pi-2*half)*hub
 const n=Math.round(total/pitch),gap=total/n
 const links=new Parts()
 links.box(0,0,0,.0058,.0077,gap*.854,0x53524e,.37)
 links.disc([-.0031,0,0],0,.0022,0xb5b2ab,.24,7)
 const belt=new T.InstancedMesh(links.build(),mat,n)
 belt.name='Cycle / rollers'
 belt.instanceMatrix.setUsage(T.DynamicDrawUsage)
 belt.boundingSphere=new T.Sphere(new T.Vector3(-.085,.316,-.217),.376)
 const link=new T.Matrix4()
 function update(phase:number){
  // The loop consists of indistinguishable roller links. Advancing by
  // one pitch simply permutes the instances.
  const motion=T.MathUtils.euclideanModulo(phase*drive,gap)
  for(let j=0;j<n;j++){
   const d=j*gap+motion
   let a:number,y:number,z:number
   if(d<straight){
    a=top;y=radius+hub*Math.cos(a)-d*Math.sin(a);z=rear+hub*Math.sin(a)+d*Math.cos(a)
   }else if(d<straight+arc){
    a=top+(d-straight)/drive;y=bracket+drive*Math.cos(a);z=drive*Math.sin(a)
   }else if(d<2*straight+arc){
    const run=d-straight-arc
    a=bottom;y=bracket+drive*Math.cos(a)-run*Math.sin(a);z=drive*Math.sin(a)+run*Math.cos(a)
   }else{
    a=bottom+(d-2*straight-arc)/hub;y=radius+hub*Math.cos(a);z=rear+hub*Math.sin(a)
   }
   belt.setMatrixAt(j,link.makeRotationX(a).setPosition(-.085,y,z))
  }
  belt.instanceMatrix.needsUpdate=true
 }
 return {belt,update}
}

export function bicycle(){
 const mat=finish()
 const group=new T.Group(),steering=new T.Group(),chain=transmission(mat)
 const rearWheel=wheel(mat),frontWheel=rearWheel.clone(),gear=cranks(mat)
 const crown=new T.Vector3(0,.84,.47)
 const bars=fork(mat);bars.position.copy(crown).negate()
 steering.position.copy(crown);steering.add(bars)
 const tread=new RoadMesh()
 tread.box(0,0,0,.099,.023,.091,ink)
 tread.box(0,0,.046,.063,.012,.005,0xe6a852)
 const pedals=sides.map(()=>new T.Mesh(tread.build(),mat))
 const grips=sides.map(()=>new T.Vector3())
 const axle=new T.Vector3(0,.916,-.4).normalize()
 rearWheel.position.set(0,radius,rear)
 frontWheel.position.set(0,radius,front).sub(crown)
 steering.add(frontWheel)
 gear.position.y=bracket
 group.add(frame(mat),steering,rearWheel,gear,chain.belt,...pedals)
 function update(metres:number,angle:number){
  const roll=metres/radius
  const turn=roll*machine.rearTeeth/machine.frontTeeth+.52
  gear.rotation.x=turn
  chain.update(turn)
  rearWheel.rotation.x=frontWheel.rotation.x=roll
  steering.quaternion.setFromAxisAngle(axle,angle)
  for(let i=0;i<2;i++){
   const s=sides[i]
   pedals[i].position.set(s*machine.pedal,bracket+s*machine.crank*Math.cos(turn),s*machine.crank*Math.sin(turn))
   grips[i].set(s*grip,handle[1],handle[2]).sub(crown).applyQuaternion(steering.quaternion).add(crown)
  }
  return turn
 }
 return {group,pedals,grips,gear,steering,rearWheel,frontWheel,belt:chain.belt,update}
}
