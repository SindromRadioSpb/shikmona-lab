import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {gardenRandom} from './gardenSprigs'
import {insideFence,tell,telPoint} from './telCut'
import type {Surface} from './navigation'
import type {Wetness} from './telWalk'

type Shade={plant(x:number,z:number,w:number,v:number,weight:number):void}
type Block={pose:T.Matrix4,tint:T.Color}
type Run=[number,number,number,number,number,number]

// The two groups, a long wall and a scatter of uprights are suggested
// by the overhead and oblique photographs. No period or use is assigned
// to these reconstructed wall runs.
const runs:Run[]=[
 [-7.6,-9.46,7.95,-9.46,3,.67],[7.92,-9.47,7.92,-1.83,4,.81],
 [5.22,-9.42,5.22,-6.28,3,.43],[5.24,-6.37,1.76,-6.37,3,.48],
 [2,-6.33,2,-3.92,2,.56],[2,-3.87,7.69,-3.87,3,.57],
 [5.36,-3.88,5.36,-2.13,2,.54],[-.29,-9.25,-.29,-1.74,4,.62],
 [-7.73,-9.44,-7.73,-3.82,2,.61],[-7.66,-5.24,-4.83,-5.24,3,.59],
 [-3.99,-5.24,-.28,-5.24,2,.56],[-3.79,-7.32,-3.79,-2.1,2,.48],
 [-.31,-1.83,4.36,-1.83,3,.61],[5.34,-1.87,7.84,-1.87,2,.61],
 [-7.96,-1.37,-7.96,7.91,3,.77],[-7.86,8.06,6.63,8.06,3,.74],
 [-7.41,4.82,-1.76,4.82,2,.55],[-5.34,5,-5.34,7.88,2,.47],
 [-2.01,7.98,-2.01,2.05,2,.61],[-1.99,2.13,2.8,2.13,3,.58],
 [4,2.13,8.57,2.13,3,.73],[8.24,2.33,8.24,6.3,2,.58],
 [2.62,3.8,2.62,7.93,2,.64],[2.61,5.29,5.91,5.29,2,.46],
 [-7.86,-.21,-5.05,-.21,2,.51],[-5.1,-.06,-5.11,3.65,2,.53]
]

// A drilled stone seen in the oblique study is represented by a real
// recess through the slab. The cut edges catch the low side of the light.
function upright(i:number){
 const height=.81+.14*Math.sin(2.1*i),width=.37+.085*Math.cos(1.9*i)
 const shape=new T.Shape()
 shape.moveTo(-width/2,-height/2);shape.lineTo(width/2,-height/2)
 shape.lineTo(width*.47,height*.31);shape.lineTo(width*.36,height*.44)
 shape.lineTo(-width*.27,height*.50);shape.lineTo(-width*.51,height*.36);shape.closePath()
 if(i===2||i===5){
  const cavity=new T.Path()
  cavity.absellipse(.0,.14*height,.072,.067,0,Math.PI*2,true)
  shape.holes.push(cavity)
 }
 const geo=new T.ExtrudeGeometry(shape,{depth:.23,bevelThickness:.022,bevelSize:.024,bevelSegments:2,curveSegments:8})
 const pos=geo.getAttribute('position')
 for(let k=0;k<pos.count;k++){
  const x=pos.getX(k),y=pos.getY(k),z=pos.getZ(k)
  const cut=.007*Math.sin(x*43.+y*29.+.61*z+i)
  pos.setXYZ(k,x+cut,y+cut*.61,z-.12+.012*Math.cos(y*28.+x*33.))
 }
 geo.computeVertexNormals()
 return {geo,height}
}
function boulder(n:number,chip:boolean,seed:number){
 const geometry=new T.IcosahedronGeometry(1,n)
 const points=geometry.getAttribute('position'),normals=geometry.getAttribute('normal')
 const p=new T.Vector3(),flat=new T.Vector3(),side=new T.Vector3()
 const bevel=chip?.83:.41
 const component=(v:number)=>Math.sign(v)*Math.pow(Math.abs(v),bevel)
 for(let i=0;i<points.count;i++){
  p.fromBufferAttribute(points,i)
  // Identical displacements at duplicated corners keep all stones closed.
  const lobe=.063*Math.sin(seed*17+p.x*4+p.z*9)+.052*Math.sin(p.x*12+p.y*17-p.z*4)
  p.set(component(p.x),component(p.y),component(p.z))
  side.copy(p).multiply(p).multiply(p).normalize()
  flat.fromBufferAttribute(normals,i).lerp(side,.64).normalize()
  p.multiplyScalar(.5+lobe*.93)
  points.setXYZ(i,p.x+.074*p.z+.021*Math.sin(p.y*12),p.y+.066*p.x,p.z)
  normals.setXYZ(i,flat.x,flat.y,flat.z)
 }
 return geometry
}

function stoneMaterial(rock:T.Texture,pores:T.Texture,rain:Wetness){
 const mat=new T.MeshStandardMaterial({map:rock,roughness:.95,envMapIntensity:.39})
 mat.name='Tel / porous pale kurkar'
 mat.userData.pores=pores
 mat.onBeforeCompile=s=>{
  s.uniforms.fossilPores={value:pores};s.uniforms.rainOnRuin=rain
  s.vertexShader='varying vec3 stoneP;varying float burial;\n'+s.vertexShader
   .replace('#include <begin_vertex>',`#include <begin_vertex>
    #ifdef USE_INSTANCING
     vec3 origin=instanceMatrix[3].xyz;
     stoneP=(instanceMatrix*vec4(position,1.)).xyz;
     burial=position.y;
     stoneP+=.081*origin;
    #else
     stoneP=position;burial=0.;
    #endif`)
  s.fragmentShader='uniform sampler2D fossilPores;uniform float rainOnRuin;varying vec3 stoneP;varying float burial;\n'+s.fragmentShader
   .replace('#include <map_fragment>',`
    vec3 sides=abs(normalize(vNormal*mat3(viewMatrix)));
    vec3 w=pow(sides,vec3(5.));w/=max(.0001,w.x+w.y+w.z);
    vec3 p=stoneP*1.28;
    vec3 colour=texture2D(map,p.zy).rgb*w.x+texture2D(map,p.xz).rgb*w.y+texture2D(map,p.xy).rgb*w.z;
    vec2 detail=vec2(.87*p.x+.56*p.z,p.y+.61*p.z-.41*p.x);
    float grit=texture2D(map,detail*4.5).r;
    float mineral=smoothstep(.11,.32,colour.r+grit*.19);
    float run=texture2D(map,detail*.23).g;
    vec3 pale=vec3(.49,.44,.345)*(.17+1.84*grit+1.29*colour.r);
    vec3 ferric=vec3(.33,.275,.206)*(.20+1.61*colour.r+1.44*grit);
    float pits=texture2D(fossilPores,detail*3.).b;
    float hold=1.-smoothstep(-.46,.25,burial+.22*grit);
    float damp=rainOnRuin*(.33+.5*hold+.17*mineral);
    diffuseColor.rgb*=mix(ferric,pale,mineral)*(.71+.35*pits+.67*run);
    diffuseColor.rgb*=1.-.49*hold-.36*damp;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.071,.073,.034),smoothstep(.28,.46,run)*hold*.57);`)
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=.93-.32*damp;')
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    vec2 grain=texture2D(fossilPores,detail*2.4).xy-.5;
    vec3 small=mat3(viewMatrix)*vec3(grain.x,grain.y,grain.x*.47+grain.y*.36);
    normal=normalize(normal+.97*(small-normal*dot(small,normal)));`)
 }
 return mat
}

export function excavation(floor:Surface,shade:Shade,rock:T.Texture,pores:T.Texture,rain:Wetness,compact:boolean,field:T.Object3D){
 const group=new T.Group(),random=gardenRandom(231176)
 group.name='Tel / excavated sectors'
 const material=stoneMaterial(rock,pores,rain)
 const batches:Block[][]=[[],[],[],[],[],[],[]]
 const color=new T.Color(),rotation=new T.Quaternion(),scale=new T.Vector3()
 const xyz=new T.Vector3(),euler=new T.Euler()
 const palette=[0xe5dbbf,0xfff4df,0xc8ac88,0xb9ae92,0xdcc4b1,0xfff4e6]
 function stone(a:number,b:number,bottom:number,w:number,h:number,d:number,yaw:number,chip=false,lean=.21){
  const {x,z}=telPoint(a,b)
  const scan=4+Math.floor(random()*3)
  const k=chip?(w<.155||compact?3:scan):Math.floor(random()*(compact?3:5))
  rotation.setFromEuler(euler.set(lean*(random()-.5),-tell.angle-yaw,(random()-.5)*lean,'YXZ'))
  const pose=new T.Matrix4().compose(xyz.set(x,bottom+h*.46,z),rotation,scale.set(w,h,d))
  color.setHex(palette[Math.floor(random()*palette.length)]).multiplyScalar(.75+.42*random())
  batches[k].push({pose,tint:color.clone()})
  if(!chip||w>.23)shade.plant(x,z,.69*w+.18,.71*d+.18,chip?.31:.68)
 }
 for(const [x0,z0,x1,z1,rows,width] of runs){
  const len=Math.hypot(x1-x0,z1-z0),yaw=Math.atan2(z1-z0,x1-x0)
  const dx=(x1-x0)/len,dz=(z1-z0)/len
  for(let row=0;row<rows;row++){
   for(let at=0;at<len-.08;){
    const w=Math.min(len-at,.20+.46*random()+.27*random()**3)
    const u=at+w/2
    at+=w
    const offset=(random()-.5)*.18
    const a=x0+dx*u-dz*offset,b=z0+dz*u+dx*offset
    const {x,z}=telPoint(a,b),y=floor(x,z)
    if(row>0&&row>.6+(rows-1)*(.61+.53*Math.sin(.88*u+z0+x0))+.36*random())continue
    const rise=.216+.036*Math.sin(a*.93+b*.44)
    stone(a,b,y-.125+row*rise,w*1.19,rise*(1.41+.61*random()),width*(1.01-.058*row+.091*random()),yaw+.32*(random()-.5),false,.38)
   }
  }
 }
 // Looser debris follows the trench edges, with occasional stone slabs
 // and a few upright blocks at the end of the western wall.
 const relics:T.BufferGeometry[]=[]
 for(let i=0;i<7;i++){
  const a=-6.61+i*1.093,b=6.54+.142*random(),{x,z}=telPoint(a,b)
  const {geo,height}=upright(i)
  geo.rotateX(.23*(random()-.5)).rotateY(-tell.angle+.43*(random()-.5)).rotateZ(.31*(random()-.5))
  geo.translate(x,floor(x,z)+.43*height-.044,z)
  shade.plant(x,z,.5,.47,.82)
  relics.push(geo)
 }
 const pillars=new T.Mesh(mergeGeometries(relics),material)
 pillars.name='Tel / upright stones';pillars.castShadow=pillars.receiveShadow=true
 group.add(pillars);relics.forEach(g=>g.dispose())
 // Irregular limestone in the exposed faces, including patches of pale
 // broken material imbedded in the ochre earth.
 for(let i=0;i<183;i++){
  const along=i<81
  const sign=random()>.5?1:-1
  const a=along?sign*(8.4+1.54*random()):(random()-.5)*19
  const b=along?(random()-.5)*20:sign*(9.25+random()*1.49)
  if(Math.sin(a*1.72+b*.56)>.54||Math.abs(b)<.8)continue
  const {x,z}=telPoint(a,b)
  const w=.35+.64*random(),h=w*(.31+.42*random())
  stone(a,b,floor(x,z)-h*.66,w,h,w*.85,(along?Math.PI/2:0)+random()*.26,false,.61)
  for(let k=0;k<5;k++){
   const u=a+1.23*(random()-.5),v=b+1.34*(random()-.5),p=telPoint(u,v)
   const size=.083+random()*.218
   stone(u,v,floor(p.x,p.z)-size*.42,size,size*.71,size*.83,random()*6.28,true,.83)
  }
 }
 for(let j=0;j<2260;j++){
  const run=runs[Math.floor(random()*runs.length)],t=random(),distance=.97+random()**2*4.5
  const a=T.MathUtils.lerp(run[0],run[2],t)+(random()-.5)*2*distance
  const b=T.MathUtils.lerp(run[1],run[3],t)+(random()-.5)*2*distance
  const {x,z}=telPoint(a,b)
  if(!insideFence(x,z,-.32))continue
  const w=.058+.391*random()**2,h=w*(.36+.58*random())
  if(compact&&w<.16)continue
  stone(a,b,floor(x,z)-.27*h,w,h,w*(.64+random()*.38),random()*6.28,true,.95)
 }
 // Keep the lower-density rubble in its own batch.
 for(const [i,list] of batches.entries()){
  if(!list.length)continue
  let geo:T.BufferGeometry
  if(i>=4){
   const source=field.getObjectByName('stone_'+['a','b','c'][i-4]) as T.Mesh
   source.updateWorldMatrix(true,false)
   geo=source.geometry.clone().applyMatrix4(source.matrixWorld)
   geo.center();geo.computeBoundingBox()
   const extent=geo.boundingBox!.getSize(new T.Vector3())
   geo.scale(1/extent.x,1/extent.y,1/extent.z)
  }else geo=boulder(i===3?0:1,i===3,i+5)
  const mesh=new T.InstancedMesh(geo,material,list.length)
  list.forEach(({pose,tint},j)=>{mesh.setColorAt(j,tint);mesh.setMatrixAt(j,pose)})
  mesh.name=i===3?'Tel / fragments':'Tel / foundation stones'
  mesh.castShadow=i!==3;mesh.receiveShadow=true
  mesh.computeBoundingSphere()
  group.add(mesh)
 }
 // Pockets of pioneer grass and low leaves below the rim. Use only
 // two of the already loaded field specimens and one material per species.
 const foliage:T.InstancedMesh[]=[]
 for(const kind of ['tuft_b','tuft_d']){
  const source=field.getObjectByName(kind) as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
  source.updateWorldMatrix(true,false)
  const geo=source.geometry.clone().applyMatrix4(source.matrixWorld)
  geo.computeBoundingBox()
  const size=geo.boundingBox!.getSize(new T.Vector3())
  geo.translate(0,-geo.boundingBox!.min.y,0)
  const count=compact?55:98
  const mat=new T.MeshLambertMaterial({map:source.material.map,alphaTest:.37,side:T.DoubleSide,alphaToCoverage:!compact})
  const batch=new T.InstancedMesh(geo,mat,count)
  batch.name='Tel / low tufts'
  let x=0,z=0
  for(let i=0;i<count;i++){
   if(i%5===0){
    const a=random()*2*Math.PI,r=.75+.27*random()
    const p=telPoint(Math.cos(a)*9.91*r,Math.sin(a)*11.45*r)
    x=p.x;z=p.z
   }
   const u=x+(random()-.5)*1.07,v=z+(random()-.5)*1.07
   const gain=(.25+random()**2*.45)/size.y
   const m=new T.Matrix4().makeRotationY(random()*6.28).scale(scale.set(gain*1.45,gain*.83,gain*1.45))
   batch.setMatrixAt(i,m.setPosition(u,floor(u,v)-.039,v))
   batch.setColorAt(i,color.setRGB(.66+.29*random(),.86+.33*random(),.51+.28*random()))
   shade.plant(u,v,.48,.42,.37)
  }
  batch.receiveShadow=true;group.add(batch);foliage.push(batch)
 }
 const center=new T.Vector3(tell.x,7.1,tell.z)
 function update(cam:T.PerspectiveCamera){
  const span=cam.position.distanceTo(center)*Math.tan(cam.fov*Math.PI/360)
  group.visible=span<220
  for(const o of foliage)o.visible=span<63
  for(const o of group.children)if(o.name==='Tel / fragments')o.visible=span<98
 }
 return {group,update}
}
