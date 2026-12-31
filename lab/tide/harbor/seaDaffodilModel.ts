import * as T from 'three'

/** Pancratium maritimum. Loft measurements in mm, converted once when a
 * vertex is emitted. The botanical and photographic references are listed
 * in docs/SEA-DAFFODIL.md. No alpha card is used, even around the stamens. */
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const up=V(0,1,0),east=V(1)
const {sin,cos,PI,pow,abs,max}=Math,turn=2*PI
const smooth=(x:number)=>T.MathUtils.smoothstep(x,0,1)
const bell=(x:number,k=.65)=>pow(max(0,sin(x*PI)),k)
const blend=T.MathUtils.lerp
const colour=(hex:number)=>new T.Color(hex)
type Curve=(t:number)=>T.Vector3
type Surface=(t:number,u:number)=>T.Vector3
type Pigment=(t:number,u:number)=>T.Color
type Radius=(t:number,u:number)=>number
function palette(...colours:number[]):Pigment{
 const stops=colours.map(colour)
 return t=>{
  const f=(stops.length-1)*T.MathUtils.clamp(t,0,1),i=Math.min(stops.length-2,Math.floor(f))
  return stops[i].clone().lerp(stops[i+1],f-i)
 }
}
const fern=palette(0x4a632c,0x779044,0x829445)
const ovary=palette(0x40551e,0x6e892e,0x647f33,0x45601d)
const throat=palette(0x7a9733,0xc3cc6d,0xe3e7b8,0x9cae55)
const blades=palette(0x778737,0xc6ce8b,0xdedfc3,0xeeeedd,0xe9eadb,0xf0efe4,0xf2eddf)
const corona=palette(0x495b11,0x899c25,0xc5cf74,0xdce2a7,0xe5e6c3,0xe9e9d4,0xf2efdc)
const thread=palette(0xd6d993,0xf0e7a4,0xf1e7c1,0xf1df91)
const pollen=palette(0xd69f27,0xf1bd43,0xf7d26f,0xe7b23f,0xc79133)
const white=palette(0xbbca6d,0xe8e9b9,0xf2f0d6,0xf7f2dd)
const sepal=palette(0x617329,0xa0b14f,0xb3aa59,0x827032)
const papery=palette(0x69532c,0xbf9958,0x8c6734,0xc1a26e,0x806341)
const wax=palette(0x475637,0x718358,0x718766,0x758665,0x637546,0xa28f59)

export const shorelineAxis=V(.648,0,-.762).normalize()
const cross=new T.Vector3().crossVectors(shorelineAxis,up)
const local=(d:number,r:number,h:number)=>shorelineAxis.clone().multiplyScalar(d).addScaledVector(cross,r).setY(h)
export const throatOffset=local(-80,-26,302).multiplyScalar(.001)

function basis(normal:T.Vector3){
 const right=new T.Vector3().crossVectors(abs(normal.y)>.92?east:up,normal).normalize()
 return [right,new T.Vector3().crossVectors(normal,right)]
}
const radial=(x:T.Vector3,y:T.Vector3,theta:number)=>x.clone().multiplyScalar(cos(theta)).addScaledVector(y,sin(theta))
const arc=(a:T.Vector3,b:T.Vector3,c:T.Vector3):Curve=>t=>a.clone().multiplyScalar((1-t)**2).addScaledVector(b,2*t*(1-t)).addScaledVector(c,t*t)

class PlantMesh{
 private xyz:number[]=[]
 private surface:number[]=[]
 private rgb:number[]=[]
 private indices:number[]=[]
 private seed:number
 private phase=0
 constructor(readonly close:boolean,seed:number){this.seed=seed}
 random(){return ((this.seed=Math.imul(1664525,this.seed)+1013904223|0)>>>0)/4294967296}

 /** Each band uses its own longitudinal, circumferential and tissue
  * coordinates. Warp, veins and pollen travel with the flower. */
 grid(kind:number,n:number,m:number,point:Surface,tint:Pigment){
  const start=this.xyz.length/3,phase=(this.phase+=.618033989)%1
  for(let i=0;i<=n;i++){
   const t=i/n
   for(let j=0;j<=m;j++){
    const u=j/m,p=point(t,u),c=tint(t,u)
    this.xyz.push(.001*p.x,.001*p.y,.001*p.z)
    this.rgb.push(c.r,c.g,c.b)
    this.surface.push(t,u,kind,phase)
    if(i===n||j===m)continue
    const a=start+i*(m+1)+j,b=a+m+1
    this.indices.push(a,b,a+1,a+1,b,b+1)
   }
  }
 }

 /** Frame transported along a curved axis. Re-project the previous
  * tangent to eliminate pole flips on vertical stalks. */
 tube(kind:number,n:number,m:number,axis:Curve,radius:Radius,tint:Pigment){
  let a:T.Vector3,b:T.Vector3,centre:T.Vector3
  this.grid(kind,n,m,(t,u)=>{
   if(u===0){
    centre=axis(t)
    const tangent=axis(Math.min(t+.002,1)).sub(axis(max(0,t-.002))).normalize()
    if(!a)[a,b]=basis(tangent)
    else{
     a.addScaledVector(tangent,-a.dot(tangent)).normalize()
     b.crossVectors(tangent,a)
    }
   }
   const phi=turn*u,r=radius(t,u)
   return centre.clone().addScaledVector(a,r*cos(phi)).addScaledVector(b,r*sin(phi))
  },tint)
 }

 geometry(){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3))
  g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3))
  g.setAttribute('floral',new T.Float32BufferAttribute(this.surface,4))
  g.setIndex(this.indices)
  g.computeVertexNormals();g.computeBoundingSphere()
  return g
 }
}

function bloom(mesh:PlantMesh,centre:T.Vector3,pole:T.Vector3,angle:number){
 const close=mesh.close,[x,y]=basis(pole)
 const ring=(a:number)=>radial(x,y,a)
 const along=(a:number,d:number,h:number)=>centre.clone().addScaledVector(ring(a),d).addScaledVector(pole,h)
 // Two whorls of three lanceolate tepals. A raised keel on the reverse,
 // high folds on both margins and an independent torsion towards each tip.
 for(let i=0;i<6;i++){
  const theta=angle+turn*i/6+.123*(mesh.random()-.5)
  const length=43.5+6*mesh.random(),width=4.34+1.29*mesh.random()+.38*(i%2)
  const turnTip=(mesh.random()-.49)*1.2,lean=(mesh.random()-.48)*5
  const z=12+8.5*mesh.random(),sweep=2.8*(mesh.random()-.4)
  const v=ring(theta),w=ring(theta+PI/2)
  const phase=turn*mesh.random()
  mesh.grid(2,close?58:10,close?18:5,(t,u)=>{
   const s=2*u-1,lip=abs(s)**3
   const twist=turnTip*t*t+.14*sin(4*t+phase)
   const flutter=sin(31*t+phase+1.5*s)+.43*sin(55*t+phase+s)+.19*cos(142*t+phase+s)
   const halfWidth=(1.17*(1-t)+width*bell(t,.72)*(.99+.09*cos(PI*t))+.042)*(1+.046*flutter*lip)
   const cut=halfWidth*s
   const keel=(-.71*Math.exp(-31*s*s)+.34*cos(s*10.1)+1.17*lip)*bell(t,.52)
   const wave=keel+.681*flutter*lip*bell(t)+.137*sin(19*s+2*t+phase)*bell(t,.5)
   const radialRun=2.36+length*(.929*t-.03*sin(PI*t))
   const lift=z*t+3.12*sin(PI*t)*smooth(3*t)-4.71*t**5+sweep*sin(PI*2*t)*t
   // Keep the bases outside the flaring coronal wall. A smooth upper
   // limit still allows the tips to twist separately beyond its rim.
   const depth=lift+cut*sin(twist)+wave*cos(twist)
   const clearance=.651*(radialRun-2.36)
   const skirt=depth-Math.log1p(Math.exp((depth-clearance)*4))*.25
   return centre.clone().addScaledVector(v,radialRun)
    .addScaledVector(w,cut*cos(twist)-wave*sin(twist)+lean*t*t)
    .addScaledVector(pole,skirt)
  },(t,u)=>{
   // The corona occludes skylight at the tepal roots. One flank catches
   // a little extra reflected light from each neighbouring tepal.
   const curtain=1-.333*(1-smooth((t-.17)*4.24+.08*cos(u*9+phase)))
   return blades(t,u).multiplyScalar(curtain*(.937+.061*sin(9*u+phase)+.046*cos(21*u+phase+1.27*t)))
  })
 }

 // The filaments are fused into a fluted, translucent cup. Paired
 // triangular teeth flank each free filament; six troughs between pairs.
 const ribs=Array.from({length:12},()=>.82+.32*mesh.random())
 const rim=(t:number,u:number)=>{
  const a=turn*u+angle,flute=cos(6*(a-angle))
  const sector=u*12,tip=1-abs(2*(sector-Math.floor(sector))-1)
  const tooth=pow(tip,1.17)*ribs[Math.floor(sector)%12]
  // Thicken the fused staminal bases as part of the membrane itself.
  // The six ribs rise into the throat without a separate seam.
  const rib=pow(.5+.5*flute,45.5)
  const wrinkle=sin(29*a+.4*sin(t*12))+.53*cos(41*a+3*t)+.19*sin(77*a)
  const r=2.17+12.83*t*(1.116-.116*t)+bell(t)*.57
   +(.21+.374*t)*t*flute+.807*t**3*wrinkle+4.73*tooth*t**4-.49*rib*bell(t,.62)
  const h=17.58*t+.671*t*t*sin(a*3+.65)+t**3*(5.62*tooth+.61*wrinkle)
  return along(a,r,h)
 }
 mesh.grid(3,close?24:5,close?240:48,rim,
  (t,u)=>corona(t,u).multiplyScalar(1-.19*(1-t)*cos(6*turn*u)+.052*sin(18*turn*u)+.031*cos(31*turn*u+t*3)))

 for(let i=0;i<6;i++){
  const a=turn*i/6+angle
  const start=rim(1,i/6),attachment=along(a+.041,11.78+mesh.random()*2.81,24.3+mesh.random()*2.12)
  const mid=start.clone().lerp(attachment,.54).addScaledVector(ring(a),1.272)
  mesh.tube(4,close?11:2,close?9:4,arc(start,mid,attachment),
   t=>.287+.39*(1-t)**2+.129*bell(t),thread)
  const angleToRib=[.069,.68,1.049,-.161,1.814,1.338][i]
  const long=ring(a+angleToRib+.173*(mesh.random()-.5)).addScaledVector(pole,.686*(mesh.random()-.5)).normalize()
  const beam=new T.Vector3().crossVectors(long,pole).normalize()
  const size=7.31+2.65*mesh.random()
  const curve=.48+.23*((i*5)%3)
  // The two parallel pollen sacs curve over the slender central connective.
  const arch=(t:number)=>attachment.clone().addScaledVector(long,size*(t-.49))
   .addScaledVector(pole,.98*bell(t,.94)-.69).addScaledVector(beam,curve*(sin(PI*t)-.87))
  for(const sign of (close?[-1,1]:[0])){
   mesh.tube(5,close?21:4,close?10:4,t=>arch(t).addScaledVector(beam,sign*(.205+.117*bell(t))),
    (t,u)=>(close?.392:.646)*(.12+.88*bell(t,.49))*(1+.049*sin(53*t+turn*u)),pollen)
  }
 }
 const stigma=along(-.877,21.027,31.72)
 mesh.tube(4,close?20:4,close?9:4,arc(centre,along(-.709,5.37,19),stigma),t=>.511-.168*t,white)
 if(close)for(let i=0;i<3;i++){
  const v=ring(i*turn/3)
  mesh.tube(8,8,8,t=>stigma.clone().addScaledVector(v,.44*t).addScaledVector(pole,1.5*t-.427),
   t=>.05+.391*bell(t),white)
 }
}

/** A short pedicel and swollen inferior ovary below each perianth tube. */
function pedicel(mesh:PlantMesh,node:T.Vector3,direction:T.Vector3){
 const n=mesh.close?12:4,m=mesh.close?13:5
 const p=(d:number)=>node.clone().addScaledVector(direction,d)
 mesh.tube(0,2,m,t=>p(t*8),t=>blend(1.87,2.2,t),fern)
 mesh.tube(6,n,m,t=>p(7.5+t*17.4),(t,u)=>(1.64+2.78*bell(t,.69))*(1+.067*cos(turn*3*u)),ovary)
 return p(24.56)
}

function umbel(mesh:PlantMesh,node:T.Vector3,late:boolean){
 const close=mesh.close
 if(late){
  const end=throatOffset.clone().multiplyScalar(1000)
  end.y+=node.y-249
  const pole=local(-.923,-.153,.357).normalize()
  const p=pedicel(mesh,node,end.clone().sub(node).normalize())
  mesh.tube(0,close?24:4,close?13:5,arc(p,end.clone().addScaledVector(pole,-34.2),end),
   (t,u)=>(2.08-.35*bell(t)+.63*t**7)*(1+.06*cos(6*turn*u)),throat)
  mesh.tube(0,close?7:2,close?24:6,t=>end.clone().addScaledVector(pole,-5.6*(1-t)),t=>.35+1.84*t,
   palette(0x182405,0x5d7013))
  bloom(mesh,end,pole,1.55)
 }
 // Staggered buds around the same node. Each rib converges at the
 // twisted apex; later buds have a pale opening along their seam.
 const buds=[local(-17,26,70),local(11,13,80),local(22,-7,55),local(-4,33,46),local(11,21,57)]
 for(const [i,delta] of buds.entries()){
  if(!late)delta.x-=23
  const pole=delta.clone().normalize()
  const a=pedicel(mesh,node,pole),b=node.clone().add(delta)
  const pass=a.clone().lerp(b,.63).addScaledVector(up,-3.1).addScaledVector(cross,(i-2)*1.79)
  const opening=i<2,pale=palette(0x637526,0xb0c465,0xe1e7af,0xe3e5cd,0xc3bd70)
  mesh.tube(6,close?22:6,close?24:6,arc(a,pass,b),
   (t,u)=>((1.61+.33*(1-t)+bell(t*t,.82)*2.33)*(1-.97*t**6))*(1+.161*cos(turn*u*6+t*1.38)),
   (t,u)=>(opening?pale:sepal)(t,u).multiplyScalar(.91+.128*sin(turn*6*u+t*2)))
  if(close&&opening){
   const curve=arc(a,pass,b)
   mesh.grid(6,18,6,(t,u)=>{
    const theta=turn*(.33*u+.16*t)-1.43
    const r=(3.64+bell(t)*1.51)*(1-.76*t**4)
    return curve(t).add(local(r*sin(theta),r*cos(theta),-2.2+1.2*t))
   },(t,u)=>pale(t,u).multiplyScalar(.8+.39*u))
  }
 }
 // Two papery spathe valves part as the inflorescence opens.
 for(const sign of [-1,1]){
  mesh.grid(7,close?27:6,close?13:3,(t,u)=>{
   const a=turn*(u-.5)*(.522-.487*t)+PI*(sign+1)*.5
   const r=3.13+4.07*bell(t)+.891*cos(7*a+4*t)*bell(t)
   return node.clone().add(local(
    r*cos(a)+sign*13*t*t,
    r*sin(a)+sin(6*t)-sign*16*t*t,
    28*t-4.3-4.7*abs(2*u-1)*t+1.926*sin(9*a)*t
   ))
  },(t,u)=>papery(t,u).multiplyScalar(.46+.611*t))
 }
 if(!late)return
 // A spent, folded flower drooping on the seaward side.
 const spent=pedicel(mesh,node,local(.38,.892,.13).normalize())
 const wilt=node.clone().add(local(22,58,-21))
 mesh.tube(7,close?16:4,close?9:4,arc(spent,node.clone().add(local(12,55,11)),wilt),
  (t,u)=>(1.35+1.14*t)*(.94+.19*sin(3*u*turn+t*4)),papery)
 for(let i=0;i<(close?5:2);i++){
  const a=i*turn/5
  mesh.grid(7,close?18:4,close?5:2,(t,u)=>{
   const d=a+.41*(2*u-1)+.81*sin(5*t+.3*a)
   const r=2.1+2.6*bell(t)*(.6+sin(7*t+a))
   return wilt.clone().add(local(r*cos(d)+t*5,r*sin(d)+3*t,-t*(19+2.2*i)+.72*cos(d*7)))
  },papery)
 }
}

function rosette(mesh:PlantMesh,floor?:(x:number,z:number)=>number){
 // In late summer only a few glaucous leaves remain among the
 // collapsed straps of the previous growth around the bulb.
 const close=mesh.close
 for(let i=0;i<(close?22:10);i++){
  const a=i*2.399+mesh.random()*.48
  const along=V(cos(a),0,sin(a)),across=V(-sin(a),0,cos(a))
  const fresh=i%6===0,reach=104+mesh.random()*171,height=(fresh?81:19)+mesh.random()*(fresh?87:49)
  const curl=mesh.random()*2.78-1.31,phase=mesh.random()*6.3
  const breadth=(fresh?5.6:3.14)+mesh.random()*3.84
  const stain=.57+.58*mesh.random()
  let target:T.Vector3
  mesh.grid(fresh?1:7,close?28:8,close?6:2,(t,u)=>{
   const s=2*u-1
   if(u===0){
    target=along.clone().multiplyScalar(3.1+reach*t**1.44)
     .addScaledVector(across,t*t*curl*37+8*t*sin(8*t+phase))
    const bed=floor?floor(target.x*.001,target.z*.001)*1000:0
    target.y=bed-6*(1-t)+5*t+height*bell(t,.813)*(1-.54*t)+t*(2.5+sin(phase+21*t)*2.41)
   }
   const twist=phase*.27+curl*t*1.9+.61*sin(6.2*t+phase)
   const width=breadth*(.69+.31*bell(t))*(1-.977*t**12)
   const fold=s*s*width*.21+.47*sin(u*17+2*t)
   return target.clone().addScaledVector(across,s*width*cos(twist)-fold*sin(twist))
    .addScaledVector(up,s*width*sin(twist)+fold*cos(twist))
  },(t,u)=>(fresh?wax:papery)(t,u).multiplyScalar(stain*(.72+.26*sin(u*PI))))
 }
}

export function flowerGeometry(close:boolean,floor?:(x:number,z:number)=>number,variant=0){
 const mesh=new PlantMesh(close,13976+variant*607)
 const node=local(0,3,variant===3?503:variant===4?448:249)
 mesh.tube(0,close?32:6,close?20:6,arc(V(0,-16,0),local(-11,-7,node.y*.462),node),
  (t,u)=>blend(5.08,3.31,t)*(1+.061*sin(turn*2*u)+.041*cos(turn*4*u)),fern)
 umbel(mesh,node,variant!==2)
 rosette(mesh,floor)
 return mesh.geometry()
}
