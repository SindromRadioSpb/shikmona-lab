import * as T from 'three'
import shoreline from './landscapeShoreline.json'
import type {Terrain} from './landscapeHabitat'

/** Loose storm deposits on the actual terrain triangles. The low strand is
 * kept visually separate from the gravel along the path above. */
export function stormDeposits(floor:Terrain,capping:T.Texture,smaller:T.Matrix4[]){
 const group=new T.Group()
 group.name='Foreshore storm deposits'
 const cs=Math.cos(38*Math.PI/180),sn=Math.sin(38*Math.PI/180)
 let state=154823
 const rand=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296
 const edge=(z:number)=>{
  const k=T.MathUtils.clamp((z+132)*2,0,shoreline.length-1.001),i=Math.floor(k)
  return T.MathUtils.lerp(shoreline[i],shoreline[i+1],k-i)
 }
 const at=new T.Vector3(),scale=new T.Vector3(),spin=new T.Quaternion(),euler=new T.Euler()
 function anchor(x:number,z:number){
  const X=9+x*cs-z*sn,Z=6+x*sn+z*cs
  return at.set(X,floor(X,Z),Z)
 }
 // Contact under stones beyond the directional shadow map. Lay the
 // footprint on the DEM including slope, fade to zero at the perimeter.
 const bases:number[]=[],alpha:number[]=[],shadows:number[]=[]
 function seat(transform:T.Matrix4){
  transform.decompose(at,spin,scale)
  if(scale.x<.063||at.y<.024)return
  const {x,z}=at
  const k=alpha.length
  bases.push(x,floor(x,z)+.002,z);alpha.push(.85)
  const n=8
  for(let i=0;i<n;i++){
   const angle=i*2*Math.PI/n
   at.set(scale.x*1.51*Math.cos(angle),0,scale.z*1.55*Math.sin(angle)).applyQuaternion(spin)
   const X=x+at.x,Z=z+at.z
   bases.push(X,floor(X,Z)+.002,Z);alpha.push(0)
   shadows.push(k,k+1+(i+1)%n,k+1+i)
  }
 }
 for(const matrix of smaller)seat(matrix)

 const capMatrices:T.Matrix4[]=[],capTints:T.Color[]=[]
 const light=new T.Color(0xeee4ce),slate=new T.Color(0x857562)
 function block(x:number,z:number,r:number){
  const p=anchor(x,z)
  if(p.y<-.09||p.y>1.59)return
  const humidity=T.MathUtils.smoothstep(p.y,.06,.56)
  const yaw=rand()*Math.PI*2
  spin.setFromEuler(euler.set((rand()-.5)*.56,yaw,(rand()-.5)*.42,'YXZ'))
  scale.set(r,Math.min(.31,r*(.39+.37*rand())),r*(.48+.40*rand()))
  p.y-=.04*r
  const mat=new T.Matrix4().compose(p,spin,scale)
  capMatrices.push(mat)
  capTints.push(slate.clone().lerp(light,.24+.76*rand()).multiplyScalar(.64+.52*humidity))
  seat(mat)
 }

 // Broken shell flakes and dried wrack. Folded surfaces in one opaque batch.
 const xyz:number[]=[],colour:number[]=[],faces:number[]=[]
 const chalk=new T.Color(0xe6dbc6),ocher=new T.Color(0x906e4e)
 const stem=new T.Color(0x5b4730),fibre=new T.Color(0xa69268)
 const pigment=new T.Color()
 function chip(x:number,z:number,length:number,grass:boolean,direction:number){
  const centre=anchor(x,z)
  if(centre.y<.014||centre.y>1.52)return
  const angle=direction+(rand()-.5)*(grass?1.7:6.28)
  const a=Math.cos(angle),b=Math.sin(angle)
  const w=length*(grass?.024+.054*rand():.21+.37*rand())
  const raised=length*(grass?.044+.05*rand():.054+.21*rand())
  const {x:X,y:Y,z:Z}=centre
  const pitch=length>.048?floor(X+a*length,Z+b*length)-Y:0
  pigment.copy(grass?stem:ocher).lerp(grass?fibre:chalk,rand())
  pigment.multiplyScalar(Y<.29?.61:.94)
  const v=(u:number,t:number,h:number,lum:number)=>{
   xyz.push(X+a*u*length-b*w*t,Y+pitch*u+h*raised+.0008,Z+b*u*length+a*w*t)
   colour.push(pigment.r*lum,pigment.g*lum,pigment.b*lum)
  }
  const k=xyz.length/3
  v(-.53,-.22,-.12,.35);v(-.25,.87,.02,.65)
  v(.02,.04,1,1.13);v(.52,.62,.12,.74)
  v(.36,-.87,.31,.84);v(-.11,-.92,.03,.49)
  faces.push(k,k+1,k+2,k+1,k+3,k+2,k+2,k+3,k+4,k+2,k+4,k+5,k+2,k+5,k)
 }
 for(let i=0;i<144;i++){
  const z=-32-rand()*88
  const strand=i%4===0?.42+rand()*1.22:3.8+1.44*Math.sin(.23*z)+rand()*3.04
  const length=1.1+rand()*3.56,scatter=.22+.74*rand()
  if(i%3===0){
   const r=.12+.34*rand()**1.43
   const x=edge(z)-strand
   block(x,z,r)
   for(let j=0;j<4;j++)block(x+(rand()-.5)*1.96*r,z+(rand()-.5)*r*2.18,r*(.10+rand()*.48))
  }
  const count=8+Math.floor(41*rand())
  for(let j=0;j<count;j++){
   const dz=(rand()-.5)*length
   const x=edge(z+dz)-strand-.11*dz+(rand()-.5)*scatter
   const grass=i%5===1&&rand()<.46
   chip(x,z+dz,grass?.041+.19*rand()**2:.013+.070*rand()**2,grass,1.67)
  }
 }
 for(let j=0;j<54;j++){
  const z=-37-rand()*64,x=edge(z)-8.2-rand()*9.4
  for(let k=0;k<20;k++)chip(x+(rand()-.5)*.82,z+(rand()-.5)*3.9,.024+.135*rand()**2,rand()<.71,1.41)
 }
 // Dense pockets on the convex part of the southern bay. Two rows
 // follow the winter and the older drying ledges, with gaps between them.
 for(let i=0;i<74;i++){
  const z=-34-rand()*51
  const d=i%2?2.83+.9*Math.sin(.21*z)+rand()*.84:8.28+2.18*Math.cos(.17*z)+rand()*2.6
  const bend=rand()-.5,l=.45+rand()*2.78
  if(i%4===0){
   const size=.18+rand()*.38
   block(edge(z)-d,z,size)
   for(let k=0;k<6;k++)block(edge(z)-d+(rand()-.5)*1.98,z+(rand()-.5)*1.14,size*(.06+.44*rand()))
  }
  for(let k=0;k<42;k++){
   const t=(rand()-.5)*l
   const x=edge(z+t)-d+t*bend+(rand()-.5)*.78
   const reed=rand()<(i%2?.35:.63)
   chip(x,z+t,reed?.048+.19*rand()**1.3:.023+.083*rand()**2,reed,1.63+bend)
  }
 }
 const debris=new T.BufferGeometry()
 debris.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 debris.setAttribute('color',new T.Float32BufferAttribute(colour,3))
 debris.setIndex(faces);debris.computeVertexNormals()
 const shells=new T.Mesh(debris,new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.82,vertexColors:true}))
 shells.name='Broken shell and dry wrack';shells.receiveShadow=true
 group.add(shells)
 const outcrop=new T.IcosahedronGeometry(1,2)
 const pos=outcrop.getAttribute('position'),envelope=outcrop.getAttribute('normal').clone()
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
  const grain=.093*Math.sin(6.8*x+4.2*z)*Math.cos(9.2*y+3.9*x)+.062*Math.sin(18*x-z*6)
  const cap=Math.min(.64+.17*x-.13*z,y*.96+.14*x*x-.11*z*x)
  pos.setXYZ(i,x*(1+grain)+.09*z,cap+grain+.063*Math.cos(16*x-z*4),z*(1+grain)-.13*y*x)
 }
 outcrop.computeVertexNormals()
 const n=outcrop.getAttribute('normal'),other=new T.Vector3()
 for(let i=0;i<n.count;i++){
  at.fromBufferAttribute(n,i).lerp(other.fromBufferAttribute(envelope,i),.37).normalize()
  n.setXYZ(i,at.x,at.y,at.z)
 }
 const rock=new T.MeshStandardMaterial({map:capping,roughness:.81})
 rock.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 tideRock;varying float crownLight;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   tideRock=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
   crownLight=smoothstep(-.23,.62,position.y);`)
  s.fragmentShader='varying vec3 tideRock;varying float crownLight;\n'+s.fragmentShader.replace('#include <map_fragment>',`
    vec3 rockNormal=abs(normalize(vNormal*mat3(viewMatrix)));
    vec3 weights=rockNormal*rockNormal;
    vec3 tint=texture2D(map,tideRock.xz*1.49).rgb;
    vec3 pigment=weights.y*tint+weights.x*texture2D(map,tideRock.zy*1.49).rgb+
     weights.z*texture2D(map,tideRock.xy*1.49).rgb;
    pigment*=clamp(.48+3.33*texture2D(map,tideRock.xz*3.21+tideRock.y*.78).g,.64,1.42);
    float algae=1.-smoothstep(.056,.38,tideRock.y+.093*tint.g);
    diffuseColor.rgb*=mix(pigment,vec3(pigment.g),.39)*vec3(1.76,1.91,2.13);
    diffuseColor.rgb*=mix(.36,1.23,crownLight)*mix(vec3(1.),vec3(.54,.61,.51),algae);`)
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
     roughnessFactor=mix(.88,.41,algae);`)
 }
 const blocks=new T.InstancedMesh(outcrop,rock,capMatrices.length)
 capMatrices.forEach((m,i)=>{blocks.setMatrixAt(i,m);blocks.setColorAt(i,capTints[i])})
 blocks.name='Shoreline limestone fragments'
 blocks.receiveShadow=blocks.castShadow=true
 group.add(blocks)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(bases,3))
 g.setAttribute('weight',new T.Float32BufferAttribute(alpha,1))
 g.setIndex(shadows)
 const m=new T.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,
  polygonOffsetFactor:-1,side:T.DoubleSide,
  vertexShader:'attribute float weight;varying float opacity;void main(){opacity=weight;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying float opacity;void main(){gl_FragColor=vec4(.047,.041,.035,opacity*.80);}'})
 const shade=new T.Mesh(g,m);shade.name='Pebble grounding'
 group.add(shade)
 return group
}
