import * as T from 'three'

interface Fabric{
 box:(m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number,tilt?:number)=>void
 tube:(m:T.Material,a:T.Vector3,b:T.Vector3,r:number,sides?:number)=>void
 place:(m:T.Material,g:T.BufferGeometry,span?:number,retainUV?:boolean)=>void
}
type Finish={vent:T.Material,seal:T.Material,sill:T.Material,fascia:T.Material,coping:T.Material,precast:T.Material}
const p=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)

/** Elevations and XY plan still precede the seaward correction. The two
 * pale roof lantern rows are documented. Exact fan, duct and pipework
 * arrangements are an interpretation of the separate low service clusters. */
export function architectureRoof(f:Fabric,m:Finish){
 const {vent,seal,sill,fascia,coping,precast}=m
 const box=f.box.bind(f)
 function duct(points:T.Vector3[],radius:number,mat=vent){
  f.place(mat,new T.TubeGeometry(new T.CatmullRomCurve3(points),points.length*3,radius,8))
 }
 function drum(x:number,y:number,z:number,r:number,h:number,mat:T.Material,taper=1){
  f.place(mat,new T.CylinderGeometry(r*taper,r,h,16).translate(x,y,z))
 }
 function extractor(x:number,z:number,floor:number,size:number){
  const radius=.424*size
  box(seal,x,floor+.042,z,1.14*size,.09,1.14*size)
  box(coping,x,floor+.134,z,1.03*size,.15,1.03*size)
  drum(x,floor+.261,z,radius,.147,vent,1.05)
  drum(x,floor+.391,z,radius*.864,.13,seal)
  for(let k=0;k<8;k++){
   const a=Math.PI*k/4
   box(sill,x+Math.cos(a)*radius*.915,floor+.407,z+Math.sin(a)*radius*.915,.033,.164,.035)
  }
  drum(x,floor+.507,z,radius*1.21,.111,fascia,.815)
  drum(x,floor+.609,z,radius*.973,.118,vent,.872)
  drum(x,floor+.673,z,radius*.836,.013,seal)
  for(let k=-2;k<=2;k++)box(coping,x+radius*k*.276,floor+.689,z,.032,.026,radius*(1.75-.148*k*k))
 }
 function plant(x:number,z:number,y:number,w:number,d:number,h:number){
  for(const side of [-1,1]){
   box(seal,x+side*w*.36,y+.063,z,.18,.148,d+.28)
   box(coping,x+side*w*.36,y+.14,z,.14,.077,d+.22)
  }
  box(vent,x,y+.18+h/2,z,w,h,d)
  box(fascia,x,y+.18+h,z,w+.07,.071,d+.08)
  for(const side of [-1,1]){
   box(seal,x,y+.16+h/2,z+side*(d/2+.013),w*.84,h*.74,.038)
   for(let i=0;i<7;i++)
    box(coping,x,y+.225+h*(.119+i*.101),z+side*(d/2+.052),w*.836,.037,.072,side*.48)
   box(vent,x,y+.16+h/2,z+side*(d/2+.071),.053,h*.765,.047)
  }
  box(seal,x+w/2+.014,y+.176+h*.48,z,.038,h*.77,d*.79)
  box(coping,x+w/2+.042,y+.177+h*.48,z,.031,h*.73,d*.74)
  box(sill,x+w/2+.067,y+.19+h*.48,z+d*.28,.052,.15,.046)
 }
 // Condenser wedges, flashing and twin circuit trays adjacent to the atrium.
 plant(.55,4.82,17.085,2.19,1.39,1.016)
 plant(.55,6.72,17.085,2.03,1.23,.89)
 for(const z of [4.74,5.08,6.65,6.98]){
  const x=-1.12-(z-4.74)*.31
  duct([p(-.40,17.64,z),p(x+.23,17.64,z),p(x,17.55,z),p(x,17.41,z),
   p(x-.17,17.29,z),p(-2.03,17.28,z)],.056)
  box(seal,-2.07,17.21,z,.227,.298,.186)
 }
 extractor(.57,4.82,18.29,.94)
 extractor(-12.56,1.99,18.614,1.08)
 // Protected service aisle inside the edge upstand, with kick plate.
 function guard(x0:number,x1:number,z:number,floor:number){
  const count=Math.ceil((x1-x0)/1.44)
  box(coping,(x0+x1)*.5,floor+.107,z,x1-x0,.123,.042)
  for(const y of [floor+.56,floor+1.014])f.tube(sill,p(x0,y,z),p(x1,y,z),.023,6)
  for(let j=0;j<=count;j++){
   const x=x0+(x1-x0)*j/count
   box(sill,x,floor+.503,z,.041,1.028,.042)
   box(seal,x,floor+.029,z,.213,.073,.26)
   if(j===0||j===count)f.tube(sill,p(x,floor+.704,z),p(x,floor+.033,z-.416),.026,6)
  }
 }
 guard(-2.42,2.82,8.28,17.081)
 guard(-15.35,-10.37,3.419,16.96)
 // Upper blue-grey assembly just beyond the raised service core.
 plant(-15.94,1.18,16.97,1.52,2.24,.81)
 for(const x of [-15.36,-15.05]){
  duct([p(x,17.62,1.73),p(x,17.63,2.73),p(x,17.82,3.08),
   p(x+.75,17.82,3.08),p(x+.89,17.82,2.69)],.084,sill)
 }
 // Low weatherproof inspection boxes beside the raised service aisle.
 // Locations of individual duct ends and tray clips are estimated.
 for(const [x,z,pad] of [[4.04,5.26,1.26],[6.16,5.26,1.51]]){
  box(seal,x,17.13,z,pad+.16,.126,1.08)
  box(vent,x,17.36,z,pad,.409,.95)
  box(coping,x,17.593,z,pad+.054,.073,1.026)
  for(const side of [-1,1]){
   box(seal,x,17.39,z+.487*side,pad-.13,.259,.028)
   for(const dy of [-.058,.012,.082])box(sill,x,17.39+dy,z+.506*side,pad-.18,.031,.056)
  }
  const edge=z-1.18-(x-4)*.071
  duct([p(x,17.25,z-.42),p(x,17.275,z-.77),p(x,17.31,edge+.1),p(x-.27,17.29,edge),p(2.68,17.29,edge)],.055)
 }
 for(const x of [2.38,4.04,6.16])box(seal,x,17.172,4.084,.24,.177,.30)
 box(vent,2.47,17.31,4.07,.48,.37,.47)
 for(const z of [6.24,6.47]){
  f.tube(coping,p(2.36,17.214,z),p(9.42,17.214,z),.04,8)
  for(const x of [2.44,3.81,5.47,6.98,8.48,9.36]){
   box(seal,x,17.155,z,.108,.124,.222)
   box(vent,x,17.238,z,.087,.058,.116)
  }
 }
 // Footing, splash kerb and inspection covers along the mast.
 box(precast,16,17.159,-2,.93,.16,1.06)
 drum(16,17.282,-2,.26,.123,seal)
 drum(16,17.431,-2,.162,.24,vent,.62)
 for(const x of [9.45,13.33,17.21,21.09]){
  box(seal,x,17.13,-7.65,1.64,.102,.65)
  box(coping,x,17.205,-7.65,1.60,.054,.627)
 }
 for(let i=0;i<8;i++){
  const x=7.72+2.033*i
  box(vent,x,17.157,-8.154,.18,.139,.47)
 }
 for(const z of [-8.21,-8.06])f.tube(sill,p(7.51,17.239,z),p(22.58,17.239,z),.039,8)
}
