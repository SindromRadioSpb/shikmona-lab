import * as T from 'three'
import type {RidgeContact} from './ridgeContact'
import {districtFittings,residentialFinish} from './distantFacades'
import mapped from './landscapeCity.json'

type Footprint = [number, number, number[][]]
type Layer = {vertices:number[],colors:number[],uv:number[],styles:number[]}
const layer = ():Layer => ({vertices:[],colors:[],uv:[],styles:[]})
const plaster = [0xbbaa96,0xd9d0bd,0xacae9e,0xc6b39d,0xd9d4c7,0xa4a7a3,0xc5b699,0xb8a691,0xcac5b8,0xe0dbc7,0xaaa698,0xb6b3b0]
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
    vec2 sheets=vec2(.36*roofPoint.x+.14*roofPoint.y,.32*roofPoint.y-.17*roofPoint.x);
    vec2 border=abs(fract(sheets)-.5);
    float pitch=clamp(max(fwidth(sheets.x),fwidth(sheets.y)),.015,.47);
    float seam=1.-smoothstep(.012,.03+pitch,min(border.x,border.y));
    float tone=.97+.076*sin(dot(floor(sheets),vec2(77.16,49.32)));
    diffuseColor.rgb*=(.82+.20*grime-.095*seam)*tone;
    diffuseColor.rgb*=1.-.083*(1.-smoothstep(.014,.041+fwidth(run),min(run,1.-run)));`)
  }
 }
 if(walls)residentialFinish(material)
 else material.name='distant · roof felt'
 return new T.Mesh(geometry,material)
}

/** The apartment bands follow real footprints; façade patterns and unrecorded heights are reconstructions. */
export function neighborhoods(heightAt:(x:number,z:number)=>number,shade:RidgeContact){
 const wall=layer(),roof=layer(),balconies:T.Matrix4[]=[],roofPlant:T.Matrix4[]=[],parapets:T.Matrix4[]=[]
 const spines:T.Matrix4[]=[],overhangs:T.Matrix4[]=[],backs:T.Matrix4[]=[]
 const roofRails:T.Matrix4[]=[],brackets:T.Matrix4[]=[],services:T.Matrix4[]=[],slats:T.Matrix4[]=[]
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
  const base=Math.min(...ground)-2.1
  const mass=Math.sqrt(Math.abs(T.ShapeUtils.area(points.map(([x,z])=>new T.Vector2(x,z)))))
  shade.plant(cx,cz,mass*.96,mass*.91,.82)
  const median=[...ground].sort((a,b)=>a-b)[Math.floor(ground.length*.5)]
  const top=Math.max(median+height,Math.max(...ground)+height*.57)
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
    vert(wall,x+t*dx,yy,z+t*dz,t*bays,(yy-top)/floor,variant,high?1:.58)
   }
   if(distance<1250&&length>7){
    const j=Math.floor(length/5)
    for(let k=0;k<j;k++)shade.plant(x+dx*(k+.5)/j,z+dz*(k+.5)/j,6,5,.49)
   }
   if((distance<1070||height>=29)&&length>13&&height>7&&((i+seed)%3!==0)){
    const t=.33+.12*(seed%4),u=x+t*dx,v=z+t*dz
    const w=2.04+(seed%7)*.28
    box(spines,u+nx*.55,(base+top)*.5+.60,v+nz*.55,w,top-base+1.2,1.55,angle)
    box(backs,u+nx*1.344,(base+top)*.5+.44,v+nz*1.344,.49,top-base,.093,angle)
    box(overhangs,u+nx*.55,top+1.213,v+nz*.55,w+.14,.14,1.76,angle)
    for(let row=0;distance<740&&row<height/floor;row++){
     box(slats,u+nx*1.416,top-row*floor-.46,v+nz*1.416,.61,.67,.09,angle)
    }
   }
   if(distance<1200&&length>2.5){
    box(parapets,(x+xx)*.5,top+.17,(z+zz)*.5,length,.34,.18,angle)
   }
   if(distance<720&&length>12&&height>=6){
    // Individual awnings and vertical AC risers above the road in 085.
    const end=(seed+i)%2?.87:.14
    const x0=x+end*dx,z0=z+end*dz
    box(brackets,x0+.27*nx,top-.5*height,z0+.27*nz,.077,height,.076,angle)
    for(let row=0;row<height/floor-1;row++){
     const level=top-(row+1)*floor
     if((i+row+seed)%4!==1){
      box(ac,x0+.23*nx,level+.78,z0+.23*nz,.91,.53,.50,angle)
      box(grilles,x0+.49*nx,level+.79,z0+.49*nz,.64,.37,.03,angle)
     }
    }
   }
   if(distance<1190&&length>9&&height>=8&&((i+seed)%4===0||distance<720&&length>15)){
    const rows=Math.min(10,Math.floor(height/floor)-1)
    for(let f=0;f<rows;f++){
     const yy=top-(f+1)*floor+.05
     for(let b=0;b<bays;b+=3){
      const t=(b+.66)/bays,w=Math.min(length/bays*1.18,4.55),bx=x+t*dx,bz=z+t*dz
      box(balconies,bx+.52*nx,yy,bz+.52*nz,w,.24,1.17,angle)
      box(balconies,bx+1.04*nx,yy+.38,bz+1.04*nz,w,.51,.13,angle)
      if(distance<750){
       box(roofRails,bx+1.055*nx,yy+.91,bz+1.055*nz,w,.096,.089,angle)
       const side=(i%2?1:-1)*w*.47
       box(balconies,bx+.54*nx+side*dx/length,yy+1.37,bz+.54*nz+side*dz/length,.14,2.74,1.14,angle)
      }
      if((b+seed)%3===1||f===0)box(overhangs,bx+.58*nx,yy+2.73,bz+.58*nz,w,.14,1.39,angle)
      if(distance<790){
       box(backs,bx+.067*nx,yy+1.55,bz+.067*nz,w*.81,1.83,.09,angle)
       if((f+seed+b)%5===2)box(slats,bx+.17*nx,yy+1.96,bz+.17*nz,w*.74,1.12,.09,angle)
      }
     }
    }
   }
  }
  // Pale tanks and darker inclined collectors distinguish neighbouring flat roofs in the distant 085 view.
  // Use interior triangles of each mapped footprint, so the fittings follow the existing buildings.
  if(distance<1110&&height>=6.1&&triangles.length){
   const candidates=triangles.map(tri=>{
    const [a,b,c]=tri.map(k=>contour[k])
    const x=(a.x+b.x+c.x)/3,z=(a.y+b.y+c.y)/3
    const area=Math.abs((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x))*.5
    return {x,z,area,clear:.667*area/Math.max(a.distanceTo(b),b.distanceTo(c),c.distanceTo(a))}
   }).filter(p=>p.clear>1.15&&p.area>8).sort((a,b)=>b.area-a.area)
   // Long narrow 3-5 storey blocks carry more than one pair of tanks.
   // Infill along the interior of an edge only when all four clearances
   // remain on the roof polygon.
   if(points.length===4&&distance<880){
    const [a,b,c,d]=contour
    const wide=a.distanceTo(b)>a.distanceTo(d)
    const [p,q,r,s]=wide?[a,b,c,d]:[a,d,c,b]
    const span=p.distanceTo(q),width=p.distanceTo(s)
    if(span>16&&width>7){
     const count=Math.min(9,Math.floor(span/5.2))
     for(let k=0;k<count;k++){
      const u=(k+.5)/count,t=.38+(k%2)*.22
      const start=p.clone().lerp(q,u),end=s.clone().lerp(r,u)
      const sample=start.lerp(end,t)
      if(candidates.every(v=>Math.hypot(v.x-sample.x,v.z-sample.y)>2.74))
       candidates.push({x:sample.x,z:sample.y,area:3,clear:1.2})
     }
    }
   }
   for(let j=0;j<Math.min(distance<710?10:5,candidates.length);j++){
    const {x,z}=candidates[j],a=(seed%9-4)*.081
    if(distance<760){
     box(services,x,top+.075,z,2.33,.07,2.59,a)
    }
    if((seed+j)%4===0){
     box(ac,x,top+.42,z,1.52,.80,.94,a)
     box(grilles,x,top+.45,z+.475,1.19,.53,.04,a)
     continue
    }
    position.set(x,top+.61,z);scale.set(1.57,.078,1.94)
    rotation.setFromEuler(new T.Euler(-.40,a,0,'YXZ'))
    collectors.push(new T.Matrix4().compose(position,rotation,scale))
    for(const dx of [-.57,.57])box(stands,x+dx,top+.39,z+.67,.07,.73,.07)
    position.set(x,top+1.22,z+.89);scale.set(.324,1.61,.324);rotation.setFromEuler(new T.Euler(0,a,.5*Math.PI,'YXZ'))
    tanks.push(new T.Matrix4().compose(position,rotation,scale))
   }
  }
  // Roof stairheads occupy measured footprints, with varied massing along the skyline.
  if(height>6&&seed%5!==0&&triangles.length){
   const tris=triangles
   let at=tris[0],area=0
   for(const tri of tris){const triArea=Math.abs(T.ShapeUtils.area(tri.map(k=>contour[k])));if(triArea>area){area=triArea;at=tri}}
   const x=at.reduce((a,k)=>a+points[k][0],0)/3,z=at.reduce((a,k)=>a+points[k][1],0)/3
   const extent=Math.min(6.2,Math.sqrt(area)*.57)
   if(extent>1){
    const lift=1.61+.43*(seed%6),a=.19*(seed%12)
    box(roofPlant,x,top+lift*.5,z,extent,lift,extent*.78,a)
    box(overhangs,x,top+lift+.034,z,extent+.27,.11,extent*.78+.19,a)
    if(height>16&&seed%3===1)box(roofPlant,x+extent*.2,top+lift+1.,z,.095,2.05,.095)
    if(distance<770){
     box(backs,x+.395*extent*Math.sin(a),top+lift*.47,z+.395*extent*Math.cos(a),extent*.57,lift*.61,.095,-a)
     box(roofRails,x,top+lift+1.1,z,.071,2.21,.074)
     box(roofRails,x,top+lift+1.97,z,1.4,.04,.05)
    }
   }
  }
 }
 const group=new T.Group();group.add(mesh(wall,true),mesh(roof,false))
 group.add(districtFittings([
  [roofRails,0x90928b],[brackets,0x968577],[services,0x615f58],[slats,0xc9c6bb,2],
  [spines,0xaea598],[overhangs,0xe3dfce],[backs,0x384048,1],[balconies,0xc4bcb1],
  [parapets,0xb4b2a9],[roofPlant,0xa6a49b],[collectors,0x3e555f,3],[stands,0x797f7c],
  [ac,0xc7c8bd],[grilles,0x6e797b]
 ]))
 if(tanks.length){
  const cylinders=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,10),new T.MeshStandardMaterial({name:'distant · rooftop cylinders',color:0xd0cfc5,roughness:.58,metalness:.13}),tanks.length)
  cylinders.name=cylinders.material.name
  tanks.forEach((m,i)=>cylinders.setMatrixAt(i,m));cylinders.receiveShadow=true;group.add(cylinders)
 }
 return group
}