import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import bushModel from './shrub_02.glb?url'
import shootModel from './shrub_03.glb?url'
import grassModel from './grass_bermuda_01.glb?url'
import bushCut from './shrub_02-cut.png'
import shootCut from './shrub_03-cut.png'
import grassCut from './grass_bermuda_01-cut.png'
import bushMap from './shrub_02.jpg'
import shootMap from './shrub_03.jpg'
import grassMap from './grass_bermuda_01.jpg'

/** Taxa are illustrative, positions follow the planted margins of the path.
 * Each crown and ground shoot remains volumetric when viewed from above. */
export async function beds(wind:{value:number}){
 const root=new T.Group();root.name='Entrance gardens'
 let state=806123
 const rand=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296
 const batch=new GLTFLoader(),textures=new T.TextureLoader()
 const layers=await Promise.all([[bushModel,bushMap,bushCut],[shootModel,shootMap,shootCut],[grassModel,grassMap,grassCut]].map(async([url,img,mask])=>{
  const [asset,map,cut]=await Promise.all([batch.loadAsync(url),textures.loadAsync(img),textures.loadAsync(mask)])
  cut.flipY=false;cut.anisotropy=4
  map.flipY=false;map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const parts:T.BufferGeometry[]=[]
  asset.scene.traverse(o=>{
   if(!(o instanceof T.Mesh))return
   const g=o.geometry as T.BufferGeometry
   g.applyQuaternion(o.quaternion);g.computeBoundingBox()
   parts.push(g);o.material.dispose()
  })
  return {parts,map,cut}
 }))
 const batches=layers.map(({parts})=>parts.map(()=>[] as T.Matrix4[]))
 function plant(layer:number,x:number,y:number,z:number,height:number,width:number,lean:number){
  const parts=layers[layer].parts
  const j=Math.floor(rand()*Math.min(parts.length,layer===2?7:4)),g=parts[j],bb=g.boundingBox!
  const q=new T.Quaternion().setFromEuler(new T.Euler((rand()-.5)*.26,rand()*6.28,lean,'YXZ'))
  const size=bb.getSize(new T.Vector3())
  const sx=width/Math.max(size.x,size.z),sy=height/size.y
  const mat=new T.Matrix4().compose(new T.Vector3(x,y-.015,z),q,new T.Vector3(sx,sy,sx*(.8+.35*rand())))
  batches[layer][j].push(mat)
 }
 for(let i=0;i<76;i++){
  const inside=i<45,x=inside?-41.28+i*.343:-45.2-(i-45)*.42
  const z=(inside?-10.5:-6.24)+(rand()-.5)*.28
  const floor=inside?1.73+.155*T.MathUtils.clamp(Math.floor((x+41.5)/.36)+1,0,6):1.68
  const h=(.96+.24*Math.sin(x*.92)+.41*rand())*(inside?1:.78)
  plant(0,x,floor,z,h,1.26+rand()*.42,.13*(rand()-.5))
  for(let j=0;j<2;j++)plant(1,x+(rand()-.5)*.57,floor-.02,z+(j%2?-.33:.33),h*(.44+.55*rand()),.49+.26*rand(),(rand()-.5)*.52)
 }
 // Continue the coastal planting along the retaining wall.
 for(const [x,z,r] of [[-51,3.7,1.6],[-47,4.4,1.74],[-43.2,4.3,1.81],[-39,4.5,1.68],[-35.6,4.5,1.06],[-40.1,-2.8,1.2],[-62,-5.8,1.36],[-66,-5.82,1.22]]){
  for(let k=0;k<5;k++)plant(0,x+(rand()-.5)*2.1,z>2?1.76:1.63,z+rand()-.5,(.89+.63*rand())*r,1.85+rand(),rand()*.36-.18)
 }
 const position:number[]=[],tone:number[]=[],faces:number[]=[]
 for(let j=0;j<41;j++){
  const a=j*2.399963,age=j/41,length=.55+.38*rand()
  const c=Math.cos(a),s=Math.sin(a),width=.043+.045*rand()
  const plantColor=new T.Color(0x365745).lerp(new T.Color(0x91a263),rand()*.64)
  const start=position.length/3
  for(let k=0;k<=6;k++){
   const t=k/6,profile=t<1?.58+.55*Math.sin(t*3.9):.006
   const reach=length*t*(.1+age*.94)
   const high=length*t*(1.05-age*.56)-.53*age*t*t
   for(let n=-1;n<=1;n++){
    const across=n*width*profile
    position.push(c*reach+s*across,high+Math.abs(across)*.34,s*reach-c*across)
    const light=(.42+.65*t)*(n?1.16:.86)
    tone.push(plantColor.r*light,plantColor.g*light,plantColor.b*light)
   }
   if(!k)continue
   for(let m=0;m<2;m++){
    const v=start+3*k+m;faces.push(v-3,v,v+1,v-3,v+1,v-2)
   }
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(position,3));geo.setAttribute('color',new T.Float32BufferAttribute(tone,3));geo.setIndex(faces);geo.computeVertexNormals()
 const points=[[-47.2,-6.23,.96],[-53.8,-6.18,.72],[-58.2,-6.11,1.25],[-44.7,3.8,.89],[-40.1,3.7,1.13],[-38.7,3.51,.65],[-43.4,5.4,.97],[-49.5,3.15,.92],[-62.2,-5.45,1.05]]
 const agave=new T.InstancedMesh(geo,new T.MeshStandardMaterial({name:'Coastal rosettes',side:T.DoubleSide,vertexColors:true,roughness:.66}),points.length)
 agave.name='Coastal rosettes';agave.castShadow=agave.receiveShadow=true
 points.forEach(([x,z,h],i)=>agave.setMatrixAt(i,new T.Matrix4().makeRotationY(rand()*6).scale(new T.Vector3(h,h,h)).setPosition(x,x< -49?1.61:1.655,z)))
 root.add(agave)
 // Small plant islands and dried blades interrupt the line of the kerb.
 for(let i=0;i<140;i++){
  const x=-57+rand()*15,z=rand()<.53?-10.18:-6.63
  for(let k=0;k<7;k++)plant(2,x+(rand()-.5)*.44,x< -49?1.61:1.66,z+(rand()-.5)*.22,.084+rand()**2*.19,.13+rand()*.22,.27*rand())
 }
 for(const [i,{parts,map,cut}] of layers.entries()){
  const m=new T.MeshStandardMaterial({map,alphaMap:cut,alphaTest:.33,alphaToCoverage:true,name:['Hedge · lanceolate','Hedge · new growth','Bermuda grass'][i],roughness:.72,side:T.DoubleSide,envMapIntensity:.64})
  m.onBeforeCompile=s=>{
   s.uniforms.breeze=wind
   s.vertexShader='uniform float breeze;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    float sprig=sin(breeze*1.54+instanceMatrix[3].x*1.73+position.z*2.);
    transformed.z+=.014*sprig*max(0.,position.y);
    transformed.x+=.009*sin(1.7*sprig+breeze*1.29)*max(0.,position.y);`)
   s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`outgoingLight+=diffuseColor.rgb*vec3(.028,.04,.014);
    #include <opaque_fragment>`)
  }
  parts.forEach((g,j)=>{
   const rows=batches[i][j]
   if(!rows.length){g.dispose();return}
   const p=g.getAttribute('position'),bb=g.boundingBox!,ao=new Float32Array(p.count*3)
   for(let k=0;k<p.count;k++){
    const h=(p.getY(k)-bb.min.y)/Math.max(.01,bb.max.y-bb.min.y),lum=.29+.81*h
    ao.set([lum,lum*1.03,lum*.91],k*3)
   }
   m.vertexColors=true;g.setAttribute('color',new T.BufferAttribute(ao,3))
   const mesh=new T.InstancedMesh(g,m,rows.length)
   mesh.name=m.name;mesh.castShadow=i<2;mesh.receiveShadow=true
   rows.forEach((matrix,k)=>{
    mesh.setMatrixAt(k,matrix)
    mesh.setColorAt(k,new T.Color(.47+rand()*.29,.85+.24*rand(),.48+.17*rand()).multiplyScalar(i===1?.79:1.05))
   })
   root.add(mesh)
  })
 }
 return root
}
