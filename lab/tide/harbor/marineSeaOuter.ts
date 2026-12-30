import * as T from 'three'
import {coastalRock} from './beachWrack'
import type {shelfMaps} from './shore-shelf'

// Broken, almost submerged lips seen in 143. Distances, widths and the
// hidden parts are estimated in the local basis of the low sea camera.
// Each record holds forward distance, transverse offset and half-spans.
const reefs=[
 [13.4,-10.6,1.04,2.65],[10.7,-2.9,.78,1.19],[17.3,.1,1.11,2.91],
 [12.6,6.7,.69,1.87],[25.7,9.8,.85,2.33],[29.6,-8.46,1.05,3.35]
]
const along=new T.Vector2(591,-464).normalize()
const anchor=new T.Vector2(54,-63)
const across=new T.Vector2(-along.y,along.x)
const glslVec=(v:T.Vector2)=>`vec2(${v.x.toFixed(6)},${v.y.toFixed(6)})`

// Treat the vessel and the surface immediately underneath it as the
// same atmospheric column. In rain a brighter generic fog makes
// ships turn into pale cutouts against the darker water.
export const marineFog=`
 #ifdef FOG_EXP2
  float marineHaze=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);
  gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor*vec3(.71,.73,.78),marineHaze*.84);
 #endif`

export const outerGLSL=`
 vec2 reefBasis(vec2 p){
  vec2 arm=p-${glslVec(anchor)};
  return vec2(dot(arm,${glslVec(along)}),dot(arm,${glslVec(across)}));
 }
 float ridgeBand(vec2 a){
  if(abs(a.y)>15.||a.x<5.||a.x>36.)return 0.;
  a+=vec2(.19*sin(a.y*4.5+a.x*.94),.26*sin(a.x*3.8-a.y));
  float best=16.;
  vec2 delta;
  ${reefs.map(([d,u,l,w])=>`
  delta=(a-vec2(${d.toFixed(3)},${u.toFixed(3)}))/vec2(${l.toFixed(3)},${w.toFixed(3)});
  best=min(best,dot(delta,delta));`).join('')}
  return 1.-smoothstep(.08,1.76,best);
 }
`

export function outerLedges(maps:Awaited<ReturnType<typeof shelfMaps>>){
 let seed=143
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296
 const perBand=22
 const mat=coastalRock(maps.capping,maps.rockNormal)
 const lip=new T.InstancedMesh(maps.specimens.flake,mat,reefs.length*perBand)
 const foot=new T.InstancedMesh(maps.specimens.bed,mat,reefs.length)
 const stone=new T.Object3D(),tint=new T.Color()
 // Keep each ridge connected down to the bed in a passing trough.
 for(const [i,[d,u,l,w]] of reefs.entries()){
  const place=anchor.clone().addScaledVector(along,d).addScaledVector(across,u)
  stone.position.set(place.x,-.79,place.y)
  stone.scale.set(w*1.07,.74,l*1.14)
  stone.rotation.set(0,-.906,0)
  stone.updateMatrix()
  foot.setMatrixAt(i,stone.matrix)
  foot.setColorAt(i,tint.set(0x584b3f))
 }
 let n=0
 for(const [d,u,l,w] of reefs)for(let i=0;i<perBand;i++){
  const a=random()*Math.PI*2,r=Math.sqrt(random())*.91
  const place=anchor.clone().addScaledVector(along,d+l*Math.cos(a)*r).addScaledVector(across,u+w*Math.sin(a)*r)
  const s=.19+.75*random()**1.4
  const height=s*(.35+.17*random())
  const top=.097-.16*r+.141*(random()-.5)+.028*Math.sin(place.y*2.1)
  stone.position.set(place.x,top-height,place.y)
  stone.scale.set(s,height,s*(.41+.27*random()))
  stone.rotation.set(.39*(random()-.5),-.89+.85*(random()-.5),.28*(random()-.5),'YXZ')
  stone.updateMatrix()
  lip.setMatrixAt(n,stone.matrix)
  lip.setColorAt(n++,tint.set(random()<.53?0x584940:0x3e4237).multiplyScalar(.63+.45*random()))
 }
 lip.name='Low tidal ribs / 143'
 lip.receiveShadow=true
 foot.name='Submerged bed / 143'
 foot.receiveShadow=true
 return new T.Group().add(lip,foot)
}
