import * as T from 'three'
import {telPath,pavingStart,pavingEnd} from './telPath'
import slabUrl from './tel-brushed_concrete_2.webp'
import normalUrl from './tel-brushed-normal.webp'
import teakUrl from './tel-weathered_brown_planks.webp'

export async function walkMaterials(){
 const loader=new T.TextureLoader()
 const [slab,normal,wood]=await Promise.all([slabUrl,normalUrl,teakUrl].map(url=>loader.loadAsync(url)))
 for(const tex of [slab,normal,wood]){
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.anisotropy=8
 }
 slab.colorSpace=wood.colorSpace=T.SRGBColorSpace
 return {slab,normal,wood}
}
export type WalkMaterials=Awaited<ReturnType<typeof walkMaterials>>
export type Wetness={value:number}

/** Width follows the lookout in the October 2026 photos. Keep the
 * grooves in metres instead of stretching the scan across the flare. */
export function concreteWalk({slab,normal}:WalkMaterials,rain:Wetness){
 const geometry=new T.BufferGeometry()
 const pos:number[]=[],uv:number[]=[],index:number[]=[],border:number[]=[]
 const steps=Math.ceil((pavingEnd-pavingStart)*3)
 const offsets=[-1,-1,-.5,0,.5,1,1]
 for(let i=0;i<=steps;i++){
  const d=T.MathUtils.lerp(pavingStart,pavingEnd,i/steps)
  const width=telPath.width(d)
  for(let j=0;j<offsets.length;j++){
   const wall=j===0||j===offsets.length-1
   const side=offsets[j]*(width+(wall?.018:0))
   const p=telPath.sample(d,side)
   const n=pos.length/3
   pos.push(p.x,p.y-(wall?.175:0),p.z)
   uv.push(side/2.47,d/2.47)
   border.push(Math.max(0,width-Math.abs(side)),wall?1:0)
   if(i&&j){
    const m=n-offsets.length
    index.push(m-1,m,n-1,n-1,m,n)
   }
  }
 }
 for(const [base,sign] of [[0,-1],[steps*offsets.length,1]]){
  for(let j=1;j<5;j++){
   const a=base+j,b=a+1
   const root=pos.length/3
   for(const k of [a,b]){
    pos.push(pos[k*3],pos[k*3+1]-.17,pos[k*3+2])
    uv.push(uv[2*k],uv[2*k+1]);border.push(0,1)
   }
   if(sign===1)index.push(a,b,root,root,b,root+1)
   else index.push(b,a,root,root,root+1,b)
  }
 }
 geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geometry.setAttribute('edge',new T.Float32BufferAttribute(border,2))
 geometry.setIndex(index);geometry.computeVertexNormals()
 const mat=new T.MeshStandardMaterial({map:slab,normalMap:normal,normalScale:new T.Vector2(.34,.34),
  roughness:.86,side:T.DoubleSide,envMapIntensity:.61})
 mat.onBeforeCompile=s=>{
  s.uniforms.pathRain=rain
  s.vertexShader='attribute vec2 edge;varying vec2 pathEdge;\n'+s.vertexShader
   .replace('#include <begin_vertex>','#include <begin_vertex>\npathEdge=edge;')
  s.fragmentShader='uniform float pathRain;varying vec2 pathEdge;\n'+s.fragmentShader
   .replace('#include <map_fragment>',`
    vec2 slabP=2.47*vMapUv;
    vec3 aggregate=texture2D(map,vMapUv).rgb;
    vec3 grit=texture2D(map,mat2(.8,-.6,.6,.8)*vMapUv*4.28).rgb;
    float weather=texture2D(map,vMapUv.yx*.25).r;
    float perimeter=pathEdge.x;
    float edgeWear=1.-smoothstep(.10,.58,perimeter+.24*grit.g);
    float margin=1.-smoothstep(.084,.098,perimeter);
    float groove=slabP.y*92.+1.8*aggregate.g;
    float brushing=(1.-smoothstep(.1,.64,fwidth(groove)))*sin(groove*6.283);
    float joint=abs(fract(slabP.y/4.12+.5)-.5)*4.12;
    float crack=(1.-smoothstep(.002,.012+fwidth(slabP.y),joint))*(1.-smoothstep(.01,.09,fwidth(slabP.y)));
    float seam=1.-smoothstep(0.,.013+fwidth(perimeter),abs(perimeter-.09));
    float dirt=clamp(edgeWear*(.4+2.1*weather)+max(0.,.14-grit.g),0.,1.);
    float wet=pathRain*smoothstep(.07,.27,.29-weather+.35*(.18-aggregate.r));
    float tracks=1.-smoothstep(.01,.26,abs(abs(slabP.x)-.81)+.21*(grit.g-.11));
    float brush=1.-smoothstep(.015,.089,abs(fract(slabP.y*1.5)-.5));
    float apron=1.-smoothstep(.0,4.,min(slabP.y-2.,115.3-slabP.y)+grit.g*2.);
    float stain=texture2D(map,vec2(slabP.x*.76,slabP.y*.079)).r;
    float occlusion=exp(-3.5*abs(abs(slabP.x)-2.56))*(1.-smoothstep(1.41,3.14,abs(slabP.y-69.)));
    vec3 mortar=vec3(.312,.276,.237)*(.49+1.36*aggregate.r+.49*grit.g+.88*weather);
    mortar*=1.-.14*tracks*(.16+1.47*stain)-.035*brush-.27*occlusion-.22*apron;
    mortar=mix(mortar,vec3(.142,.103,.067),min(.64,.27*dirt+.44*apron)*(.35+2.14*grit.g));
    mortar*=1.+.066*brushing*(1.-margin)+.15*margin-.38*crack-.25*seam;
    mortar*=1.-.21*dirt-.27*wet-.4*pathEdge.y;
    diffuseColor.rgb*=mortar;`)
   .replace('#include <roughnessmap_fragment>',`float roughnessFactor=mix(.82,.34,wet); `)
 }
 const mesh=new T.Mesh(geometry,mat)
 mesh.name='Tel / brushed limestone-coloured pavement'
 mesh.receiveShadow=true
 return mesh
}
