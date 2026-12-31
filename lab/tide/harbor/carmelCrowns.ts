import * as T from 'three'
import {coveredSamples} from './distantCentroid'
import {gardenRandom} from './gardenSprigs'

type Species='Carob'|'Pine'|'Cypress'

/** Meshopt may reorder vertices. Read connected islands, retaining the
 * original branch network and finding each canopy by its closed lobe.
 * The Blender study uses 20 triangular faces for each of these ellipsoids
 * and separate much smaller islands for its silhouette tabs. */
function clusters(source:T.BufferGeometry){
 const positions=source.getAttribute('position'),colors=source.getAttribute('color')
 const index=source.getIndex()!
 const parents=Int32Array.from({length:positions.count},(_,i)=>i)
 const root=(j:number):number=>parents[j]===j?j:parents[j]=root(parents[j])
 for(let i=0;i<index.count;i+=3){
  const a=root(index.getX(i))
  parents[root(index.getX(i+1))]=a
  parents[root(index.getX(i+2))]=a
 }
 const groups=new Map<number,number[]>()
 for(let j=0;j<positions.count;j++){
  const key=root(j)
  if(!groups.has(key))groups.set(key,[])
  groups.get(key)!.push(j)
 }
 const lobes:{center:T.Vector3,r:number,h:number}[]=[]
 const box=new T.Box3(),p=new T.Vector3(),span=new T.Vector3()
 for(const ids of groups.values()){
  if(ids.length<10||colors.getX(ids[0])>colors.getY(ids[0]))continue
  box.makeEmpty()
  for(const i of ids)box.expandByPoint(p.fromBufferAttribute(positions,i))
  box.getSize(span)
  lobes.push({center:box.getCenter(new T.Vector3()),r:(span.x+span.z)*.25,h:span.y*.5})
 }
 // Stable construction order in both Vite and the meshopt release.
 lobes.sort((a,b)=>a.center.y-b.center.y||a.center.x-b.center.x)
 return lobes
}

// Retain the surveyed tree height and habit, replacing only the solid
// faceted crowns. Each spray is bent around a branch in three dimensions.
// An inclined cap keeps the crown closed when seen from Carmel above.
export function canopyGeometry(source:T.BufferGeometry,kind:Species,compact:boolean){
 const lobes=clusters(source)
 const g=new T.BufferGeometry(),p:number[]=[],color:number[]=[],normal:number[]=[],uv:number[]=[],faces:number[]=[],edge:number[]=[]
 const pine=kind==='Pine',slender=kind==='Cypress'
 const random=gardenRandom(pine?3215:slender?9432:17251)
 const pos=source.getAttribute('position'),rgb=source.getAttribute('color'),norm=source.getAttribute('normal')
 const index=source.getIndex()!,map=new Map<number,number>()
 const side=new T.Vector3(),out=new T.Vector3(),v=new T.Vector3(),n=new T.Vector3()
 for(let k=0;k<index.count;k++){
  const i=index.getX(k)
  if(rgb.getX(i)<=rgb.getY(i))continue
  if(!map.has(i)){
   map.set(i,p.length/3)
   p.push(pos.getX(i),pos.getY(i),pos.getZ(i))
   normal.push(norm.getX(i),norm.getY(i),norm.getZ(i))
   color.push(rgb.getX(i),rgb.getY(i),rgb.getZ(i))
   uv.push(0,0);edge.push(0,-1)
  }
  faces.push(map.get(i)!)
 }
 // The original closed lobes hide the tips of alternate forks. Join
 // those tips to the nearest existing twig now that the canopy has gaps.
 if(!slender){
  const start=new T.Vector3(),direction=new T.Vector3(),basis=new T.Vector3(),up=new T.Vector3(0,1,0)
  for(const {center,r} of lobes){
   let minimum=Infinity
   for(const i of map.keys()){
    v.fromBufferAttribute(pos,i)
    const distance=center.distanceToSquared(v)
    if(distance<minimum){minimum=distance;start.copy(v)}
   }
   if(minimum<r*r*.22)continue
   const origin=p.length/3
   direction.copy(center).sub(start).normalize()
   basis.crossVectors(direction,up).normalize()
   const end=start.clone().lerp(center,.89)
   for(let i=0;i<3;i++){
    n.copy(basis).applyAxisAngle(direction,2*Math.PI*i/3)
    for(const tip of [false,true]){
     v.copy(tip?end:start).addScaledVector(n,tip?.0031:.0077)
     p.push(v.x,v.y,v.z);normal.push(n.x,n.y,n.z)
     color.push(.077,.057,.036);uv.push(0,0);edge.push(0,-1)
    }
    const j=origin+2*i,k=origin+2*((i+1)%3)
    faces.push(j,k,j+1,j+1,k,k+1)
   }
  }
 }
 const turns=compact?3:4
 for(const {center,r,h} of lobes){
  const spin=random()*Math.PI*2
  const hue=.77+.34*random(),vertical=Math.min(1,Math.max(0,center.y-.2))
  for(let j=0;j<=turns;j++){
   const cap=j===turns,angle=spin+Math.PI*2*j/turns+.39*random()
   side.set(Math.cos(angle),0,Math.sin(angle));out.set(-side.z,0,side.x)
   const sparse=!slender&&!cap&&(j%2===0||(!pine&&j===3))
   const tile=slender?(j%2?0:3):pine?j%2?1:2:random()<.68?2:3
   const mid=[.55,.405,.515,.41][tile],width=[.61,.79,.88,.75][tile]
   const reach=r*(cap?1.10:.99+.27*random())*(sparse?1.21:1)
   const deep=h*(.87+.26*random())*(sparse?1.13:slender?1.11:1)
   const lift=h*(random()-.43)*.37
   const flip=random()<.5?-1:1
   const tone=hue*(.64+.52*vertical)*(.85+random()*.28)
   for(let col=0;col<=2;col++)for(let row=0;row<=1;row++){
    const u=col-1,t=row*2-1
    const drop=1.-Math.abs(u)
    v.copy(center).addScaledVector(side,u*reach)
    if(cap){
     v.addScaledVector(out,t*r*1.07)
     v.y+=h*(.13+.39*drop+.36*t)
    }else{
     v.addScaledVector(out,r*(.16+.41*drop+.27*t))
     v.y+=t*deep*(.81+.19*drop)+lift+.09*h*u*flip
    }
    n.copy(v).sub(center)
    n.x/=r;n.y/=h;n.z/=r
    n.y+=.60;n.x+=1.43*center.x;n.z+=1.43*center.z;n.normalize()
    const light=tone*(cap?.85:row?1.09:.46)*(sparse?1.21:slender?.72:1.)
    const k=p.length/3
    p.push(v.x,v.y,v.z);normal.push(n.x,n.y,n.z)
    color.push(light*(pine?.59:.68),light*(pine?.73:.81),light*(pine?.67:.76))
    // Only use the leafy part of the atlas, not a second visible trunk.
    if(sparse)uv.push(-(.245+.50*(tile%2)+u*.235*flip),.683+.315*row)
    else uv.push((tile+mid+u*.5*width*flip)*.25,.828+.168*row)
    edge.push(u,row)
    if(row&&col)faces.push(k-3,k-1,k-2,k-2,k-1,k)
   }
  }
 }
 g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
 g.setAttribute('color',new T.Float32BufferAttribute(color,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setAttribute('sprayCoord',new T.Float32BufferAttribute(edge,2))
 g.setIndex(faces)
 g.userData.lobes=lobes.length
 return g
}

export function treeFinish(bark:T.Texture,leafAtlas:T.Texture,twigs:T.Texture,wind:{value:number}){
 const mat=new T.MeshStandardMaterial({name:'distant · mixed groves',side:T.DoubleSide,alphaToCoverage:true,alphaTest:.32,vertexColors:true,roughness:.96,envMapIntensity:.33})
 mat.userData.grainSheet=bark
 mat.userData.sprayAtlas=leafAtlas
 mat.userData.twigs=twigs
 mat.onBeforeCompile=s=>{
  coveredSamples(s)
  s.uniforms.grainSheet={value:bark}
  s.uniforms.sprayAtlas={value:leafAtlas}
  s.uniforms.twigs={value:twigs}
  s.uniforms.groveTime=wind
  const vary='centroid varying vec4 spray;centroid varying vec3 wood;\n'
  s.vertexShader=vary+'attribute vec2 sprayCoord;uniform float groveTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   spray=vec4(uv,sprayCoord);
   vec3 foot=instanceMatrix[3].xyz;
   float variant=fract(dot(foot.xz,vec2(.87,-.93)));
   float lean=position.y*position.y;
   transformed.x+=lean*(variant-.51)*.19;
   transformed.z+=lean*(.42-fract(foot.z*.931))*.14;
   float pulse=.006*sin(groveTime*1.7+foot.x*.17+foot.z*.09);
   transformed.z+=pulse*lean;
   transformed.x+=.007*lean*max(0.,sprayCoord.y)*sin(2.46*groveTime+33.*variant+position.z*6.);
   wood=(instanceMatrix*vec4(transformed,1.)).xyz;`)
  s.fragmentShader=vary+'uniform highp sampler2DArray grainSheet;uniform sampler2D sprayAtlas,twigs;\n'+s.fragmentShader.replace('#include <map_fragment>',`
   // The two existing atlases have independent transparent boundaries.
   // Sparse outer twigs break the contour of the denser inner foliage.
   vec4 leaves=mix(texture2D(sprayAtlas,spray.xy,-.45),texture2D(twigs,abs(spray.xy),-.58),step(spray.x,0.));
   vec2 drift=vec2(wood.x+.51*wood.z,wood.y-.36*wood.z);
   vec3 grain=texture(grainSheet,vec3(drift*vec2(.42,.27),1.),-.63).rgb;
   float leaf=step(-.45,spray.w);
   // Do not expose paper-thin edges of a bent spray when the eye
   // passes beside it. The other sides of the same crown remain solid.
   vec3 plane=cross(dFdx(vViewPosition),dFdy(vViewPosition));
   float cosine=abs(dot(plane,vViewPosition))*inversesqrt(max(1.e-14,dot(plane,plane)*dot(vViewPosition,vViewPosition)));
   float incidence=smoothstep(.025,.29,cosine);
   float density=clamp(.61+2.32*grain.g,.57,1.17)+.19*step(spray.x,0.);
   vec2 shape=vec2(spray.z,(spray.w-.54)*1.88);
   float fringe=length(shape)+.43*(grain.r-.15);
   float feather=smoothstep(.01,.26,spray.w)*(1.-smoothstep(.72,1.07,fringe));
   diffuseColor.a*=mix(1.,leaves.a*feather*density*incidence,leaf);`)
   .replace('#include <color_fragment>',`#include <color_fragment>
    vec3 fresh=leaves.rgb/max(leaves.a,.55);
    float brindle=clamp(.61+2.71*grain.g,.53,1.41);
    vec3 foliage=(fresh*vec3(.93,.99,.91)+vec3(.012,.018,.011))*brindle;
    diffuseColor.rgb*=mix(vec3(.87*brindle),foliage,leaf);`)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    // Lighting follows the softly rounded lobe, not the normal of a card.
    vec3 canopy=normalize(vNormal);
    normal=normalize(mix(normal,canopy,leaf));`)
   .replace('#include <opaque_fragment>',`
    outgoingLight+=diffuseColor.rgb*leaf*(.14+.16*spray.w);
    #include <opaque_fragment>`)
 }
 return mat
}
