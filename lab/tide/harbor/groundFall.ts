import * as T from 'three'
import {laneAt} from './serviceLane'

// Work in metres against the final placed surfaces. Do not query the DEM
// beneath a raised kerb or the base of the model under the entrance ramp.
function substrate(...roots:T.Object3D[]){
 type Face={a:T.Vector3,b:T.Vector3,c:T.Vector3,det:number}
 const bins=new Map<number,Face[]>()
 const key=(x:number,z:number)=>x*1000+z
 for(const root of roots)root.traverseVisible(o=>{
  if(!(o instanceof T.Mesh)||o instanceof T.InstancedMesh||!o.material?.visible)return
  if(!/IOLR \/ yard|Yard · (asphalt|soil|paving|flagstone)|Root bed|Washed aggregate|Terracotta inlay/.test(o.name+' '+o.material.name))return
  const attr=o.geometry.getAttribute('position'),index=o.geometry.index
  const p=(i:number)=>new T.Vector3().fromBufferAttribute(attr,index?index.getX(i):i).applyMatrix4(o.matrixWorld)
  for(let i=0,n=index?.count??attr.count;i+2<n;i+=3){
   const a=p(i),b=p(i+1),c=p(i+2)
   const det=(b.x-a.x)*(c.z-a.z)-(c.x-a.x)*(b.z-a.z)
   if(Math.abs(det)<.0001||Math.max(a.y,b.y,c.y)>2.72||Math.min(a.y,b.y,c.y)<1.5)continue
   if(Math.max(a.y,b.y,c.y)-Math.min(a.y,b.y,c.y)>.16)continue
   const f={a,b,c,det}
   for(let x=Math.floor(Math.min(a.x,b.x,c.x));x<=Math.floor(Math.max(a.x,b.x,c.x));x++)
    for(let z=Math.floor(Math.min(a.z,b.z,c.z));z<=Math.floor(Math.max(a.z,b.z,c.z));z++){
     const k=key(x,z)
     if(!bins.has(k))bins.set(k,[])
     bins.get(k)!.push(f)
    }
  }
 })
 return (x:number,z:number)=>{
  let y=-Infinity
  for(const {a,b,c,det} of bins.get(key(Math.floor(x),Math.floor(z)))??[]){
   const u=((x-a.x)*(c.z-a.z)-(c.x-a.x)*(z-a.z))/det
   const v=((b.x-a.x)*(z-a.z)-(x-a.x)*(b.z-a.z))/det
   if(u>=0&&v>=0&&u+v<=1)y=Math.max(y,a.y+u*(b.y-a.y)+v*(c.y-a.y))
  }
  return y
 }
}

export function groundFall(campus:T.Group,yard:T.Group){
 const level=substrate(campus,yard)
 let sequence=173755
 const rand=()=>((sequence=Math.imul(sequence,1664525)+1013904223|0)>>>0)/4294967296
 const root=new T.Group()
 root.name='Fallen leaves and washed gravel'
 const pos:number[]=[],colors:number[]=[],faces:number[]=[],blade:number[]=[]
 const stains:number[]=[],shadeUV:number[]=[],shadeIndex:number[]=[]
 const compact=matchMedia('(pointer: coarse)').matches||innerWidth<650
 const point=(x:number,y:number,z:number,c:T.Color,f:number)=>{
  pos.push(x,y,z);colors.push(c.r*f,c.g*f,c.b*f)
  return pos.length/3-1
 }
 const green=new T.Color(0x777646),straw=new T.Color(0xc59c60),umber=new T.Color(0x57432e)
 const dark=new T.Color(0x574939),stone=new T.Color(0xb9ac8f)
 function piece(x:number,z:number,angle:number,leaf:boolean){
  const y=level(x,z)
  if(!Number.isFinite(y))return
  const u=Math.cos(angle),v=Math.sin(angle)
  const length=leaf?.038+.11*rand()**2:.008+.028*rand()**2
  const half=length*(leaf?.072+.135*rand():.29+.27*rand())
  // Reject larger pieces straddling a change of elevation.
  const end=level(x+length*u,z+length*v)
  if(!Number.isFinite(end)||Math.abs(y-end)>.005)return
  const t=new T.Color().lerpColors(leaf?umber:dark,leaf?straw:stone,rand())
  if(leaf&&rand()<.22)t.lerp(green,.8)
  const at=(f:number,g:number,rise:number,light:number)=>{
   blade.push(leaf?f:-1,g)
   return point(x+length*u*f+v*half*g,y+(end-y)*f+.0011+rise,z+length*v*f-u*half*g,t,light)
  }
  // A narrow contact footprint sits on the same interpolated triangle
  // height as the object. The soft falloff avoids noisy micro-shadows.
  if(leaf||length>(compact?.024:.015)){
   const base=stains.length/3
   for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
    const f=.5+a*.76,g=b*(leaf?1.75:1.65)
    stains.push(x+length*u*f+v*half*g,y+(end-y)*f+.00075,z+length*v*f-u*half*g)
    shadeUV.push(a,b)
   }
   shadeIndex.push(base,base+1,base+2,base,base+2,base+3)
  }
  if(!leaf){
   const m=at(.43+.17*rand(),.18*rand(),length*(.14+.24*rand()),1.09)
   const sides=length>.021?7:5
   for(let i=0;i<sides;i++){
    const a=i*2*Math.PI/sides,r=.78+.29*rand()
    at(.5+.5*r*Math.cos(a),r*Math.sin(a),-.0014,.38+.43*rand())
    faces.push(m,m+i+1,m+(i+1)%sides+1)
   }
   return
  }
  // Salt-dried leaves follow a raised midrib. Unequal edges curl and
  // fold back on themselves as the blade tapers towards its tip.
  const twist=(rand()-.5)*.75,curl=rand()*.18,warp=rand()*.062
  const start=at(0,0,0,.49)
  let prior:number[]=[]
  for(const f of [.09,.26,.48,.74,.90]){
   const row:number[]=[]
   const span=Math.sin(.06+f*Math.PI)**.83*(1.14-.44*f)
   const mid=twist*Math.sin(Math.PI*f)*.56
   const ridge=length*(warp*Math.sin(f*Math.PI)+curl*f**5)
   for(const sign of [-1,0,1]){
    const dist=sign*span*(.88+.18*rand())
    row.push(at(f,mid+dist,ridge+Math.abs(dist)*half*(.16+rand()*.32)+dist*twist*half*.23,sign===0?1.19:.56+.38*rand()))
   }
   if(prior.length===0)faces.push(start,row[0],row[1],start,row[1],row[2])
   else for(let j=0;j<2;j++)faces.push(prior[j],row[j],row[j+1],prior[j],row[j+1],prior[j+1])
   prior=row
  }
  const tip=at(1,twist*.41,length*curl,.84)
  faces.push(prior[0],tip,prior[1],prior[1],tip,prior[2])
 }
 function drift(x:number,z:number,count:number,dx:number,dz:number,leaves:number){
  const wind=rand()*.7
  for(let j=0;j<count;j++){
   piece(x+(rand()-.5)*dx,z+(rand()-.5)*dz,wind+rand()*5.8,rand()<leaves)
  }
 }
 // Leaves and sand collect where a high kerb interrupts wash-off.
 for(let i=0;i<180;i++){
  const x=-68+rand()*39
  if(x> -41.9&&x< -39)continue
  const side=rand()<.51?1:-1
  const r=1.34-rand()**3*.74
  drift(x,-8.46+side*r,3+Math.floor(rand()*13),.61,.13,.23)
  if(i%2)drift(x,-8.46+side*(1.75+rand()*.24),11,.59,.28,.34)
 }
 for(let i=0;i<120;i++){
  const x=-69+rand()*39
  const road=x< -52?9.5+(x+52)*.166:x< -38?9.5+(x+38)*.05:10.2+(x+38)*.014
  drift(x,road+(rand()<.59?-1:1)*(2.52-.21*rand()),7+Math.floor(rand()*9),.73,.21,.079)
 }
 for(const [x,z] of [[-54.2,-11.18],[-71.5,-11.18]]){
  for(let j=0;j<100;j++){
   const rad=.45+.34*rand()**2,a=rand()*Math.PI*2
   piece(x+rad*Math.cos(a),z+rad*.75*Math.sin(a),a+.57,rand()<.14)
  }
 }
 for(let i=0;i<65;i++){
  drift(-34.83-rand()*6,-11.26-rand()*.32,12,.66,.18,.39)
  drift(-41-rand()*6.8,1.5-rand()*.23,9,.68,.31,.37)
 }
 // Accumulations in the leeward corners of 106, outside the car tracks.
 for(let i=0;i<47;i++){
  const x=-64.2+rand()*32.3
  const z=laneAt(x,i%4===0?3.05:4.33)
  drift(x,z,7+Math.floor(rand()*9),.72,.17,i%3?.12:.34)
 }
 for(const [x,z] of [[-51.54,13.01],[-52.9,13.56],[-34.5,14.57],[-38.7,14.25],[-47.34,14.12]]){
  drift(x,z,compact?18:36,.66,.35,.21)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.setAttribute('blade',new T.Float32BufferAttribute(blade,2))
 g.setIndex(faces);g.computeVertexNormals()
 const mesh=new T.Mesh(g,new T.MeshStandardMaterial({name:'Dry leaves and limestone grit',vertexColors:true,roughness:.81,side:T.DoubleSide,envMapIntensity:.6}))
 mesh.material.onBeforeCompile=s=>{
  s.vertexShader='attribute vec2 blade;centroid varying vec2 margin;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nmargin=blade;')
  s.fragmentShader='centroid varying vec2 margin;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   if(margin.x>=0.){
    float veins=abs(fract((margin.x-.18*abs(margin.y))*9.)-.5);
    float f=1.-smoothstep(.025,.088+fwidth(veins),veins);
    float middle=1.-smoothstep(.034,.077+fwidth(margin.y),abs(margin.y));
    float dryness=1.-smoothstep(.54,1.,abs(margin.y));
    diffuseColor.rgb*=vec3(.87,.69,.56)+dryness*vec3(.14,.24,.225)+.19*middle+.08*f;
   }`)
 }
 mesh.castShadow=false;mesh.receiveShadow=true
 mesh.material.polygonOffset=true;mesh.material.polygonOffsetFactor=-.35;mesh.material.polygonOffsetUnits=-.5
 mesh.name=root.name;root.add(mesh)
 const base=new T.BufferGeometry()
 base.setAttribute('position',new T.Float32BufferAttribute(stains,3))
 base.setAttribute('uv',new T.Float32BufferAttribute(shadeUV,2));base.setIndex(shadeIndex)
 const contact=new T.Mesh(base,new T.ShaderMaterial({
  transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,
  vertexShader:`varying vec2 ellipse;
   void main(){ellipse=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 ellipse;
   void main(){float r=dot(ellipse,ellipse);gl_FragColor=vec4(.022,.013,.008,.36*(1.-smoothstep(.05,.92,r)));}`
 }))
 contact.name='Litter contact';root.add(contact)
 return root
}
