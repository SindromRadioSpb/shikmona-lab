import * as T from 'three'
import shoreline from './landscapeShoreline.json'
import type {Specimens} from './littoral'
import type {Terrain} from './landscapeHabitat'
import {stoneGrain} from './beachClasts'

/** Loose storm deposits on the actual terrain triangles. The low strand is
 * kept visually separate from the gravel along the path above. */
export function stormDeposits(floor:Terrain,capping:T.Texture,smaller:T.Matrix4[],models:Specimens,pores:T.Texture){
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
  const {x,z}=at
  const along=cs*(z-6)-sn*(x-9),cross=cs*(x-9)+sn*(z-6)
  const close=along> -66&&along< -47&&cross>25&&cross<34
  if(scale.x<(close?.023:.063)||at.y<.024)return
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
  const close=!grass&&z> -70&&z< -46&&Y<.46
  const pitch=length>.048&&!close?floor(X+a*length,Z+b*length)-Y:0
  pigment.copy(grass?stem:ocher).lerp(grass?fibre:chalk,rand())
  pigment.multiplyScalar(Y<.29?.61:.94)
  const v=(u:number,t:number,h:number,lum:number)=>{
   const x=X+a*u*length-b*w*t,z=Z+b*u*length+a*w*t
   xyz.push(x,(close?floor(x,z):Y+pitch*u)+h*raised+.0008,z)
   colour.push(pigment.r*lum,pigment.g*lum,pigment.b*lum)
  }
  const k=xyz.length/3
  if(close){
   // Fracture the broad shell edges and bed the rim in the local slope.
   v(.02,.04,1,1.13)
   v(-.53,-.22,-.12,.35);v(-.41,.53,.11,.56);v(-.25,.87,.02,.65)
   v(.13,.76,.21,.82);v(.52,.62,-.08,.49);v(.47,.08,.08,.62)
   v(.36,-.87,.12,.71);v(.12,-.79,-.14,.42);v(-.11,-.92,.03,.49)
   for(let j=0;j<9;j++)faces.push(k,k+1+j,k+1+(j+1)%9)
   return
  }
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
 // Eroded strata near the foreshore, partly buried as in 140 and 162.
 // Large pieces are limited to the submerged fringe. The walking apron
 // receives only low fragments.
 for(let i=0;i<38;i++){
  const z=-35-rand()*67
  const x=edge(z)-.15+rand()*.62
  if(Math.sin(.51*z+.42*Math.sin(z))<-.27)continue
  for(let j=0;j<7;j++){
   const r=.12+rand()**1.3*.52
   block(x+rand()*.76-.38,z+rand()*2.3-1.1,r)
  }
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
 // Small tangles lodged at the high-water mark. A blade follows the
 // terrain along its entire length, with a curled edge and a folded tip.
 // Reuse the dry wrack batch and its soft contact mesh.
 const small=matchMedia('(pointer: coarse)').matches||innerWidth<650
 const brown=new T.Color(0x544127),olive=new T.Color(0x85772e),up=new T.Vector3(0,1,0)
 for(let i=0;i<156;i++){
  const z=-39-64*rand(),x=edge(z)-1.53-.52*Math.sin(.85*z)-1.12*rand()
  const {x:X,y:Y,z:Z}=anchor(x,z)
  if(Y<.073||Y>.50)continue
  const r=.073+.134*rand(),wind=2.24+.84*(rand()-.5)
  spin.setFromAxisAngle(up,-wind)
  seat(new T.Matrix4().compose(at,spin,scale.set(r*.94,.01,r*.51)))
  const n=5+Math.floor(10*rand())
  for(let j=0;j<n;j++){
   const angle=wind+Math.PI*(j%2)+(rand()-.5)*1.06
   const a=Math.cos(angle),b=Math.sin(angle),length=r*(.38+.77*rand())
   const width=.003+.006*rand(),turn=(rand()-.5)*length*.62,fold=rand()*6.28
   pigment.copy(brown).lerp(olive,rand()).multiplyScalar(.52+.64*rand())
   if(small&&j%3===2)continue
   for(let k=0;k<=5;k++){
    const u=k*.2,arc=Math.sin(Math.PI*u),s=turn*u*u+.011*Math.sin(fold+6.*u)
    const xx=X+a*u*length-b*s,zz=Z+b*u*length+a*s
    const lift=floor(xx,zz)+.002+arc*(.008+.007*Math.sin(fold+9*u))
    const w=width*(.17+.83*arc),twist=.68*w*Math.sin(fold+7*u)
    const h=xyz.length/3
    xyz.push(xx-b*w,lift+twist,zz+a*w,xx+b*w,lift-twist,zz-a*w)
    const strength=.34+.62*u+.18*arc
    colour.push(pigment.r*strength,pigment.g*strength,pigment.b*strength,pigment.r,pigment.g,pigment.b)
    if(k)faces.push(h-2,h,h-1,h-1,h,h+1)
   }
  }
 }
 const debris=new T.BufferGeometry()
 debris.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 debris.setAttribute('color',new T.Float32BufferAttribute(colour,3))
 debris.setIndex(faces);debris.computeVertexNormals()
 const shells=new T.Mesh(debris,new T.MeshStandardMaterial({side:T.DoubleSide,map:capping,roughness:.82,vertexColors:true}))
 shells.material.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 grainPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   grainPoint=(modelMatrix*vec4(position,1.)).xyz;`)
  stoneGrain(shader)
 }
 shells.name='Broken shell and dry wrack';shells.receiveShadow=true
 group.add(shells)
 const rock=coastalRock(capping,pores)
 // Contact uses the same matrices as the render. Keep larger stones
 // rounded and irregular at eye level, reduce triangle count on small chips.
 const bins=[models.flake,models.notch,models.bed]
 const selections=bins.map(()=>[] as number[])
 capMatrices.forEach((m,i)=>selections[m.getMaxScaleOnAxis()<(small?.32:.19)?0:1+i%2].push(i))
 bins.forEach((geometry,j)=>{
  const ids=selections[j]
  const blocks=new T.InstancedMesh(geometry,rock,ids.length)
  ids.forEach((i,k)=>{blocks.setMatrixAt(k,capMatrices[i]);blocks.setColorAt(k,capTints[i])})
  blocks.name='Shoreline limestone fragments'
  blocks.receiveShadow=blocks.castShadow=true
  group.add(blocks)
 })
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

export function coastalRock(capping:T.Texture,pores:T.Texture){
 const rock=new T.MeshStandardMaterial({map:capping,vertexColors:true,roughness:.81,normalMap:pores})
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
    float darkEdge=.067+.11*tint.g+.035*sin(tideRock.x*3.7+tideRock.z*4.6);
    float algae=1.-smoothstep(darkEdge-.04,darkEdge+.13,tideRock.y);
    vec2 veins=vec2(tideRock.x+.64*tideRock.z,tideRock.y+.12*tideRock.x-.38*tideRock.z);
    float pits=texture2D(map,veins*5.36).g;
    vec2 exposed=texture2D(normalMap,tideRock.xz*1.87+tideRock.y*vec2(1.03,-.76)).xy*2.-1.;
    float gnaw=clamp(.91+1.89*exposed.x-1.14*exposed.y,.36,1.42);
    float plane=tideRock.y+.14*tideRock.x-.07*tideRock.z+.012*pits;
    float cleft=abs(fract(plane*12.+.28*tint.g)-.5);
    float fissure=(1.-smoothstep(.011,.091,cleft))*(1.-smoothstep(.009,.035,fwidth(plane)));
    pigment*=gnaw*clamp(.44+4.2*pits,.55,1.47)*(1.-.31*fissure);

    diffuseColor.rgb*=mix(pigment,vec3(pigment.g),.39)*vec3(1.93,2.24,2.60);
    // Discontinuous olive staining in the low splash zone. Use the
    // limestone's own hollows rather than a uniform green waterline.
    float growth=algae*smoothstep(.07,.36,tint.g+1.22*pits-.06*gnaw);
    diffuseColor.rgb*=mix(.36,1.23,crownLight)*mix(vec3(1.),vec3(.46,.52,.48),algae);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.68,1.08,.46),growth);`)
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
     roughnessFactor=mix(.96,.49,algae)-.09*pits-.08*growth;`)
  .replace('#include <normal_fragment_maps>',`
   vec3 bubble=texture2D(normalMap,veins*2.74).xyz*2.-1.;
   mat3 faceFrame=getTangentFrame(-vViewPosition,normal,veins);
   normal=normalize(faceFrame*vec3(bubble.xy*1.51+exposed*.77,1.));`)
 }
 return rock
}
