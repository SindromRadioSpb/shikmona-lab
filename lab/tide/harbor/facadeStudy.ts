import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import atlasUrl from './facadeStudyMarine.jpg'
import outline from './facadeStudyEmblem.json'

type Kind='wall'|'glass'|'hood'

/** All assignments use original facade coordinates so the mapped windows, panels and seams
 * stay attached to the same surfaces when the seaward end is surveyed into its final shape. */
export async function marineAtlas(){
 const map=await new T.TextureLoader().loadAsync(atlasUrl)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 return map
}
export function rememberFacadeFrame(mesh:T.Mesh){
 const g=mesh.geometry as T.BufferGeometry
 if(g.hasAttribute('studyRest'))return
 const p=g.getAttribute('position'),normal=g.getAttribute('normal')
 const points=new Float32Array(p.count*3),normals=new Float32Array(p.count*3)
 const matrix=new T.Matrix3().getNormalMatrix(mesh.matrixWorld),v=new T.Vector3()
 for(let i=0;i<p.count;i++){
  v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld).toArray(points,i*3)
  v.fromBufferAttribute(normal,i).applyNormalMatrix(matrix).toArray(normals,i*3)
 }
 g.setAttribute('studyRest',new T.BufferAttribute(points,3))
 g.setAttribute('studyRestNormal',new T.BufferAttribute(normals,3))
}
export function applyFacadeStudy(m:T.MeshStandardMaterial,map:T.Texture,kind:Kind){
 const previous=m.onBeforeCompile.bind(m),previousKey=m.customProgramCacheKey()
 m.customProgramCacheKey=()=>previousKey+'-shikmona-selection-'+kind
 m.userData.marineAtlas=map
 m.onBeforeCompile=(s,r)=>{
  previous(s,r)
  s.uniforms.measuredCoast={value:map}
  s.vertexShader='attribute vec3 studyRest,studyRestNormal;varying vec3 studyP,studyN;\n'+s.vertexShader
   .replace('#include <begin_vertex>','#include <begin_vertex>\nstudyP=studyRest;studyN=studyRestNormal;')
  s.fragmentShader=`varying vec3 studyP,studyN;uniform sampler2D measuredCoast;
   vec3 sampledBand(float row,float u,float v){
    return texture2D(measuredCoast,vec2(clamp(u,.001,.999),(5.-row+clamp(v,.023,.977))/6.)).rgb;
   }
  `+s.fragmentShader.replace('#include <metalnessmap_fragment>',`
   {
    vec3 fp=studyP,fn=normalize(studyN);
    bool endFace=abs(fn.x)>.7;
    bool seaward=fp.x>17.||fp.z>5.;
    float start=endFace?-10.2:-7.82;
    float span=endFace?20.3:33.1;
    float hpos=endFace?-fp.z:fp.x;
    if(fp.x<-9.0){start=endFace?-9.7:-22.7;span=endFace?19.:15.;}
    float u=clamp((hpos-start)/span,0.,1.);
    ${kind==='hood'?`
     if(seaward){
      float ridge=fp.y>12.?15.81:fp.x< -9.?9.97:8.95;
      float sweep=clamp(1.-(ridge-fp.y)/.54,0.,1.);
      vec3 enamel=sampledBand(3.,u,sweep);
      diffuseColor.rgb=mix(diffuseColor.rgb,enamel,.94);
      roughnessFactor=.62;
     }`:kind==='glass'?`
     if(seaward&&abs(fn.y)<.25){
      bool middle=(fp.y>10.6&&fp.y<12.7)||(fp.y>4.&&fp.y<5.7);
      float low=fp.y>14.?14.55:fp.y>10.6?10.85:fp.y>8.7?8.81:fp.y>7.3?7.46:fp.y>5.5?5.62:4.22;
      float height=middle?1.57:fp.y>14.?1.03:1.29;
      float bayCount=floor(span/1.45+.5),column=clamp(floor(u*bayCount),0.,bayCount-1.);
      float variant=mod(column+(fp.y>12.?1.:fp.y<8.7?3.:0.)+(endFace?0.:4.),8.);
      float localU=clamp(fract(u*bayCount),.026,.974);
      vec3 pane=sampledBand(middle?5.:4.,(variant+localU)/8.,clamp((fp.y-low)/height,0.,1.));
      diffuseColor.rgb=mix(diffuseColor.rgb,pane,.93);
      roughnessFactor=.17+.06*fract(column*.618+low);
     }`:`
     if(seaward&&abs(fn.y)<.40&&fp.y>5.69&&fp.y<17.1){
      float row=fp.y>15.65?0.:fp.y>12.46?1.:2.;
      float lo=fp.y>15.65?15.67:fp.y>12.46?12.48:fp.y>9.8&&fp.x< -9.?9.85:fp.y>8.7?8.83:fp.y>7.0?7.02:5.73;
      float hi=row<.5?17.03:row<1.5?14.49:lo>9.8?10.58:lo>8.7?10.79:lo>7.?8.74:7.4;
      vec3 relief=sampledBand(row,u,(fp.y-lo)/(hi-lo));
      float contact=1.;
      #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
       contact=clamp(dot(vColor.rgb,vec3(.27,.60,.13)),.29,1.);
      #endif
      diffuseColor.rgb=mix(diffuseColor.rgb,relief*(.72+.28*contact),.89);
      roughnessFactor=.77;
     }`}
   }
   #include <metalnessmap_fragment>`)
 }
}

/** A few noticeably pale drain stacks and the asymmetric old canopy brackets on the two exposed faces. */
export function facadeFittings(){
 const group=new T.Group(),pipes:T.BufferGeometry[]=[],metals:T.BufferGeometry[]=[],oxidized:T.BufferGeometry[]=[]
 const p=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
 function bar(a:T.Vector3,b:T.Vector3,r:number,parts:T.BufferGeometry[],sides=8){
  const dir=b.clone().sub(a);if(dir.lengthSq()<1e-6)return
  const shape=new T.CylinderGeometry(r,r,dir.length(),sides)
  shape.applyQuaternion(new T.Quaternion().setFromUnitVectors(p(0,1,0),dir.normalize())).translate(...a.clone().lerp(b,.5).toArray())
  parts.push(shape.toNonIndexed());shape.dispose()
 }
 function curve(points:T.Vector3[],r:number,parts:T.BufferGeometry[]){
  const g=new T.TubeGeometry(new T.CatmullRomCurve3(points),points.length*3,r,8,false)
  parts.push(g.toNonIndexed());g.dispose()
 }
 for(const [end,u,low] of [[true,6.0,11.6],[true,-6.1,15.23],[false,15.9,11.46]] as [boolean,number,number][]){
  const at=(d:number,y:number)=>end?p(25.30+d,y,u):p(u,y,10.27+d)
  const straight=at(.54,(17.02+low)/2)
  const pipe=new T.BoxGeometry(end?.19:.28,17.02-low,end?.28:.19).translate(...straight.toArray())
  pipes.push(pipe.toNonIndexed());pipe.dispose()
  curve([at(.54,16.93),at(.54,17.20),at(.47,17.35),at(.29,17.42),at(.06,17.42)],.107,pipes)
  curve([at(.54,low+.10),at(.54,low-.05),at(.46,low-.21),at(.29,low-.28),at(.04,low-.30)],.105,pipes)
  for(let y=low+.64;y<17.;y+=1.58){
   const pos=at(.54,y),c=new T.BoxGeometry(end?.213:.30,.037,end?.30:.213).translate(...pos.toArray())
   metals.push(c.toNonIndexed());c.dispose()
  }
 }
 for(const [cx,cz,w,d,y] of [[8.6,.30,33.,20.,8.63],[8.7,.15,33.10,20.20,15.49],[-15.2,.65,15.03,19.,9.65]]){
  for(const end of [false,true]){
   const span=end?d:w,extent=end?w:d,count=Math.max(2,Math.round(span/2.65))
   const face=(u:number,dist:number,height:number)=>end?p(cx+extent/2+dist,height,cz+u):p(cx+u,height,cz+extent/2+dist)
   for(let j=0;j<count;j++){
    const u=span*((j+.50)/count-.5)
    bar(face(u,-.18,y-.82),face(u,.67,y-.235),.027,metals)
    bar(face(u,-.13,y+.16),face(u,.68,y-.233),.021,metals)
    if((j+Number(end))%5===2)curve([face(u+.26,-.10,y+.16),face(u+.31,.03,y-.55),face(u+.31,.12,y-1.13),face(u+.20,.13,y-1.29),face(u+.06,.08,y-1.22)],.015,oxidized)
   }
  }
 }
 for(const [parts,color,roughness,metalness] of [
  [pipes,0xd7d6c6,.62,.08],[metals,0x98998c,.52,.54],[oxidized,0x645e4e,.82,.20]
 ] as [T.BufferGeometry[],number,number,number][]){
  const mesh=new T.Mesh(mergeGeometries(parts)!,new T.MeshStandardMaterial({color,roughness,metalness}))
  mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);parts.forEach(g=>g.dispose())
 }
 return group
}

/** Physical sign on the blind core, traced in local study photo 031. */
export function emblem(width:number){
 const shape=new T.Shape(outline.map(([x,y])=>new T.Vector2(x*width,-y*width)))
 const g=new T.ExtrudeGeometry(shape,{depth:.058,bevelEnabled:true,bevelSize:.013,bevelThickness:.014,bevelSegments:1})
 const m=new T.MeshStandardMaterial({color:0x246e9c,metalness:.18,roughness:.57})
 const mesh=new T.Mesh(g,m);mesh.name='Blue relief on the blind stair core';mesh.castShadow=mesh.receiveShadow=true
 return mesh
}
