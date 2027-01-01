import * as T from 'three'

type PlanPoint=[number,number]
type Quad=[PlanPoint,PlanPoint,PlanPoint,PlanPoint]
type Structure={
 place:(m:T.Material,g:T.BufferGeometry,span?:number,retainUV?:boolean)=>void
 box:(m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number,tilt?:number)=>void
 tube:(m:T.Material,a:T.Vector3,b:T.Vector3,r:number,sides?:number)=>void
}
type Surfaces={concrete:T.Material;roof:T.Material;principal:T.Material;dark:T.Material;metal:T.Material;light:T.Material;glass:T.Material;screen:T.Material;lamp:T.Material;cover:T.Material;back:T.Material}
const p=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const lerp=(a:PlanPoint,b:PlanPoint,v:number):PlanPoint=>[a[0]+(b[0]-a[0])*v,a[1]+(b[1]-a[1])*v]
function at(q:Quad,u:number,v:number){return lerp(lerp(q[0],q[1],u),lerp(q[3],q[2],u),v)}
function inner(q:Quad,meters:number):Quad{
 const x=(q[0][0]+q[1][0]+q[2][0]+q[3][0])/4,z=(q[0][1]+q[1][1]+q[2][1]+q[3][1])/4
 return q.map(a=>{const dx=x-a[0],dz=z-a[1],scale=meters/Math.max(Math.abs(dx),Math.abs(dz));return [a[0]+dx*scale,a[1]+dz*scale]}) as Quad
}

/** Approximate roof footprints from the 2021 aerial photograph, registered to the site map.
 * Keep the camera-independent plan, offsets and enclosed light court under every lighting state. */
export function surveyWings(f:Structure,m:Surfaces){
 function band(a:PlanPoint,b:PlanPoint,y:number,h:number,d:number,mat:T.Material,offset=0,pane=-1){
  const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)
  const angle=-Math.atan2(dz,dx),x=(a[0]+b[0])/2+dz/len*offset,z=(a[1]+b[1])/2-dx/len*offset
  const geom=new T.BoxGeometry(len+.006,h,d).rotateY(angle).translate(x,y,z)
  if(pane<0){f.place(mat,geom);return}
  // Register a sample to each pane. Using world X or Z for a stepped or
  // skewed return cuts the frame into the middle of its own glass.
  const uv=geom.getAttribute('uv')
  for(let i=0;i<uv.count;i++){
   uv.setXY(i,((pane%8)+.11+.78*uv.getX(i))/8,(Math.floor(pane/8)+.09+.82*uv.getY(i))*.5)
  }
  f.place(mat,geom,1,true)
 }
 function slab(q:Quad,y:number,h:number,mat:T.Material){
  const vertices:number[]=[]
  const lower=q.map(v=>[v[0],y-h,v[1]]),upper=q.map(v=>[v[0],y,v[1]])
  const oriented=(vs:number[][],ids:number[],reverse:boolean)=>{
   if(reverse)ids.reverse()
   for(const i of ids)vertices.push(...vs[i])
  }
  const flip=(q[1][0]-q[0][0])*(q[3][1]-q[0][1])-(q[1][1]-q[0][1])*(q[3][0]-q[0][0])>0
  oriented(upper,[0,1,2,0,2,3],flip);oriented(lower,[0,2,1,0,3,2],flip)
  for(let i=0;i<4;i++){
   const j=(i+1)%4
   oriented([lower[i],lower[j],upper[j],upper[i]],[0,1,2,0,2,3],flip)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.computeVertexNormals()
  f.place(mat,g,16)
 }
 function gallery(q:Quad,y:number,h:number,blindCore=false){
  const back=inner(q,.43)
  for(let i=0;i<4;i++){
   const j=(i+1)%4,a=q[i],b=q[j],aa=back[i],bb=back[j],width=Math.hypot(a[0]-b[0],a[1]-b[1])
   const count=Math.max(2,Math.round(width/1.63))
   band(a,b,y+h-.045,.09,.167,m.metal)
   band(a,b,y+.063,.044,.22,m.light)
   band(a,b,y+.016,.032,.232,m.dark)
   // Keep the ramp-side returns behind the old office wing. Its lower
   // belt is visible at eye level along the slipway, between 7 and 14 m.
   const west=i===2&&y===6.04
   const slip=i===2&&(y===3.78||y===6.91)
   if(west||slip){
    band(a,b,y+h*.5,h,.076,m.dark,-.811)
    band(a,b,y+h-.06,.085,.83,m.cover,-.414)
    band(a,b,y+.04,.069,.83,m.cover,-.414)
   }else band(aa,bb,y+h/2,h,.16,m.dark)
   for(let k=0;k<count;k++){
    const u=k/count,v=(k+1)/count,s=lerp(a,b,u),e=lerp(a,b,v),mid=lerp(s,e,.5)
    const mat=blindCore&&i===1?m.concrete:(i*5+k)%13===7?m.light:m.glass
    const pane=(5*k+i*3+Math.floor(y))%8+((i+k*5+Math.floor(y))%7===2?8:0)
    if(slip&&mid[1]>5.5){
     const drop=(k*3+Math.floor(y))%5
     const height=[.743,.338,.484,.25,.915][drop]
     band(lerp(s,e,.027),lerp(s,e,.973),y+h*.5,h-.06,.025,m.screen)
     band(lerp(s,e,.031),lerp(s,e,.969),y+h-.082-height*.5,height,.03,m.cover,-.218)
     band(lerp(s,e,.033),lerp(s,e,.967),y+h-.083-height,.044,.059,m.metal,-.218)
     if(k%3===1){
      band(lerp(s,e,.117),lerp(s,e,.864),y+h-.217,.077,.141,m.dark,-.61)
      band(lerp(s,e,.125),lerp(s,e,.855),y+h-.254,.025,.122,m.lamp,-.61)
     }
     if(y===3.78&&k<3){
      band(lerp(s,e,.018),lerp(s,e,.979),y+.19,.214,.374,m.dark,-.44)
      band(lerp(s,e,.011),lerp(s,e,.983),y+.287,.043,.44,m.cover,-.44)
      for(let j=0;j<3;j++){
       const w=.097+j*.036,t=.13+j*.227,hj=.201+.068*((j+k)%3)
       band(lerp(s,e,t),lerp(s,e,t+w),y+.302+hj*.5,hj,.194,j===1?m.cover:m.metal,-.406)
      }
     }
    }else if(west){
     // Clear court windows instead of a baked palm reflection. The actual
     // canopy remains outside and roller shades have independent lengths.
     const depth=-.34,drop=[.44,.15,.92,.35,1.20][k%5]
     band(lerp(s,e,.025),lerp(s,e,.975),y+h*.5,h-.055,.027,m.screen)
     band(lerp(s,e,.038),lerp(s,e,.962),y+h-drop*.5-.087,drop,.026,k%3?m.cover:m.light,-.174)
     band(lerp(s,e,.034),lerp(s,e,.966),y+h-drop-.085,.033,.049,m.metal,-.174)
     band(lerp(s,e,.09),lerp(s,e,.95),y+h-.175,.04,.113,m.dark,-.54)
     band(lerp(s,e,.1),lerp(s,e,.94),y+h-.203,.021,.105,m.lamp,-.54)
     if(k===1||k===3){
      for(let j=0;j<4;j++){
       const l=.12+j*.116,hh=.213+.045*((j+k)%3)
       band(lerp(s,e,l),lerp(s,e,l+.093),y+.15+hh*.5,hh,.163,j%2?m.cover:m.dark,depth)
      }
      band(lerp(s,e,.078),lerp(s,e,.836),y+.123,.076,.346,m.metal,depth)
     }
    }else band(lerp(s,e,.025),lerp(s,e,.975),y+h*.5,h-.055,.038,mat,0,mat===m.glass?pane:-1)
    band(lerp(s,e,.03),lerp(s,e,.97),y+h*.41,.040,.095,m.metal)
    if(mat===m.glass){
     band(lerp(s,e,.023),lerp(s,e,.034),y+h*.50,h-.071,.049,m.dark)
     band(lerp(s,e,.967),lerp(s,e,.979),y+h*.50,h-.071,.049,m.dark)
     // A few top-hung sash lights are slightly ajar.
     if((k+3*i+Math.floor(y))%5===0){
      const nx=(e[1]-s[1])*count/width,nz=(s[0]-e[0])*count/width
      const side=(pt:PlanPoint)=>[pt[0]+nx*.134,pt[1]+nz*.134] as PlanPoint
      const start=lerp(s,e,.054),end=lerp(s,e,.946)
      band(side(start),side(end),y+h*.676,.049,.039,m.metal)
      band(start,end,y+h*.676,.036,.065,m.dark)
      for(const v of [start,end])f.tube(m.metal,p(v[0],y+h-.065,v[1]),p(side(v)[0],y+h*.67,side(v)[1]),.019,4)
     }
    }
    if(west||slip){
     const nx=(e[1]-s[1])*count/width,nz=(s[0]-e[0])*count/width
     f.box(m.dark,s[0]-nx*.39,y+h/2,s[1]-nz*.39,.056,h,.056)
     if(k===0||k===count-1){
      const q=k===0?s:e
      band(q,[q[0]-nx*.826,q[1]-nz*.826],y+h/2,h,.065,m.metal)
     }
    }
    f.box(m.metal,s[0],y+h/2,s[1],.074,h,.074)
    if((k*7+i)%9===2)f.box(m.light,mid[0],y+h*.54,mid[1],.098,.029,.095)
   }
   band(a,b,y+.032,.065,.135,m.metal)
  }
 }
 function paving(q:Quad,y:number,registered=false){
  slab(q,y-(registered?.015:0),.07,m.roof)
  if(registered){
   const top=new T.BufferGeometry()
   top.setAttribute('position',new T.Float32BufferAttribute(q.flatMap(([x,z])=>[x,y,z]),3))
   top.setAttribute('uv',new T.Float32BufferAttribute([0,1,1,1,1,0,0,0],2))
   const sign=(q[1][0]-q[0][0])*(q[3][1]-q[0][1])-(q[1][1]-q[0][1])*(q[3][0]-q[0][0])
   top.setIndex(sign>0?[2,1,0,3,2,0]:[0,1,2,0,2,3])
   top.computeVertexNormals();f.place(m.principal,top,1,true)
  }
  for(let i=0;i<4;i++){
   const a=q[i],b=q[(i+1)%4]
   band(a,b,y+.12,.24,.18,m.concrete)
   band(a,b,y+.249,.052,.23,m.metal)
  }
  for(let i=1;i<14;i++){
   const a=at(q,i/14,.02),b=at(q,i/14,.98)
   band(a,b,y+.008,.012,.036,m.roof)
  }
 }
 function precast(q:Quad,top:number,height:number){
  slab(q,top,height,m.concrete)
  // Expansion joints have a physical reveal below the parapet and a sealed vertical joint.
  for(let i=0;i<4;i++){
   const j=(i+1)%4,a=q[i],b=q[j],n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/3.20)
   for(let k=1;k<n;k++){
    const s=lerp(a,b,(k-.005)/n),e=lerp(a,b,(k+.005)/n)
    band(s,e,top-height*.5,height*.94,.024,m.metal)
   }
  }
 }
 const north:Quad=[[-.45,1.0],[-.9,19.1],[-24.3,14.05],[-23.8,-4.5]]
 // Projecting upper floors over a recessed ground storey and a lower belt of glazing.
 const footing=inner(north,2.34),windows=inner(north,.38)
 precast(footing,3.78,3.58)
 gallery(inner(north,.96),3.78,1.50);precast(north,6.91,1.66)
 gallery(windows,6.91,1.53);precast(north,10.31,1.88)
 // In ground-level 006/046 the outboard end of the low wing is clearly visible in
 // front of the stair core. The upper footprint therefore sets back behind the lower parapet.
 paving(north,10.33)
 const upper:Quad=[[-.45,1.0],[-.86,18.63],[-18.5,15.245],[-18.55,-3.30]]
 gallery(inner(upper,.42),10.31,1.94,true);precast(upper,14.05,1.83)
 gallery(inner(upper,.28),14.05,1.29,true);precast(upper,16.89,1.56)
 paving(upper,16.94,true)
 // The solid stair-core wall covers the old gallery. Record its exact
 // outer plane for the contact pass, whose atlas still sees the gallery.
 const wallY=13.655,wallH=6.46,wallD=.13
 band(upper[1],upper[2],wallY,wallH,wallD,m.concrete)
 const start=new T.Vector2(...upper[1]),end=new T.Vector2(...upper[2])
 const axis=end.clone().sub(start).normalize()
 m.concrete.userData.stairCore={
  edge:new T.Vector4(start.x,start.y,axis.x,axis.y),
  extent:new T.Vector4(start.distanceTo(end),wallY-wallH/2,wallY+wallH/2,wallD/2)
 }
 for(let k=1;k<7;k++){
  const s=lerp(upper[1],upper[2],k/7)
  f.box(m.metal,s[0],13.65,s[1]+.074,.012,6.40,.018)
 }
 // The old hoods have a narrow stand-off at the head, a folded drip edge, and
 // individually sloped sheet pans. The diagonal stays bridge the clear gap under each pan.
 for(const i of [0,1,2]){
  const a=north[i],b=north[(i+1)%4],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)
  const nx=dz/len,nz=-dx/len,count=Math.ceil(len/1.65)
  for(let k=0;k<count;k++){
   const s=lerp(a,b,(k+.010)/count),e=lerp(a,b,(k+.990)/count)
   const top=(p:PlanPoint)=>[p[0]+nx*.14,8.85,p[1]+nz*.14]
   const lip=(p:PlanPoint)=>[p[0]+nx*.97,8.38,p[1]+nz*.97]
   const A=top(s),B=top(e),C=lip(e),D=lip(s)
   const sheet=new T.BufferGeometry()
   sheet.setAttribute('position',new T.Float32BufferAttribute([A,B,C,A,C,D,C,B,A,D,C,A].flat(),3))
   sheet.computeVertexNormals();f.place(m.light,sheet)
   band(s,e,8.36,.065,.055,m.metal,.97)
   const toe=p(s[0]-.04*nx,7.64,s[1]-.04*nz)
   f.tube(m.metal,toe,p(s[0]+nx*.96,8.37,s[1]+nz*.96),.031,6)
   f.tube(m.metal,toe,p(s[0]-.03*nx,8.68,s[1]-.03*nz),.029,6)
   f.tube(m.metal,toe,p(s[0]-.47*nx,7.64,s[1]-.47*nz),.029,6)
   f.box(m.metal,s[0]-.033*nx,7.69,s[1]-.033*nz,.074,.161,.074)
   if(k%2===0)f.tube(m.metal,p(s[0]-.023*nx,8.704,s[1]-.023*nz),p(s[0]+nx*.15,8.836,s[1]+nz*.15),.024,5)
  }
 }
 const step:Quad=[[-17.5,-12.35],[-17.85,-4.35],[-28.0,-7.92],[-27.20,-15.85]]
 gallery(inner(step,1.2),2.38,2.00);precast(step,6.06,1.70);gallery(inner(step,.39),6.04,1.65)
 precast(step,9.45,1.79);paving(step,9.49)
 // Recessed atrium and a real bridge between the upper blocks. The walls below this
 // line are observable from the sunken access court and from the aerial angle.
 const bx=-5.52,za=-10.36,zb=-4.02
 band([bx,za],[bx,zb],13.25,5.65,.12,m.back)
 for(let z=za+.12;z<zb;z+=1.49)f.box(m.metal,bx-.092,13.25,z,.18,5.67,.088)
 for(const y of [10.52,13.02,15.99])band([bx-.10,za],[bx-.10,zb],y,.105,.13,m.metal)
 const floor:Quad=[[-5.2,za],[-5.2,zb],[-24.5,zb],[-24.5,za]]
 slab(floor,10.40,.12,m.roof)
 for(const z of [za,zb]){
  const q=z===za?-.06:.06
  band([-23.5,z+q],[-5.2,z+q],13.0,5.21,.08,m.dark)
  band([-22.75,z],[-6.3,z],13.0,.15,.34,m.concrete)
  for(let x=-22.1;x<-5.2;x+=1.72)f.box(m.metal,x,13.0,z,.085,5.21,.15)
 }
 const bridge:Quad=[[-5.42,za],[-5.57,zb],[-7.4,zb],[-7.30,za]]
 slab(bridge,15.50,.24,m.concrete)
 for(const xx of [-7.32,-5.54]){
  f.tube(m.metal,p(xx,16.43,za),p(xx,16.43,zb),.038)
  for(let z=za+.07;z<zb;z+=1.25)f.tube(m.metal,p(xx,15.50,z),p(xx,16.43,z),.026)
 }
 return {north:upper,step}
}
