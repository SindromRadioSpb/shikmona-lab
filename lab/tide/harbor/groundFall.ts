import * as T from 'three'

// Work in metres against the final placed surfaces. Do not query the DEM
// beneath a raised kerb or the base of the model under the entrance ramp.
function substrate(...roots:T.Object3D[]){
 type Face={a:T.Vector3,b:T.Vector3,c:T.Vector3,det:number}
 const bins=new Map<number,Face[]>()
 const key=(x:number,z:number)=>x*1000+z
 for(const root of roots)root.traverseVisible(o=>{
  if(!(o instanceof T.Mesh)||o instanceof T.InstancedMesh||!o.material?.visible)return
  if(!/IOLR \/ yard|Yard · (asphalt|soil|paving)|Root bed|Washed aggregate|Terracotta inlay/.test(o.name+' '+o.material.name))return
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
 const pos:number[]=[],colors:number[]=[],faces:number[]=[]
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
  if(Math.abs(y-level(x+length*u,z+length*v))>.005)return
  const t=new T.Color().lerpColors(leaf?umber:dark,leaf?straw:stone,rand())
  if(leaf&&rand()<.22)t.lerp(green,.8)
  const at=(f:number,g:number,rise:number,light:number)=>
   point(x+length*u*f+v*half*g,y+.0012+rise,z+length*v*f-u*half*g,t,light)
  if(!leaf){
   const m=at(.49,.04,length*.37,1)
   for(let i=0;i<5;i++){
    const a=i*1.256637
    at(.5+.5*Math.cos(a),Math.sin(a),-.002,.41+.36*rand())
    faces.push(m,m+i+1,m+(i+1)%5+1)
   }
   return
  }
  const fold=(rand()-.3)*length*.087
  const k=at(0,0,.001,.54)
  at(.29,.8,.004+fold,.84);at(.46,0,.002,1)
  at(.32,-.7,.004,.68);at(.67,.88,.005,1.13)
  at(.71,-.84,.005+fold,.76);at(1,0,.002+rand()*.013,.91)
  faces.push(k,k+1,k+2,k,k+2,k+3,k+1,k+4,k+2,k+2,k+5,k+3,k+2,k+4,k+6,k+2,k+6,k+5)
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
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.setIndex(faces);g.computeVertexNormals()
 const mesh=new T.Mesh(g,new T.MeshStandardMaterial({name:'Dry leaves and limestone grit',vertexColors:true,roughness:.81,side:T.DoubleSide,envMapIntensity:.6}))
 mesh.castShadow=false;mesh.receiveShadow=true
 mesh.material.polygonOffset=true;mesh.material.polygonOffsetFactor=-.35;mesh.material.polygonOffsetUnits=-.5
 mesh.name=root.name;root.add(mesh)
 return root
}
