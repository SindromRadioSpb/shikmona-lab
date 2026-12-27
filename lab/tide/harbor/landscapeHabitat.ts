import * as T from 'three'
import data from './geography.json'
import {SimplexNoise} from 'three/addons/math/SimplexNoise.js'

const fade=T.MathUtils.smoothstep
let state=23863
const noise=new SimplexNoise({random:()=>((state=Math.imul(1664525,state)+1013904223|0)>>>0)/4294967296})

// Reserve the mapped paths in metre coordinates, independently of whether
// a particular strip of paving is represented by the aerial survey or a mesh.
function verges(){
 const raster=new Uint8Array(512*512)
 for(const row of data.roads){
  const width=row[0] as number,pts=row[1] as number[][],r=width*.5+3.7
  for(let i=1;i<pts.length;i++){
   const [x,z]=pts[i-1],[x1,z1]=pts[i],dx=x1-x,dz=z1-z
   const length=dx*dx+dz*dz
   if(!length)continue
   const minX=Math.max(-256,Math.floor(Math.min(x,x1)-r)),maxX=Math.min(255,Math.max(x,x1)+r)
   const minZ=Math.max(-256,Math.floor(Math.min(z,z1)-r)),maxZ=Math.min(255,Math.max(z,z1)+r)
   for(let j=minZ;j<=maxZ;j++)for(let k=minX;k<=maxX;k++){
    const f=T.MathUtils.clamp(((k-x)*dx+(j-z)*dz)/length,0,1)
    const d=Math.hypot(k-x-dx*f,j-z-dz*f)-width*.5
    const index=(j+256)*512+k+256
    raster[index]=Math.max(raster[index],Math.round((1-fade(d,-.35,2.7))*255))
   }
  }
 }
 return raster
}
const paths=verges()
function road(x:number,z:number){
 const i=Math.floor(x),j=Math.floor(z)
 if(i< -256||i>=255||j< -256||j>=255)return 0
 const k=(j+256)*512+i+256,u=x-i,v=z-j
 return ((paths[k]*(1-u)+paths[k+1]*u)*(1-v)+(paths[k+512]*(1-u)+paths[k+513]*u)*v)/255
}
export type Margin={px:number,pz:number,setback:number}
export type Terrain=(x:number,z:number)=>number
type Measure=(x:number,z:number)=>Margin

// Panorama 153: the flat shingle crescent gives way to a low dune, with an
// open view from the service wall. Leave the mapped strand and court alone.
export function beachRelief({px,pz,setback:d}:Margin,x:number,z:number){
 if(pz> -32||pz< -215||px< -119||d<1.2)return 0
 const limit=fade(-pz,32,59)*(1-fade(-pz,161,215))*fade(px,-119,-79)
 const dune=fade(d,10,40)*(.21+.73*fade(-pz,103,143))
 const crest=d-5.1-1.4*noise.noise(px*.062,pz*.065)
 const berm=.18*Math.exp(-crest*crest*.17)+.048*noise.noise(px*.18,pz*.28)
 return limit*(1-.68*road(x,z))*fade(d,1.2,4.3)*(berm+dune*(.42+.58*noise.noise(px*.038,pz*.046)))
}

// Ground colour and plant placement use the same metre-space habitat.
export function habitat(x:number,z:number,{px,pz,setback:d}:Margin){
 const margin=Math.max(fade(-pz,32,61)*fade(px,-139,-97),fade(-px,91,127),fade(pz,47,68))
 const coastal=1-fade(Math.abs(px)+.28*Math.abs(pz),180,285)
 const path=coastal*road(x,z)
 const crosswind=noise.noise(px*.030+pz*.016,pz*.057)
 const flecks=noise.noise(px*.149,pz*.22)
 const growth=fade(d+6*crosswind,12,34)*margin
 const brush=coastal*growth*(1-path)*fade(crosswind+.46*flecks,-.52,.24)
 const ridge=d-4.4-1.4*noise.noise(px*.062,pz*.065)
 const shell=(1-fade(Math.abs(ridge),.37,3.7))*(.72+.28*flecks)
 return {brush,path,shell,margin:margin*coastal}
}

function tussocks(random:()=>number){
 const p:number[]=[],rgb:number[]=[]
 for(let i=0;i<15;i++){
  const a=random()*6.28,c=Math.cos(a),s=Math.sin(a)
  const r=.31*random(),h=.31+random()*.75,w=.007+.014*random(),lean=r+.21+random()*.38
  const colour=.63+.42*random()
  // A bent blade carries a wider base and a fine wind-swept tip.
  const x=(lean+r)*.43*c+.043,z=(lean+r)*.43*s
  p.push(r*c-s*w,-.08,r*s+c*w,r*c+s*w,-.08,r*s-c*w,x-s*w*.67,.62*h,z+c*w*.67)
  p.push(x-s*w*.67,.62*h,z+c*w*.67,x+s*w*.67,.62*h,z-c*w*.67,lean*c+.23,h,lean*s)
  p.push(x-s*w*.67,.62*h,z+c*w*.67,r*c+s*w,-.08,r*s-c*w,x+s*w*.67,.62*h,z-c*w*.67)
  rgb.push(.19,.20,.13,.34,.39,.29,.64,.73,.64,.64,.73,.64,.56,.64,.55,colour,colour,colour,
   .64,.73,.64,.34,.39,.29,.56,.64,.55)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 return g
}

// Crossed clusters have fixed azimuth and volume. They retain parallax when
// moving through the swale without swinging towards the viewer or mirror.
function lowBush(){
 const p:number[]=[],uv:number[]=[],ix:number[]=[],rgb:number[]=[]
 for(let i=0;i<6;i++){
  const a=2.4*i,s=Math.sin(a),c=Math.cos(a),u=i%2*.5,v=i%2?.5:.322
  const r=i<3?.36:.15,h=i<3?.79:1.12
  for(const [dx,y] of [[-1,0],[1,0],[1,1],[-1,1]]){
   const width=i%2?.56:.82,offset=r+.18*y
   p.push(offset*c-dx*s*width,y*h-.13,offset*s+dx*c*width)
   uv.push(u+.25+dx*.247,.002+y*(v-.004))
   const sun=(.74+.24*c)*(.60+.56*y)
   rgb.push(sun,sun,sun)
  }
  const k=i*4
  ix.push(k,k+1,k+2,k,k+2,k+3)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(ix)
 return g
}
type Plant={matrix:T.Matrix4,color:T.Color}
export function coastalBelt(height:Terrain,measure:Measure,atlas:T.Texture){
 const group=new T.Group()
 group.name='Littoral scrub and dry grass'
 let seed=354716
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
 const brush:Plant[]=[],straw:Plant[]=[]
 const axis=new T.Vector3(0,1,0),position=new T.Vector3(),scale=new T.Vector3(),q=new T.Quaternion()
 const dots:number[]=[],shadeUV:number[]=[]
 function plant(x:number,z:number,h:number,isBrush:boolean){
  const y=height(x,z)
  if(y<.63)return
  position.set(x,y-.06*h,z)
  scale.set(h*(.72+.61*rand()),h,h*(.78+.42*rand()))
  q.setFromAxisAngle(axis,rand()*Math.PI*2)
  const matrix=new T.Matrix4().compose(position,q,scale)
  const tone=rand()
  const color=isBrush?new T.Color(1.53+tone*2.10,2.18+tone*1.52,1.54+tone*1.34):
    new T.Color(0x948957).lerp(new T.Color(0xdac491),tone)
  const list=isBrush?brush:straw
  list.push({matrix,color})
  if(isBrush&&h>.42){
   for(const [u,v] of [[-1,-1],[-1,1],[1,1],[-1,-1],[1,1],[1,-1]]){
    const xx=x+h*u,zz=z+h*.8*v
    dots.push(xx,height(xx,zz)+.045,zz);shadeUV.push(u,v)
   }
  }
 }
 for(let i=0;i<5900;i++){
  const px=-160+rand()*222,pz=-230+rand()*320
  const x=9+.78801075*px-.61566148*pz,z=6+.61566148*px+.78801075*pz
  const edge=measure(x,z)
  const {brush:density,path}=habitat(x,z,edge)
  if(density<rand()*.86||path>.16||edge.setback<10)continue
  const walking=px>=-166&&pz>=-101&&pz<=41
  const h=(walking?.30:.51)+rand()**1.5*(walking?.62:1.67)
  const radius=.47+h*.55
  plant(x,z,h,true)
  for(let j=0;j<3;j++){
   const xx=x+(rand()-.5)*radius*3,zz=z+(rand()-.5)*radius*3
   if(road(xx,zz)<.26)plant(xx,zz,h*(.22+.62*rand()),j===0)
  }
 }
 // Dry grasses approach the shingle in thin patches above the storm line.
 for(let i=0;i<1860;i++){
  const px=-68+rand()*114,pz=-143+rand()*100
  const x=9+.78801075*px-.61566148*pz,z=6+.61566148*px+.78801075*pz
  const edge=measure(x,z)
  if(edge.setback<9||road(x,z)>.24||noise.noise(px*.095,pz*.11)<.23)continue
  for(let j=0;j<5;j++)plant(x+rand()*1.6,z+rand()*1.6,.11+rand()*.36,false)
 }
 const leaf=new T.MeshBasicMaterial({map:atlas,side:T.DoubleSide,vertexColors:true,alphaTest:.28})
 leaf.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    diffuseColor.rgb+=vec3(.011,.016,.009)*vColor.rgb;`)
 }
 const blade=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})
 const bushes=new T.InstancedMesh(lowBush(),leaf,brush.length)
 brush.forEach((o,i)=>{bushes.setMatrixAt(i,o.matrix);bushes.setColorAt(i,o.color)})
 bushes.name='Wind-pruned bushes'
 group.add(bushes)
 // Grass blades are narrower than a pixel beyond the immediate swale.
 // Cull 32 m tiles and shrink each tuft before its tile leaves the near ring.
 const grass=tussocks(rand),tiles=new Map<number,Plant[]>()
 for(const plant of straw){
  const e=plant.matrix.elements
  const key=Math.floor(e[12]/32)*1000+Math.floor(e[14]/32)
  if(!tiles.has(key))tiles.set(key,[])
  tiles.get(key)!.push(plant)
 }
 blade.onBeforeCompile=s=>{
  s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   vec3 plantOrigin=(modelMatrix*instanceMatrix[3]).xyz;
   float distant=distance(plantOrigin,cameraPosition);
   transformed*=1.-smoothstep(22.,42.,distant);`)
 }
 for(const rows of tiles.values()){
  const centre=new T.Vector3().setFromMatrixPosition(rows[0].matrix)
  centre.x=Math.floor(centre.x/32)*32+16;centre.z=Math.floor(centre.z/32)*32+16
  const lod=new T.LOD(),tile=new T.InstancedMesh(grass,blade,rows.length)
  lod.position.copy(centre)
  rows.forEach((o,i)=>{
   const pos=new T.Vector3().setFromMatrixPosition(o.matrix).sub(centre)
   tile.setMatrixAt(i,o.matrix.setPosition(pos));tile.setColorAt(i,o.color)
  })
  tile.name='Dry grass'
  lod.addLevel(tile,0);lod.addLevel(new T.Group(),66)
  group.add(lod)
 }
 const contact=new T.BufferGeometry()
 contact.setAttribute('position',new T.Float32BufferAttribute(dots,3));contact.setAttribute('uv',new T.Float32BufferAttribute(shadeUV,2))
 group.add(new T.Mesh(contact,new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,
  vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 q;void main(){gl_FragColor=vec4(.094,.078,.061,.41*(1.-smoothstep(.03,.99,dot(q,q))));}'
 })))
 return group
}
