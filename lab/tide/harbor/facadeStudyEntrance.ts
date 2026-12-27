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
 function shade(x:number,z0:number,z1:number,y:number,reach:number){
  const panels=Math.max(2,Math.round((z1-z0)/1.85))
  const rootX=x-.09,tipX=x-reach,tipY=y-.43
  for(let j=0;j<panels;j++){
   const z=z0+(z1-z0)*j/panels,zEnd=z0+(z1-z0)*(j+1)/panels-.017
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute([
    rootX,y,z, tipX,tipY,z, tipX,tipY,zEnd, rootX,y,z, tipX,tipY,zEnd, rootX,y,zEnd,
    rootX,y-.036,z, tipX,tipY-.036,zEnd, tipX,tipY-.036,z, rootX,y-.036,z,rootX,y-.036,zEnd,tipX,tipY-.036,zEnd
   ],3))
   g.computeVertexNormals();f.place(m.light,g)
   f.tube(m.frame,P(x,y-1.10,z+.07),P(tipX+.03,tipY-.05,z+.07),.027)
   f.box(m.frame,tipX,tipY-.04,(z+zEnd)/2,.064,.066,zEnd-z)
  }
 }

 // Outer piers and top beam frame the stairwell visible on the landward axis.
 for(const z of [left,right])band(face,z-.30,z+.30,1.95,16.79,rear-face+.52)
 band(face,left-.31,right+.31,15.43,16.79,rear-face+.58)
 parapet(face,left-.31,right+.31,16.79)
 for(const z of [left+.65,left+3.32,right-.68])f.box(m.frame,rear-.13,8.96,z,.19,12.95,.088)
 for(const [lo,hi] of [[2.03,5.60],[5.87,10.54],[10.84,15.50]]){
  glazing(rear,left+.26,right-.26,lo,hi,6,m.inner)
  skin(m.reflect,rear-.052,left+.26,right-.26,lo,hi)
 }
 f.box(m.shade,rear+.14,8.73,(left+right)/2,.12,13.55,right-left)
 for(const [level,setBack] of [[5.72,.94],[10.69,.54]]){
  const outer=face+setBack,span=right-left-.36
  f.box(m.wall,(rear+outer)/2,level,(left+right)/2,rear-outer,.27,span)
  f.box(m.frame,outer,level+.014,(left+right)/2,.11,.23,span)
  for(const y of [level+.42,level+1.04])
   f.tube(m.frame,P(outer+.09,y,left+.18),P(outer+.09,y,right-.18),y===level+.42?.021:.035)
  for(let z=left+.22;z<right-.17;z+=.29)f.tube(m.frame,P(outer+.09,level+.15,z),P(outer+.09,level+1.04,z),.016)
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
 shade(-27.84,-16.01,-7.95,8.05,.88)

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
