import * as T from 'three'
import {HouseDetails,Panel} from './carmelDetails'
import type {HouseSurface} from './carmelLightmap'
import {gardenRandom} from './gardenSprigs'

// Signed distance to the boundary of a possibly concave OSM footprint.
// An inscribed circle is conservative for rectangular rooftop equipment.
export function clearance(poly:T.Vector2[],x:number,z:number){
 let inside=false,nearest=Infinity
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const a=poly[j],b=poly[i],dx=b.x-a.x,dz=b.y-a.y
  if((a.y>z)!==(b.y>z)&&x<a.x+(z-a.y)*dx/dz)inside=!inside
  const u=x-a.x,v=z-a.y,t=T.MathUtils.clamp((u*dx+v*dz)/(dx*dx+dz*dz||1),0,1)
  nearest=Math.min(nearest,(u-t*dx)**2+(v-t*dz)**2)
 }
 return (inside?1:-1)*Math.sqrt(nearest)
}

type Site={x:number,z:number,r:number}
type Roof={poly:T.Vector2[],seed:number,top:number,mass:number,height:number,distance:number,civic:boolean,compact:boolean}
export function roofLayout({poly,seed,height,mass,distance,civic}:Roof){
 const bounds=new T.Box2().setFromPoints(poly)
 const center=bounds.getCenter(new T.Vector2())
 const random=gardenRandom(seed*71+198)
 let length=0,angle=0
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length]
  const l=a.distanceTo(b)
  if(l>length){length=l;angle=Math.atan2(b.y-a.y,b.x-a.x)}
 }
 const candidates:Site[]=[]
 // Candidate grid is centred on each roof. The narrow service strips are
 // accessible and no part of the tanks overhangs a courtyard or stairwell.
 const gap=distance<630?2.82:4.2
 const jitter=(random()-.5)*.28
 const radius=civic?1.92:1.37
 const firstX=center.x+Math.ceil((bounds.min.x-center.x)/gap)*gap
 const firstZ=center.y+Math.ceil((bounds.min.y-center.y)/gap)*gap
 for(let x=firstX;x<bounds.max.x;x+=gap)
 for(let z=firstZ;z<bounds.max.y;z+=gap){
  const r=clearance(poly,x+jitter,z)
  if(r>radius+.12)candidates.push({x:x+jitter,z,r})
 }
 candidates.sort((a,b)=>b.r-a.r)
 const highest=civic?candidates.find(p=>p.r>2.75&&p.r<4.2):candidates[0]
 const stairs=highest&&highest.r>=2.17&&(height>8||mass>13)
  ?{...highest,r:Math.min(highest.r-.2,2.02+mass*.053)}:undefined
 const limit=civic?0:Math.min(distance<426?19:distance<570?8:distance<818?4:2,Math.ceil(mass*mass*.030))
 const stations:Site[]=[]
 // Shuffle within bands to leave uneven clear areas on broad roofs.
 const order=candidates.map(p=>({p,score:random()+.25*Math.sin(p.z*2+seed)})).sort((a,b)=>a.score-b.score)
 for(const {p} of order){
  if(stations.length>=limit)break
  if(stairs&&Math.hypot(p.x-stairs.x,p.z-stairs.z)<stairs.r+radius+.33)continue
  if(stations.some(s=>Math.hypot(s.x-p.x,s.z-p.z)<2*radius))continue
  stations.push({...p,r:radius})
 }
 return {angle,stairs,stations}
}

// Long arrays on the low blue and ochre buildings, with a service aisle
// round the parapet. Group adjacent photovoltaic modules into single racks.
export function panelRows(poly:T.Vector2[],angle:number,stairs?:Site){
 const c=Math.cos(angle),s=Math.sin(angle)
 const uv=poly.map(p=>new T.Vector2(c*p.x+s*p.y,c*p.y-s*p.x))
 const {min,max}=new T.Box2().setFromPoints(uv)
 const n=Math.floor((max.x-min.x-1.5)/1.12),m=Math.floor((max.y-min.y-1.3)/2.65)
 const rows:{x:number,z:number,w:number,d:number}[]=[]
 for(let j=0;j<m;j++){
  const v=(min.y+max.y)*.5+(j-(m-1)*.5)*2.65
  let first=-1
  for(let i=0;i<=n;i++){
   const u=(min.x+max.x)*.5+(i-(n-1)*.5)*1.12
   const x=c*u-s*v,z=s*u+c*v
   const clear=i<n&&clearance(poly,x,z)>1.38&&(!stairs||Math.hypot(x-stairs.x,z-stairs.z)>stairs.r+1.55)
   if(clear&&first===-1)first=i
   if(!clear&&first!==-1){
    const w=(i-first)*1.12,U=u-.56-w*.5
    rows.push({x:c*U-s*v,z:s*U+c*v,w:w-.07,d:2.23})
    first=-1
   }
  }
 }
 return rows
}

const pale=[0xf3eee3,0xe6e4d8,0xeae5d6,0xe5e6e1,0xe2ded1]
export function fitRoof(parts:HouseDetails,surface:HouseSurface,building:Roof){
 const {top,seed,distance,civic,compact}=building
 const {angle,stairs,stations}=roofLayout(building)
 const random=gardenRandom(seed*139+419)
 const near=distance<(compact?372:423),medium=distance<(compact?474:580)
 const steel=0x77756c
 if(stairs){
  const {x,z,r}=stairs,w=r*1.45,d=r*1.17,h=2.32+random()*.64
  const c=Math.cos(angle),s=Math.sin(angle)
  parts.box(x,top+h*.5,z,w,h,d,angle,pale[seed%5],Panel.box)
  parts.box(x,top+h+.055,z,w+.24,.11,d+.23,angle,0xe9e5d7,Panel.cornice)
  surface?.roof(x,z,w,d,angle,h)
  if(medium){
   const dir=seed%2?1:-1,u=dir*(d*.5+.04)
   parts.box(x-u*s,top+1.03,z+u*c,1.02,2.05,.085,angle,0x717d79,Panel.entrance)
   parts.box(x-u*s+.82*c,top+2.07,z+u*c+.82*s,.46,.28,.072,angle,0x50524e,Panel.shutters)
   if(seed%3!==0){
    parts.box(x,top+h+1.31,z,.069,2.61,.069,angle,steel,Panel.steel)
    parts.box(x,top+h+2.31,z,1.76,.049,.052,angle,0x595d60,Panel.steel)
    if(near)for(let j=0;j<4;j++)
     parts.box(x+(j-.5)*.30*c,top+h+2.32,z+(j-.5)*.30*s,.04,.04,.62+.11*j,angle,0x757979,Panel.steel)
   }
   if(near&&seed%3!==1){
    const px=x+c*w*.29,pz=z+s*w*.29
    parts.box(px,top+h+.51,pz,.063,.92,.063,angle,steel,Panel.steel)
    parts.dish(px,top+h+.962,pz,.35+random()*.71)
   }
  }
 }
 if(civic){
  for(const {x,z,w,d} of panelRows(building.poly,angle,stairs)){
   parts.box(x,top+.343,z,w,.11,d,angle,0x283b52,Panel.solar,Math.sign(Math.cos(angle))*.158)
   parts.box(x,top+.10,z,w*.85,.19,d*.68,angle,0x646a6a,Panel.steel)
   surface?.roof(x,z,w,d,angle,.35)
  }
 }
 const a=(seed%13-6)*.038
 const alongX=Math.cos(angle),alongZ=Math.sin(angle)
 let pipeMin=0,pipeMax=0
 for(const [i,{x,z}] of stations.entries()){
  const tint=pale[(seed+i)%5]
  if((seed+i)%7===3){
   parts.box(x,top+.47,z,1.29,.91,.89,angle,tint,Panel.box)
   parts.box(x+.46*Math.sin(angle),top+.47,z-.46*Math.cos(angle),1.04,.74,.046,angle,0xaaa796,Panel.fan)
   surface?.roof(x,z,1.29,.89,angle,.91)
   continue
  }
  // Local +Z is north. The tilted plate faces south. Support positions
  // and the tank rotate together even on oblique apartment blocks.
  const bearing=a+(random()-.5)*.17,c=Math.cos(bearing),s=Math.sin(bearing)
  const vertical=(seed+i*3)%9!==2,pitch=.51+random()*.133
  const width=vertical?1.12:1.43,depth=1.94
  const rise=depth*Math.sin(pitch),run=depth*Math.cos(pitch)
  const tankZ=.84,tx=x-s*tankZ,tz=z+c*tankZ,r=.28+.043*random()
  const bottom=.11,high=bottom+rise
  const low=vertical?high-.12:high+.018
  const tankH=vertical?1.22+random()*.22:1.43
  parts.box(x+.27*s,top+bottom+rise*.5,z-.27*c,width,.075,depth,bearing,0x43505a,Panel.collector,pitch)
  parts.boiler(tx,top+low+(vertical?tankH*.5:r),tz,tankH,r,bearing,tint,vertical)
  surface?.roof(x+.27*s,z-.27*c,width,run,bearing,bottom+rise*.54,false)
  surface?.roof(tx,tz,vertical?.59:tankH,2*r,bearing,low+(vertical?tankH:r*2))
  const leg=vertical?.22:.51
  for(const side of (medium?[-leg,leg]:[0])){
   const u=tx+side*c,v=tz+side*s
   parts.box(u,top+low*.5,v,medium?.061:.29,low,.067,bearing,steel,Panel.steel)
   if(near)parts.beam(u,top+low-.035,v,u+.52*s,top+high,v-.52*c,.066,steel)
  }
  if(medium){
   parts.box(tx,top+low-.046,tz,vertical?.66:1.32,.094,.61,bearing,0x726b61,Panel.steel)
   if(near){
    const offset=width*.44,start=.27+run*.5
    parts.box(x+s*start,top+.069,z-c*start,width+.13,.14,.19,bearing,0xb8b4a8)
    parts.beam(x+offset*c+s*start,top+.13,z+offset*s-c*start,tx+.17*c,top+low,tz+.17*s,.047,0x57534d)
    parts.beam(tx-.13*c,top+low,tz-.13*s,x+.14*s,top+.075,z-.14*c,.044,0x403834)
    if(stairs&&building.poly.length===4){
     // Short risers feed a common run along the stair core. Do not fan
     // exposed lines across the entire roof or over a re-entrant corner.
     const u=(tx-stairs.x)*alongX+(tz-stairs.z)*alongZ
     const endX=stairs.x+alongX*u,endZ=stairs.z+alongZ*u
     if(clearance(building.poly,endX,endZ)>.34){
      parts.beam(tx,top+low,tz,tx,top+.042,tz,.036,0x746652)
      parts.beam(tx,top+.042,tz,endX,top+.042,endZ,.036,0x877d6e)
      pipeMin=Math.min(pipeMin,u);pipeMax=Math.max(pipeMax,u)
     }
    }
   }
  }
 }
 if(stairs&&pipeMax>pipeMin){
  parts.beam(stairs.x+alongX*pipeMin,top+.047,stairs.z+alongZ*pipeMin,
   stairs.x+alongX*pipeMax,top+.047,stairs.z+alongZ*pipeMax,.064,0x766d5e)
 }
}
