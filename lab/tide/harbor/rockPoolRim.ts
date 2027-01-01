import * as T from 'three'
import {poolCentre} from './rockPoolMotion'

// Millimetre-scale calcareous colonies on the intertidal rock. A worn
// outer cone, pale collar, dark opening and a buried foot share one draw.
function tube(){
 const p:number[]=[],rgb:number[]=[],ix:number[]=[]
 const n=7
 const rings=[[-.42,1.13,.19],[.29,.96,.59],[1,.59,1.28],[.83,.38,.46],[.31,.16,.08]]
 for(const [j,[y,r,brightness]] of rings.entries())for(let k=0;k<n;k++){
  const a=k*2*Math.PI/n,spread=r*(1+.115*Math.cos(3*a)+.038*Math.sin(5*a))
  const h=y*(1+.084*Math.cos(3*a+.42))
  p.push(spread*Math.cos(a)+.22*h,h,spread*Math.sin(a))
  const light=brightness*(.86+.22*Math.sin(3.8*k))
  rgb.push(light,.96*light,.89*light)
  if(j){
   const u=(j-1)*n+k,v=(j-1)*n+(k+1)%n
   ix.push(u,u+n,v,v,u+n,v+n)
  }
 }
 for(let j=1;j<n-1;j++)ix.push(4*n,4*n+j+1,4*n+j)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(ix);g.computeVertexNormals()
 return g
}

export function rockPoolRim(surface:T.BufferGeometry,compact:boolean){
 const p=surface.getAttribute('position'),faces=surface.index!.array
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),normal=new T.Vector3(),anchor=new T.Vector3()
 const up=new T.Vector3(0,1,0),pose=new T.Object3D(),tint=new T.Color()
 const transforms:number[]=[],colours:number[]=[]
 let seed=38537
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296
 // Sample the final triangles, including the centimetre-scale cuts and
 // drift already applied to the mesh. Keep the two spillways open.
 for(let k=0;k<faces.length;k+=3){
  a.fromBufferAttribute(p,faces[k])
  if(a.y<.002||a.y>.32)continue
  const r=Math.hypot(a.x-poolCentre.x,a.z-poolCentre.z)
  if(r<2.1||r>3.63)continue
  const patch=Math.sin(8.7*a.x+1.1*Math.cos(7.9*a.z))+.72*Math.cos(6*a.z-4.73*a.x)
  const moist=1-T.MathUtils.smoothstep(a.y,.093,.301)
  const chance=(.012+.53*T.MathUtils.smoothstep(patch,.74,1.52))*(.27+.73*moist)
  if(random()>chance*(compact?1.83:1))continue
  b.fromBufferAttribute(p,faces[k+1]).sub(a)
  c.fromBufferAttribute(p,faces[k+2]).sub(a)
  normal.crossVectors(b,c).normalize()
  if(normal.y<.18)continue
  const u=.14+.57*random()
  anchor.copy(a).addScaledVector(b,u).addScaledVector(c,(1-u)*(.21+.61*random()))
  if(anchor.y<.012)continue
  const size=.006+.012*random()**1.7,h=size*(.42+1.03*random())
  pose.position.copy(anchor).addScaledVector(normal,-.001)
  pose.quaternion.setFromUnitVectors(up,normal)
  pose.rotateY(random()*Math.PI*2)
  pose.scale.set(size,h,size*(.68+.37*random()))
  pose.updateMatrix();transforms.push(...pose.matrix.elements)
  tint.setHex(random()<.41?0x786343:0xd7be8b).multiplyScalar((.61+.41*random())*(1-.29*moist))
  colours.push(tint.r,tint.g,tint.b)
 }
 const mesh=new T.InstancedMesh(tube(),new T.MeshStandardMaterial({vertexColors:true,roughness:.68}),transforms.length/16)
 mesh.instanceMatrix.array.set(transforms);mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(colours),3)
 mesh.layers.set(3);mesh.receiveShadow=true;mesh.name='Rock pool / calcareous crusts'
 const lod=new T.LOD()
 lod.position.copy(poolCentre);mesh.position.copy(poolCentre).negate()
 lod.addLevel(mesh,0);lod.addLevel(new T.Group(),compact?14:25)
 return lod
}

// Keep the registered wet line. Break up its edge with dark algal films,
// white salt rims and narrow solution pits in the same rock coordinates.
export const etchedRim=`
  if(rim>.003){
   float blotch=.48+.23*sin(p.x*5.17+p.y*2.38+3.5*mineral)+.18*cos(p.x*3.7-p.y*5.4+1.8*grit.r);
   float crust=smoothstep(.23,.72,blotch+.26*breaks+.13*hollow+.21*(granules.b-.3));
   float scallop=1.-smoothstep(.09,.32,ledge.y+.11*(grit.g-.31)-.068*blotch);
   float stain=clamp(scallop*(.34+crust*.67)+.24*bite,.0,1.);
   float clefts=smoothstep(.17,.68,hollow+.29*breaks+.18*crust);
   vec3 moss=mix(vec3(.41,.51,.27),vec3(.51,.35,.29),smoothstep(.31,.74,blotch));
   diffuseColor.rgb*=mix(vec3(1.),moss,rim*stain*.83);
   diffuseColor.rgb*=mix(1.,clamp(.74+.73*specks.g+.41*(grit.g-.24)-.54*clefts,.39,1.46),rim);
   float chalk=smoothstep(.67,.87,specks.r+.18*grit.r)*(1.-scallop);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.39,.335,.25),chalk*.27*rim);
   roughnessFactor=mix(roughnessFactor,.44-.19*film,rim*scallop);
  }
`
