import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {telPath} from './telPath'
import {interpretiveMap} from './telSigns'
import type {WalkMaterials,Wetness} from './telWalk'

export function lookout({wood}:WalkMaterials,rain:Wetness){
 const group=new T.Group()
 group.name='Tel / coastal viewpoint'
 const timber:T.BufferGeometry[]=[],steel:T.BufferGeometry[]=[],print:T.BufferGeometry[]=[]
 const s=telPath.summit,up=new T.Vector3(0,1,0)
 function frame(d:number,side:number){
  const v=telPath.sample(d+.52,side).sub(telPath.sample(d-.52,side)).setY(0).normalize()
  return new T.Matrix4().makeBasis(v,up,new T.Vector3().crossVectors(v,up)).setPosition(telPath.sample(d,side))
 }
 function part(g:T.BufferGeometry,colour:number,list:T.BufferGeometry[],m:T.Matrix4){
  const geom=g.index?g.toNonIndexed():g
  const tint=new T.Color(colour),n=geom.getAttribute('position').count,colors=new Float32Array(n*3)
  for(let i=0;i<n;i++)tint.toArray(colors,i*3)
  geom.setAttribute('color',new T.BufferAttribute(colors,3))
  list.push(geom.applyMatrix4(m))
  if(geom!==g)g.dispose()
 }
 const iron=0x3c3c38,oxide=0x693e3b
 function box(m:T.Matrix4,c:number,x:number,y:number,z:number,w:number,h:number,b:number,pitch=0){
  part(new T.BoxGeometry(w,h,b).rotateX(pitch).translate(x,y,z),c,steel,m)
 }
 const bench=frame(s-.4,2.44)
 function board(y:number,z:number,w:number,h:number,b:number,pitch:number,seed:number){
  const g=new RoundedBoxGeometry(w,h,b,1,.009),p=g.getAttribute('position'),uv=g.getAttribute('uv')
  // Each board is cut from a strip of the scan, with grain aligned to its length.
  for(let i=0;i<p.count;i++){
   const across=(p.getZ(i)/b+p.getY(i)/h)*.021
   uv.setXY(i,.5+p.getX(i)/(w*1.025),.023+((seed*5)%13)/13+across)
  }
  part(g,[0xd69d67,0xc99060,0xdba977,0xc99969][seed%4],timber,bench.clone().multiply(new T.Matrix4().makeTranslation(0,y,z)).multiply(new T.Matrix4().makeRotationX(pitch)))
 }
 for(const x of [-1.32,0,1.32]){
  box(bench,iron,x,.13,0,.095,.315,.64)
  box(bench,iron,x,.274,0,.14,.065,.89)
  box(bench,iron,x,.026,0,.232,.034,.78)
  box(bench,iron,x,.59,.082,.066,.675,.078,.101)
  for(const z of [-.309,.309])for(const side of [-.078,.078])
   part(new T.CylinderGeometry(.016,.018,.019,6).translate(x+side,.052,z),0x958e7e,steel,bench)
 }
 for(let i=0;i<7;i++)board(.377,-.414+.138*i,3.46,.168,.13,0,i)
 for(let j=0;j<4;j++)board(.568+.099*j,.062+.011*j,3.27,.089,.068,.101,j+7)
 for(let j=0;j<4;j++)for(const x of [-1.32,0,1.32])
  part(new T.CylinderGeometry(.008,.008,.006,8).rotateX(Math.PI/2).translate(x,.568+.099*j,.027+.011*j),0x61605a,steel,bench)

 // Folded rust-red metal stands, bolted to the concrete through a flat shoe.
 for(const [k,[d,side]] of [[-2.95,-2.65],[-1.02,-2.65],[1,-2.65],[4.8,2.52]].entries()){
  const m=frame(s+d,side)
  if(side>0)m.multiply(new T.Matrix4().makeRotationY(Math.PI))
  box(m,oxide,0,.316,0,1.48,.624,.064)
  box(m,oxide,0,.018,-.124,1.48,.035,.31)
  const theta=-.48
  box(m,oxide,0,1.006,-.19,1.48,.866,.062,theta)
  box(m,0xb2aa9e,0,1.023,-.155,1.454,.853,.017,theta)
  for(const x of [-.64,.64]){
   box(m,iron,x,.162,-.092,.039,.31,.084)
   part(new T.CylinderGeometry(.02,.021,.018,6).translate(x,.046,-.20),0x7f766b,steel,m)
  }
  const panel=new T.PlaneGeometry(1.444,.845),uv=panel.getAttribute('uv')
  for(let i=0;i<uv.count;i++)uv.setXY(i,.003+k%2*.5+.494*uv.getX(i),.503-Math.floor(k/2)*.5+.494*uv.getY(i))
  part(panel.rotateX(theta).translate(0,1.029,-.142),0xf2ede1,print,m)
 }
 function assemble(label:string,list:T.BufferGeometry[],mat:T.Material){
  const mesh=new T.Mesh(mergeGeometries(list),mat)
  for(const g of list)g.dispose()
  mesh.name=label;mesh.castShadow=mesh.receiveShadow=true;group.add(mesh)
 }
 const slats=new T.MeshStandardMaterial({map:wood,bumpMap:wood,bumpScale:.28,vertexColors:true,roughness:.61})
 slats.onBeforeCompile=shader=>{
  shader.uniforms.rainOnBench=rain
  shader.fragmentShader='uniform float rainOnBench;\n'+shader.fragmentShader
   .replace('#include <map_fragment>',`#include <map_fragment>
    diffuseColor.rgb*=vec3(5.7,5.25,5.1)*(1.-.34*rainOnBench);`)
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(.65,.27,rainOnBench);')
 }
 assemble('Tel / oiled timber seating',timber,slats)
 assemble('Tel / powder coated sheet metal',steel,new T.MeshStandardMaterial({vertexColors:true,metalness:.33,roughness:.56}))
 assemble('Tel / interpretive signs',print,new T.MeshStandardMaterial({map:interpretiveMap(),vertexColors:true,roughness:.59}))
 return group
}
