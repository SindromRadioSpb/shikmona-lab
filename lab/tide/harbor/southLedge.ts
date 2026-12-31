import * as T from 'three'
import {gardenRandom} from './gardenSprigs'
import {telPath} from './telPath'
import type {Surface} from './navigation'
import type {Wetness} from './telWalk'

type Shade={plant(x:number,z:number,w:number,v:number,weight:number):void}
type Member={matrix:T.Matrix4,color:T.Color}
type Profile={x:number,z:number,reach:number,cross:number,rise:number,count:number}

/** Continue the low salt-darkened benches along the southern waterline.
 * They are isolated groups with open shallows between them. The exact
 * boulder layout is inferred from the 2023 oblique coastal photographs. */
const beds:Profile[]=[
 {x:61.8,z:-142,reach:2.9,cross:4.2,rise:.32,count:14},
 {x:61,z:-148.3,reach:1.27,cross:2.1,rise:.24,count:8},
 {x:59.6,z:-163.7,reach:2.74,cross:2.51,rise:.18,count:15},
 {x:57.2,z:-174.1,reach:3.84,cross:3.84,rise:.38,count:21},
 {x:55.6,z:-183.8,reach:2.54,cross:3.31,rise:.34,count:14},
 {x:51.4,z:-192,reach:3.64,cross:4.62,rise:.37,count:19},
 {x:49.2,z:-201.5,reach:4.15,cross:6.3,rise:.42,count:24},
 {x:49.8,z:-218.1,reach:3.53,cross:4.61,rise:.22,count:10},
 {x:44.3,z:-236.2,reach:6.32,cross:11.62,rise:.46,count:27},
 {x:38.4,z:-251.2,reach:6.84,cross:5.86,rise:.35,count:21}
]
export function southLedge(field:T.Object3D,floor:Surface,shade:Shade,rain:Wetness,compact:boolean){
 const group=new T.Group(),random=gardenRandom(642131)
 group.name='Shikmona / southern limestone and wrack'
 const matrix=new T.Matrix4(),rotation=new T.Quaternion(),scale=new T.Vector3(),p=new T.Vector3(),e=new T.Euler()
 const batches:Member[][]=[[],[],[],[],[],[]]
 const lichen=[0x877964,0x7f7559,0x82786d,0x766956]
 const chalk=[0xd5bc94,0xe9d9ba,0x9f8f77,0xe4ccaa,0xdbbf9b]
 for(const {x,z,reach,cross,rise,count} of beds){
  for(let i=0;i<count;i++){
   const a=random()*Math.PI*2,r=i?random()**.62:.01
   const X=x+Math.cos(a)*reach*r,Z=z+Math.sin(a)*cross*r
   const y=floor(X,Z),width=(1-.54*r)*(.86+2.62*random())
   const peak=rise*(1-r*.81)+.14*(random()-.53)
   // Never stand the reef on the beach or put a high ledge in the
   // expanded walkable zone at the foredune.
   if(y>.18||x<59&&X<=54&&Z>=-187||X<=58&&Z>=-168&&Z<=-146)continue
   const bottom=Math.min(y-.18,-.38)
   rotation.setFromEuler(e.set(.17*(random()-.5),-1.14+.78*(random()-.5),.16*(random()-.5),'YXZ'))
   matrix.compose(p.set(X,(bottom+peak)/2,Z),rotation,scale.set(width*1.48,peak-bottom,width*(.61+.51*random())))
   const tone=new T.Color(lichen[Math.floor(random()*lichen.length)]).multiplyScalar(.8+random()*.44)
   batches[i%3].push({matrix:matrix.clone(),color:tone})
  }
 }
 // Tide-sorted fragments. The largest deposits form broken, irregular
 // bands, rather than a uniform gravel fill across the southern view.
 for(let i=0;i<238;i++){
  const z=-131-random()*120
  let lo=20,hi=73
  for(let it=0;it<10;it++){
   const x=(lo+hi)*.5
   if(floor(x,z)>.14)lo=x;else hi=x
  }
  const center=lo-(random()<.55?.69+random()*1.43:4.34+1.36*Math.sin(.71*z)+1.05*random())
  const bulk=.42+random()**2*.93,angle=random()*1.24-.58
  for(let j=0;j<7;j++){
   const across=(random()-.5)*1.65,along=(random()-.5)*4.42
   const X=center+across+along*Math.sin(angle),Z=z+along*Math.cos(angle)
   const y=floor(X,Z),trail=telPath.nearest(X,Z)
   const radius=bulk*(.04+.16*random()**2)
   if(y<.08||trail&&trail.offset<1.49||Math.abs(X-53.5)<1.82&&Math.abs(Z+157.25)<1.62||
    Math.hypot(X-53,Z+150)<1.62||compact&&radius<.069)continue
   const large=Z< -189
   const w=radius*(large?1.7:1)
   rotation.setFromEuler(e.set(random()*.31,random()*6.28,random()*.37,'YXZ'))
   matrix.compose(p.set(X,y+.034*w,Z),rotation,scale.set(w*1.21,w*(.47+.33*random()),w))
   const color=new T.Color(chalk[Math.floor(random()*chalk.length)]).multiplyScalar(.74+random()*.61)
   batches[3+j%3].push({matrix:matrix.clone(),color})
   if(w>.117)shade.plant(X,Z,w*.95,w*.73,.35)
  }
 }
 const groups:T.InstancedMesh[]=[]
 for(const [i,items] of batches.entries()){
  const coarse=i<3
  const name=(coarse&&!compact?'rock_':'stone_')+'abc'[i%3]
  const src=field.getObjectByName(name) as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
  src.updateWorldMatrix(true,false)
  const geo=src.geometry.clone().applyMatrix4(src.matrixWorld)
  geo.center();geo.computeBoundingBox()
  const ext=geo.boundingBox!.getSize(new T.Vector3())
  geo.scale(1/ext.x,1/ext.y,1/ext.z)
  const material=src.material.clone()
  material.roughness=.84;material.metalness=.03
  material.envMapIntensity=.52
  material.customProgramCacheKey=()=>coarse?'south-ledge':'south-grains'
  material.onBeforeCompile=shader=>{
   shader.uniforms.ledgeDamp=rain
   shader.vertexShader='varying vec3 ledgeP;varying float crackY;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    ledgeP=(instanceMatrix*vec4(position,1.)).xyz;
    crackY=position.y+.5;`)
   shader.fragmentShader='varying vec3 ledgeP;varying float crackY;uniform float ledgeDamp;\n'+shader.fragmentShader
    .replace('#include <map_fragment>',`#include <map_fragment>
     float fleck=sin(ledgeP.x*26.4+ledgeP.z*8.)*cos(ledgeP.z*13.2-ledgeP.y*29.);
     float tide=1.-smoothstep(.073,.46,ledgeP.y+.047*fleck);
     float moisture=max(.74*ledgeDamp,tide);
     float soft=smoothstep(.01,.23,crackY);
     diffuseColor.rgb=diffuseColor.rgb*${coarse?'3.65':'3.45'}*(.89+.13*fleck);
     diffuseColor.rgb*=mix(vec3(.62),vec3(1.),soft)*mix(vec3(1.),vec3(.40,.52,.48),moisture);
     diffuseColor.rgb+=vec3(.009,.016,.005)*tide;`)
    .replace('#include <roughnessmap_fragment>',`float roughnessFactor=mix(.93,.29,moisture);`)
  }
  const mesh=new T.InstancedMesh(geo,material,items.length)
  for(const [j,item] of items.entries()){
   mesh.setMatrixAt(j,item.matrix);mesh.setColorAt(j,item.color)
  }
  mesh.name=coarse?'Tel / wave-cut rock':'Tel / scattered gravel'
  mesh.receiveShadow=true
  if(!coarse)mesh.layers.set(3)
  groups.push(mesh);group.add(mesh)
 }
 const a=new T.Vector3(52,1,-171)
 return {group,update(cam:T.PerspectiveCamera){
  const z=T.MathUtils.clamp(cam.position.z,-250,-131)
  const basis=cam.position.distanceTo(a.set(z< -212?43:54,1,z))*Math.tan(cam.fov*Math.PI/360)
  group.visible=basis<155
  for(let j=0;j<groups.length;j++)groups[j].visible=j<3||basis<(compact?28:53)
 }}
}
