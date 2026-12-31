import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {Surface,WalkSurface} from './navigation'
import canopyUrl from './field-shade.glb?url'
import {gardenRandom} from './gardenSprigs'
import {fieldKit} from './fieldKit'

const origin=new T.Vector3(53.5,1.024,-157.25)
const turn=.116
const up=new T.Vector3(0,1,0)
const seaBlue=0x2349a1,stainless=0xbbbdc3,ink=0x252830,white=0xf2eee5
type ColourParts=T.BufferGeometry[]
type NumberUniform={value:number}

export async function loadShade(){
 const {scene}=await new GLTFLoader().loadAsync(canopyUrl)
 const sheet=scene.getObjectByName('Canopy') as T.Mesh<T.BufferGeometry,T.Material>
 sheet.removeFromParent()
 sheet.material.dispose()
 return sheet
}

function sailMaterial(clock:NumberUniform,rain:NumberUniform){
 const cloth=new T.MeshStandardMaterial({color:0x1c58bf,roughness:.82,side:T.DoubleSide,envMapIntensity:.56})
 cloth.name='Tel / salt-streaked blue suncloth'
 cloth.onBeforeCompile=s=>{
  s.uniforms.seaBreeze=clock;s.uniforms.clothWet=rain
  s.vertexShader='uniform float seaBreeze;varying vec2 sheetUV;\n'+s.vertexShader
   .replace('#include <begin_vertex>','#include <begin_vertex>\nsheetUV=uv;')
   .replace('#include <morphtarget_vertex>',`#include <morphtarget_vertex>
    vec2 tip=vec2(uv.x,min(uv.y,1.-uv.y));
    float cap=smoothstep(.031,.19,length(tip-vec2(.833333,.104167)));
    float edge=smoothstep(0.,.17,length(vec2(min(uv.x,1.-uv.x),tip.y)));
    float slack=cap*edge;
    float phase=seaBreeze*3.62+uv.x*11.+1.33*sin(uv.y*5.7+seaBreeze);
    float folds=sin(phase)+.37*sin(1.8*phase-uv.y*9.)+.12*sin(3.32*phase+uv.y*15.);
    transformed.y+=.016*slack*folds;
    transformed.x+=.006*slack*sin(.83*phase);
    transformed.z+=.007*slack*cos(.97*phase);`)
  s.fragmentShader='uniform float clothWet,seaBreeze;varying vec2 sheetUV;\n'+s.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>
    vec2 edge=min(sheetUV,1.-sheetUV);
    vec2 texel=fwidth(sheetUV);
    float selvedge=min(edge.x,edge.y);
    float hem=1.-smoothstep(.011,.013+max(texel.x,texel.y),selvedge);
    vec2 crease=vec2(sheetUV.x-.83333,edge.y-.104167);
    float tip=length(crease);
    float trim=1.-smoothstep(.03,.038,tip);
    float patchCorner=1.-smoothstep(.09,.095,length(edge));
    float bias=atan(crease.y,crease.x+.00001)+3.*tip;
    float pull=sin(18.*bias)*exp(-8.*tip)+.54*sin(37.*bias)*exp(-12.*tip);
    float flare=sheetUV.y*18.+sin(6.2*sheetUV.x+1.75*seaBreeze)*.77;
    float creaseLight=.38*sin(flare)+.25*cos(flare*2.33)+.22*sin(8.6*sheetUV.x+seaBreeze*3.62);
    vec2 stitches=sin(sheetUV*vec2(2324.,2410.))*(1.-smoothstep(vec2(.00055),vec2(.0024),texel));
    float run=fract((sheetUV.x+sheetUV.y)*170.);
    float thread=step(.47,run)*(1.-smoothstep(.00015,.0011,abs(selvedge-.008)))*(1.-smoothstep(.0006,.003,max(texel.x,texel.y)));
    float wear=sin(sheetUV.y*81.+sin(sheetUV.x*31.))*sin(sheetUV.x*63.);
    float cornerScreen=sin(19.*atan(edge.y,edge.x+.00001)+length(edge)*3.);
    float tension=exp(-11.*length(edge))*(cornerScreen+.3*sin(17.*cornerScreen));
    diffuseColor.rgb*=1.+pull*.32+.29*creaseLight+.052*(stitches.x+stitches.y)+.036*wear+.38*tension;
    diffuseColor.rgb*=1.-.31*patchCorner-.30*trim-.32*hem-.26*clothWet;
    diffuseColor.rgb+=vec3(.64,.58,.47)*thread;
    float piping=1.-smoothstep(.001,.0037+texel.y,abs(selvedge-.014));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.43,.61,.83),.55*piping);
   `)
   .replace('#include <opaque_fragment>',`
    float edgeLight=1.-abs(dot(normal,normalize(vViewPosition)));
    outgoingLight+=diffuseColor.rgb*((gl_FrontFacing?.033:.45)+.19*edgeLight)*(1.-.55*clothWet);
    #include <opaque_fragment>`)
 }
 return cloth
}

// One opaque batch for hardware. Different finishes are encoded per vertex
// so that polished tube, waxed cord and scuffed plastic can share a draw.
export function equipment(){
 const parts:ColourParts=[]
 function part(g:T.BufferGeometry,c:number,rough=.62,metal=0){
  const geo=g.index?g.toNonIndexed():g
  const n=geo.getAttribute('position').count,tint=new T.Color(c)
  const rgb=new Float32Array(n*3),finish=new Float32Array(n*2)
  for(let i=0;i<n;i++){tint.toArray(rgb,3*i);finish[i*2]=rough;finish[i*2+1]=metal}
  geo.setAttribute('color',new T.BufferAttribute(rgb,3))
  geo.setAttribute('finish',new T.BufferAttribute(finish,2))
  geo.deleteAttribute('uv')
  parts.push(geo)
  if(geo!==g)g.dispose()
 }
 function box(c:number,x:number,y:number,z:number,w:number,h:number,d:number,r=.0,rough=.68,metal=.0){
  const geom=r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d)
  part(geom.translate(x,y,z),c,rough,metal)
 }
 function rod(c:number,a:T.Vector3,b:T.Vector3,r:number,metal=.0,r2=r){
  const dir=b.clone().sub(a),p=a.clone().lerp(b,.5)
  const g=new T.CylinderGeometry(r2,r,dir.length(),r>.02?12:7)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,dir.normalize()))
  part(g.translate(p.x,p.y,p.z),c,metal?.33:.76,metal)
 }
 function build(wet:NumberUniform){
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:1})
  m.onBeforeCompile=s=>{
   s.uniforms.kitRain=wet
   s.vertexShader='attribute vec2 finish;varying vec2 surfaceKit;varying vec3 kitP;\n'+s.vertexShader
    .replace('#include <begin_vertex>','#include <begin_vertex>\nkitP=position;surfaceKit=finish;')
   s.fragmentShader='varying vec2 surfaceKit;varying vec3 kitP;uniform float kitRain;\n'+s.fragmentShader
    .replace('#include <color_fragment>',`#include <color_fragment>
     float scratches=sin(859.*kitP.x+7.*sin(83.*kitP.z))*sin(231.*kitP.y+60.*kitP.x);
     float salt=.5+.5*sin(kitP.y*24.+sin(dot(kitP.xz,vec2(28.,36.))))*cos(dot(kitP.xy,vec2(26.,54.)));
     diffuseColor.rgb*=.947+.046*scratches+.09*salt-.14*kitRain;
     diffuseColor.rgb*=.55+.45*smoothstep(-.11,.16,kitP.y);
     float sand=exp(-abs(kitP.y+.02)*9.)*smoothstep(1.74,2.33,abs(kitP.z));
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.24,.177,.083),.31*sand*salt);
    `)
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=max(.15,surfaceKit.x-.15*kitRain);')
    .replace('#include <metalnessmap_fragment>','float metalnessFactor=surfaceKit.y;')
  }
  const mesh=new T.Mesh(mergeGeometries(parts),m)
  parts.forEach(g=>g.dispose());parts.length=0
  mesh.castShadow=mesh.receiveShadow=true
  mesh.name='Field camp / hardware and sandbags'
  return mesh
 }
 return {part,rod,box,build}
}

export function fieldShade(sheet:Awaited<ReturnType<typeof loadShade>>,floor:Surface,clock:NumberUniform,rain:NumberUniform){
 const group=new T.Group();group.name='Field station / stretch awning'
 group.position.copy(origin);group.rotation.y=turn
 const c=Math.cos(turn),s=Math.sin(turn)
 const ground=(x:number,z:number)=>floor(origin.x+c*x+s*z,origin.z-s*x+c*z)-origin.y
 const rig=equipment(),rand=gardenRandom(7111)
 sheet.material=sailMaterial(clock,rain);sheet.castShadow=sheet.receiveShadow=true
 const vertices=sheet.geometry.getAttribute('position')
 const anchor=(i:number,j:number)=>new T.Vector3().fromBufferAttribute(vertices,i*49+j)
 const posts:T.Vector3[]=[],bags:T.Vector3[]=[]
 for(const j of [5,43]){
  const head=anchor(40,j)
  const x=head.x-.175,z=head.z*.95
  const foot=new T.Vector3(x,ground(x,z)-.059,z)
  posts.push(foot)
  rig.part(new T.CylinderGeometry(.034,.044,.032,14).translate(x,foot.y+.055,z),0x27272a,.82)
  const on=(t:number)=>foot.clone().lerp(head,t)
  rig.rod(stainless,foot,on(.52),.015,.79)
  rig.rod(0x81858a,on(.52),on(.99),.012,.82)
  rig.rod(ink,on(.505),on(.54),.018)
  rig.rod(0x1868a3,on(.517),on(.528),.019)
  rig.rod(ink,on(.964),on(.994),.024,.1,.036)
  rig.part(new T.SphereGeometry(.037,12,8).translate(...on(.982).toArray()),0x172438,.82)
  rig.rod(blackRubber,foot,on(.064),.018)
 }
 for(const i of [0,48])for(const j of [0,48]){
  const corner=anchor(i,j),x=i?2.29:-2.46,z=j?2.96:-2.95
  const bag=new T.Vector3(x,ground(x,z)-.021,z)
  bags.push(bag)
  const grip=bag.clone().add(new T.Vector3(-.16*Math.sign(x),.27,-.106*Math.sign(z)))
  // Bulging tied sleeves held by the weight of real sand. Vertices near
  // the ground are flattened while the collar leans into the cord.
  const g=new T.SphereGeometry(1,24,16),p=g.getAttribute('position')
  for(let k=0;k<p.count;k++){
   const t=p.getY(k),w=.21*(1-.32*t+.082*Math.cos(Math.atan2(p.getX(k),p.getZ(k))*9))
   const weight=T.MathUtils.smoothstep(t,.1,.97)
   p.setXYZ(k,bag.x+p.getX(k)*w-.16*weight*Math.sign(x),
    bag.y+Math.max(.01,.116+.15*t),
    bag.z+p.getZ(k)*w*1.19-.106*weight*Math.sign(z))
  }
  g.computeVertexNormals()
  rig.part(g,j?0x26468c:0x1e3876,.84)
  const tie=grip.clone().lerp(corner,.05)
  rig.rod(seaBlue,grip.clone().addScaledVector(up,-.088),tie,.067,0,.029)
  rig.rod(ink,grip,tie,.035)
  rig.rod(white,tie,corner,.006)
  rig.rod(ink,corner,corner.clone().lerp(grip,.055),.015)
  // The upper reinforced corner and returned hem meet the taut guy line.
  rig.rod(0xe0daca,corner,corner.clone().lerp(grip,.016),.017)
  const loop=tie.clone().lerp(corner,.18+rand()*.03)
  rig.rod(0x253145,loop,loop.clone().lerp(corner,.045),.014)
  rig.rod(white,loop,grip.clone().add(new T.Vector3(.115,-.119,.096)),.003)
 }
 const kit=fieldKit(rig,ground)
 group.add(sheet,rig.build(rain),kit)
 group.updateMatrixWorld(true)
 function index(nav:WalkSurface){
  const panel=(x0:number,z0:number,x1:number,z1:number,y0:number,y1:number)=>{
   const world=(x:number,y:number,z:number)=>new T.Vector3(x,y,z).applyMatrix4(group.matrixWorld)
   const a=world(x0,y0,z0),b=world(x0,y1,z0),c=world(x1,y0,z1),d=world(x1,y1,z1)
   nav.add(a,b,c);nav.add(b,c,d)
  }
  for(const post of posts){
   panel(post.x-.047,post.z,post.x+.17,post.z,post.y,2.03)
   panel(post.x,post.z-.068,post.x,post.z+.068,post.y,1.85)
  }
  for(const bag of bags){
   const x=bag.x>0?1.62:-1.66,z=1.8*Math.sign(bag.z)
   panel(x,z,bag.x,bag.z,-.36,bag.x>0?1.34:.60)
  }
  // Do not treat stretchy cloth as a walkable roof. The low back edge
  // and the work table under it share a solid boundary.
  panel(-1.32,-1.51,-1.32,1.51,-.33,.99)
  for(const z of [-1.51,1.51])panel(-1.32,z,.42,z,-.3,1.54)
  panel(.42,-1.51,.42,1.51,-.36,1.44)
 }
 function update(t:number,cam:T.PerspectiveCamera){
  const distance=cam.position.distanceTo(origin)
  group.visible=distance*Math.tan(cam.fov*Math.PI/360)<96
  if(!group.visible)return
  const flutter=.46+.24*Math.sin(.93*t+.52*Math.sin(.4*t))+.091*Math.sin(2.84*t)+.15*rain.value
  sheet.morphTargetInfluences![0]=flutter
 }
 return {group,index,update}
}

const blackRubber=0x27282a
