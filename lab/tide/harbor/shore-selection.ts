import * as T from 'three'
import {beachScans,installBeachMaterial} from './beachSurface'
import {imprintStrand} from './beachSwash'
import {shellBank,shingleContact,stoneGrain} from './beachClasts'
import {loadSpecimens,duneFlowers} from './littoral'
import {registerChannel} from './marineSeaChannel'
import {stormDeposits} from './beachWrack'
import {groundHeight} from './landscape'
import shoreTrace from './landscapeShoreline.json'
import stoneUrl from './shore-selection-kurkar.jpg'
import poresUrl from './shore-selection-kurkar-normal.jpg'
import shingleUrl from './shore-selection-shingle.jpg'
import bedUrl from './shore-selection-bed.jpg'
import rippleUrl from './shore-selection-ripple.png'
import bankUrl from './shore-selection-bank.png'
import rockFaceUrl from './shore-selection-rock-face.png'

export const boulderRegion={x:25,z:-79,width:30,depth:29}

export async function selectedCoastMaps(loader:T.TextureLoader){
 const [scans,selected,specimens]=await Promise.all([
  beachScans(loader),
  Promise.all([stoneUrl,poresUrl,shingleUrl,bedUrl,rippleUrl,bankUrl,rockFaceUrl].map(url=>loader.loadAsync(url))),loadSpecimens()
 ])
 const [rockSurface,rockNormal,beachGrains,gravelBed,fieldRipple,rockBank,face022]=selected
 face022.flipY=false;face022.anisotropy=8
 for(const tex of [rockSurface,beachGrains,gravelBed,face022])tex.colorSpace=T.SRGBColorSpace
 for(const tex of [rockSurface,rockNormal,beachGrains,gravelBed,fieldRipple]){
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=8
 }
 rockBank.flipY=false
 registerChannel(rockBank,specimens.channel)
 return {specimens,rockSurface,rockNormal,beachGrains,gravelBed,fieldRipple,rockBank,face022,...scans}
}

type CoastMaps=Awaited<ReturnType<typeof selectedCoastMaps>>

/** The DEM is in map metres; the shore and the wave field live in scene metres. */
export function installStrandSurface(terrain:T.Group,maps:CoastMaps&{apron:T.DataTexture,capping:T.Texture,terrainDepth:T.DataTexture},time:{value:number}){
 const contact=shingleContact(maps.apron)
 terrain.traverse(node=>{
  if(!(node instanceof T.Mesh)||!node.geometry.getAttribute('bank'))return
  imprintStrand(node.geometry,maps.terrainDepth,true)
  installBeachMaterial(node.material as T.MeshStandardMaterial,maps,time,contact)
 })
 terrain.add(duneFlowers(groundHeight,maps.specimens.herbs,time),strandFragments(maps),shellBank(groundHeight,maps.capping,contact,maps.compact))
}

function strandFragments(maps:CoastMaps&{capping:T.Texture}){
 const root=new T.Group()
 let state=70021
 const rand=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296
 const positions:T.Matrix4[]=[],shades:T.Color[]=[]
 const angle=T.MathUtils.degToRad(38),cs=Math.cos(angle),sn=Math.sin(angle)
 for(let site=0;site<1420;site++){
  const z=-131+rand()*207,idx=(z+132)*2,k=Math.floor(idx)
  const edge=T.MathUtils.lerp(shoreTrace[k],shoreTrace[k+1],idx-k)
  const x=edge-.32-rand()**1.55*13
  // Loose shingle gathered in patches beyond the beach, along the yard fence.
  const apron=site>=770
  const cx=apron?-29+rand()*45:x,cz=apron?-28-rand()**1.4*24:z
  if(Math.hypot(cx,cz)<28)continue
  const pale=rand(),count=1+Math.floor(rand()**2*11)
  for(let i=0;i<count;i++){
   const xx=cx+(rand()-.5)*1.13,zz=cz+(rand()-.5)*.76,X=xx*cs-zz*sn+9,Z=xx*sn+zz*cs+6
   const floor=groundHeight(X,Z)
   if(floor<.025||floor>1.56)continue
   const size=.015+(apron?.063:.075)*rand()**2.2
   const q=new T.Quaternion().setFromEuler(new T.Euler(rand()*.57-.31,rand()*6.283,rand()*.52-.26))
   positions.push(new T.Matrix4().compose(new T.Vector3(X,floor+(apron?-.003:.005),Z),q,
    new T.Vector3(size,size*(.23+.29*rand()),size*(.40+.43*rand()))))
   shades.push(new T.Color(0x948b75).lerp(new T.Color(0xe0d3b1),.17+.77*(.55*pale+.45*rand())).multiplyScalar(floor<.26?.64:apron?.53:.91))
  }
 }
 // Low, irregular deposits in photographs 010, 070, 140 and 162. The
 // largest cobbles sit below ankle height, outside the service path.
 for(let i=0;i<116;i++){
  const z=-39-rand()*93,k=Math.floor((z+132)*2),edge=shoreTrace[k]
  const run=rand()<.69?2.1+rand()*5.8:rand()**2*1.5
  const length=.4+rand()**2*3.9,cluster=rand()
  for(let j=0;j<7+cluster*17;j++){
   const zz=z+(rand()-.5)*length,xx=edge-run+(rand()-.5)*1.41
   const X=9+xx*cs-zz*sn,Z=6+xx*sn+zz*cs,floor=groundHeight(X,Z)
   if(floor<-.03||floor>1.21)continue
   const size=.021+.22*rand()**4
   const rot=new T.Quaternion().setFromEuler(new T.Euler(rand()*.48-.24,rand()*6.28,rand()*.44-.22))
   positions.push(new T.Matrix4().compose(new T.Vector3(X,floor-size*.024,Z),rot,new T.Vector3(size,size*(.21+.23*rand()),size*(.47+.42*rand()))))
   shades.push(new T.Color(0x675a49).lerp(new T.Color(0xcfc3ac),rand()**1.6).multiplyScalar(floor<.22?.55:.86))
  }
 }
 const geom=new T.IcosahedronGeometry(1,1),p=geom.getAttribute('position')
 const radial=geom.getAttribute('normal').clone()
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  p.setXYZ(i,x+.16*z*z,y+.26*z*z-.14*x,z*(1.+.13*x))
  radial.setXYZ(i,x+.14*y-.13*z*z,y,z*(1.-.32*x-.52*y))
 }
 geom.computeVertexNormals()
 // Softened fracture normals and stone grain carry down to the nearest
 // shell. Sample scales remain in metres across all instance sizes.
 const normals=geom.getAttribute('normal'),v=new T.Vector3(),slope=new T.Vector3()
 for(let i=0;i<p.count;i++){
  v.fromBufferAttribute(normals,i).lerp(slope.fromBufferAttribute(radial,i).normalize(),.95).normalize()
  normals.setXYZ(i,v.x,v.y,v.z)
 }
 const mat=new T.MeshStandardMaterial({roughness:.82,map:maps.capping})
 mat.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 grainPoint;varying float contactLight;\n'+s.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
   grainPoint=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
   contactLight=smoothstep(-.34,.64,position.y);`)
  stoneGrain(s)
  s.fragmentShader='varying float contactLight;\n'+s.fragmentShader
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    diffuseColor.rgb*=vec3(.63,.576,.491)*(.48+.67*contactLight);
    roughnessFactor=mix(.38,.80,smoothstep(.0,.25,grainPoint.y))+.077*(value-1.);`)
 }
 const bed=new T.InstancedMesh(geom,mat,positions.length)
 positions.forEach((m,i)=>{bed.setMatrixAt(i,m);bed.setColorAt(i,shades[i])})
 bed.receiveShadow=true;root.add(bed,stormDeposits(groundHeight,maps.capping,positions,maps.specimens,maps.rockNormal));return root
}
