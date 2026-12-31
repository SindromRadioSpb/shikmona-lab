import * as T from 'three'

export type Point=[number,number,number]
const {smoothstep,lerp}=T.MathUtils
const {PI,cos,sin}=Math
export const finish={steel:0,hull:1,primer:2,glass:3,side:4,doors:5,roof:6,light:7,deck:8}

// Each ship has a metric modelling frame (+X bow, +Z starboard).
// Keep it in the vertex data for paint weathering at the right scale.
// Only the selected sea marks are compressed like the existing panorama.
export class Shipyard{
 private xyz:number[]=[]
 private local:number[]=[]
 private pigment:number[]=[]
 private surface:number[]=[]
 private uv:number[]=[]
 private index:number[]=[]
 private tint=new T.Color()
 private x=0
 private z=0
 private c=1
 private s=0
 place(x:number,z:number,angle:number,scale=1){
  this.x=x;this.z=z;this.c=cos(angle)*scale;this.s=sin(angle)*scale
  this.scale=scale
 }
 private scale=1
 private vertex(v:Point,u:number,t:number,kind:number,key:number,shade:number){
  const [x,y,z]=v
  this.xyz.push(this.x+this.c*x+this.s*z,y*this.scale,this.z-this.s*x+this.c*z)
  this.local.push(x,y,z)
  this.pigment.push(this.tint.r*shade,this.tint.g*shade,this.tint.b*shade)
  this.surface.push(kind,key);this.uv.push(u,t)
 }
 panel(col:number,a:Point,b:Point,c:Point,d:Point,kind=0,key=0,lower=1,upper=1){
  const k=this.xyz.length/3;this.tint.setHex(col)
  this.vertex(a,0,0,kind,key,lower);this.vertex(b,1,0,kind,key,lower)
  this.vertex(c,1,1,kind,key,upper);this.vertex(d,0,1,kind,key,upper)
  this.index.push(k,k+1,k+2,k,k+2,k+3)
 }
 box(col:number,x:number,y:number,z:number,l:number,h:number,w:number,kind=0,key=0){
  const a=x-l*.5,b=x+l*.5,c=y-h*.5,d=y+h*.5,e=z-w*.5,f=z+w*.5
  const cargo=kind===finish.side
  this.panel(col,[a,c,f],[b,c,f],[b,d,f],[a,d,f],kind,key)
  this.panel(col,[b,c,e],[a,c,e],[a,d,e],[b,d,e],kind,key)
  this.panel(col,[b,c,f],[b,c,e],[b,d,e],[b,d,f],cargo?finish.doors:kind,key)
  this.panel(col,[a,c,e],[a,c,f],[a,d,f],[a,d,e],cargo?finish.doors:kind,key)
  this.panel(col,[a,d,f],[b,d,f],[b,d,e],[a,d,e],cargo?finish.roof:kind,key)
  if(!cargo)this.panel(col,[a,c,e],[b,c,e],[b,c,f],[a,c,f],kind,key,.59,.59)
 }
 // Square- and round-section steelwork. The ends die into fittings.
 rod(col:number,a:Point,b:Point,r:number,n=4,end=r){
  const dir=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize()
  const side=dir.clone().cross(Math.abs(dir.y)<.91?new T.Vector3(0,1,0):new T.Vector3(1,0,0)).normalize()
  const up=dir.clone().cross(side)
  function edge(i:number,p:Point,radius:number):Point{
   const angle=(i+.5)*2*PI/n
   const v=side.clone().multiplyScalar(cos(angle)*radius).addScaledVector(up,sin(angle)*radius)
   return [v.x+p[0],v.y+p[1],v.z+p[2]]
  }
  for(let j=0;j<n;j++)this.panel(col,edge(j,a,r),edge(j+1,a,r),edge(j+1,b,end),edge(j,b,end))
 }
 pod(col:number,x:number,y:number,z:number,rx:number,ry:number,rz:number,pitch=0,n=8){
  const point=(u:number,v:number):Point=>{
   const a=PI*u,b=2*PI*v
   const X=-rx*cos(a),Y=ry*sin(a)*cos(b)
   return [x+X*cos(pitch)-Y*sin(pitch),y+X*sin(pitch)+Y*cos(pitch),z+rz*sin(a)*sin(b)]
  }
  for(let j=0;j<n;j++)for(let k=0;k<6;k++)
   this.panel(col,point(k/6,j/n),point(k/6,(j+1)/n),point((k+1)/6,(j+1)/n),point((k+1)/6,j/n))
 }
 rail(col:number,a:Point,b:Point,rise=1,interval=2.7){
  const n=Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/interval)
  const at=(u:number,t:number):Point=>[lerp(a[0],b[0],u),lerp(a[1],b[1],u)+t,lerp(a[2],b[2],u)]
  for(const h of [rise,rise*.48])this.rod(col,at(0,h),at(1,h),.043)
  for(let j=0;j<=n;j++)this.rod(col,at(j/n,0),at(j/n,rise),.052)
 }
 build(){
  const g=new T.BufferGeometry()
  for(const [name,values,width] of [
   ['position',this.xyz,3],['dockPoint',this.local,3],['color',this.pigment,3],
   ['uv',this.uv,2],['coating',this.surface,2]
  ] as const)g.setAttribute(name,new T.Float32BufferAttribute(values,width))
  g.setIndex(this.index);g.computeVertexNormals()
  return g
 }
}

const canvas=0xeae9e0,iron=0x38434b,glass=0x223341,grey=0x7d898a,metal=0xb8c1bd
const orange=0xef5720,black=0x172027,ochre=0xc6964c
const green=0x066c59,primer=0x873e32

// x station, half beam and sheer. The change in freeboard at the after
// hold and the raised forecastle break the long flat deck line.
const frames=[
 [-67.2,9.15,7.52],[-66.8,9.94,7.53],[-65.3,10.77,7.54],[-62,11.14,7.52],
 [-58,11.25,7.52],[-48.1,11.25,7.52],[-47.3,11.25,5.22],[-36.4,11.25,5.31],
 [-33.5,11.25,7.04],[22,11.25,7.12],[30,11.07,7.21],[36,10.76,7.32],
 [40,10.27,7.39],[42.8,9.73,7.51],[44.3,9.48,9.33],[48,8.84,9.37],
 [52,7.77,9.51],[56,6.46,9.66],[60,4.81,9.87],[63.6,2.91,10.13],
 [65.9,1.31,10.33],[67.2,.12,10.49]
]
function station(i:number,y:number,s:number):Point{
 const [x,z,h]=frames[i]
 const aft=1-smoothstep(x,-67,-54),flare=smoothstep(x,29,67)
 const depth=Math.max(0,h-y)
 return [x-.53*flare*depth+.08*aft*depth,y,s*z*(1-.025*depth*flare-.006*aft*depth)]
}
export function beamAt(x:number,y:number){
 let j=1
 while(j<frames.length-1&&station(j,y,1)[0]<x)j++
 const a=station(j-1,y,1),b=station(j,y,1)
 return lerp(a[2],b[2],(x-a[0])/(b[0]-a[0]))
}

function platedHull(yard:Shipyard){
 const bands=[-6.7,.21,1.28,0,0]
 for(let i=1;i<frames.length;i++){
  const gun=(k:number,s:number)=>station(k,frames[k][2],s)
  const at=(k:number,j:number,s:number)=>station(k,j<3?bands[j]:frames[k][2]-(j===3?.14:0),s)
  for(let j=1;j<bands.length;j++){
   const col=[0,0x65332d,primer,green,0x58867c][j]
   const surface=j<3?finish.primer:finish.hull
   for(const s of [-1,1])yard.panel(col,at(i-1,j-1,s),at(i,j-1,s),at(i,j,s),at(i-1,j,s),surface,0,j===2?.56:.9,1)
   if(i===1||i===frames.length-1){
    const k=i===1?0:i
    yard.panel(col,at(k,j-1,-1),at(k,j-1,1),at(k,j,1),at(k,j,-1),surface)
   }
  }
  yard.panel(0x49625a,gun(i-1,1),gun(i,1),gun(i,-1),gun(i-1,-1),finish.deck)
  for(const s of [-1,1]){
   yard.rail(i>14?green:metal,gun(i-1,s),gun(i,s),.99,i<10?3.8:2.5)
   const chine=(k:number)=>station(k,1.71,s)
   if(i<16)yard.rod(0x1c554a,chine(i-1),chine(i),.105)
  }
 }
 yard.pod(primer,61.35,-.84,0,5.52,1.42,1.47,0,12)
 for(const s of [-1,1]){
  for(const x of [-63,-61,-58,-49,47,48.8,50.8,54,57,58.2]){
   const y=x>0?8.56:6.64,z=beamAt(x,y)
   yard.box(black,x,y,s*z,.69,.31,.31)
  }
  // Hawse, yellow pilot marks and the recessed bow anchor.
  for(let j=0;j<3;j++){
   const x=57+j*.24
   yard.pod(j?iron:black,x,4.17,s*beamAt(x,4.17),.88-j*.14,.76-j*.13,.27)
  }
  for(const x of [-33.3,-10.6,21.5,39]){
   for(let j=0;j<6;j++){
    const y=.38+j*.28
    yard.box(canvas,x,y,s*(beamAt(x,y)+.018),j%2?.12:.26,.074,.041)
   }
  }
  for(const x of [-43.7,34.7,37.6,40.6]){
   const y=x<0?4.94:7.46
   yard.rod(0x337766,[x-.7,4.2,s*beamAt(x-.7,4.2)],[x,y,s*beamAt(x,y)],.096)
  }
 }
 // Anchor cable disappears into the sea at a short scope. No wake.
 yard.rod(0x37312b,[57.2,4.19,beamAt(57.2,4.19)+.12],[60,-.22,6.9],.115,6)
 // Painted lettering on the two cheeks. A fictional name, no operator logo.
 const strokes:Record<string,string[]>={
  C:['401001031444'],A:['0401204144','0242'],R:['040030413202','2244'],
  M:['0400224044'],E:['40000444','0232'],L:['000444'],B:['040030413202','32433404'],
  Y:['002240','2224']
 }
 for(const s of [-1,1])for(const [i,letter] of [...'CARMEL BAY'].entries()){
  for(const stroke of strokes[letter]??[]){
   const at=(j:number):Point=>{
    const x=44.8+s*((i-4.5)*1.15+.209*(+stroke[j]-2)),y=7.02-.221*(+stroke[j+1])
    return [x,y,s*(beamAt(x,y)+.065)]
   }
   for(let j=2;j<stroke.length;j+=2)yard.rod(canvas,at(j-2),at(j),.104)
  }
 }
}

const palette=[0x144e80,0x2a6597,0x264664,0x2b5c89,0x253e5b,0x28578c,
 0x457aa1,0x884133,0x98412c,0x245d62,0xb35434,0x7f8c95,0x294b6c,0xc9c9bf]
function containerBays(yard:Shipyard){
 let state=269419
 const rand=()=>((state=Math.imul(1664525,state)+1013904223|0)>>>0)/4294967296
 const heights=[
  [1,2,3,3,3,3,2,1],[3,4,4,4,4,4,4,3],[2,3,3,4,4,3,3,3],
  [2,3,3,3,3,3,2,2],[1,1,2,2,3,3,2,1],[3,3,4,4,4,4,3,3],[2,3,3,3,3,2,2]
 ]
 for(const [i,rows] of heights.entries()){
  const x=-40.4+12.68*i,base=i===0?5.82:7.31
  yard.box(iron,x,base-.21,0,12.45,.4,rows.length*2.47,finish.deck)
  for(const [j,layers] of rows.entries()){
   const z=(j-.5*(rows.length-1))*2.47
   for(let k=0;k<layers;k++){
    const half=rand()<.28,n=half?2:1
    for(let a=0;a<n;a++){
     const code=rand(),colour=palette[Math.floor(rand()*palette.length)]
     yard.box(colour,x+(half?(a-.5)*6.13:0),base+1.303+k*2.674,z,
      half?6.058:12.192,2.591,2.438,finish.side,code+(half?1:0))
    }
   }
  }
  for(const s of [-1,1]){
   const z=s*(i===6?8.91:10.13)
   const start=i===0?5.31:7.16
   const rise=i===0?6.32:i===6?4.9:3.73
   const rack=0x506168
   for(let j=0;j<=6;j++){
    const u=x-6.14+j*2.04
    const h=rise+(i===6?Math.max(0,j-3)*1.14:0)
    yard.box(rack,u,start+.5*h,z,.2,h,.32)
    if(j===6)continue
    for(const y of [.51,1.54,2.57,3.61])
     yard.box(j%3?rack:grey,u+1.02,start+y,z,2.05,.124,.166)
   }
   if(i===6)yard.rod(metal,[x,start+rise,z],[x+6.01,start+rise+3.43,z],.19)
   if(i!==6){
    for(const dx of [-5.93,5.93]){
     yard.rod(metal,[x+dx,start+.45,z],[x+dx*.72,start+4.87,z],.046)
     yard.rod(iron,[x+dx*.73,start+1,z],[x+dx,start+3.19,z],.045)
    }
   }
   // Ladders between hold bays, with several ladders staggered to
   // break the band of container guides in a shallow broadside view.
   if(i<6){
    for(const dx of [-.271,.271])yard.rod(ochre,[x+5.61+dx,start,z+s*.23],[x+6.14+dx,start+rise+.33,z+s*.23],.064)
    for(let j=0;j<9;j++)yard.box(ochre,x+5.61+.48*j/9,start+.28+.38*j,z+s*.23,.57,.063,.078)
   }
  }
 }
 // Two short bays immediately aft of the breakwater.
 for(let j=0;j<6;j++)for(let k=0;k<(j===0||j===5?1:2);k++)
  yard.box(palette[(j*3+k)%9],45.2,10.77+k*2.674,(j-2.5)*2.47,6.058,2.59,2.438,finish.side,1+rand())
}

function shipHouse(yard:Shipyard){
 const pane=(x:number,y:number,z:number,front=false,w=1,h=1)=>{
  yard.box(glass,x,y,z,front?.109:w,h,front?w:.109,finish.glass)
 }
 // Aft accommodation rises through open access landings. Offset the
 // inner walls rather than painting recesses and stairs onto a cuboid.
 yard.box(canvas,-55.18,14.31,0,10.5,13.68,12.25)
 yard.box(0xd0d4cf,-62.17,11.62,-2.45,3.42,8.32,6.75)
 yard.box(0xc7d3d2,-62.53,18.94,1.8,3.45,10.21,3.91)
 yard.box(0x295867,-62.53,22.6,1.8,3.5,2.63,3.97)
 yard.box(iron,-62.53,24.07,1.8,3.67,.29,4.11)
 for(let i=0;i<12;i++)yard.box(0x55656a,-62.55,17.87+i*.214,3.8,2.42,.15,.082)
 for(const x of [-62.89,-61.72])yard.rod(black,[x,24.08,1.8],[x-.24,25.43,1.8],.49,8)
 yard.box(canvas,-61.42,18.28,-2.07,3.62,10.64,7.02)
 yard.box(iron,-61.42,23.64,-2.07,3.97,.22,7.44)
 for(const z of [-3.54,-1.55,-.15]){
  yard.rod(black,[-61.3,23.71,z],[-61.7,25.57,z],.46,9)
  yard.box(iron,-61.7,25.57,z,.93,.12,.93)
 }
 for(const s of [-1,1]){
  const z=s*6.21
  for(let j=0;j<5;j++){
   const y=7.52+2.71*j
   yard.box(canvas,-55.14,y,z,10.88,.21,2.75)
   yard.box(0xb1bcb9,-55.14,y+.13,z,10.74,.05,2.71)
   for(const x of [-59.4,-57.72,-54.1,-52.46,-51.43])pane(x,y+1.51,z,false,.68,.84)
   for(const cross of [-4.86,-3.2,-1.5,.42,2.13,3.65])if(s===1)pane(-49.88,y+1.51,cross,true,.75,.84)
   yard.rail(metal,[-60.36,y+.16,z+s*1.34],[-49.81,y+.16,z+s*1.34],.94)
   const a:Point=[-59.63,y+.27,z+s*.64],b:Point=[-56.82,y+2.74,z+s*.64]
   yard.rod(metal,a,b,.18)
   yard.rod(metal,[a[0],a[1]+.83,a[2]],[b[0],b[1]+.83,b[2]],.056)
   for(let k=0;k<8;k++)yard.box(0x9bacae,a[0]+.35*k,a[1]+.30*k,a[2],.38,.11,.69)
   for(let k=0;k<3;k++)yard.box(iron,-61.31,y+.61+k*.28,s>0?1.51:-5.66,2.21,.17,.056)
  }
  // Orange enclosed rescue craft secured to its davits.
  for(const x of [-56,-51.9]){
   yard.rod(canvas,[x,7.54,s*8.74],[x+.71,11.9,s*9.41],.235)
   yard.rod(canvas,[x+.71,11.9,s*9.41],[x+.02,12.49,s*10.41],.16)
   yard.rod(iron,[x+.02,12.49,s*10.41],[x,11.1,s*10.41],.043)
  }
  yard.pod(orange,-54,10.58,s*10.17,3.82,1.24,1.32,.055,12)
  yard.rod(0xc84112,[-57.71,10.28,s*10.17],[-50.31,10.68,s*10.17],.18)
  for(const x of [-56.4,-51.8]){
   yard.rod(metal,[x,8.75,s*10.51],[x+.15,13.07,s*10.51],.097)
   yard.rod(iron,[x,10.71,s*11.55],[x+.02,12.91,s*10.64],.061)
   yard.rod(0xe0e3ce,[x-.24,10.95,s*11.33],[x+.17,10.97,s*11.33],.11)
  }
  for(const x of [-55.1,-53.98,-53.16])pane(x,10.94,s*11.46,false,.59,.28)
  yard.box(0xe97733,-54.71,11.59,s*10.15,1.92,.61,1.78)
  pane(-54.71,11.68,s*11.07,false,1.51,.24)
  yard.rod(0xe8c2a3,[-57.22,10.19,s*10.89],[-50.8,10.54,s*10.87],.066)
  // Outboard bridge wings and support knees.
  yard.rod(canvas,[-49.64,8.83,s*8.17],[-48.33,21.16,s*9.48],.22)
  yard.rod(canvas,[-49.43,13.6,s*8.53],[-47.27,21.16,s*9.48],.16)
  yard.box(canvas,-52.3,21.26,s*9.16,9.57,.25,4.18)
  yard.box(0xd0d7d3,-52.3,21.41,s*9.16,9.48,.044,4.05)
  yard.rail(canvas,[-57.1,21.4,s*11.18],[-47.55,21.4,s*11.18])
  yard.box(canvas,-50.43,21.9,s*9.14,4.68,.88,3.8)
  for(let k=0;k<4;k++)pane(-51.6+k*1.04,22.67,s*10.86,false,.94,1.03)
  yard.box(s===1?0x20a177:0xc72a1c,-48.14,22.06,s*11.16,.41,.29,.29,finish.light)
 }
 yard.box(canvas,-53.21,21.77,0,8.26,1.27,15.62)
 yard.box(0x465963,-53.2,21.14,0,8.83,.17,15.97)
 yard.box(0x344853,-53.21,22.77,0,7.36,1.59,14.94)
 for(const s of [-1,1]){
  for(let i=0;i<15;i++){
   const z=-10.25+i*1.465
   const x=s===1?-48.36:(Math.abs(z)>7.5?-52.75:-57.22)
   yard.panel(glass,[x,22.32,z-.636],[x,22.32,z+.636],
    [x+s*.38,23.51,z+.636],[x+s*.38,23.51,z-.636],finish.glass,i)
   yard.rod(canvas,[x,22.24,z+.717],[x+s*.38,23.67,z+.717],.107)
  }
 }
 yard.box(canvas,-53.1,23.73,0,10.79,.34,22.59)
 yard.box(0xaabbb7,-53.12,23.93,0,10.43,.048,22.31)
 for(const s of [-1,1]){
  for(const x of [-51.2,-48.3])yard.rod(black,[x,23.94,s*10.46],[x+.05,27.91,s*10.66],.036)
  yard.rod(0x737675,[-53.4,30.12,0],[-55.3,23.91,s*10.64],.028)
  yard.rod(0x737675,[-53.4,30.12,0],[-48.6,23.91,s*10.64],.028)
  for(const x of [-57.12,-51.41])yard.pod(0xe54c17,x,19.03,s*7.55,.34,.34,.068,0,6)
 }
 yard.rail(canvas,[-47.84,23.95,-11.11],[-47.84,23.95,11.11])
 yard.rail(canvas,[-58.4,23.93,-11.11],[-58.4,23.93,11.11])
 for(const z of [-9.23,8.83]){
  yard.rod(ochre,[-52.16,23.94,z],[-52.16,29.72,z],.16,7,.079)
  yard.box(iron,-52.16,29.66,z,.17,.16,2.39)
  yard.rod(canvas,[-56.6,23.9,z],[-56.6,25.8,z],.18)
  yard.pod(canvas,-56.6,26,z,.61,.75,.61)
 }
 yard.rod(ochre,[-53.42,23.87,0],[-53.42,32.74,0],.29,8,.13)
 for(let k=0;k<3;k++)yard.box(ochre,-53.42,28.93+k*1.66,0,.23,.18,4.31)
 for(const z of [-2.08,2.08])yard.rod(black,[-53.42,28.87,z],[-53.42,32.44,z],.049)
 yard.rod(iron,[-53.42,32.45,0],[-53.42,33.82,0],.056)
 yard.box(0xffdf98,-53.42,33.42,0,.21,.34,.21,finish.light)
 // Short equipment crane behind the house.
 yard.rod(ochre,[-63.4,7.65,6.3],[-63.4,13.38,6.3],.4,7)
 yard.rod(ochre,[-63.4,13.18,6.3],[-57.2,13.68,8.39],.32)
 yard.rod(iron,[-63.4,12.01,6.3],[-59.46,13.45,7.8],.11)
 for(const z of [-8,-4,0,4,8])yard.box(iron,-65.53,7.98,z,.72,.94,1.52)
}

export function feeder(yard:Shipyard){
 platedHull(yard);containerBays(yard);shipHouse(yard)
 yard.box(0x395865,48.85,11.81,0,.32,4.87,16.12)
 for(let j=0;j<8;j++)yard.box(grey,49.13,11.81,-7.54+j*2.14,.19,4.88,.22)
 yard.rod(ochre,[58.87,9.84,0],[58.87,18.61,0],.21,7,.105)
 yard.box(ochre,58.87,16.32,0,.19,.13,3.43)
 yard.rod(black,[58.87,16.45,1.36],[58.87,15.21,1.36],.033)
 yard.pod(black,58.87,15.39,1.36,.34,.34,.34)
 for(const s of [-1,1]){
  yard.rod(metal,[57.42,10.03,s*3.33],[58.87,14.04,0],.051)
  yard.rod(iron,[53.41,9.61,s*3.59],[53.41,10.97,s*3.59],.43,7)
  for(const x of [56.2,59.4]){
   const z=beamAt(x,8.72)
   yard.box(iron,x,8.72,s*z,.91,.46,.34)
   yard.box(0x2f8268,x,9.08,s*(z-.11),1.05,.085,.43)
  }
  yard.box(green,53.41,10.9,s*3.59,1.25,.35,1.42)
 }
}

// Intermediate-distance dry cargo and harbour service vessels. Model
// each in its own proportions before matching the recorded visual angle.
export function coaster(y:Shipyard,i:number,tug:boolean){
 const colour=[0x26414c,0x814432,0x27383f,0x153c58,0x6a5143,0x2f4b58][i%6]
 const w=tug?14.4:8.76,h=tug?10.8:6.5
 const stations=[[-50,.58,.98],[-47.83,.95,1],[-41,1,1],[22,1,1],[32,.92,1.12],[41,.69,1.35],[48,.27,1.42],[50,.016,1.43]]
 function point(k:number,s:number,t:number):Point{
  const [x,b,a]=stations[k]
  return [x-Math.max(0,x-30)*.22*(1-t),h*a*t,w*s*b*(.81+.19*t)]
 }
 for(let j=1;j<stations.length;j++){
  for(const s of [-1,1])for(const [low,high,col] of [[-.27,.19,primer],[.19,.96,colour],[.96,1,tug?black:grey]])
   y.panel(col,point(j-1,s,low),point(j,s,low),point(j,s,high),point(j-1,s,high),finish.hull)
  y.panel(grey,point(j-1,-1,1),point(j-1,1,1),point(j,1,1),point(j,-1,1),finish.deck)
 }
 y.panel(colour,point(0,-1,-.25),point(0,1,-.25),point(0,1,1),point(0,-1,1))
 const x=tug?5:-35,rise=tug?25:18
 y.box(canvas,x,h+rise*.34,0,tug?23:12,.68*rise,w*1.47)
 y.box(0xabb7b5,x,h+.69*rise,0,tug?25:16,.74,w*1.93)
 y.box(glass,x,h+.8*rise,0,tug?22:13,.236*rise,w*1.73,finish.glass)
 y.box(canvas,x,h+.95*rise,0,tug?24:15,1.18,w*1.89)
 y.box(colour,x-9,h+.643*rise,-w*.37,4.77,rise*1.27,4.99)
 y.box(black,x-9,h+1.32*rise,-w*.37,4.96,1.61,5.11)
 y.rod(ochre,[x,h+rise*.93,0],[x-.67,h+1.5*rise,0],.34)
 y.box(metal,x-.48,h+rise*1.39,0,.44,.46,6.7)
 for(const s of [-1,1]){
  y.box(orange,x-2,h+4,s*w*.79,5.1,1.97,1.88)
  y.box(iron,x+2,h+rise*.53,s*w*.745,6.66,1.25,.17)
 }
 if(tug){
  for(const s of [-1,1])for(let j=0;j<6;j++)y.box(black,-36+j*11,h*.71,s*w,4.2,h*.69,2.57)
  y.box(orange,-21,h+3.2,0,14,6.4,w)
  y.rod(iron,[-24,h+3,0],[-30,h+19,0],1.23)
  y.rod(iron,[-30,h+19,0],[-38,h+4,0],.94)
 }else{
  if(i===3){
   // The dry cargo vessel behind the institute is also visible from
   // the hillside camera. Keep the sheltered tier and open rail distinct.
   for(const s of [-1,1]){
    const z=s*7.42
    y.rail(metal,[-46,h,z],[29,h,z],.92,4.86)
    for(let k=0;k<3;k++){
     const x=-16.63+15.25*k
     y.rod(ochre,[x+6.97,h,z],[x+7.26,h+5.3,z],.124)
     y.rod(metal,[x-7.23,h+1.25,z],[x+7.23,h+1.25,z],.115)
    }
    for(let k=0;k<3;k++){
     y.box(metal,-35,h+.51+k*3.34,z,12.05,.27,2.3)
     for(let j=0;j<4;j++)y.box(glass,-39.3+j*2.32,h+1.91+k*3.34,s*6.53,1.13,1.16,.24)
    }
    y.pod(orange,-32.7,h+4.67,s*8.14,2.75,.84,.81)
    y.rod(iron,[39,9.52,3*s],[39,h*2.11,0],.068)
   }
   y.box(0x8e4c38,35,h+4.23,0,.32,5.74,12)
   y.box(ochre,39,h*2.26,0,.21,.23,4.1)
   y.rod(canvas,[-35,h+17,-6],[-35,h+22.3,-6],.18)
   y.rod(canvas,[-35,h+17,6],[-35,h+22.3,6],.18)
  }
  for(let j=0;j<4;j++){
   const cx=-16.63+15.25*j
   y.box(0x484f4e,cx,h+.87,0,14.5,1.74,w*1.52)
   if(i===3||i===8){
    for(let k=0;k<4;k++)for(let t=0;t<(k===1||k===2?(j===2?2:3):j===3?1:2);t++)
     y.box(palette[(j*5+k+t*3+i)%palette.length],cx,h+3.08+t*2.81,(k-1.5)*3.4,
      13.85,2.69,3.26,finish.side,(k+j*.21)*.17)
   }else if(j<3){
    y.rod(ochre,[cx+7.1,h,0],[cx+7.1,h+11.91,0],.95,5,.72)
    y.rod(metal,[cx+7.1,h+11.91,0],[cx+18.4,h+17.1,0],.55)
    y.rod(black,[cx+18.4,h+17.1,0],[cx+18.4,h+7.11,0],.092)
   }
  }
 }
 y.rod(ochre,[39,h*1.36,0],[39,h*2.49,0],.29)
}
