import * as T from 'three'
import {coastalRock} from './beachWrack'
import type {shelfMaps} from './shore-shelf'

type Spot=(s:number,y:number,t:number)=>T.Vector3
type Maps=Awaited<ReturnType<typeof shelfMaps>>
const ease=T.MathUtils.smoothstep
const low=-6.7,high=3.33,outer=1.28,inner=7.84

// The narrow shoal behind the north pile is not a continuation of
// the walkway. Scour a channel at both ends and below the outer toe.
export function bankHeight(s:number,t:number){
 const wash=t+.28*Math.sin(1.75*s-.42*t)+.19*Math.cos(2.45*s+t)
 const ledge=Math.min(wash-outer,(s-low)*1.36)
 const edge=ease(ledge,.12,2.78)
 const berm=.038+.036*Math.sin(2.07*s+.78*t)+.022*Math.sin(4.58*t-1.99*s)
 const runnel=s+.58*Math.cos(1.18*t)+.59
 const notch=.16*Math.exp(-1.84*runnel*runnel)
 const scour=.22*Math.exp(-.39*((s+4.63)**2+(t-6.72)**2))
 const shell=.021*Math.sin(8.48*s+3.24*t)*Math.cos(s*4.17-t*11.96)
 return Math.min(.139,T.MathUtils.lerp(-.48,berm+shell-notch-scour,edge))
}

/** Use the same 10 cm registration as the slip rubble. The thinner
 * contact film can then reveal the actual shaded bottom between stones. */
export function imprintBank(map:T.DataTexture){
 const values=map.image.data as Uint8Array
 for(let j=300;j<422;j++)for(let i=733;i<838;i++){
  const x=(i+.5)*.1-72-11.9,z=(j+.5)*.1-32-2.65
  const s=.145*x-.98943*z,t=-.98943*x-.145*z
  if(s<low||s>high||t<outer||t>inner)continue
  const y=bankHeight(s,t)
  const k=(j*map.image.width+i)*2
  values[k]=Math.max(values[k],Math.round((y+.55)*170))
  values[k+1]=Math.max(values[k+1],Math.round(255*ease(y,-.43,-.25)))
 }
 map.needsUpdate=true
}

function sediment(maps:Maps){
 const mat=new T.MeshStandardMaterial({
  map:maps.beachGrains,normalMap:maps.rockNormal,vertexColors:true,
  color:0xd3c7b5,roughness:.72,envMapIntensity:.58
 })
 mat.name='North cove / exposed shell and gravel'
 mat.normalScale.setScalar(.78)
 mat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{grit:{value:maps.gravelBed},windTime:maps.shoreTime,clarity:maps.shoreDay})
  shader.vertexShader='varying vec3 coveP;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\ncoveP=position;')
  shader.fragmentShader=`varying vec3 coveP;
   uniform sampler2D grit;
   uniform float windTime,clarity;
  `+shader.fragmentShader.replace('#include <map_fragment>',`
   vec2 p=coveP.xz;
   vec2 bend=texture2D(grit,p*.34).rg-.16;
   vec3 sand=texture2D(map,vMapUv+.042*bend).rgb;
   vec2 rotated=mat2(.845,.535,-.535,.845)*p;
   vec3 beds=texture2D(grit,rotated*1.31+.066*bend).rgb;
   float shell=texture2D(grit,p.yx*3.43).g;
   float tide=.06+.041*sin(1.15*windTime+.58*p.x+.13*p.y)+bend.x*.17;
   float wet=1.-smoothstep(tide-.022,tide+.085,coveP.y);
   float wrack=1.-smoothstep(.034,.14,beds.g+.37*bend.y);
   vec3 surface=mix(sand,beds,.52+.33*sin(.66*p.x+.98*p.y));
   surface*=clamp(.54+2.28*shell,.44,1.55);
   surface=mix(surface,surface*vec3(.28,.43,.20),wrack*.72);
   diffuseColor.rgb*=surface*mix(vec3(.89,.92,.94),vec3(.43,.54,.55),wet);
  `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   roughnessFactor=clamp(.82-.43*wet+.31*(shell-.21)+.14*wrack,.33,.91);
  `).replace('#include <opaque_fragment>',`
   outgoingLight*=.84+.16*clarity;
   #include <opaque_fragment>`)
 }
 return mat
}

export function northShoal(pos:Spot,maps:Maps){
 imprintBank(maps.apron)
 const root=new T.Group()
 root.name='Sheltered inlet / reconstructed scour channels'
 const nx=112,nz=76,geometry=new T.PlaneGeometry(high-low,inner-outer,nx,nz)
 const {position,uv}=geometry.attributes
 const shades=new Float32Array(position.count*3)
 const at=(s:number,t:number)=>pos(s,bankHeight(s,t),t)
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
  const s=low+(high-low)*i/nx,t=inner-(inner-outer)*j/nz,k=j*(nx+1)+i
  const p=at(s,t)
  position.setXYZ(k,p.x,p.y,p.z)
  uv.setXY(k,s*.94+t*.31,t*.94-s*.31)
  const wall=Math.min(7.61-t,2.97-s)
  const v=.47+.46*ease(wall,0,1.67)
  shades.fill(v,3*k,3*k+3)
 }
 const patch=new T.Mesh(geometry,sediment(maps))
 patch.name='North inlet / scoured bed'
 patch.receiveShadow=true
 // All bed elevations remain below the visitor support threshold.
 patch.userData.interiorOnly=true
 root.add(patch)
 const shade=(s:number,t:number,r:number)=>{
  const u=(s-low)*nx/(high-low),v=(inner-t)*nz/(inner-outer)
  const reach=Math.ceil(r*19)
  for(let j=Math.max(0,Math.floor(v)-reach);j<=Math.min(nz,v+reach);j++)
   for(let i=Math.max(0,Math.floor(u)-reach);i<=Math.min(nx,u+reach);i++){
    const d=Math.hypot((i-u)*(high-low)/nx,(j-v)*(inner-outer)/nz)
    const k=(j*(nx+1)+i)*3
    const darkness=.44+.56*ease(d,r*.53,r*1.62)
    shades.fill(Math.max(.19,shades[k]*darkness),k,k+3)
   }
 }
 let seed=170531
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
 const stone=coastalRock(maps.capping,maps.rockNormal)
 const chip=new T.IcosahedronGeometry(1,0)
 const radial=chip.getAttribute('position').clone()
 chip.setAttribute('normal',radial)
 chip.setAttribute('color',new T.BufferAttribute(new Float32Array(radial.count*3).fill(1),3))
 // The smallest shell fragments occupy only a handful of pixels.
 const item=new T.Object3D(),tint=new T.Color()
 for(const [shape,count,scale,label] of [
  [maps.specimens.notch,14,.36,'Porous kurkar'],
  [maps.specimens.flake,96,.145,'Rounded shingle'],
  [chip,510,.042,'Broken shells']
 ] as const){
  const stones=new T.InstancedMesh(shape,stone,count)
  stones.name='North inlet / '+label;stones.receiveShadow=true
  if(shape===chip)stones.layers.set(3)
  else stones.castShadow=true
  let n=0
  for(let i=0;i<count;i++){
   const s=-5.15+rand()*7.88
   const line=4.6+.73*Math.sin(1.85*s)+.41*Math.cos(.91*s)
   const t=rand()>.62?line+(rand()-.5)*.79:2.69+rand()*4.77
   const p=at(s,t)
   if(p.y<-.22)continue
   const r=scale*(.22+.92*rand()**2),h=r*(.31+.36*rand())
   item.position.copy(p);item.position.y-=.13*h
   item.scale.set(r,h,r*(.47+.54*rand()))
   item.rotation.set(.49*(rand()-.5),rand()*Math.PI*2,.45*(rand()-.5),'YXZ')
   item.updateMatrix()
   stones.setMatrixAt(n,item.matrix)
   tint.set(rand()<.16?0x55574c:rand()<.22?0xd3ae8c:0xc7bda5).multiplyScalar(.47+.55*rand())
   stones.setColorAt(n++,tint)
   if(r>.043)shade(s,t,r)
  }
  stones.count=n
  root.add(stones)
 }
 geometry.setAttribute('color',new T.BufferAttribute(shades,3))
 geometry.computeVertexNormals()
 return root
}
