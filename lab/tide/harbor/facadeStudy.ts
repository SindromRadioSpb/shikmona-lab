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
 // Brackets terminate on the actual metal sill and on the folded lip of
 // each sunshade. Values are the unsurveyed GLB dimensions, not a guess
 // from the projected screen width. The hinge transformation is applied
 // to the stays together with the glazing and its corresponding panels.
 for(const [cx,cz,w,d,sill,lip,root,tipX,tipZ] of [
  [8.6,.30,32.10,19.10,7.416,8.363,8.863,25.83,11.03],
  [8.7,.15,32.60,19.50,14.507,15.223,15.728,25.98,10.98]
 ]){
  for(const end of [false,true]){
   const half=(end?d:w)/2,count=Math.round(2*half/1.46)
   const front=end?tipX:tipZ,wall=end?cx+w/2:cz+d/2
   const pt=(u:number,r:number,y:number)=>end?p(r,y,cz+u):p(cx+u,y,r)
   const reach=end?d/2+.41:w/2+.42
   // Thin hem along the lower edge, interrupted at the original pan joints.
   const panels=Math.round(reach*2/2.75)
   for(let k=0;k<panels;k++){
    const a=-reach+2*reach*k/panels,b=-reach+2*reach*(k+1)/panels
    bar(pt(a+.02,front,lip-.038),pt(b-.02,front,lip-.038),.028,metals,4)
   }
   for(let j=0;j<=count;j++){
    const u=half*(j*2/count-1)
    const toe=pt(u,wall+.026,sill+.026),nose=pt(u,front-.047,lip-.038)
    bar(toe,nose,.032,metals,4)
    bar(pt(u,wall+.026,root-.08),toe,.025,metals,4)
    bar(pt(u,wall+.026,root-.08),pt(u,front-.78,root+.003),.028,metals,4)
    if(j%2===0)bar(pt(u,front-.78,root+.003),nose,.027,metals,4)
    if((j+Number(end))%8===3)curve([
     pt(u+.06,front-.77,root+.045),pt(u+.11,front-.76,lip-.14),
     pt(u+.16,front-.80,sill-.11),pt(u+.07,front-.84,sill-.24),
     pt(u-.075,front-.84,sill-.16)],.014,oxidized)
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
