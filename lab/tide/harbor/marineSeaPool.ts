import * as T from 'three'
import {coastalRock} from './beachWrack'
import type {shelfMaps} from './shore-shelf'

// Two narrow openings visible in Or Bialik's 2025 image at the back of
// the pool. The projected coordinates below are approximate. The sill
// depths and the extension beyond the visible rock are reconstructed.
export function sillDepth(x:number,z:number){
 if(x<74||x>81||z< -111.95||z> -108)return 0
 const first=Math.abs(x-78.94+.39*(z+110.8)+.055*Math.sin(8.3*z+2.8*x))
 const second=Math.abs(x-77.05+.57*(z+111.05)+.078*Math.cos(7.8*z-.98*x))
 const opening=(1-T.MathUtils.smoothstep(first,.11,.48))*T.MathUtils.smoothstep(z,-111.47,-110.82)
 const split=(1-T.MathUtils.smoothstep(second,.08,.29))*T.MathUtils.smoothstep(z,-111.92,-111.29)
 return (.248*opening+.26*split)*(1-T.MathUtils.smoothstep(z,-109.02,-108))
}

export const sillGLSL=`
 float sillDepth(vec2 p){
  float first=abs(p.x-78.94+.39*(p.y+110.8)+.055*sin(8.3*p.y+2.8*p.x));
  float second=abs(p.x-77.05+.57*(p.y+111.05)+.078*cos(7.8*p.y-.98*p.x));
  float opening=(1.-smoothstep(.11,.48,first))*smoothstep(-111.47,-110.82,p.y);
  float split=(1.-smoothstep(.08,.29,second))*smoothstep(-111.92,-111.29,p.y);
  return (.248*opening+.26*split)*(1.-smoothstep(-109.02,-108.,p.y));
 }
`

// Anchor little ledges to the first emergence of stone along each
// radial section. Leave natural gaps at the spillways and undercuts.
export function poolLedges(maps:Awaited<ReturnType<typeof shelfMaps>>,bed:(x:number,z:number)=>number){
 const cap=155
 const mesh=new T.InstancedMesh(maps.specimens.flake,coastalRock(maps.capping,maps.rockNormal),cap)
 mesh.name='Tidal pool / broken limestone lip'
 const stone=new T.Object3D(),colour=new T.Color()
 let seed=20251022
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
 let count=0
 for(let i=0;i<cap;i++){
  const a=(i+.63*random())*Math.PI*2/cap
  if(random()>.68+.19*Math.sin(11*a))continue
  const reach=.025+.108*random()**1.8
  const limit=.012+random()*.136
  const u=Math.cos(a),v=Math.sin(a)
  for(let r=1.27;r<3.42;r+=.038){
   const x=78.55+u*r,z=-113.71+v*r
   if(bed(x,z)<limit)continue
   if(sillDepth(x,z)>.11)break
   // Embed the back half of the fragment in the wall, including on
   // the very steep lip where the radial sampling straddles a crack.
   stone.position.set(x+u*reach*.32,limit-.21*reach,z+v*reach*.32)
   stone.scale.set(reach,reach*(.79+.54*random()),reach*(.62+.45*random()))
   stone.rotation.set((random()-.5)*.94,-a+Math.PI*.5+.63*random(),(random()-.5)*.38,'YXZ')
   stone.updateMatrix()
   mesh.setMatrixAt(count,stone.matrix)
   mesh.setColorAt(count++,colour.set(random()>.27?0xbca464:0x777846).multiplyScalar(.52+.67*random()))
   break
  }
 }
 mesh.count=count
 mesh.receiveShadow=true
 return mesh
}
