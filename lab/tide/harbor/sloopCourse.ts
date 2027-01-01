import * as T from 'three'

const {sin,cos}=Math
const {smoothstep,euclideanModulo}=T.MathUtils
const axis=Math.atan2(591,464),co=cos(axis),si=sin(axis)
// Along the shore, seaward. South of the reef the coast turns to
// the west. Steer outside the second rock shelf before coming about.
const course=new T.CatmullRomCurve3([
 [0,96],[133,96],[288,96],[412,97],[482,119],[527,179],[537,245],
 [512,319],[433,375],[285,388],[40,388],[-192,388],[-365,388],
 [-424,372],[-467,329],[-483,270],[-467,211],[-424,168],
 [-368,149],[-291,132],[-218,129],[-181,127],[-151,119],
 [-113,104],[-80,97.3],[-46,96]
].map(([along,west])=>new T.Vector3(54+co*along+si*west,0,-63+si*along-co*west)),true)
// Tabulate distance, not parameter: no speed changes at waypoint seams.
const table:T.Vector3[]=[],arc:number[]=[]
const count=4096
for(let i=0;i<=count;i++){
 const p=course.getPoint(i/count)
 arc.push(i===0?0:arc[i-1]+p.distanceTo(table[i-1]))
 table.push(p)
}
for(let i=0;i<count;i++){
 const a=table[(i-1+count)%count],b=table[i+1]
 table[i].y=Math.atan2(b.z-a.z,b.x-a.x)
}
table[count].y=table[0].y
export const sloopSpeed=6.3*1852/3600
export const courseLength=arc[count]
export function passage(t:number){return 9+t*sloopSpeed+1.35*sin(.259*t)+.91*sin(.134*t)}
export function sailingPoint(distance:number,out:T.Vector3){
 const d=euclideanModulo(distance,courseLength)
 let i=0,j=count
 while(j-i>1){
  const k=(i+j)>>>1
  if(d<arc[k])j=k
  else i=k
 }
 const f=(d-arc[i])/(arc[j]-arc[i])
 const a=table[i],b=table[j]
 const yaw=a.y+f*Math.atan2(sin(b.y-a.y),cos(b.y-a.y))
 return out.set(a.x+(b.x-a.x)*f,a.z+(b.z-a.z)*f,yaw)
}
export function sailingWind(t:number,heading:number){
 const relative=heading-axis+.023*sin(t*.178)+.037*cos(.079*t)
 const gust=.52*sin(t*1.19)+.36*sin(t*.39)+.12*cos(t*2.17)
 // Light helm through a tack, then refill on the opposite side.
 const tack=Math.tanh(cos(relative)*5.2)
 return {tack,gust}
}

// Sample the same travelling wave fields as the outer sea mesh. The open
// water grid tapers outside the reef, so keep the wake on that surface.
export function offshoreHeight(x:number,z:number,t:number,day:boolean){
 const a=sin(x*.58+z*.13+t*1.15+.46*sin(z*.18+x*.05))
 const b=sin(x*.41-z*.30+t*1.03+1.72*sin(z*.151+x*.083-t*.31))
 const c=sin(x*.82+z*.49+t*1.67+1.39*sin(x*.219-z*.34+t*.24))
 const mass=.78+.22*sin(x*.064+z*.116+t*.27)
 const back=sin(x*.47-z*.65+t*1.31+1.6*cos(x*.082+z*.13-t*.46))
 const ripple=(mass*(.14*a+.12*b)+.061*c+.057*back+.021*a*a*a)*(day?.71:1.07)
 const packet=.56+.44*(.5+.5*sin(x*.057+z*.032+t*.28))**2
 const swell=sin(.219*x-.081*z+t*.77+.72*sin(z*.047+x*.018)+.25*sin(z*.13-t*.19))
 const taper=1-smoothstep(Math.max(Math.abs(x),Math.abs(z)),117,174)
 return (ripple+packet*(swell+.16*swell*swell)*(day?.14:.30))*taper
}
export function yachtAttitude(frame:T.Vector3,t:number,day:boolean){
 const {x,y:z,z:heading}=frame
 const {tack,gust}=sailingWind(t,heading)
 const a=cos(heading),b=sin(heading)
 const near=offshoreHeight(x,z,t,day)
 const bow=offshoreHeight(x+4.4*a,z+4.4*b,t,day)
 const transom=offshoreHeight(x-4.4*a,z-4.4*b,t,day)
 const lateral=offshoreHeight(x-1.54*b,z+1.54*a,t,day)-offshoreHeight(x+1.54*b,z-1.54*a,t,day)
 const lift=.37*near+.315*(bow+transom)+.019*sin(.631*t)
 const pitch=.72*(bow-transom)/8.8+.008*cos(.66*t)
 const roll=(.133+.028*gust)*tack-.113*lateral+.016*sin(.87*t)
 return {tack,gust,lift,pitch,roll}
}
