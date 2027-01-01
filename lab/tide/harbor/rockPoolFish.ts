import * as T from 'three'

// Diplodus levantinus. Side profile after the 95 mm standard-length
// specimen from Sdot Yam in Fricke et al. (2016), fig. 2. X is forward,
// Y dorsal. In units of total length: longitude, belly, back, half width.
const rings=[
 [-.304,-.068,.012,.011],[-.266,-.068,.019,.017],[-.234,-.087,.041,.024],
 [-.196,-.122,.082,.035],[-.136,-.169,.137,.053],[-.056,-.201,.182,.069],
 [.032,-.216,.201,.078],[.131,-.207,.205,.081],[.218,-.183,.193,.076],
 [.282,-.157,.164,.073],[.337,-.134,.125,.067],[.389,-.109,.083,.057],
 [.429,-.087,.044,.041],[.456,-.066,.002,.024],[.473,-.052,-.03,.012],
 [.476,-.048,-.039,.007]
]
type Point=[number,number,number]
const {lerp}=T.MathUtils,{sin,cos,PI}=Math
function section(x:number){
 let i=0
 while(i<rings.length-2&&rings[i+1][0]<x)i++
 const a=rings[i],b=rings[i+1],prev=rings[Math.max(i-1,0)],next=rings[Math.min(i+2,rings.length-1)]
 const span=b[0]-a[0],t=(x-a[0])/span
 function field(k:number){
  const d0=(b[k]-prev[k])*span/(b[0]-prev[0]),d1=(next[k]-a[k])*span/(next[0]-a[0])
  return lerp(a[k],b[k],t*t*(3-2*t))+t*(1-t)*((1-t)*d0-t*d1)
 }
 const bottom=field(1),top=field(2)
 return {bottom,top,width:field(3)}
}
class Skin{
 private positions:number[]=[]
 private indices:number[]=[]
 private marks:number[]=[]
 surface(part:number,n:number,m:number,fn:(u:number,v:number,i:number)=>Point,flip=false){
  for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
   const k=this.positions.length/3
   this.positions.push(...fn(i/n,j/m,i))
   this.marks.push(i/n,j/m,part)
   if(i&&j){
    if(flip)this.indices.push(k-m-2,k-m-1,k,k-m-2,k,k-1)
    else this.indices.push(k-m-2,k,k-m-1,k-m-2,k-1,k)
   }
  }
 }
 oval(kind:number,origin:Point,r:Point,n:number){
  this.surface(kind,n/2,n,(u,v)=>{
   const d=Math.max(.001,sin(u*PI))
   return [origin[0]-cos(u*PI)*r[0],origin[1]+d*cos(v*2*PI)*r[1],origin[2]+d*sin(v*2*PI)*r[2]]
  },true)
 }
 finish(){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
  g.setAttribute('fishMark',new T.Float32BufferAttribute(this.marks,3))
  g.setIndex(this.indices);g.computeVertexNormals()
  return g
 }
}
export function seabream(compact:boolean){
 const body=new Skin(),fins=new Skin()
 const density=compact?1:2
 body.surface(0,(rings.length-1)*density,compact?12:22,(_,v,i)=>{
  const j=Math.floor(i/density),x=lerp(rings[j][0],rings[Math.min(j+1,rings.length-1)][0],i/density-j)
  const {bottom,top,width}=section(x)
  return [x,.5*(top+bottom)+.5*(top-bottom)*cos(v*2*PI),width*sin(v*2*PI)]
 },true)
 for(const s of [-1,1]){
  // Orbital rim, gold iris, dark cornea and a moving pectoral fan.
  const n=compact?8:12
  body.oval(1,[.397,.016,s*.046],[.042,.041,.012],n)
  body.oval(2,[.399,.016,s*.053],[.034,.034,.011],n)
  body.oval(3,[.401,.016,s*.060],[.023,.024,.007],n)
  body.oval(4,[.409,.027,s*.066],[.0048,.0044,.0021],6)
  body.oval(5,[.441,.001,s*.028],[.005,.0027,.0034],6)
  fins.surface(9,compact?8:16,3,(u,v)=>{
   const l=v*(.62+.38*sin(PI*u))
   return [.231-l*(.218+.012*u),-.045-.052*u+l*(.05-.08*u),
    s*(.072+l*(.068+.035*sin(PI*u)))]
  })
  fins.surface(10,7,2,(u,v)=>[.22-v*(.073+.046*u)-.023*u,-.15-v*(.177-.065*u),
   s*(.04+v*(.035+.018*u))])
 }
 body.oval(6,[.461,-.041,0],[.0145,.008,.021],8)
 body.oval(7,[.455,-.056,0],[.016,.006,.019],8)
 // The caudal fork is continuous at the peduncle. Ray lengths increase
 // towards the two lobes. Its root and tip are driven by the same spine.
 fins.surface(8,compact?16:32,4,(u,v)=>{
  const side=2*u-1,r=Math.abs(side)
  return [-.282-v*(.14+.098*r**1.41),-.024+side*(.042+.049*v)+.008*v,.003*sin(PI*v)]
 })
 // Eleven spines and thirteen soft rays in the dorsal fin.
 fins.surface(11,48,3,(u,v,i)=>{
  const x=.233-.435*u
  const front=sin(Math.min(1,u/.19)*PI*.5),back=sin(Math.min(1,(1-u)/.25)*PI*.5)
  const h=(.103-.06*u)*(i%2?.77:1.03)*front*back
  return [x-v*(.025+.058*u),section(x).top-.009+v*(.012+h),.004*sin(PI*v)]
 })
 fins.surface(12,30,3,(u,v,i)=>{
  const x=-.034-.19*u,h=(.061-.024*u)*sin(PI*(.08+.92*u))*(i%2?.84:1.1)
  return [x-.04*v,section(x).bottom+.006-v*(h+.008),.003*sin(PI*v)]
 })
 return {body:body.finish(),fins:fins.finish()}
}
