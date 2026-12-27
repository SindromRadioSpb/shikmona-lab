import * as T from 'three'
import mapped from './landscapeCity.json'

type Footprint = [number, number, number[][]]
type Layer = {vertices:number[],colors:number[],uv:number[],styles:number[]}
const layer = ():Layer => ({vertices:[],colors:[],uv:[],styles:[]})
const plaster = [0x928676,0xb2a58e,0xa39f92,0xaa9581,0xb3b0a7,0x878b82,0xb8aa8c]
const roofs = [0x8f8c80,0x94938c,0xb2aa94,0x8a887f]
const point = new T.Color()

function mesh(data:Layer,walls:boolean){
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(data.vertices,3))
 geometry.setAttribute('color',new T.Float32BufferAttribute(data.colors,3))
 geometry.setAttribute('uv',new T.Float32BufferAttribute(data.uv,2))
 geometry.setAttribute('bldStyle',new T.Float32BufferAttribute(data.styles,1))
 geometry.computeVertexNormals()
 const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.86,envMapIntensity:.42})
 if(!walls){
  material.onBeforeCompile=s=>{
   s.vertexShader='varying vec2 roofPoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nroofPoint=position.xz;')
   s.fragmentShader='varying vec2 roofPoint;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float grime=.5+.5*cos(roofPoint.x*1.32+sin(roofPoint.y*.55))*sin(roofPoint.y*1.06+roofPoint.x*.073);
    float run=fract(roofPoint.x*.53+roofPoint.y*.37);
    diffuseColor.rgb*=.87+.16*grime-.07*(1.-smoothstep(.014,.041+fwidth(run),min(run,1.-run)));`)
  }
 }
 if(walls){
  material.onBeforeCompile=s=>{
   s.vertexShader='attribute float bldStyle;varying float variant;varying vec2 face;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nface=uv;variant=bldStyle;')
   s.fragmentShader=`varying float variant;varying vec2 face;
    float h(vec2 a){return fract(sin(dot(a,vec2(29.73,83.21)))*7531.47);}
    float frame(vec2 p,vec2 b,vec2 width){vec2 alpha=1.-smoothstep(b-width,b+width,abs(p));return alpha.x*alpha.y;}
    \n`+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 cell=floor(face),p=fract(face)-.5;vec2 width=clamp(fwidth(face)*.6,vec2(.01),vec2(.22));
    float seed=h(cell+variant*137.);
    float blank=step(.94,h(vec2(cell.x,variant*23.)));
    float balcony=step(.48,h(vec2(cell.x,variant*61.)));
    float reveal=frame(p,vec2(mix(.277,.438,balcony),.30),width)*(1.-blank);
    float glass=frame(p-vec2(.0,.016),vec2(mix(.225,.404,balcony),.256),width)*(1.-blank);
    float sh=step(.72,seed);
    vec3 pane=mix(vec3(.052,.072,.078),vec3(.165,.183,.179),seed);
    pane=mix(pane,vec3(.46,.426,.35),sh*(1.-smoothstep(-.20,.09,p.y-(seed-.72)*1.6)));
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.34,reveal);
    diffuseColor.rgb=mix(diffuseColor.rgb,pane,glass);
    float jamb=(1.-smoothstep(.012,.018+width.x,abs(p.x)))*glass;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.32,.28),jamb);
    float rail=frame(p-vec2(.0,-.215),vec2(.446,.051),width)*balcony;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.32,.30),rail);
    float slab=1.-smoothstep(.004,.016+width.y,abs(p.y+.454));
    diffuseColor.rgb*=1.-.21*slab;
    `)
  }
 }
 return new T.Mesh(geometry,material)
}

/** The apartment bands follow real footprints; façade patterns and unrecorded heights are reconstructions. */
export function neighborhoods(heightAt:(x:number,z:number)=>number){
 const wall=layer(),roof=layer(),balconies:T.Matrix4[]=[],roofPlant:T.Matrix4[]=[],parapets:T.Matrix4[]=[]
 const collectors:T.Matrix4[]=[],tanks:T.Matrix4[]=[],stands:T.Matrix4[]=[],ac:T.Matrix4[]=[],grilles:T.Matrix4[]=[]
 const position=new T.Vector3(),scale=new T.Vector3(),rotation=new T.Quaternion(),up=new T.Vector3(0,1,0)
 function box(list:T.Matrix4[],x:number,y:number,z:number,w:number,h:number,d:number,a=0){
  position.set(x,y,z);scale.set(w,h,d);rotation.setFromAxisAngle(up,-a)
  list.push(new T.Matrix4().compose(position,rotation,scale))
 }
 const vert=(l:Layer,x:number,y:number,z:number,u:number,v:number,variant:number,tone:number)=>{
  l.vertices.push(x,y,z);l.uv.push(u,v);l.styles.push(variant);l.colors.push(point.r*tone,point.g*tone,point.b*tone)
 }
 for(const [height,seed,points] of mapped as Footprint[]){
  const cx=points.reduce((sum,p)=>sum+p[0],0)/points.length,cz=points.reduce((sum,p)=>sum+p[1],0)/points.length
  const distance=Math.hypot(cx,cz),ground=points.map(([x,z])=>heightAt(x,z))
  if(ground.every(y=>y<0))continue
  const base=Math.min(...ground)-.8
  const top=[...ground].sort((a,b)=>a-b)[Math.floor(ground.length*.5)]+height
  const contour=points.map(p=>new T.Vector2(p[0],p[1]))
  const ccw=T.ShapeUtils.area(contour)>0
  point.setHex(roofs[seed%roofs.length]);if(distance<850)point.lerp(new T.Color(0xd4d2c7),.39)
  const triangles=T.ShapeUtils.triangulateShape(contour,[])
  for(const tri of triangles){
   for(const idx of tri){const [x,z]=points[idx];vert(roof,x,top,z,0,0,0,1)}
  }
  point.setHex(plaster[seed%plaster.length])
  const floor=3.04+(seed%7)*.027
  for(let i=0;i<points.length;i++){
   const [x,z]=points[i],[xx,zz]=points[(i+1)%points.length],dx=xx-x,dz=zz-z,length=Math.hypot(dx,dz)
   if(length<.12)continue
   const nx=(ccw?dz:-dz)/length,nz=(ccw?-dx:dx)/length,angle=Math.atan2(dz,dx)
   const bays=Math.max(1,Math.round(length/(3.13+.12*(seed%6))))
   const variant=((seed*7+i*73)%863)/863
   for(const [t,high] of [[0,0],[0,1],[1,1],[0,0],[1,1],[1,0]]){
    const yy=high?top:base
    // Floor positions follow the roof downwards, also on stepped terrain.
    vert(wall,x+t*dx,yy,z+t*dz,t*bays,(yy-top)/floor,variant,high?1:.76)
   }
   if(distance<1200&&length>2.5){
    box(parapets,(x+xx)*.5,top+.17,(z+zz)*.5,length,.34,.18,angle)
   }
   if(distance<1220&&length>9&&height>=8&&((i+seed)%4===0)){
    const rows=Math.min(10,Math.floor(height/floor)-1)
    for(let f=0;f<rows;f++){
     const yy=top-(f+1)*floor+.05
     for(let b=0;b<bays;b+=3){
      const t=(b+.55)/bays,w=Math.min(length/bays*1.36,4.6),bx=x+t*dx,bz=z+t*dz
      box(balconies,bx+.52*nx,yy,bz+.52*nz,w,.24,1.17,angle)
      box(balconies,bx+1.04*nx,yy+.46,bz+1.04*nz,w,.68,.13,angle)
     }
    }
   }
  }
  // Pale tanks and darker inclined collectors distinguish neighbouring flat roofs in the distant 085 view.
  // Use interior triangles of each mapped footprint, so the fittings follow the existing buildings.
  if(distance<850&&height>=6.1&&triangles.length){
   const candidates=triangles.map(tri=>{
    const [a,b,c]=tri.map(k=>contour[k])
    const x=(a.x+b.x+c.x)/3,z=(a.y+b.y+c.y)/3
    const area=Math.abs((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x))*.5
    return {x,z,area,clear:.667*area/Math.max(a.distanceTo(b),b.distanceTo(c),c.distanceTo(a))}
   }).filter(p=>p.clear>1.15&&p.area>8).sort((a,b)=>b.area-a.area)
   for(let j=1;j<Math.min(5,candidates.length);j++){
    const {x,z}=candidates[j],a=(seed%9-4)*.081
    if((seed+j)%4===0){
     box(ac,x,top+.42,z,1.52,.80,.94,a)
     box(grilles,x,top+.45,z+.475,1.19,.53,.04,a)
     continue
    }
    position.set(x,top+.61,z);scale.set(1.57,.078,1.94)
    rotation.setFromEuler(new T.Euler(-.40,a,0,'YXZ'))
    collectors.push(new T.Matrix4().compose(position,rotation,scale))
    for(const dx of [-.57,.57])box(stands,x+dx,top+.39,z+.67,.07,.73,.07)
    position.set(x,top+1.22,z+.89);scale.set(.245,1.43,.245);rotation.setFromEuler(new T.Euler(0,a,.5*Math.PI,'YXZ'))
    tanks.push(new T.Matrix4().compose(position,rotation,scale))
   }
  }
  // Roof stairheads occupy measured footprints, with varied massing along the skyline.
  if(height>6&&seed%5!==0&&triangles.length){
   const tris=triangles
   let at=tris[0],area=0
   for(const tri of tris){const triArea=Math.abs(T.ShapeUtils.area(tri.map(k=>contour[k])));if(triArea>area){area=triArea;at=tri}}
   const x=at.reduce((a,k)=>a+points[k][0],0)/3,z=at.reduce((a,k)=>a+points[k][1],0)/3
   const extent=Math.min(4.3,Math.sqrt(area)*.64)
   if(extent>1){
    box(roofPlant,x,top+1.15,z,extent,2.3,extent*.78,.19*(seed%12))
    if(height>16&&seed%3===1)box(roofPlant,x+extent*.2,top+3.3,z,.095,2.05,.095)
   }
  }
 }
 const group=new T.Group();group.add(mesh(wall,true),mesh(roof,false))
 for(const [matrices,color] of [[balconies,0xb4ac9d],[parapets,0xb4b2a9],[roofPlant,0xa6a49b],[collectors,0x3e555f],[stands,0x797f7c],[ac,0xc7c8bd],[grilles,0x6e797b]] as [T.Matrix4[],number][]){
  if(!matrices.length)continue
  const unit=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({color,roughness:.88,envMapIntensity:.48}),matrices.length)
  matrices.forEach((m,i)=>unit.setMatrixAt(i,m));group.add(unit)
 }
 if(tanks.length){
  const cylinders=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,10),new T.MeshStandardMaterial({color:0xcecdc3,roughness:.64,metalness:.13}),tanks.length)
  tanks.forEach((m,i)=>cylinders.setMatrixAt(i,m));cylinders.receiveShadow=true;group.add(cylinders)
 }
 return group
}