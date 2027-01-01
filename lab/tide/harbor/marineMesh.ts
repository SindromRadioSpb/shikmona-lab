import * as T from 'three'
import {tileFaces} from './beachMesh'

// fieldPassage uses the same rotated axes and origin in scene metres.
// Keep the outside arris distinct from the wider square footings.
export const contactGLSL=`
 float footing(vec2 d,vec2 halfSize){
  return length(max(abs(d)-halfSize,0.));
 }
 vec2 distanceToPiles(vec2 p){
  vec2 st=mat2(.145,-.98943,-.98943,-.145)*(p-vec2(11.9,2.65));
  float edge=mix(.313,.43,smoothstep(14.3,14.6,st.x));
  float ramp=length(vec2(st.x-clamp(st.x,-.625,19.07),st.y-edge));
  float north=footing(p-vec2(12.188,.448),vec2(.6325,.746));
  float south=footing(st-vec2(13.86,.25),vec2(.59,.595));
  vec2 inner=vec2(min(abs(p.x+5.),abs(p.x-4.)),min(abs(p.y-7.7),abs(p.y+6.)));
  return vec2(ramp,min(footing(inner,vec2(.63,.745)),min(north,south)));
 }
 float incomingPhase(vec2 p,float t){
  return p.x*.58+p.y*.13+t*1.15+.46*sin(p.y*.18+p.x*.05);
 }
 // Incident surge and a smaller reflected crest travel in opposite
 // directions. Fade both into the ordinary spectrum outside the bay.
 vec3 impactAt(vec2 p,float t){
  vec2 d=distanceToPiles(p);
  float r=min(d.x,d.y);
  if(r>=2.6)return vec3(0.);
  float phase=incomingPhase(p,t);
  float chop=.73+.17*cos(6.21*p.y+4.1*t)+.10*sin(7.92*p.x-3.55*t);
  float supply=pow(.5+.5*sin(phase+.29),5.);
  float echo=pow(.5+.5*sin(phase-.77-3.01*r+.35*chop),5.);
  float thrust=chop*supply*exp(-3.67*r);
  float retreat=echo*exp(-1.38*r)*(1.-smoothstep(1.78,2.6,r));
  float pressure=mix(.19,.35,smoothstep(.0,.57,d.x-d.y));
  return vec3(thrust*pressure+retreat*.11,thrust,retreat);
 }
`

// Stretch starts beyond the new southern surf line. Preserve every
// previous grid coordinate as far as the last surveyed station at 132 m.
// Only the final ten units of the source grid now carry the open sea.
export function southernRow(q:number){
 const seam=T.MathUtils.mapLinear(132,111,174.24,130,174.24)
 if(q<=188)return T.MathUtils.mapLinear(q,seam,188,132,240)
 const t=(q-188)/10
 return 240+25*t+9733*t**4
}

/** Refine cells around the walk and the exposed reef, sharing every
 * boundary vertex with adjacent cells. The ocean remains one draw. */
export function refineBreakers(grid:T.PlaneGeometry,compact:boolean,phaseX?:(z:number)=>number){
 const {widthSegments:w,heightSegments:h}=grid.parameters,row=w+1
 const points=grid.getAttribute('position'),indices=grid.getIndex()!.array
 const density=new Uint8Array(w*h).fill(1)
 for(let j=0;j<h;j++){
  const z=-(points.getY(j*row)+points.getY((j+1)*row))*.5
  if(phaseX&&z< -119&&z> -235){
   const shoreline=phaseX(z)
   for(let i=0;i<w;i++){
    const x=(points.getX(i)+points.getX(i+1))*.5,off=x-shoreline
    if(off< -5||off>24)continue
    const front=off> -3.2&&off<7.4
    density[j*w+i]=front?(compact?2:4):(compact?1:2)
   }
   continue
  }
  // The short breaker of the southern beach rises within a third of a
  // metre: 12 cm cells on the break, 25 cm where it still shoals.
  if(phaseX&&z>= -119&&z< -24){
   const shoreline=phaseX(z)
   for(let i=0;i<w;i++){
    const off=(points.getX(i)+points.getX(i+1))*.5-shoreline
    if(off< -3.5||off>11)continue
    density[j*w+i]=off<5.5?(compact?2:4):(compact?1:2)
   }
   continue
  }
  if(z< -23||z>15)continue
  for(let i=0;i<w;i++){
   const x=(points.getX(i)+points.getX(i+1))*.5
   if(x<1||x>29)continue
   const pier=Math.min(Math.hypot(x-12.188,z-.448),Math.hypot(x-13.611,z+11.17),Math.hypot(x-4,z-7.7))
   const ramp=Math.abs(x+.1466*z-11.95)<2.65&&z> -19&&z<5
   const reef=Math.abs(x+.145*z-21)<4.4&&z> -20
   density[j*w+i]=pier<2.3?(compact?4:8):ramp?(compact?2:4):reef?2:1
  }
 }
 const finer:number[]=[],unique=new Map<number,number>()
 const faces:number[]=[]
 let count=0
 for(let k=0;k<density.length;k++){
  const n=density[k],i=k%w
  const west=i?density[k-1]:1,east=i+1<w?density[k+1]:1
  const north=density[k-w]??1,south=density[k+w]??1
  if(n===1&&!(west>1||east>1||north>1||south>1)){
   // Only write to indices that have already been read.
   for(let a=k*6;a<k*6+6;a++)indices[count++]=indices[a]
   continue
  }
  const j=Math.floor(k/w),origin=j*row+i
  // The last edge of a transition fan still needs one segment when it
  // lies on the boundary of the grid and has no neighbouring cell.
  const sides=[west,south,east,north]
  tileFaces(faces,n,sides,(u,v)=>{
   if(Number.isInteger(u)&&Number.isInteger(v))return origin+u+v*row
   const key=(j+v)*16*(16*row)+(i+u)*16
   const existing=unique.get(key)
   if(existing!==undefined)return existing
   const index=points.count+finer.length/3
   unique.set(key,index)
   finer.push(T.MathUtils.lerp(points.getX(i),points.getX(i+1),u),
    T.MathUtils.lerp(points.getY(origin),points.getY(origin+row),v),0)
   return index
  })
 }
 const xyz=new Float32Array(points.count*3+finer.length)
 xyz.set(points.array);xyz.set(finer,points.count*3)
 const normals=new Float32Array(xyz.length)
 for(let i=2;i<normals.length;i+=3)normals[i]=1
 const triangles=new Uint32Array(count+faces.length)
 triangles.set(indices.subarray(0,count));triangles.set(faces,count)
 grid.setAttribute('position',new T.BufferAttribute(xyz,3))
 grid.setAttribute('normal',new T.BufferAttribute(normals,3))
 // The shader uses world metres for every lookup.
 grid.deleteAttribute('uv')
 grid.setIndex(new T.BufferAttribute(triangles,1))
}
