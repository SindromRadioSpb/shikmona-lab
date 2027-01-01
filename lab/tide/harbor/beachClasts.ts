import * as T from 'three'
import type {Terrain} from './landscapeHabitat'
import {gardenRandom} from './gardenSprigs'
import shoreline from './landscapeShoreline.json'

/** Fractured high points on the shell bank of photograph 162. The crest
 * uses the same offsets as beachSurface.ts. Each 6 m tile has a bounded
 * near-field draw. A worn flank remains darker than the sunlit edge. */
function clastShape(detail:boolean){
 const sides=detail?7:5
 const g=new T.BufferGeometry()
 const pos:number[]=[],colour:number[]=[],index:number[]=[]
 const point=(x:number,y:number,z:number,lum:number)=>{
  pos.push(x,y,z);colour.push(lum,lum,lum)
 }
 for(let i=0;i<sides;i++){
  const a=i*2*Math.PI/sides
  const radius=1+.11*Math.sin(i*3.9)
  point(radius*Math.cos(a),-.39,radius*Math.sin(a),.19)
 }
 for(let i=0;i<sides;i++){
  const a=i*2*Math.PI/sides+1.7/sides
  const radius=.71+.12*Math.sin(i*8.5)
  point(radius*Math.cos(a),.46+.27*Math.cos(a),radius*Math.sin(a),.69+.13*Math.cos(i*4.9))
  const next=(i+1)%sides
  index.push(i,i+sides,next,next,i+sides,next+sides,i+sides,2*sides,next+sides)
 }
 point(.29,.88,-.15,1.16)
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colour,3))
 g.setIndex(index);g.computeVertexNormals()
 return g
}

// Irregular valves caught between the larger stones. Alternate radial
// ridges run from a narrow hinge to the broad weathered edge.
function valve(){
 const geom=new T.BufferGeometry(),p:number[]=[],tint:number[]=[],tri:number[]=[]
 for(let ring=0;ring<=2;ring++)for(let j=0;j<=10;j++){
  const a=(j-5)*.205,raised=j%2===0
  const r=[.19,1.19,1.96][ring]*(1-.28*a*a+(raised?.018:-.018))
  const arch=[.27,.88,-.09][ring]*(1.-.89*a*a)
  const b=[.68,1.08,.67][ring]*(raised?1:.71)
  p.push(-.93+Math.cos(a)*r,arch+(raised?.065:-.07),Math.sin(a)*r*.80)
  tint.push(b,b*(ring===0?.74:.96),b*(ring===0?.53:.88))
  if(j>0&&ring>0){
   const k=ring*11+j
   tri.push(k-12,k-11,k-1,k-1,k-11,k)
  }
 }
 geom.setAttribute('position',new T.Float32BufferAttribute(p,3))
 geom.setAttribute('color',new T.Float32BufferAttribute(tint,3))
 geom.setIndex(tri);geom.computeVertexNormals()
 return geom
}

// The terrain already uses all 16 fragment samplers. RG receives the
// apron imprint at shader compilation; BA holds two successive 40 m
// stretches of shingle. No extra texture unit or shadow draw.
export function shingleContact(apron:T.DataTexture){
 const {width:w,height:h}=apron.image
 const map=new T.DataTexture(new Uint8Array(w*h*4),w,h,T.RGBAFormat)
 map.magFilter=map.minFilter=T.LinearFilter
 map.needsUpdate=true
 return map
}

export function seatGrain(map:T.DataTexture,x:number,z:number,r:number){
 const {width:w,height:h}=map.image,pixels=map.image.data as Uint8Array
 const scale=h/32,u=(x-16)*scale-.5,v=(z+112)*w/40-.5
 const radius=Math.max(1.1,r*scale*1.92),strength=Math.min(1,1.6*r*scale)
 const right=Math.min(h-1,Math.floor(u+radius)),bottom=Math.min(2*w-1,Math.floor(v+radius))
 for(let j=Math.max(0,Math.ceil(v-radius));j<=bottom;j++){
  const dy=(j-v)/radius
  for(let i=Math.max(0,Math.ceil(u-radius));i<=right;i++){
   const dx=(i-u)/radius,weight=1-dx*dx-dy*dy,k=4*(i*w+j%w)+(j<w?2:3)
   if(weight>0)pixels[k]=Math.max(pixels[k],Math.round(255*weight*strength))
  }
 }
}

// These three batches use the same existing rock scan. Project from all
// sides, since even a small pebble can present a vertical fracture to the
// observation lens. Derive the pore normal in view space from the same
// pigment sample without another normal-map fetch.
export function stoneGrain(shader:Parameters<T.Material['onBeforeCompile']>[0]){
 shader.fragmentShader='varying vec3 grainPoint;\n'+shader.fragmentShader
  .replace('#include <map_fragment>',`
   vec3 weight=abs(normalize(vNormal*mat3(viewMatrix)+1e-5));
   weight*=weight;
   vec3 p=grainPoint*5.76;
   vec3 rock=weight.x*texture2D(map,p.zy).rgb+weight.y*texture2D(map,p.xz).rgb+
      weight.z*texture2D(map,p.xy).rgb;
   vec2 cut=grainPoint.xz*vec2(18.7,-18.7)+grainPoint.y*vec2(10.8,13.3);
   vec3 pores=texture2D(map,cut).rgb;
   float stoneLuma=dot(rock,vec3(.29,.57,.14));
   float value=clamp(.98+4.18*(stoneLuma-.163)+3.12*(pores.g-.146),.38,1.81);
   diffuseColor.rgb*=value*vec3(1.,.975,.913);
   float nearStone=1.-smoothstep(1.4,5.2,length(vViewPosition));
   float relief=.00146*stoneLuma+.00106*pores.g;
   vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
   vec2 slope=vec2(dFdx(relief),dFdy(relief));
  `)
  .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   vec3 U=cross(dy,normal),V=cross(normal,dx);
   float det=dot(dx,U);
   vec3 bump=sign(det)*(U*slope.x+V*slope.y)/max(abs(det),1e-10);
   normal=normalize(normal-nearStone*clamp(bump,-.42,.42));
   // A degenerate facet has no normal. Without this it paints a black pixel.
   if(!(dot(normal,normal)>.5))normal=vec3(0.,0.,1.);`)
}

export function shellBank(height:Terrain,rock:T.Texture,contact:T.DataTexture,compact:boolean){
 const root=new T.Group()
 root.name='Broken shell and pebble strand'
 const cs=Math.cos(38*Math.PI/180),sn=Math.sin(38*Math.PI/180)
 const mobile=compact
 const stop=mobile?8:14
 const geom=clastShape(false),worn=mobile?geom:clastShape(true),ribs=valve()
 const mat=new T.MeshStandardMaterial({vertexColors:true,map:rock,roughness:.88})
 mat.name='Calcite pocket'
 mat.onBeforeCompile=s=>{
  s.uniforms.shellLimit={value:stop}
  s.vertexShader='uniform float shellLimit;varying vec3 grainPoint;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   float split=fract(instanceMatrix[3].x*10.53+instanceMatrix[3].z*14.67);
   float curl=smoothstep(.37,.94,split);
   float wash=1.-smoothstep(.13,.56,instanceMatrix[3].y+modelMatrix[3].y);
   curl*=1.-.89*wash;
   transformed.x+=.13*wash*position.z*position.z;
   // Mix chipped pebbles and concave flakes. Only the protruding cap
   // bends. The underside continues into the actual sloped gravel.
   transformed.y-=curl*max(0.,1.-length(position.xz)*1.48)*1.42;
   transformed.z+=curl*.24*position.x*position.x;
   grainPoint=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
   vec3 anchor=(modelMatrix*instanceMatrix[3]).xyz;
   float dist=length(anchor-cameraPosition);
   transformed*=1.-smoothstep(.51*shellLimit,shellLimit,dist);`)
  stoneGrain(s)
  s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=mix(.31+.13*value,roughnessFactor,smoothstep(.11,.44,grainPoint.y));`)
 }
 const shell=mat.clone()
 shell.name='Weathered shell valves';shell.side=T.DoubleSide
 shell.onBeforeCompile=(s,renderer)=>{
  mat.onBeforeCompile.call(mat,s,renderer)
  s.vertexShader=s.vertexShader.replace('float curl=smoothstep(.37,.94,split);','float curl=.0;')
 }
 const pos=new T.Vector3(),size=new T.Vector3(),spin=new T.Quaternion(),matrix=new T.Matrix4(),angle=new T.Euler()
 const rgb=new T.Color(),rgbNeutral=new T.Color(0x928675)
 const colours=[0x6b655a,0x857b6c,0x9a9080,0xa08d72,0xb8a88c,0xb5ac9a,0xcfc0a4,0xd2bd9c,0xdcd1bb,0xe8dfcd,0xf2ebdd]
 const beachStone=[0x5e584c,0x736255,0x7d796d,0x957d64,0xb5a284,0xc8c0ac,0xd6c5aa,0xe6dcc6]
 let state=168435
 const rand=()=>((state=Math.imul(1664525,state)+1013904223|0)>>>0)/4294967296
 const edge=(z:number)=>{
  const u=(z+132)*2,i=Math.floor(u)
  return T.MathUtils.lerp(shoreline[i],shoreline[i+1],u-i)
 }
 for(let start=-112;start< -34;start+=6){
  const origin=new T.Vector3()
  const z0=start+3,x0=edge(z0)-5
  origin.set(9+x0*cs-z0*sn,1,6+x0*sn+z0*cs)
  const rows:number[]=[],tints:number[]=[],valves:number[]=[],pales:number[]=[]
  for(let j=0;j<7100;j++){
   const z=start+6*rand(),t=z+60
   const peak=5.14+.58*Math.sin(t*.22-.5)+.21*Math.sin(t*.66+1.)
   const spread=1.86+.28*Math.sin(t*.44+.31)+.19*Math.sin(t*.15+2.)
   const u=(rand()-.5)*2.46
   const d=peak+spread*u,x=edge(z)-d
   const drifts=.5+.5*Math.sin(.89*t+d*4.13+1.31*Math.sin(.85*t-1.4*d)+.55*Math.cos(d*11.+z*4.13))
   const pockets=.5+.5*Math.sin(z*2.15+d*3.64+drifts*3.7)
   const fill=(.42+.53*drifts+.22*pockets)*(1.-T.MathUtils.smoothstep(Math.abs(u),.55,1.26))
   const run=T.MathUtils.smoothstep(-z,29,43)*(1-T.MathUtils.smoothstep(-z,97,112))
   if(rand()>fill*run*(.16+.62*pockets*drifts)||mobile&&j%3===2)continue
   const X=9+cs*x-sn*z,Z=6+sn*x+cs*z
   const r=.009+.050*rand()**3.1
   const rise=r*(.32+.53*rand())
   pos.set(X,height(X,Z)+rise*(.02+.20*drifts),Z).sub(origin)
   spin.setFromEuler(angle.set((rand()-.5)*1.18,6.28*rand(),(rand()-.5)*1.21,'YXZ'))
   size.set(r,rise,r*(.43+.58*rand()))
   matrix.compose(pos,spin,size)
   seatGrain(contact,x,z,r)
   const isShell=j%11===3
   if(isShell){
    size.set(1.17*r,.54*r,r)
    matrix.compose(pos,spin,size)
    valves.push(...matrix.elements)
   }else rows.push(...matrix.elements)
   const bleached=rand()+.28*(pockets-.5)+.12*u+.045
   const index=Math.min(colours.length-1,Math.max(0,Math.floor(colours.length*bleached)))
   rgb.setHex(colours[index]).multiplyScalar(.80+.42*rand())
   if(isShell){
    rgb.lerp(new T.Color(0xffedc9),.64)
    pales.push(rgb.r,rgb.g,rgb.b)
   }else tints.push(rgb.r,rgb.g,rgb.b)
  }
  // Flattened pebbles and shell fragments stranded in broken fans below
  // the dry crest. Use its existing LOD and instance buffers. Sampling
  // the whole fan before mobile thinning keeps matching stones in place.
  const wash=gardenRandom(56377+start)
  for(let i=0;i<46;i++){
   const center=start+6*wash(),drift=wash()<.65?1.45+.53*Math.sin(center*.89)+.55*wash():.25+2.68*wash()
   const extent=.37+1.49*wash(),width=.12+.41*wash(),bend=.55*(wash()-.5)
   const n=8+Math.floor(32*wash()),tone=.21*(wash()-.5)
   for(let j=0;j<n;j++){
    const along=(wash()-.5)*extent,z=center+along
    const d=drift+bend*along+(wash()+wash()-1)*width,x=edge(z)-d
    const r=.011+.041*wash()**1.95,yaw=6.28*wash(),rise=.22+.36*wash(),aspect=.47+.41*wash()
    const light=wash()+tone,angleJitter=wash()-.5
    if(mobile&&j%2===1)continue
    const X=9+cs*x-sn*z,Z=6+sn*x+cs*z,y=height(X,Z)
    if(y<-.04||y>.66)continue
    seatGrain(contact,x,z,r)
    const pitch=Math.atan2(height(X+r*Math.cos(yaw),Z-r*Math.sin(yaw))-y,r)
    pos.set(X,y+.0008,Z).sub(origin)
    spin.setFromEuler(angle.set(.63*angleJitter,yaw,pitch,'YXZ'))
    size.set(r,r*rise,r*aspect)
    rows.push(...matrix.compose(pos,spin,size).elements)
    const color=beachStone[T.MathUtils.clamp(Math.floor(light*beachStone.length),0,beachStone.length-1)]
    rgb.setHex(color).lerp(rgbNeutral,.13).multiplyScalar(.45+.40*T.MathUtils.smoothstep(y,.07,.46))
    tints.push(rgb.r,rgb.g,rgb.b)
   }
  }
  if(!rows.length)continue
  const bed=new T.InstancedMesh(start>=-64&&start<=-52?worn:geom,mat,rows.length/16)
  bed.name='Mixed shell crown'
  bed.instanceMatrix.array.set(rows)
  bed.instanceColor=new T.InstancedBufferAttribute(new Float32Array(tints),3)
  bed.computeBoundingSphere()
  const lod=new T.LOD()
  lod.position.copy(origin)
  const level=new T.Group()
  level.add(bed)
  if(valves.length){
   const detail=new T.InstancedMesh(ribs,shell,valves.length/16)
   detail.name='Weathered shell valves'
   detail.instanceMatrix.array.set(valves)
   detail.instanceColor=new T.InstancedBufferAttribute(new Float32Array(pales),3)
   level.add(detail)
  }
  lod.addLevel(level,0)
  lod.addLevel(new T.Group(),stop+bed.boundingSphere!.radius+bed.boundingSphere!.center.length())
  root.add(lod)
 }
 return root
}
