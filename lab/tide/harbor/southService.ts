import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// The white twin-door enclosure and wall openings appear in 125/140.
// Exact cladding, the latch gear and connections behind it are inferred.
export function southService(weather:T.Texture,pores:T.Texture){
 const group=new T.Group()
 group.name='South service / 140'
 const parts:T.BufferGeometry[]=[]
 const light=0xd3d3c8,rail=0x75786f,rust=0x8c5637,shadow=0x2d3331,seal=0x43433d
 let seed=140
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
 const up=new T.Vector3(0,1,0)
 function add(source:T.BufferGeometry,pigment:number){
  const g=source.index?source.toNonIndexed():source
  if(source!==g)source.dispose()
  const {position:p,uv,normal:n}=g.attributes,colors=new Float32Array(p.count*3)
  const c=new T.Color(pigment).multiplyScalar(.92+.12*rand())
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
   const u=Math.abs(n.getX(i))>.71?z:x,v=Math.abs(n.getY(i))>.7?z:y
   uv.setXY(i,u*1.22,v*1.22)
   const ao=.68+.32*T.MathUtils.smoothstep(y,.68,1.42)
   colors.set([c.r*ao,c.g*ao,c.b*ao],i*3)
  }
  g.setAttribute('color',new T.BufferAttribute(colors,3));parts.push(g)
 }
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:number,angle=0)=>add(new T.BoxGeometry(w,h,d).rotateY(angle).translate(x,y,z),c)
 type Point=[number,number,number]
 function rod(a:Point,b:Point,r:number,c:number,n=8){
  const start=new T.Vector3(...a),end=new T.Vector3(...b),q=new T.Quaternion().setFromUnitVectors(up,end.clone().sub(start).normalize())
  add(new T.CylinderGeometry(r,r,start.distanceTo(end),n).applyQuaternion(q).translate(...start.lerp(end,.5).toArray()),c)
 }
 const cx=2.42,front=-18.56
 box(cx,.455,-17.26,4.38,.944,2.86,0x908a7d)
 box(cx,.927,-17.26,4.22,.17,2.66,shadow)
 box(cx,2.113,-17.24,4.08,2.26,2.52,0xb8b7aa)
 box(cx,3.285,-17.27,4.31,.122,2.73,light)
 box(cx,3.192,front-.036,4.23,.046,.16,rail)
 for(let i=0;i<17;i++)box(cx-1.97+.246*i,3.356,-17.27,.057,.044,2.58,0xbfbeb4)
 for(const d of [-1,1]){
  const x=cx+1.012*d
  for(let i=0;i<15;i++)box(cx+d*2.053,2.09,-18.45+.17*i,.061,2.15,.051,light)
  box(cx+d*2.087,2.1,front+.061,.086,2.26,.132,rail)
  box(cx+d*2.087,2.1,front+2.54,.08,2.26,.11,rail)
  box(x,2.08,front+.03,2.014,2.17,.064,seal)
  box(x,2.08,front-.006,1.941,2.103,.061,light)
  for(let j=-3;j<=3;j++)box(x+.257*j,2.08,front-.043,.139,1.84,.019,0xc7c7be)
  for(const s of [-1,1])box(x+.921*s,2.08,front-.06,.063,2.116,.068,0xbec0ba)
  for(const y of [1.07,3.09])box(x,y,front-.066,1.824,.07,.077,0xb5b7ad)
  for(const y of [1.29,2.03,2.91]){
   box(x+.857*d,y,front-.111,.259,.079,.036,rail)
   rod([x+.989*d,y-.08,front-.12],[x+.989*d,y+.08,front-.12],.033,rust)
   for(const u of [.781,.892])rod([x+d*u,y,front-.127],[x+d*u,y,front-.14],.012,shadow,6)
  }
  const latch=cx+.212*d
  rod([latch,.967,front-.109],[latch,3.209,front-.109],.025,rail,12)
  for(const y of [1.052,1.447,2.756,3.119]){
   rod([latch,y-.052,front-.109],[latch,y+.052,front-.109],.036,rust,10)
   box(latch,y,front-.081,.15,.061,.037,rail)
  }
  rod([latch,1.718,front-.119],[latch+.366*d,1.764,front-.183],.017,rail)
  box(latch+.334*d,1.76,front-.122,.079,.12,.134,rail)
  box(latch+.334*d,1.76,front-.193,.036,.069,.012,shadow)
 }
 // Vented eastern side, fins pitched out over the recessed return.
 for(const z of [-17.88,-16.69]){
  box(cx+2.098,2.26,z,.094,.836,.823,shadow)
  for(let i=0;i<13;i++)add(new T.BoxGeometry(.109,.024,.784).rotateZ(-.36).translate(cx+2.179,1.885+i*.062,z),rail)
  for(const sign of [-1,1]){
   box(cx+2.146,2.265,z+.402*sign,.172,.87,.04,light)
   box(cx+2.146,2.265+.416*sign,z,.172,.042,.85,light)
  }
 }
 for(let j=0;j<2;j++){
  const x=cx+1.49-.27*j
  const path=new T.CatmullRomCurve3([[x,1.54,-16.08],[x,1.54,-15.68],[x,1.37,-15.46],[x,.82,-15.4],[x,.61,-15.12],[x,.566,-14.49],[x,.56,-12.5],[x,.55,-11.25],[x,.53,-9.97]].map(v=>new T.Vector3(...v)))
  add(new T.TubeGeometry(path,32,.087,10),seal)
  for(const z of [-15.79,-14.37,-12.7,-11.2]){
   let lo=0,hi=1
   for(let k=0;k<15;k++){
    const u=(lo+hi)*.5
    if(path.getPointAt(u).z<z)lo=u;else hi=u
   }
   const center=path.getPointAt(lo),axis=path.getTangentAt(lo)
   rod(center.clone().addScaledVector(axis,-.038).toArray(),center.clone().addScaledVector(axis,.038).toArray(),.103,rail,12)
   if(!j&&z> -15){
    box(x-.135,.29,z,.646,.329,.252,0x8c887c)
    box(x-.135,.458,z,.68,.027,.114,rail)
    for(const dx of [-.44,.17])rod([x+dx,.45,z],[x+dx,.49,z],.023,rust,6)
   }
  }
 }
 // Recess under the connecting gallery. A louvred guard protects
 // the lower intake. The white housing and handwheel remain outside.
 box(1.149,1.011,-10.37,2.74,1.66,.125,shadow)
 for(let i=0;i<14;i++)add(new T.BoxGeometry(2.68,.034,.192).rotateX(-.37).translate(1.149,.30+i*.113,-10.51),rail)
 for(const x of [-.21,1.149,2.51])box(x,1.04,-10.621,.074,1.793,.125,0x8c8b7e)
 for(const y of [.157,1.88])box(1.149,y,-10.46,2.835,.096,.408,0x928c76)
 for(const x of [3.64,3.91]){
  box(x,1.102,-10.073,.157,1.869,.138,rail)
  for(const h of [.59,1.76])box(x,h,-10.166,.231,.089,.082,rust)
 }
 // The small service door follows the rotated wall, independently of the shed.
 const wall=(x:number)=>-12.158-(x-8.855)*.477
 for(const x of [8.855]){
  const angle=.445
  for(const y of [.351,2.375])box(x,y,wall(x)-.061,.77,.053,.061,rail,angle)
  box(x,2.57,wall(x)-.15,1.057,.044,.34,rail,angle)
  for(const t of [-.28,.28])rod([x+t,2.58,wall(x+t)-.26],[x+t,2.837,wall(x+t)+.017],.014,rail)
  for(let j=0;j<7;j++)box(x,.467+j*.049,wall(x)-.06,.51,.026,.033,shadow,angle)
  for(const y of [.49,1.3,2.07])rod([8.477,y,wall(8.477)-.051],[8.477,y+.125,wall(8.477)-.051],.021,rust)
  box(9.067,1.218,wall(9.067)-.07,.074,.227,.036,rail,angle)
  rod([9.03,1.218,wall(9.03)-.13],[8.88,1.218,wall(8.88)-.13],.018,shadow)
 }
 const coating=new T.MeshStandardMaterial({vertexColors:true,metalness:.26,roughness:.76,bumpMap:pores,bumpScale:.0015,roughnessMap:weather})
 coating.name='Marine enamel / 140'
 coating.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 uvSalt=vRoughnessMapUv;
   vec3 pits=texture2D(bumpMap,uvSalt*.77).rgb;
   vec3 grit=texture2D(roughnessMap,uvSalt*vec2(.68,.12)+.018*pits.r).rgb;
   vec3 q=cameraPosition-vViewPosition*mat3(viewMatrix);
   float track=1.-smoothstep(.09,.22,abs(q.x-2.42)-.16);
   float flakes=smoothstep(.60,.95,pits.g+.41*grit.b+.18*track);
   float rust=(1.-smoothstep(.16,.42,grit.r+.096*pits.r))*smoothstep(.045,.16,diffuseColor.r);
   diffuseColor.rgb*=clamp(.59+.46*grit.g+.35*pits.r,.48,1.25);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.174,.071,.024),min(.87,.51*rust+flakes));`)
 }
 const mesh=new T.Mesh(mergeGeometries(parts),coating)
 mesh.name='Equipment housing and maintenance door'
 mesh.castShadow=mesh.receiveShadow=true;group.add(mesh)
 for(const p of parts)p.dispose()
 return group
}
