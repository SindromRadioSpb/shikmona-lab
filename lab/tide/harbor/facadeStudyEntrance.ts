import * as T from 'three'
import lettering from './entrance-name.json'
import {emblem} from './facadeStudy'

type Fabric={
 place:(m:T.Material,g:T.BufferGeometry,span?:number,retainUV?:boolean)=>void
 box:(m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number,tilt?:number)=>void
 tube:(m:T.Material,a:T.Vector3,b:T.Vector3,r:number,sides?:number)=>void
}
type Finish={wall:T.Material;cover:T.Material;shade:T.Material;frame:T.Material;light:T.Material;seal:T.Material;roof:T.Material;inland:T.Material;inner:T.Material;reflect:T.Material;sampleGlass:T.Material;lamp:T.Material}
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
  for(const t of [0,(mat===m.sampleGlass&&y0<3) ? .741 : .55,1])f.box(m.frame,x-.028,y0+(y1-y0)*t,(z0+z1)/2,.089,.058,z1-z0)
 }
 function parapet(x:number,z0:number,z1:number,y:number){
  f.box(m.frame,x-.02,y+.027,(z0+z1)/2,.22,.053,z1-z0+.14)
 }
 function shade(x:number,z0:number,z1:number,y:number,reach:number,slope=0){
  const panels=Math.max(2,Math.round((z1-z0)/1.28))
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
   // Folded hem and a second flashing on short projecting clips in 026.
   f.tube(m.frame,P(rootX-.13,y-.04,z),P(tipX,tipY-.015,z),.029,4)
   f.tube(m.frame,P(rootX+.042,y+.28,z),P(rootX-.23,y+.035,z),.039,4)
   f.tube(m.light,P(rootX-.029,y+.25,z),P(rootX+shift-.029,y+.25,zEnd),.05,4)
   const stay=z+.14
   f.box(m.frame,rootX+.178,y-.99,stay,.54,.059,.067)
   f.box(m.frame,rootX+.307,y-.69,stay,.068,1.45,.05)
   f.box(m.frame,rootX+.212,y-1.408,stay,.384,.068,.067)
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
 const screen=face+.61
 f.box(m.wall,face+.54,14.93,left+2.11,1.09,1.16,3.66)
 f.box(m.wall,face+.224,10.33,left+3.92,.59,10.33,.245)
 f.box(m.wall,face+.224,13.12,right-2.53,.59,4.86,.26)
 for(const [lo,hi] of [[2.03,5.60],[5.87,10.54],[10.84,15.43]]){
  skin(m.inner,rear,left+.26,right-.26,lo,hi)
  skin(m.reflect,screen,left+.26,right-.26,lo,hi)
  // A gasket behind each extruded mullion catches ambient shade. The
  // outer channel stops at the beam, inside the stepped head.
  for(let j=0;j<=8;j++){
   const z=left+.29+(right-left-.58)*j/8
   f.box(m.seal,screen-.008,(lo+hi)/2,z,.057,hi-lo,.087)
   f.box(m.frame,screen-.063,(lo+hi)/2,z,.117,hi-lo,.053)
  }
  for(const y of [lo,lo+.39*(hi-lo),hi-.52,hi]){
   f.box(m.seal,screen-.034,y,(left+right)/2,.061,.088,right-left-.56)
   f.box(m.frame,screen-.073,y,(left+right)/2,.092,.047,right-left-.56)
  }
 }
 f.box(m.shade,rear+.14,8.73,(left+right)/2,.12,13.55,right-left)
 for(const level of [5.72,10.69,15.43]){
  f.box(m.wall,(rear+screen)/2,level,(left+right)/2,rear-screen,.27,right-left-.36)
  f.box(m.frame,screen,level+.014,(left+right)/2,.11,.23,right-left-.36)
 }
 // The external walkway has two rails, separately framed sections and
 // closely spaced pickets on the half-level visible through the palms in 026.
 function balcony(a:number,b:number,level:number){
  const x=face-.38,mid=(a+b)*.5,w=b-a
  f.box(m.wall,(x+screen)/2,level-.093,mid,screen-x,.19,w)
  f.box(m.frame,x,level-.079,mid,.071,.197,w+.04)
  f.box(m.seal,x+.041,level-.194,mid,.065,.023,w)
  for(const y of [level+.083,level+.83,level+1.01])f.box(m.frame,x+.081,y,mid,.048,.041,w)
  const bays=Math.ceil(w/1.09)
  for(let j=0;j<=bays*7;j++){
   const z=a+j*w/(bays*7),size=j%7===0?.047:.015
   f.box(m.frame,x+.081,level+.513,z,size,1.029,size)
  }
  for(const z of [a,b]){
   f.box(m.frame,(x+screen)/2,level+1.01,z,screen-x,.042,.042)
   for(let j=1;j<7;j++)f.box(m.frame,x+.08+j*.125,level+.505,z,.014,1.01,.014)
  }
 }
 balcony(left+4.04,right-.26,10.827)
 balcony(right-2.405,right-.26,8.34)
 for(const z of [right-2.21,right-.46]){
  f.box(m.frame,face+.018,8.124,z,.963,.137,.066)
  f.tube(m.frame,P(face-.31,8.121,z),P(screen-.035,7.62,z),.049,5)
  f.box(m.frame,screen-.107,7.67,z,.185,.804,.084)
 }
 const z0=-6.56,z1=-2.08,cx=screen+1.08
 for(const [lo,hi] of [[5.855,10.825],[10.825,15.565]]){
  const half=(lo+hi)/2,run=z1-z0,steps=15,h=(half-lo)/steps
  f.box(m.wall,cx,half-.091,z1+.725,2.10,.182,1.45)
  for(const side of [1,-1]){
   const x=cx-side*.523,start=side>0?lo:half,z=side>0?z0:z1
   f.box(m.shade,x,start+(half-lo)/2-.093,(z0+z1)/2,1.03,.15,Math.hypot(run,half-lo),-side*Math.atan2(half-lo,run))
   for(let j=0;j<steps;j++)f.box(m.wall,x,start+(j+.5)*h,z+side*(j+.5)*run/steps,1.034,h,run/steps)
   const rail=x-.494
   for(const lift of [.48,.95])f.tube(m.frame,P(rail,start+lift,z),P(rail,start+half-lo+lift,z+side*run),.029,6)
   for(let j=0;j<=steps;j+=3)f.tube(m.frame,P(rail,start+j*h,z+side*j*run/steps),P(rail,start+j*h+.95,z+side*j*run/steps),.022,6)
  }
  f.tube(m.frame,P(cx-1.014,half,z1+1.4),P(cx-1.014,half+.95,z1+1.4),.024,6)
  f.tube(m.frame,P(cx-1.014,half+.95,z1),P(cx-1.014,half+.95,z1+1.4),.03,6)
 }

 // End each run of stair glazing beneath the slab, with recessed
 // landing lights, upper sashes and a service duct inside the atrium.
 for(const floor of [5.72,10.69,15.43]){
  for(const z of [-7.26,-1.32]){
   f.box(m.shade,screen+.871,floor-.193,z,.252,.118,1.13)
   f.box(m.lamp,screen+.871,floor-.266,z,.206,.033,1.024)
   f.box(m.frame,screen+.739,floor-.239,z,.011,.084,1.139)
  }
  f.box(m.frame,screen+.355,floor-.084,-4.42,.098,.159,8.215)
 }
 for(const z of [-7.982,-7.794]){
  f.tube(m.frame,P(screen+.65,2.034,z),P(screen+.65,15.35,z),.05,8)
  for(const y of [4.87,7.66,9.34,12.83,14.21]){
   f.box(m.shade,screen+.72,y,z,.257,.059,.121)
  }
 }
 // South return: upper strip with pale opaque panes; its parapet is mottled salts and peeled coating.
 const fSouth=-24.05,zSouth=-18.05
 band(fSouth,zSouth,left-.31,10.28,11.90,2.05)
 glazing(fSouth+.21,zSouth+.10,left-.42,11.90,13.94,7,m.inland)
 band(fSouth,zSouth,left-.31,13.94,16.48,2.05)
 for(const z of [zSouth+.11,left-.45])f.box(m.wall,fSouth+.93,12.91,z,1.9,2.03,.20)
 f.box(m.wall,fSouth+1.01,13.42,zSouth+.04,2.02,6.27,.17)
 parapet(fSouth,zSouth,left-.31,16.48)
 // Two rainwater leaders return over the high parapet. Their offsets
 // and rectangular collars are visible at the left end of 026.
 for(const z of [-14.19,-12.62]){
  const x=fSouth-.152
  f.box(m.light,x,13.38,z,.19,6.33,.223)
  f.box(m.light,x+.16,16.57,z,.50,.195,.223)
  f.box(m.seal,x+.105,13.34,z,.078,6.17,.236)
  for(const y of [10.83,12.71,14.36,16.09])f.box(m.frame,x,y,z,.206,.042,.254)
  f.tube(m.light,P(x,10.29,z),P(x+.18,10.09,z),.116,8)
 }
 // The projecting lower office is one of the steps at the courtyard. Its edge shares
 // the historical slab datum, while the veranda stops short of the central opening.
 shade(-27.20,-15.85,-8.56,8.05,.88,-.101)
 // Close the cut edge of the wedge behind the entrance canopy. There is
 // no inferred doorway through the side of the lower gallery.
 f.box(m.wall,-25.76,7.35,-8.59,4.39,4.35,.164)
 f.box(m.seal,-25.71,9.469,-8.604,4.41,.035,.21)
 // A blind sliver closes the exterior jamb under the low office.
 f.box(m.wall,-26.42,3.178,-14.761,.45,3.06,.18)
 for(const z of [-15.45,-11.2,-9.19]){
  const x=-27.20-.101*(z+15.85)
  f.box(m.seal,x-.016,8.866,z,.021,1.069,.015)
  f.box(m.frame,x-.06,9.27,z,.16,.088,.109)
  const bracket=new T.TubeGeometry(new T.CatmullRomCurve3([
   P(x-.09,9.26,z),P(x-.20,9.35,z-.09),P(x-.138,9.07,z-.157),
   P(x-.16,8.59,z-.10),P(x-.24,8.41,z-.06),P(x-.104,8.37,z+.03)
  ]),14,.014,5,false)
  f.place(m.seal,bracket)
 }

 // The roof edge and clerestory of the low service block stop below the gallery.
 // Cladding is attached to the existing GLB faces x=-33.55 and z=-6.15.
 const end=-33.55,side=-6.15
 // Roof flashing terminates the service wall, hiding the dark underside
 // of the old flat cap at grazing angles from the handrail.
 f.box(m.wall,end-.019,4.798,-2.788,.073,.123,6.74)
 f.box(m.wall,-29.17,4.798,side-.019,8.77,.123,.073)
 f.box(m.frame,end-.121,5.061,-2.814,.057,.046,6.953)
 f.box(m.frame,-29.22,5.061,side-.128,8.90,.046,.048)
 f.box(m.seal,end-.065,4.788,-2.788,.035,.023,6.74)
 f.box(m.seal,-29.17,4.788,side-.065,8.77,.023,.035)
 f.box(m.shade,end-.015,1.87,-2.79,.042,.32,6.72)
 f.box(m.shade,-29.17,1.87,side-.015,8.75,.32,.042)
 for(const x of [-31.74,-28.89,-26.04]){
  f.box(m.seal,x,4.06,side-.027,2.33,.78,.057)
  f.box(m.wall,x,4.512,side-.093,2.57,.106,.235)
  f.box(m.seal,x,3.626,side-.099,2.49,.031,.077)
  for(const sign of [-1,1])f.box(m.wall,x+sign*1.197,4.065,side-.071,.067,.835,.149)
  f.box(m.frame,x,3.69,side-.087,2.44,.056,.17)
  for(const dx of [-1.12,0,1.12])f.box(m.frame,x+dx,4.06,side-.079,.049,.78,.067)
  f.box(m.frame,x,4.45,side-.066,2.42,.058,.108)
  for(let i=0;i<7;i++){
   const y=3.798+i*.093
   f.box(m.frame,x,y,side-.104,2.201,.021,.112,-.544)
   f.box(m.cover,x,y-.029,side-.15,2.212,.019,.018)
  }
  for(const dx of [-1.12,0,1.12]){
   f.box(m.frame,x+dx,4.061,side-.152,.043,.757,.031)
   for(const y of [3.82,4.34])f.tube(m.seal,P(x+dx,y,side-.17),P(x+dx,y,side-.176),.012,6)
  }
 }
 // Pair a deep reveal with the aperture in the service block. The
 // light horizontal vent strip has its own head, sill, back and gaskets.
 const nearZ=-5.64,farZ=-.16,midZ=(nearZ+farZ)/2
 for(const z of [nearZ,farZ])f.box(m.wall,end+.145,4.065,z,.326,.734,.058)
 f.box(m.wall,end+.141,4.404,midZ,.32,.073,5.55)
 f.box(m.wall,end+.103,3.726,midZ,.425,.076,5.58)
 f.box(m.frame,end-.098,3.759,midZ,.085,.046,5.64)
 f.box(m.seal,end-.083,3.681,midZ,.026,.022,5.52)
 glazing(end+.172,nearZ,farZ,3.79,4.36,5,m.sampleGlass)
 for(const y of [3.823,4.322])f.box(m.seal,end+.17,y,midZ,.024,.022,farZ-nearZ)
 for(let i=0;i<5;i++){
  const z=nearZ+(i+.5)*(farZ-nearZ)/5
  f.box(m.seal,end+.144,4.273,z,.027,.022,1.05)
  f.box(m.frame,end+.104,4.293,z,.056,.148,1.049)
  for(const side of [-1,1])f.box(m.seal,end+.134,4.016,z+side*.509,.044,.41,.018)
 }
 for(const z of [side+.14,-.02]){
  // The downpipe stops at a flared hopper below the service roof.
  // A separate mount and two fasteners return each collar to the wall.
  const x=end-.12
  f.tube(m.frame,P(x,1.74,z),P(x,4.74,z),.073,16)
  f.place(m.frame,new T.CylinderGeometry(.122,.079,.162,16).translate(x,4.791,z))
  f.tube(m.seal,P(x,4.826,z),P(x,4.846,z),.123,16)
  f.tube(m.frame,P(x,4.851,z),P(x,4.881,z),.128,16)
  for(const y of [2.14,3.05,4.57]){
   f.tube(m.seal,P(x,y-.035,z),P(x,y+.033,z),.078,16)
   f.tube(m.frame,P(x,y-.016,z),P(x,y+.017,z),.084,16)
   f.box(m.frame,end-.041,y,z,.098,.055,.063)
   f.box(m.shade,end-.012,y,z,.032,.101,.158)
   for(const side of [-1,1]){
    const offset=z+side*.094
    f.box(m.frame,x,y,offset,.027,.033,.044)
    f.tube(m.seal,P(x-.024,y,offset),P(x+.017,y,offset),.009,6)
   }
  }
 }
 // A deep concrete jamb grounds the end of the stepped wing.
 f.box(m.wall,-26.64,3.05,-15.04,.52,3.11,.78)
 band(-26.45,-15.18,-14.96,1.65,4.50,2.41)
 // Fixed glazed laboratory bays. Keep the original left jamb, plus
 // the cast return against the entrance door and real interior clearance.
 const x=-26.48
 // Recess the frames behind the lower diaphragm and its returns. A
 // folded drip rail closes the socket under the angled precast panels.
 f.box(m.wall,-27.108,4.577,-12.379,1.603,.42,4.874)
 f.box(m.wall,-27.284,3.336,-10.141,1.774,2.718,.151)
 f.box(m.frame,-27.806,4.388,-12.379,.075,.063,4.874)
 f.box(m.seal,-27.649,4.387,-12.379,.051,.047,4.874)
 for(const z of [-14.059,-12.61,-11.074]){
  f.box(m.frame,-27.05,4.362,z,.766,.071,.128)
  f.box(m.lamp,-27.05,4.326,z,.723,.019,.086)
 }
 for(const [z0,z1] of [[-14.65,-12.58],[-12.58,-10.16]]){
  glazing(x,z0,z1,2.106,4.36,2,m.sampleGlass)
  const mid=(z0+z1)/2,width=z1-z0
  f.box(m.wall,x+.154,4.405,mid,.58,.154,width+.027)
  // Fall outwards at 1:12. Folded nose, end dams and recess leave
  // daylight under the lip without exposing a coplanar metal strip.
  const flashing=new T.BoxGeometry(.357,.023,width-.007).rotateZ(.083)
  f.place(m.frame,flashing.translate(x-.127,2.138,mid))
  f.box(m.frame,x-.299,2.098,mid,.018,.058,width-.007)
  f.box(m.frame,x-.282,2.069,mid,.042,.013,width-.007)
  f.box(m.seal,x-.251,2.079,mid,.031,.044,width-.017)
  f.box(m.seal,x-.082,2.161,mid,.118,.023,width-.031)
  f.box(m.frame,x-.113,2.177,mid,.034,.039,width-.031)
  for(const end of [z0+.017,z1-.017]){
   const dam=new T.BoxGeometry(.345,.055,.013).rotateZ(.083)
   f.place(m.frame,dam.translate(x-.121,2.154,end))
  }
  for(const z of [z0,mid,z1]){
   f.box(m.seal,x-.019,3.238,z,.045,2.23,.088)
   f.box(m.frame,x-.092,3.233,z,.054,2.21,.042)
   for(const side of [-1,1]){
    f.box(m.seal,x-.053,3.236,z+side*.041,.033,2.155,.015)
    f.box(m.frame,x-.057,3.236,z+side*.028,.051,2.192,.008)
    f.box(m.frame,x-.105,3.235,z+side*.021,.023,2.182,.008)
   }
   for(const y of [2.312,3.052,4.15]){
    f.tube(m.seal,P(x-.122,y,z),P(x-.114,y,z),.009,10)
    f.tube(m.frame,P(x-.125,y,z),P(x-.121,y,z),.0066,8)
    f.box(m.seal,x-.1258,y,z,.002,.0017,.008)
   }
  }
  for(const y of [2.19,3.74,4.306])f.box(m.seal,x-.015,y,mid,.029,.022,width)
  for(const dir of [-1,1]){
   const z=mid+dir*width*.25
   for(const sign of [-1,1]){
    const zz=z+sign*width*.151
    f.box(m.seal,x-.131,2.18,zz,.015,.012,.074)
    f.box(m.frame,x-.143,2.188,zz,.027,.008,.088)
    f.box(m.seal,x-.053,2.965,z+sign*(width*.25-.05),.036,1.535,.013)
   }
   f.box(m.frame,x-.088,3.813,z,.105,.033,width*.46)
   f.box(m.seal,x-.126,3.793,z,.019,.021,width*.46)
   f.box(m.frame,x-.081,4.29,z,.104,.054,width*.46)
   for(const edge of [-1,1])f.box(m.frame,x-.085,4.055,z+edge*width*.222,.073,.478,.032)
   for(const u of [-1,1]){
    const post=z+u*width*.183
    f.box(m.seal,x-.113,4.282,post,.037,.038,.066)
    f.tube(m.frame,P(x-.121,4.281,post-.041),P(x-.121,4.281,post+.041),.013,6)
   }
   f.box(m.frame,x-.136,3.844,z,.052,.039,.153)
   f.box(m.seal,x-.166,3.85,z,.029,.016,.12)
  }
 }
 f.box(m.wall,x+.057,3.223,-12.58,.36,2.57,.118)
 f.box(m.wall,x+.012,3.223,-10.106,.32,2.57,.166)
 band(x,-14.83,-10.02,1.57,2.13,.33)

 // Low return above the delivery yard (031 and 106). The apron remains
 // open and the window ribbon is set back behind the steel stays.
 const office=-29.7,from=-4.66,to=4.12
 band(office,from,to,6.03,7.7,6.24)
 band(office,from,to,9.03,10.55,6.24)
 glazing(office+.29,from+.095,to-.095,7.68,9.05,7,m.reflect)
 skin(m.inner,office+.54,from+.11,to-.11,7.67,9.06)
 for(const side of [from+.051,to-.051]){
  f.box(m.wall,office+3.14,8.37,side,6.28,1.42,.117)
  f.box(m.frame,office+3.14,10.575,side,6.28,.05,.162)
 }
 f.box(m.roof,office+3.12,10.54,(from+to)/2,6.23,.042,to-from)
 f.box(m.wall,office+3.1,5.965,(from+to)/2,6.15,.153,to-from-.18)
 f.box(m.shade,office+1.28,5.48,(from+to)/2,.21,.91,to-from-.5)
 for(let i=0;i<7;i++){
  const zz=from+.53+i*1.262
  f.box(m.frame,office+1.105,5.47,zz,.14,.87,.078)
  f.box(m.wall,office+.48,5.97,zz,.95,.184,.09)
 }
 f.box(m.frame,office+1.11,5.2,(from+to)/2,.164,.077,to-from-.44)
 parapet(office,from,to,10.55)
 shade(office,from,to,9.27,.93)
 for(const zz of [from+.26,to-.26])f.box(m.wall,office+1.05,5.57,zz,.67,1.08,.51)
 for(const zz of [-4.14,-1.77,.74,3.18]){
  f.box(m.seal,office-.012,9.76,zz,.018,1.54,.018)
  f.box(m.frame,office+.14,10.58,zz,.34,.09,.086)
  f.tube(m.frame,P(office+.05,10.55,zz),P(office-.22,10.95,zz),.024,6)
  f.box(m.cover,office-.24,10.97,zz,.16,.108,.233)
 }
 // The clear end of the upper ribbon is visible in 031 and along the
 // service road in 106. Both tiers turn behind the blank relief pier.
 const fNorth=-23.75,zNorth=15.25,front=-22.18,inside=4.54
 band(fNorth,right+.30,inside,10.31,16.91,5.94)
 parapet(fNorth,right+.30,inside,16.91)
 for(const [low,high] of [[10.32,10.69],[12.04,13.68],[14.94,16.91]])
  band(front,inside,zNorth,low,high,4.11)
 for(const [low,high] of [[10.68,12.05],[13.67,14.95]]){
  const sill=low<11?front+.77:front+.33
  glazing(sill,inside,zNorth-.10,low,high,8,m.reflect)
  for(let i=0;i<8;i++){
   const z=inside+1.33*(i+.5)
   f.box(i%3===1?m.shade:m.cover,sill+.26,(low+high)/2,z,.05,high-low,1.34)
   if((i+Math.round(low))%5===0)for(let j=0;j<7;j++)
    f.box(m.frame,sill+.10,high-.065-j*.073,z,.088,.025,1.21)
  }
  f.box(m.frame,sill-.06,low+.03,(inside+zNorth)/2,.14,.074,zNorth-inside)
  f.box(m.wall,-20.1,(low+high)/2,zNorth-.10,4.15,high-low,.21)
 }
 f.box(m.roof,-20.1,16.932,(inside+zNorth)*.5,4.18,.066,zNorth-inside)
 parapet(front,inside,zNorth,16.91)
 shade(front,inside,zNorth,15.07,.92,0)
 const signMid=9.97
 f.box(m.light,front-.126,16.51,signMid,.126,1.014,8.84)
 const blue=new T.MeshStandardMaterial({name:'Marine laboratory lettering',color:0x14466a,roughness:.52,metalness:.16})
 for(const [outline,...holes] of lettering){
  const vertices=(a:number[][])=>a.map(([u,v])=>new T.Vector2((u-.5)*8.45,(v-.5)*.777))
  const shape=new T.Shape(vertices(outline))
  for(const h of holes)shape.holes.push(new T.Path(vertices(h)))
  const letter=new T.ExtrudeGeometry(shape,{depth:.058,bevelEnabled:false})
  f.place(blue,letter.rotateY(-Math.PI/2).translate(front-.197,16.51,signMid))
 }
 for(const z of [5.12,7.76,10.55,13.29]){
  f.tube(m.frame,P(front,16.98,z),P(front-.54,17.29,z),.022,8)
  f.box(m.frame,front-.54,17.26,z,.133,.089,.27)
 }
 f.tube(m.frame,P(-20.44,16.93,13.41),P(-20.44,18.79,13.41),.022,8)
 // The second side of the blue relief is visible from this approach in 031.
 const badge=emblem(2.30);badge.position.set(fNorth-.067,15.40,right+1.04)
 badge.rotation.y=-Math.PI/2
 return badge
}
