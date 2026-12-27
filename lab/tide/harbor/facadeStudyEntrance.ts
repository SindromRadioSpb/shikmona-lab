import * as T from 'three'
import {emblem} from './facadeStudy'

type Fabric={
 place:(m:T.Material,g:T.BufferGeometry,span?:number,retainUV?:boolean)=>void
 box:(m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number,tilt?:number)=>void
 tube:(m:T.Material,a:T.Vector3,b:T.Vector3,r:number,sides?:number)=>void
}
type Finish={wall:T.Material;shade:T.Material;frame:T.Material;light:T.Material;seal:T.Material;roof:T.Material;inland:T.Material;inner:T.Material;reflect:T.Material}
const P=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)

/** The landward court seen across the palms in files 026 and 031.
 * The decks end on the return walls, with a recessed curtain wall behind their railings. */
export function landwardGallery(f:Fabric,m:Finish){
 const left=-8.83,right=.50,face=-24.25,rear=-21.42
 function skin(material:T.Material,x:number,z0:number,z1:number,y0:number,y1:number){
  const g=new T.PlaneGeometry(z1-z0,y1-y0)
  g.rotateY(-Math.PI/2).translate(x,(y0+y1)/2,(z0+z1)/2)
  f.place(material,g,1,true)
 }
 function band(x:number,z0:number,z1:number,y0:number,y1:number,depth:number){
  f.box(m.wall,x+depth/2,(y0+y1)/2,(z0+z1)/2,depth,y1-y0,z1-z0)
 }
 function glazing(x:number,z0:number,z1:number,y0:number,y1:number,n:number,mat:T.Material){
  skin(mat,x,z0,z1,y0,y1)
  for(let j=0;j<=n;j++)f.box(m.frame,x-.027,(y0+y1)/2,z0+(z1-z0)*j/n,.091,y1-y0,.055)
  for(const t of [0,.55,1])f.box(m.frame,x-.028,y0+(y1-y0)*t,(z0+z1)/2,.089,.058,z1-z0)
 }
 function parapet(x:number,z0:number,z1:number,y:number){
  f.box(m.frame,x-.02,y+.027,(z0+z1)/2,.22,.053,z1-z0+.14)
 }
 function shade(x:number,z0:number,z1:number,y:number,reach:number,slope=0){
  const panels=Math.max(2,Math.round((z1-z0)/1.85))
  const tipY=y-.43
  for(let j=0;j<panels;j++){
   const z=z0+(z1-z0)*j/panels,zEnd=z0+(z1-z0)*(j+1)/panels-.017
   const rootX=x+(z-z0)*slope,tipX=rootX-reach,shift=(zEnd-z)*slope
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute([
    rootX,y,z, tipX,tipY,z, tipX+shift,tipY,zEnd, rootX,y,z, tipX+shift,tipY,zEnd, rootX+shift,y,zEnd,
    rootX,y-.036,z, tipX+shift,tipY-.036,zEnd, tipX,tipY-.036,z, rootX,y-.036,z,rootX+shift,y-.036,zEnd,tipX+shift,tipY-.036,zEnd
   ],3))
   g.computeVertexNormals();f.place(m.light,g)
   const stay=z+.14
   f.box(m.frame,rootX+.175,y-.99,stay,.535,.095,.083)
   f.tube(m.frame,P(rootX-.05,y-.99,stay),P(tipX+.046,tipY-.03,stay),.031,8)
   f.tube(m.frame,P(rootX-.05,y-.99,stay),P(rootX-.05,y-.035,stay),.024,8)
   f.box(m.frame,rootX+.057,y-.04,stay,.304,.084,.089)
   f.tube(m.frame,P(tipX,tipY-.024,z),P(tipX+shift,tipY-.024,zEnd),.037,6)
  }
 }

 // Outer piers and top beam frame the stairwell visible on the landward axis.
 for(const z of [left,right])band(face,z-.30,z+.30,1.95,16.79,rear-face+.52)
 band(face,left-.31,right+.31,15.43,16.79,rear-face+.58)
 parapet(face,left-.31,right+.31,16.79)
 // 031 shows an offset head, stair silhouettes behind the glazing and a solid pier.
 // Keep both flights behind the screen. Their exact runs and intermediate landings
 // are inferred, with no visitor connection through the curtain wall.
 const screen=face+.24
 f.box(m.wall,face+.54,14.93,left+2.11,1.09,1.16,3.66)
 f.box(m.wall,face+.11,10.52,left+3.92,.29,9.86,.25)
 f.box(m.wall,face+.11,13.17,right-2.53,.29,4.64,.26)
 for(const [lo,hi] of [[2.03,5.60],[5.87,10.54],[10.84,15.43]]){
  skin(m.inner,rear,left+.26,right-.26,lo,hi)
  skin(m.reflect,screen,left+.26,right-.26,lo,hi)
  for(let j=0;j<=8;j++){
   const z=left+.29+(right-left-.58)*j/8
   f.box(m.frame,screen-.041,(lo+hi)/2,z,.115,hi-lo,.052)
  }
  for(const y of [lo,(lo+hi)/2,hi])f.box(m.frame,screen-.045,y,(left+right)/2,.122,.065,right-left-.56)
 }
 f.box(m.shade,rear+.14,8.73,(left+right)/2,.12,13.55,right-left)
 for(const level of [5.72,10.69,15.43]){
  f.box(m.wall,(rear+screen)/2,level,(left+right)/2,rear-screen,.27,right-left-.36)
  f.box(m.frame,screen,level+.014,(left+right)/2,.11,.23,right-left-.36)
 }
 const z0=-6.56,z1=-2.08,cx=screen+1.25
 for(const [lo,hi] of [[5.855,10.825],[10.825,15.565]]){
  const half=(lo+hi)/2,run=z1-z0,steps=15,h=(half-lo)/steps
  f.box(m.wall,cx,half-.091,z1+.725,2.40,.182,1.45)
  for(const side of [1,-1]){
   const x=cx-side*.60,start=side>0?lo:half,z=side>0?z0:z1
   f.box(m.shade,x,start+(half-lo)/2-.093,(z0+z1)/2,1.15,.15,Math.hypot(run,half-lo),-side*Math.atan2(half-lo,run))
   for(let j=0;j<steps;j++)f.box(m.wall,x,start+(j+.5)*h,z+side*(j+.5)*run/steps,1.16,h,run/steps)
   const rail=x-.56
   for(const lift of [.48,.95])f.tube(m.frame,P(rail,start+lift,z),P(rail,start+half-lo+lift,z+side*run),.029,6)
   for(let j=0;j<=steps;j+=3)f.tube(m.frame,P(rail,start+j*h,z+side*j*run/steps),P(rail,start+j*h+.95,z+side*j*run/steps),.022,6)
  }
  f.tube(m.frame,P(cx-1.16,half,z1+1.4),P(cx-1.16,half+.95,z1+1.4),.024,6)
  f.tube(m.frame,P(cx-1.16,half+.95,z1),P(cx-1.16,half+.95,z1+1.4),.03,6)
 }

 // South return: upper strip with pale opaque panes; its parapet is mottled salts and peeled coating.
 const fSouth=-24.05,zSouth=-18.05
 band(fSouth,zSouth,left-.31,10.28,11.90,2.05)
 glazing(fSouth+.21,zSouth+.10,left-.42,11.90,13.94,7,m.inland)
 band(fSouth,zSouth,left-.31,13.94,16.48,2.05)
 for(const z of [zSouth+.11,left-.45])f.box(m.wall,fSouth+.93,12.91,z,1.9,2.03,.20)
 f.box(m.wall,fSouth+1.01,13.42,zSouth+.04,2.02,6.27,.17)
 parapet(fSouth,zSouth,left-.31,16.48)
 // The projecting lower office is one of the steps at the courtyard. Its edge shares
 // the historical slab datum, while the veranda stops short of the central opening.
 shade(-27.20,-15.85,-8.56,8.05,.88,-.101)

 // The roof edge and clerestory of the low service block stop below the gallery.
 // Cladding is attached to the existing GLB faces x=-33.55 and z=-6.15.
 const end=-33.55,side=-6.15
 f.box(m.shade,end-.015,1.87,-2.79,.042,.32,6.72)
 f.box(m.shade,-29.17,1.87,side-.015,8.75,.32,.042)
 for(const x of [-31.74,-28.89,-26.04]){
  f.box(m.shade,x,4.06,side-.027,2.33,.78,.057)
  f.box(m.frame,x,3.69,side-.087,2.44,.056,.17)
  for(const dx of [-1.12,0,1.12])f.box(m.frame,x+dx,4.06,side-.079,.049,.78,.067)
  f.box(m.frame,x,4.45,side-.066,2.42,.058,.108)
  for(let i=0;i<4;i++)f.box(m.frame,x,3.84+i*.162,side-.052,2.19,.028,.088,.3)
 }
 glazing(end-.036,-5.64,-.16,3.73,4.40,5,m.inland)
 for(const z of [side+.14,-.02]){
  f.tube(m.frame,P(end-.12,1.74,z),P(end-.12,4.98,z),.073,8)
  for(const y of [2.11,3.08,4.62])f.box(m.frame,end-.095,y,z,.22,.052,.171)
 }
 // A deep concrete jamb grounds the end of the stepped wing.
 f.box(m.wall,-26.64,3.05,-15.04,.52,3.11,.78)
 band(-26.45,-15.18,-14.96,1.65,4.50,2.41)
 glazing(-26.48,-14.81,-12.64,2.10,4.41,2,m.inner)
 band(-26.46,-14.85,-12.52,1.58,2.13,.26)

 // North return with a blind upper pier alongside a glazed bay, stepped down at the terrace.
 const fNorth=-23.75,zNorth=9.78
 band(fNorth,right+.30,right+4.10,10.31,16.91,5.94)
 band(fNorth,right+4.10,zNorth,10.31,12.23,5.94)
 glazing(fNorth+.37,right+4.10,zNorth-.14,12.23,14.96,3,m.inner)
 band(fNorth,right+4.10,zNorth,14.96,16.91,5.94)
 f.box(m.wall,fNorth+2.72,13.52,zNorth-.09,5.44,6.80,.18)
 parapet(fNorth,right+.30,zNorth,16.91)
 shade(fNorth,right+4.10,zNorth,15.04,.80)
 // The second side of the blue relief is visible from this approach in 031.
 const badge=emblem(2.30);badge.position.set(fNorth-.067,15.40,right+1.04)
 badge.rotation.y=-Math.PI/2
 return badge
}
