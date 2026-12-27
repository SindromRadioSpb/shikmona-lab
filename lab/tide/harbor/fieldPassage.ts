import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {cutSiteVolume} from './campusCourt'
import {surveyedPoint} from './campusSurvey'
import frontUrl from './field-wall.jpg'
import flankUrl from './field-return.jpg'
import ceilingUrl from './field-soffit.jpg'
import pierUrl from './field-pier.jpg'
import treadUrl from './field-path.jpg'
import concreteUrl from './concrete_wall_006-diff.jpg'
import gravelUrl from './shore-kurkar.jpg'
import normalUrl from './concrete_wall_006-nor_gl.jpg'

const along=new T.Vector3(.145,0,-.98943).normalize(),inward=new T.Vector3(along.z,0,-along.x)
const upright=new T.Vector3(0,1,0)
const origin=new T.Vector3(11.9,0,2.65)
const pos=(s:number,y:number,t:number)=>origin.clone().addScaledVector(along,s).addScaledVector(inward,t).setY(y)
const rotation=new T.Matrix4().makeBasis(along,upright,inward.clone().negate())

export const passageEntry=.49
export function passageEye(fraction:number){
 if(fraction<=.30)return pos(3.15,1.73,T.MathUtils.lerp(6.35,1.70,fraction/.30))
 if(fraction<.45){
  const u=(fraction-.30)/.15
  return pos(3.15+.85*u*u,1.73,.85+.85*(1-u)*(1-u))
 }
 return pos(T.MathUtils.lerp(4.,11.20,(fraction-.45)/.55),1.73,.85)
}
export const passageAim=pos(13.9,1.69,1.37)
export const windowAim=pos(4.64,1.90,4.63)

export function cutPassageDaylight(model:T.Object3D){
 const s0=11.78,s1=23,t0=.18,t1=2.26,low=-1.,high=3.717
 const plane=(axis:T.Vector3,at:number,sign:number)=>[sign*axis.x,sign*axis.y,sign*axis.z,-sign*(origin.dot(axis)+at)]
 const planes=[plane(along,s0,1),plane(along,s1,-1),plane(inward,t0,1),plane(inward,t1,-1),[0,1,0,-low],[0,-1,0,high]]
 const box=new T.Box3()
 for(const s of [s0,s1])for(const t of [t0,t1])for(const y of [low,high])box.expandByPoint(pos(s,y,t))
 cutSiteVolume(model,box,planes,'passageCut')
}

export function outsidePassageWall(eye:T.Vector3){
 if(eye.y>3.78)return
 const dx=eye.x-origin.x,dz=eye.z-origin.z
 const s=dx*along.x+dz*along.z,t=dx*inward.x+dz*inward.z
 if(s<=4.48||s>=13.91||t<=1.90||t>=7.62)return
 const gaps=[s-4.48,13.91-s,t-1.9,7.62-t]
 const i=gaps.indexOf(Math.min(...gaps))
 eye.addScaledVector(i<2?along:inward,(i%2?1:-1)*gaps[i])
}

/** Remove only the two circular rings of the former inferred foundation. Six supporting piles remain. */
export function removeCircularFoundation(model:T.Object3D){
 const rings=[[-.8,7],[1.4,7],[1.52,6.82],[3.8,6.82],[3.8,7.12],[4.23,7.12]]
 model.traverse(object=>{
  if(!(object instanceof T.Mesh)||Array.isArray(object.material)||!/IOLR \/ (concrete|soaked)$/.test(object.material.name))return
  const geometry=object.geometry,index=geometry.index,position=geometry.getAttribute('position')
  if(!index||!position)return
  const ring=new Uint8Array(position.count)
  for(let i=0;i<ring.length;i++){
   const radius=Math.hypot(position.getX(i)-14,position.getZ(i)-2),y=position.getY(i)
   const distalPile=Math.abs(position.getX(i)-22)<.64&&Math.abs(position.getZ(i)+6)<.75&&y<5.84
   ring[i]=Number(distalPile||rings.some(([h,r])=>Math.abs(h-y)<.008&&Math.abs(r-radius)<.012))
  }
  const keep:number[]=[]
  for(let i=0;i<index.count;i+=3){
   const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
   if(!(ring[a]&&ring[b]&&ring[c]))keep.push(a,b,c)
  }
  if(keep.length<index.count)geometry.setIndex(keep)
 })
}

export async function fieldPassage(){
 const loader=new T.TextureLoader()
 const [front,side,ceiling,tread,concrete,normal,pier,gravel]=await Promise.all([frontUrl,flankUrl,ceilingUrl,treadUrl,concreteUrl,normalUrl,pierUrl,gravelUrl].map(url=>loader.loadAsync(url)))
 for(const tex of [front,side,ceiling,tread,concrete,normal,pier,gravel]){tex.anisotropy=8;tex.wrapS=tex.wrapT=T.RepeatWrapping}
 for(const tex of [front,side,ceiling,tread,concrete,pier,gravel])tex.colorSpace=T.SRGBColorSpace
 const surface=(map:T.Texture,roughness:number,color=0xffffff)=>new T.MeshStandardMaterial({map,roughness,color,side:T.DoubleSide})
 const north=surface(front,.85),sea=surface(side,.78),soffit=surface(ceiling,.88,0xccc9c0)
 const walkway=surface(tread,.36,0xbdbbb1),form=surface(concrete,.79,0xccccbd)
 walkway.envMapIntensity=1.10
 const ballast=surface(gravel,.82,0xcbbfab)
 const render=surface(concrete,.82);render.color.setRGB(2.9,3.88,5.13)
 const wetPost=surface(pier,.72),chalk=surface(concrete,.84);chalk.color.setRGB(3.81,4.82,6.36)
 const trim=surface(concrete,.79);trim.color.setRGB(2.03,2.52,2.88)
 const mortar=surface(concrete,.86);mortar.color.setRGB(1.99,2.60,3.14)
 mortar.name='Passage / mortar'
 const dark=new T.MeshStandardMaterial({color:0x26322f,roughness:.66})
 const glass=new T.MeshStandardMaterial({color:0x6d868a,roughness:.28,metalness:.29})
 const steel=new T.MeshStandardMaterial({color:0x7e5035,roughness:.81,metalness:.25})
 trim.name='Passage / stone repairs'
 const aluminium=new T.MeshStandardMaterial({color:0x828783,roughness:.56,metalness:.58})
 // Stable names allow the same fabric to be identified after export.
 ;[north,sea,soffit,form,walkway,wetPost,render,ballast,glass,steel,aluminium,chalk,dark].forEach((m,i)=>{
  m.name='Passage / '+['north','return','soffit','precast','spray tread','wet pier','limewash','gravel','glass','rust','aluminium','reveal','seal'][i]
 })
 // Local bounce beneath the slab fades at the wall/slab and wall/curb junctions.
 // A thinner film persists on the exposed outer edge of the tread after spray.
 for(const m of [north,sea,soffit,form,walkway,wetPost,render,ballast,chalk,trim,mortar]){
  const pale=m===render||m===chalk||m===trim||m===mortar
  const gravelBed=m===ballast
  m.normalMap=normal
  m.normalScale.setScalar(m===walkway?.19:.24)
  m.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 passageP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npassageP=position;')
   s.fragmentShader='varying vec3 passageP;\n'+s.fragmentShader
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
     vec2 delta=passageP.xz-vec2(11.90,2.65);
     vec2 st=vec2(dot(delta,vec2(.145,-.98943)),dot(delta,vec2(-.98943,-.145)));
     // Retain a metric grain even on the perspective-corrected photo patches.
     vec2 detailP=vec2(st.x+.82*st.y,passageP.y+.22*(st.x-st.y));
     vec2 pores=texture2D(normalMap,detailP*2.15).rg-.5;
     float stone=texture2D(normalMap,detailP*.21).r;
     float falloff=1.-smoothstep(1.20,5.25,length(cameraPosition-passageP));
     float wear=texture2D(normalMap,detailP*.92+pores*.095).g;
     diffuseColor.rgb*=1.+falloff*clamp((wear-.5)*1.82,-.23,.24);
     diffuseColor.rgb*=clamp(1.+.92*(pores.r+pores.g),.67,1.29);
     ${pale?`
      float crust=smoothstep(.28,.83,stone+.23*pores.g);
      diffuseColor.rgb=mix(vec3(.38,.39,.39),diffuseColor.rgb,.74);
      diffuseColor.rgb*=mix(vec3(.82,.76,.69),vec3(1.08,1.09,1.1),crust);
     `:gravelBed?`
      vec3 grit=texture2D(map,st*vec2(3.41,3.37)).rgb;
      diffuseColor.rgb=mix(diffuseColor.rgb,grit,.64)*vec3(.64,.71,.82);
     `:''}
     float clearOfWall=length(max(max(vec2(4.60,2.02)-st,st-vec2(13.80,7.50)),0.));
     float junction=min(abs(passageP.y-.32),abs(passageP.y-3.728));
     float shade=.58+.42*smoothstep(0.,.34,junction+clearOfWall);
     float wash=1.-smoothstep(.21,.62,passageP.y+.48*(stone-.5)+pores.r*.22);
     float salt=1.-smoothstep(.005,.11,abs(passageP.y-.53+.66*(stone-.5)));
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.41,.39,.34),.33*salt);
     diffuseColor.rgb*=mix(vec3(1.),vec3(.46,.51,.45),wash);
     roughnessFactor=mix(roughnessFactor,.29,wash);
    ${m===walkway?`
     float fringe=1.-smoothstep(.42,.97,st.y+.85*(stone-.5));
     float moss=1.-smoothstep(.15,.56,clearOfWall+.23*(stone-.5));
     diffuseColor.rgb*=mix(vec3(1.),vec3(.55,.71,.37),moss);
     diffuseColor.rgb*=1.-.20*fringe;
     roughnessFactor=mix(.32,.14,max(fringe,moss));
    `:''}`)
    .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
     reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.43,.44,.45);
     reflectedLight.indirectDiffuse*=shade;
     reflectedLight.indirectSpecular*=shade;`)
  }
  m.customProgramCacheKey=()=>m===walkway?'passage-spray':pale?'passage-pale':gravelBed?'passage-gravel':'passage-wall'
 }
 // Dust and salt collect around the inner gasket. Tint the recess using
 // local pane coordinates, independent of the observer and time of day.
 glass.normalMap=normal;glass.normalScale.setScalar(.029)
 glass.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   vec2 pane=vNormalMapUv;
   vec2 rim=min(pane,1.-pane);
   float shade=smoothstep(.018,.28,min(rim.x,rim.y));
   float deposit=texture2D(normalMap,pane*vec2(2.2,.17)).g;
   diffuseColor.rgb*=mix(.54,1.05,shade)*(.85+.32*deposit);
   roughnessFactor=.21+.14*deposit+.12*(1.-shade);`)
 }
 const batches=new Map<T.Material,T.BufferGeometry[]>()
 const store=(m:T.Material,g:T.BufferGeometry)=>{
  if(!batches.has(m))batches.set(m,[])
  const part=g.index?g.toNonIndexed():g;batches.get(m)!.push(part);if(part!==g)g.dispose()
 }
 function box(s:number,y:number,t:number,l:number,h:number,w:number,m:T.Material){
  const g=new T.BoxGeometry(l,h,w)
  // Metre-scale UVs avoid stretching one square of exposed aggregate over 15 m.
  if(m===walkway||m===form||m===render||m===ballast||m===chalk||m===trim||m===mortar){
   const {position,normal,uv}=g.attributes
   for(let i=0;i<position.count;i++){
    const u=Math.abs(normal.getX(i))>.5?t+position.getZ(i):s+position.getX(i)
    const v=Math.abs(normal.getY(i))>.5?t-position.getZ(i):y+position.getY(i)
    uv.setXY(i,u/2.81+v*.14,v/2.81-u*.14)
   }
  }
  store(m,g.applyMatrix4(rotation).translate(...pos(s,y,t).toArray()))
 }
 function quad(a:T.Vector3,b:T.Vector3,c:T.Vector3,d:T.Vector3,m:T.Material,uv=[0,0,1,1]){
  const g=new T.BufferGeometry(),[u0,v0,u1,v1]=uv
  g.setAttribute('position',new T.Float32BufferAttribute([a,b,c,a,c,d].flatMap(v=>v.toArray()),3))
  g.setAttribute('uv',new T.Float32BufferAttribute([u0,v0,u1,v0,u1,v1,u0,v0,u1,v1,u0,v1],2));g.computeVertexNormals();store(m,g)
 }
 const bottom=-.26,top=3.74,sn=4.60,ss=13.80,t0=2.02,t1=7.50
 const face=(u:number,v:number)=>pos(sn,bottom+(top-bottom)*v,t1-(t1-t0)*u)
 // A wall of actual thickness around both windows. The photographed writing is registered to this plane.
 const x=[0,.11,.25,.568,.794,1],y=[0,.43,.714,1]
 for(let j=0;j<y.length-1;j++)for(let i=0;i<x.length-1;i++){
  if(j===1&&(i===1||i===3))continue
  quad(face(x[i],y[j]),face(x[i+1],y[j]),face(x[i+1],y[j+1]),face(x[i],y[j+1]),north,[x[i],y[j],x[i+1],y[j+1]])
 }
 // In the rectified 152 study the main opening spans 680..953 by 237..475
 // on a 1200 x 830 wall. The side reveal occludes about 160 pixels of glass.
 // The narrower window is only partly visible. Both share a recessed sash.
 for(const [l,r] of [[x[1],x[2]],[x[3],x[4]]]){
  const mid=t1-(l+r)*.5*(t1-t0),w=(r-l)*(t1-t0),low=bottom+(top-bottom)*y[1],high=bottom+(top-bottom)*y[2]
  const cy=(low+high)/2,d=.388
  for(const sign of [-1,1]){
   const t=mid+sign*w/2,h=cy+sign*(high-low)/2
   box(sn+.19,cy,t+sign*.03,.406,high-low+.18,.098,chalk)
   box(sn+.19,h+sign*.034,mid,.406,.10,w+.13,chalk)
   box(sn+d-.045,cy,t-sign*.045,.055,high-low-.032,.050,aluminium)
   box(sn+d-.048,h-sign*.045,mid,.056,.050,w-.036,aluminium)
   box(sn+d-.016,cy,t-sign*.074,.033,high-low-.13,.017,dark)
   box(sn+d-.016,h-sign*.074,mid,.033,.017,w-.13,dark)
  }
  box(sn+.137,low+.016,mid,.417,.027,w+.074,chalk)
  box(sn-.061,low-.002,mid,.014,.018,w+.044,aluminium)
  box(sn+d+.045,cy,mid,.049,high-low,w,dark)
  box(sn+d,cy,mid,.018,high-low-.14,w-.14,glass)
 }
 quad(pos(sn,bottom,t0),pos(ss,bottom,t0),pos(ss,top,t0),pos(sn,top,t0),sea)
 quad(pos(ss,bottom,t0),pos(ss,bottom,t1),pos(ss,top,t1),pos(ss,top,t0),form,[0,0,2,1])
 quad(pos(ss,bottom,t1),pos(sn,bottom,t1),pos(sn,top,t1),pos(ss,top,t1),form,[0,0,3,1])
 // Raised, wet curb returns around the corner of the enclosed bay.
 box(6.90,.12,1.19,15.05,.40,1.72,walkway)
 box(sn-.825,.12,4.815,1.65,.40,5.53,walkway)
 // Exposed rebar follows the vertical spalls in the registered return, 152.
 for(const [s,lo,hi] of [[4.66,.53,2.05],[6.89,.37,1.64],[8.34,1.77,2.32]]){
  const bar=new T.CylinderGeometry(.009,.014,hi-lo,6)
  store(steel,bar.translate(...pos(s,(lo+hi)/2,t0-.005).toArray()))
 }
 // Lighter worn concrete on the seaward arris, with a narrow recessed joint.
 for(let k=0;k<5;k++){
  const a=k*2.9+.01
  box(a+1.42,.284,.324,2.82,.069,.024,form)
 }
 for(let s=1.20;s<14;s+=2.9)box(s,.323,1.19,.012,.009,1.72,dark)
 // Cross beam and short pier at the far end frame daylight beyond the passage.
 box(13.68,3.005,1.03,.78,1.46,2.56,render)
 box(13.25,3.61,1.08,.21,.242,2.34,trim)
 box(13.86,.09,.25,1.18,.51,1.19,wetPost)
 box(13.86,2.61,.25,1.09,6.18,1.11,wetPost)
 box(16.815,.08,1.49,4.78,.43,2.28,walkway)
 // The lintel sits on a recessed panel between the pier and the outside
 // edge of the slot in 149 / 157. Keep clear headroom along the dry path.
 box(14.02,1.27,.335,1.11,2.0,.95,render)
 box(14.06,2.55,1.36,1.45,.59,2.28,render)
 box(14.08,3.30,1.49,1.48,.933,2.16,render)
 box(16.51,1.59,2.34,5.46,3.84,.59,render)
 box(16.53,3.55,1.42,5.46,.31,2.37,render)
 box(16.58,3.77,.318,5.47,.85,.20,trim)
 for(let k=0;k<8;k++)box(14.79+k*.57,3.392,1.4,.013,.012,2.29,mortar)
 box(19.12,3.32,1.36,.24,.23,2.29,trim)
 box(14.67,1.24,.775,.21,2.06,.14,render)
 box(15.04,2.42,1.38,.54,.354,1.46,render)
 for(let y=.48;y<3.39;y+=.71)box(16.52,y,2.041,5.41,.010,.011,mortar)
 for(let s=14.8;s<19;s+=1.25)box(s,1.84,2.038,.012,3.09,.012,mortar)
 // Slanted concrete chutes and protected vents at the south exit.
 for(const s of [15.95,18.22]){
  box(s,1.90,2.025,.85,1.21,.066,dark)
  for(const z of [-.39,0,.39])box(s+z,1.96,1.972,.036,1.12,.054,aluminium)
  for(let j=0;j<6;j++)box(s,2.021+j*.077,1.97,.81,.029,.054,steel)
  const shell=new T.BoxGeometry(.91,.087,.61).rotateX(-.67)
  store(render,shell.applyMatrix4(rotation).translate(...pos(s,1.34,1.818).toArray()))
  for(const side of [-.43,.43]){
   const section=new T.Shape()
   section.moveTo(2.06,1.08);section.lineTo(1.56,1.50);section.lineTo(2.06,1.91);section.closePath()
   const cheek=new T.ExtrudeGeometry(section,{depth:.06,bevelEnabled:false}).rotateY(Math.PI/2)
   store(render,cheek.applyMatrix4(rotation).translate(...pos(s+side-.03,0,0).toArray()))
  }
 }

 // Follow the underside of the original, skewed slab, including the plan hinge.
 for(const [xa,xb] of [[-6.45,4.6],[4.6,22.44]]){
  const q=(xx:number,zz:number)=>surveyedPoint(new T.Vector3(xx,3.728,zz))
  quad(q(xa,8.06),q(xb,8.06),q(xb,-8.06),q(xa,-8.06),soffit,[xa/5.7,0,xb/5.7,2.7])
 }
 // 152 looks back towards a low blind block abutting the window wall.
 // Its pipework and vent details are interpreted from 149 and 157. Keep the
 // service range closed and clear of the observation path.
 function pipe(curve:number[][],r:number,m:T.Material){
  const path=new T.CatmullRomCurve3(curve.map(([s,y,t])=>pos(s,y,t)))
  store(m,new T.TubeGeometry(path,curve.length*3,r,7,false))
 }
 box(-.57,1.46,8.78,10.39,3.61,2.32,render)
 box(-.57,3.33,8.77,10.69,.14,2.62,form)
 box(-.57,3.37,7.425,10.73,.081,.073,steel)
 box(2.93,1.79,7.65,3.39,3.90,.14,render)
 box(.18,3.49,7.89,8.84,.31,.64,form)
 // Limewashed blockwork with occasional patches of darker exposed mortar.
 for(let i=0;i<12;i++){
  const h=.57+.216*i
  box(-2.24,h,7.617,6.77,.011,.011,mortar)
  for(let k=0;k<12;k++){
   const s=-5.50+.55*k+(i%2)*.275
   box(s,h+.108,7.617,.009,.205,.011,mortar)
  }
 }
 for(const s of [1.46,2.16,2.86,3.56,4.26]){
  box(s,1.96,7.577,.011,3.43,.012,mortar)
  for(const y of [.87,2.02,3.09])box(s+.061,y,7.576,.028,.028,.013,steel)
 }
 box(2.93,2.01,7.574,3.33,.014,.012,mortar)
 box(-2.23,.196,7.61,6.96,.54,.127,trim)
 pipe([[-5.53,3.26,7.43],[-3.15,3.24,7.43],[-1.41,3.19,7.43],[.85,3.25,7.43],[1.38,3.18,7.43],[1.47,3.04,7.43],[1.47,2.86,7.43]],.041,aluminium)
 for(let i=0;i<8;i++)box(-5.31+.89*i,3.225,7.48,.035,.151,.20,steel)

 // Shadows beneath formwork joints and the thin lip of the cantilever.
 // The lower slab follows the wall. A transverse beam closes the pier.
 box(8.34,3.81,1.064,10.24,.21,2.16,render)
 box(8.34,3.80,.018,10.27,.252,.142,render)
 for(let k=0;k<15;k++)box(3.47+k*.697,3.703,1.089,.014,.011,1.984,mortar)
 for(const s of [4.86,7.65,10.44]){
  const base=new T.CylinderGeometry(.107,.094,.035,16)
  store(aluminium,base.translate(...pos(s,3.68,1.02).toArray()))
  store(chalk,new T.CylinderGeometry(.084,.072,.014,16).translate(...pos(s,3.66,1.02).toArray()))
 }
 // Pipe clips and short pendant connectors visible beside the pier.
 pipe([[1.45,3.17,7.28],[1.46,3.51,7.27],[1.62,3.56,7.24],[3.46,3.56,7.24],[3.83,3.56,7.05],[3.91,3.54,6.54],[3.91,3.54,2.51],[3.83,3.58,2.19],[3.69,3.60,2.13]],.048,aluminium)
 for(const t of [2.74,4.51,6.31])box(3.91,3.61,t,.127,.23,.044,steel)
 // A wet apron and scattered limestone fragments terminate the walk at
 // the return. Keep the submerged apron below the 16 cm walking threshold.
 let seed=152
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
 // The hard corners of the keep-out zone are independent from the soft
 // boundary of the eroded shoal below the visitor.
 const bank=new T.PlaneGeometry(8.9,6.19,39,25).rotateX(-Math.PI/2)
 const bankPos=bank.getAttribute('position'),bankUV=bank.getAttribute('uv')
 for(let i=0;i<bankPos.count;i++){
  const s=bankPos.getX(i)-1.33,t=4.85-bankPos.getZ(i)
  const d=Math.min((s+5.79)*.93,t-1.82+.19*Math.sin(2.17*s))
  const h=.107-.24*(1.-T.MathUtils.smoothstep(d,0,2.23))+.092*(random()-.50)
  bankPos.setXYZ(i,...pos(s,h,t).toArray());bankUV.setXY(i,s*1.42+t*.27,t*1.42-s*.27)
 }
 bank.computeVertexNormals();store(ballast,bank)
 for(let k=0;k<204;k++){
  const s=-5.50+random()*8.36,t=2.14+5.45*random(),r=.019+.25*Math.pow(random(),3)
  const h=Math.min(.111,.09*(t-3),.12*(s+5.11))
  const stone=new T.IcosahedronGeometry(r,0).scale(1,.51,.73).rotateY(random()*6.28)
  store(k%6?ballast:form,stone.translate(...pos(s,h-r*.30,t).toArray()))
 }
 // Exposed patch repairs and chipped arrises. Broken edges follow the
 // photographed plinth. Geometry stays in the footprint of the wall itself.
 function spall(s:number,y:number,t:number,r:number,h:number,alongWall:boolean,m:T.Material){
  const shape=new T.Shape()
  for(let j=0;j<11;j++){
   const a=Math.PI*2*j/11,k=.46+.54*random()
   const x=r*k*Math.cos(a),v=h*k*Math.sin(a)
   if(!j)shape.moveTo(x,v);else shape.lineTo(x,v)
  }
  shape.closePath()
  const chip=new T.ShapeGeometry(shape)
  if(!alongWall)chip.rotateY(-Math.PI/2)
  store(m,chip.applyMatrix4(rotation).translate(...pos(s,y,t).toArray()))
 }
 for(let k=0;k<71;k++){
  const s=-5.49+6.25*random(),y=.54+2.53*random()
  spall(s,y,7.605,.036+.31*random(),.031+.18*random(),true,k%3?trim:chalk)
 }
 for(let k=0;k<45;k++){
  const t=2.15+5.11*random(),y=.35+.056*random()
  spall(sn-.008,y,t,.023+.15*random(),.017+.13*random(),false,k%3?trim:form)
 }
 for(let k=0;k<44;k++){
  const s=4.64+8.47*random(),y=.36+.093*random()
  spall(s,y,t0-.006,.052+.14*random(),.028+.15*random(),true,k%3?form:trim)
 }
 // Surveyed daylight piers. Thin wraps retain the registered square stem
 // and stepped footing of the original mesh. Joint offsets follow formwork.
 for(const [x,z] of [[4,7.70],[12.188,.448]]){
  for(const [w,d,y,h] of [[1.135,1.353,3.45,4.71],[1.265,1.492,.423,1.42]]){
   const post=new T.BoxGeometry(w,h,d),uv=post.attributes.uv
   for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*.87+.06,.07+uv.getY(i)*(y>1?.92:.32))
   store(wetPost,post.translate(x,y,z))
   for(const sign of [-1,1]){
    store(trim,new T.BoxGeometry(.068,h,.039).translate(x+sign*(w*.5-.064),y,z+d*.5))
    store(trim,new T.BoxGeometry(.032,h,.044).translate(x+w*.50,y,z+sign*(d*.5-.062)))
   }
  }
  for(const height of [1.134,2.40,3.71,4.98]){
   store(form,new T.BoxGeometry(1.145,.011,1.367).translate(x,height,z))
  }
 }
 const group=new T.Group();group.name='Seaward passage and recessed windows — field study 152'
 for(const [m,parts] of batches){
  const merged=mergeGeometries(parts);const mesh=new T.Mesh(merged,m);mesh.castShadow=mesh.receiveShadow=true;group.add(mesh)
  parts.forEach(g=>g.dispose())
 }
 return group
}
