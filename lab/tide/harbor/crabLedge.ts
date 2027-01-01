import * as T from 'three'
import {gardenRandom} from './gardenSprigs'
import {slab} from './crabMotion'
import {waterLens} from './rockMoisture'

const {sin,cos,PI}=Math
const smooth=T.MathUtils.smoothstep
const tau=PI*2

/** Lenticular kurkar ledge. A second weathered flake forms a low
 * overhang for the lateral retreat. Millimetres in the animal frame. */
export function rockLip(detail:number,roof=false){
 const p:number[]=[],tri:number[]=[],uv:number[]=[]
 const rings=detail*9,count=detail*24
 for(let row=0;row<=rings;row++)for(let i=0;i<count;i++){
  const t=row/rings,a=tau*i/count
  const r=t*(1+.096*cos(a*4)+.033*sin(a*7+.35)+.021*cos(12*a-.16)+.025*cos(17*a+2.45*t))
  const shore=1+.041*sin(a*22-1.86*t)+.026*cos(a*41+2.36*t)
  const rx=r*(1+smooth(t,.35,.89)*(shore-1))
  let x=rx*cos(a)*310,z=rx*sin(a)*232
  const exposed=smooth(t,.24,.83)
  const dip=smooth(t,.62,1)
  const fracture=18*sin(a*13+2.6*t)+6.4*cos(a*27-8*t)+3.3*cos(a*46+13*t)
  const rough=1.15*sin(x*.28+z*.23)+1.62*cos(z*.17-x*.19)
  let y=slab(x,z)+exposed*(fraction(x,z)*8+rough+fracture*t-34*t*t)-dip*dip*381
  // Stagger vertical fracture planes in the exposed rim. Side faces
  // otherwise repeat each radial flute all the way down to the beach.
  if(!roof){
   const cut=smooth(t,.46,.87)
   x+=cut*(28+15*cos(a*3+.013*y)+17*sin(y*.035+a*2)-.08*y)
   z+=cut*(-16+13*sin(5*a-.014*y)+.095*y)
   y-=cut*(21+29*sin(a*2+.4)+13*cos(8*a))
  }
  if(roof){
   const b=(t-.5)*PI,spread=1.01*Math.pow(Math.max(.00001,cos(b)),.54)
   x=171+spread*99*cos(a)*shore*(1+.075*cos(5*a))
   z=-31+spread*139*sin(a)*shore*(1+.19*sin(3*a))
   y=37+Math.sign(b)*Math.pow(Math.abs(sin(b)),.54)*35+.112*(x-189)-.059*z
   const pier=smooth(x,161,211)
   y+=.14*fracture*spread+rough*spread+6*fraction(x,z)*spread
   y+=15*(1-pier)-pier*(15+45*(1-smooth(t,.29,.74)))
   z+=Math.max(-48,Math.min(28,y))*.31
   x+=Math.max(-46,Math.min(36,y))*.21
  }
  p.push(x,y,z);uv.push(x,z)
  if(row){
   const m=row*count+i,next=row*count+(i+1)%count
   if(roof)tri.push(m-count,m,next-count,m,next,next-count)
   else tri.push(m-count,next-count,m,m,next-count,next)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(tri);g.computeVertexNormals()
 return g
}
function fraction(x:number,z:number){
 return sin(.024*x-.123*z)*cos(.043*x+.028*z)+.7*sin(.045*x+.042*z)
}

export function tinyReef(rock:T.Texture,pores:T.Texture,grain:T.Texture,shadow:T.Texture,clock:{value:number},rain:{value:number}){
 const mat=new T.MeshStandardMaterial({map:rock,roughness:.83,side:T.DoubleSide,envMapIntensity:.44})
 mat.name='Intertidal rock / damp limestone'
 mat.userData.pores=pores;mat.userData.grain=grain;mat.userData.crabFootprint=shadow
 mat.onBeforeCompile=s=>{
  s.uniforms.mineralNoise={value:grain};s.uniforms.pitting={value:pores}
  s.uniforms.footprint={value:shadow};s.uniforms.dampStone=rain;s.uniforms.springTime=clock
  s.vertexShader='varying vec3 flake;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nflake=position;')
  s.fragmentShader=waterLens+'uniform sampler2D mineralNoise,pitting,footprint;uniform float dampStone,springTime;varying vec3 flake;\n'+s.fragmentShader
   .replace('#include <map_fragment>',`
    vec2 p=flake.xz+.41*flake.y*vec2(1.,-.62);
    float sides=smoothstep(16.,67.,-flake.y);
    p=mix(p,vec2((flake.x+flake.z)*.83,flake.y*1.43+.49*flake.x),sides);
    vec4 salt=texture2D(mineralNoise,p*.0037);
    vec4 silt=texture2D(mineralNoise,p*.029+salt.rg*.042);
    vec4 grain=texture2D(mineralNoise,p*.098);
    vec3 textureRock=texture2D(map,p*.0043+salt.gb*.005).rgb;
    vec3 roughFace=texture2D(map,p*.00095+salt.rg*.004).rgb;
    vec3 holes=texture2D(pitting,p*.0091+silt.br*.002).rgb;
    float fossil=.36*salt.b+.38*silt.r+.17*silt.g+.09*grain.a;
    float cavity=1.-smoothstep(.11,.34,fossil);
    float lichen=smoothstep(.43,.69,.4*salt.r+.32*salt.g+.3*silt.g);
    float white=smoothstep(.63,.78,.2*salt.r+.54*silt.b+.26*grain.r);
    float damp=clamp(.27+.62*salt.r+.43*salt.b-.13*silt.g+.37*dampStone,0.,1.);
    float seam=1.-smoothstep(.32,1.48,abs(p.y-.2*p.x+4.*salt.r+1.7*silt.r-29.));
    float tide=smoothstep(22.,146.,-flake.y+29.*salt.g);
    float stratum=smoothstep(.65,.91,sin((flake.y+.16*flake.x+13.*salt.r+6.*silt.b)*.16));
    float chalk=smoothstep(.44,.65,.46*salt.g+.38*silt.r+.16*grain.r);
    float pool=smoothstep(.52,.7,.63*salt.r+.31*silt.g+.06*silt.r+dampStone*.12);
    float wet=smoothstep(.26,.84,damp+seam*.08);
    vec3 body=textureRock*vec3(.91,.94,.84)+roughFace*vec3(.39,.38,.38);
    body*=vec3(.62,.55,.50)*(.66+.32*salt.b+.68*silt.g);
    body=mix(body,vec3(.029,.041,.009)*(.37+1.81*silt.g),lichen*.91);
    body=mix(body,vec3(.41,.31,.18),white*.83);
    body*=.54+.90*grain.g;
    body=mix(body,body*vec3(.57,.73,.63),tide);
    body=mix(body,body*vec3(1.29,1.14,.92),chalk);
    body*=1.-.43*sides*stratum-.29*pool;
    body*=1.-.39*wet-.47*cavity-.23*seam;
    float shelter=(1.-smoothstep(81.,143.,abs(flake.z+28.)))*smoothstep(48.,104.,flake.x)*(1.-smoothstep(3.,31.,flake.y));
    vec2 at=(flake.xz+vec2(112.,102.))/vec2(304.,204.);
    vec2 edge=min(at,1.-at);
    float contact=texture2D(footprint,at).r*smoothstep(0.,.057,min(edge.x,edge.y))*(1.-smoothstep(6.,18.,flake.y));
    float sink=(1.-.91*contact)*(1.-.91*shelter);
    float detailRange=length(fwidth(flake.xz));
    vec4 beads=vec4(0.);
    vec2 incoming=vec2(0.);
    if(dampStone>.1&&detailRange<.63){
     beads=pinnedDrop(flake.xz,5.1,springTime,detailRange)*(.62+.38*pool)*sink;
     incoming=hitRing(flake.xz,springTime)*sink*(.34+.66*pool);
     body*=1.-.28*beads.z+beads.w;
     body*=1.-.128*pool-.19*length(incoming);
    }
    diffuseColor.rgb*=body*sink;
   `)
   .replace('#include <roughnessmap_fragment>',`
    float roughnessFactor=mix(.89,.35+.19*grain.r,wet)+.11*cavity;
    roughnessFactor=mix(roughnessFactor,.145+.12*silt.r,clamp(pool*.83+tide*.45,0.,1.));
    roughnessFactor=mix(roughnessFactor,.074,beads.z);
   `)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    vec3 detail=mat3(viewMatrix)*vec3((holes.r-.5)*1.22+.51*(grain.g-.5),0.,(holes.g-.5)*1.13+.46*(silt.g-.5));
    normal=normalize(normal+detail-normal*dot(normal,detail));
    if(dampStone>.1)normal=wetNormal(normal,-vViewPosition,flake.xz,beads.xy+incoming);
   `)
   .replace('#include <aomap_fragment>',`#include <aomap_fragment>
    reflectedLight.indirectSpecular*=sink;
    reflectedLight.directSpecular*=sink;
   `)
 }
 return mat
}

/** Low radial limpet shells and clusters of irregular six-plated barnacles. */
export function encrustingLife(compact:boolean,grain:T.Texture,shelf:T.BufferGeometry){
 // Cast once at construction time against the actual tessellation. Shells
 // growing near a fracture should still meet the rock at their entire lip.
 const index=shelf.getIndex()!,xyz=shelf.getAttribute('position')
 const buckets=new Map<number,number[]>()
 const cell=(x:number)=>Math.floor(x/6)
 for(let i=0;i<index.count;i+=3){
  const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
  const x0=xyz.getX(a),x1=xyz.getX(b),x2=xyz.getX(c),z0=xyz.getZ(a),z1=xyz.getZ(b),z2=xyz.getZ(c)
  for(let m=Math.max(-18,cell(Math.min(x0,x1,x2)));m<=Math.min(18,cell(Math.max(x0,x1,x2)));m++)
   for(let n=Math.max(-16,cell(Math.min(z0,z1,z2)));n<=Math.min(16,cell(Math.max(z0,z1,z2)));n++){
    const key=m*256+n,items=buckets.get(key)
    if(items)items.push(i)
    else buckets.set(key,[i])
   }
 }
 function ground(x:number,z:number){
  for(const i of buckets.get(cell(x)*256+cell(z))??[]){
   const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
   const x0=xyz.getX(a),z0=xyz.getZ(a),u=xyz.getX(b)-x0,v=xyz.getZ(b)-z0,m=xyz.getX(c)-x0,n=xyz.getZ(c)-z0
   const det=u*n-m*v
   if(Math.abs(det)<1e-8)continue
   const j=((x-x0)*n-(z-z0)*m)/det,k=((z-z0)*u-(x-x0)*v)/det
   if(j>=0&&k>=0&&j+k<=1)return xyz.getY(a)*(1-j-k)+xyz.getY(b)*j+xyz.getY(c)*k
  }
  return slab(x,z)
 }
 const rand=gardenRandom(33061),p:number[]=[],colors:number[]=[],tri:number[]=[]
 const colour=new T.Color()
 function cap(x:number,z:number,r:number,limpet:boolean){
  const h=ground(x,z),turn=rand()*tau
  const stretch=limpet?.72+.19*rand():.83+.32*rand()
  const height=limpet?.42+rand()*.27:.44+rand()*.59
  const n=limpet?(compact?30:60):(compact?12:24)
  const spec=limpet?[[1.2,-.09],[1,.05],[.94,.11],[.58,.61],[.31,.87],[.103,1],[0,1.02]]:[[1.24,-.06],[.94,.11],[.68,.81],[.52,.98],[.392,.945],[.27,.49],[0,.43]]
  const value=.47+.49*rand(),ribs=limpet?10+Math.floor(rand()*6):6
  const lipNoise=Array.from({length:n},()=>rand())
  for(let k=0;k<spec.length;k++){
   const [w,rise]=spec[k]
   for(let j=0;j<n;j++){
    const angle=tau*j/n
    const bands=.5+.5*sin(angle*ribs+.49*sin(5*angle)+.21*rise+.53*lipNoise[j])
    const rib=(limpet?.89+.12*bands:.83+.23*bands)*(.95+.1*lipNoise[j])
    const dx=r*(w*rib*cos(angle)+rise*.14),dz=r*w*stretch*rib*sin(angle)
    const top=limpet?1:.82+.21*bands
    const xx=x+dx*cos(turn)-dz*sin(turn),zz=z+dz*cos(turn)+dx*sin(turn)
    const floor=k<4?ground(xx,zz):h
    p.push(xx,T.MathUtils.lerp(floor,h,smooth(rise,.01,.92))+r*(rise*height*top-.03),zz)
    if(k===0)colour.setHex(0x322b1f)
    else if(limpet)colour.setHex(0x564329).lerp(new T.Color(0xc9b990),.37*bands+.28*rise+.35*lipNoise[j])
    else colour.setHex(k>4?0x231e19:k===4?0x968269:0xc7c1a1).multiplyScalar(.59+.46*bands)
    colour.multiplyScalar(value*(.29+.71*smooth(rise,.05,.88))*(.66+.62*lipNoise[j]))
    colors.push(colour.r,colour.g,colour.b)
    const a=p.length/3-1,b=j===n-1?a-n+1:a+1
    if(k)tri.push(a-n,a,b-n,b-n,a,b)
   }
  }
 }
 for(const [x,z,r] of [[-55,-32,7.6],[-60,-9,4.1],[32,46,4.4],[57,-36,5.4],[-19,53,6.2],[84,18,3.1],[27,-48,6.4]])cap(x,z,r,true)
 for(const [x,z] of [[-69,7],[-49,34],[-26,-39],[44,-37],[65,29],[54,48],[75,-18],[-91,-23],[-12,62],[8,-59]]){
  const count=compact?6:15
  for(let k=0;k<count;k++){
   const a=rand()*tau,t=Math.sqrt(rand())*11
   cap(x+t*cos(a),z+t*sin(a),.95+rand()*2.06,false)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.setIndex(tri);g.computeVertexNormals()
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.71,envMapIntensity:.51,side:T.DoubleSide})
 mat.onBeforeCompile=s=>{
  s.uniforms.molluscGrain={value:grain}
  s.vertexShader='varying vec3 footRock;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfootRock=position;')
  s.fragmentShader='uniform sampler2D molluscGrain;varying vec3 footRock;\n'+s.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>
    vec4 dust=texture2D(molluscGrain,footRock.xz*.058+footRock.y*.037);
    vec4 fleck=texture2D(molluscGrain,footRock.xz*.148+footRock.y*.08);
    diffuseColor.rgb*=.43+.69*dust.b+.18*dust.r+.47*fleck.a;
    diffuseColor.rgb*=mix(vec3(1.),vec3(.21,.14,.069),smoothstep(.57,.76,fleck.g*.6+dust.g*.4));`)
 }
 const result=new T.Mesh(g,mat)
 result.name='Tel / rock pools, limpets and barnacles'
 return result
}
