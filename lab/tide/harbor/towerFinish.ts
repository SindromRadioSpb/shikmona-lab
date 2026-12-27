import * as T from 'three'
import {fieldTower} from './fieldTower'

/** Radiused edges retain the photographed panel silhouette. The cap and its mast stay at the original datum. */
export async function towerFinish(){
 const group=new T.Group()
 const elevation=[[21.55,1.30],[21.60,1.36],[22.55,2.50],[22.63,2.57],[22.72,2.59],
  [24.47,2.59],[24.57,2.58],[24.65,2.53],[25.74,1.62],[25.84,1.55],[26.04,.86],[26.08,.81]]
 const corners=Array.from({length:8},(_,i)=>new T.Vector2(Math.cos(Math.PI/8+i*Math.PI/4),-Math.sin(Math.PI/8+i*Math.PI/4)))
 const loop:T.Vector2[]=[]
 for(let i=0;i<8;i++){
  const a=corners[i],b=corners[(i+1)%8],c=corners[(i+2)%8]
  loop.push(a.clone().lerp(b,.038),a.clone().lerp(b,.11),a.clone().lerp(b,.89),a.clone().lerp(b,.962))
  const bend=new T.QuadraticBezierCurve(a.clone().lerp(b,.962),b,b.clone().lerp(c,.038))
  loop.push(bend.getPoint(.33),bend.getPoint(.67))
 }
 const vertices:number[]=[],uv:number[]=[],faces:number[]=[]
 for(let j=0;j<elevation.length;j++)for(let i=0;i<loop.length;i++){
  const [y,r]=elevation[j],a=loop[i];vertices.push(4+a.x*r,y,-1+a.y*r);uv.push(i/loop.length,(y-21.55)/4.53)
  if(j){const p=(j-1)*loop.length+i,q=(j-1)*loop.length+(i+1)%loop.length
   faces.push(p,q,p+loop.length,p+loop.length,q,q+loop.length)}
 }
 const surface=new T.BufferGeometry()
 surface.setAttribute('position',new T.Float32BufferAttribute(vertices,3));surface.setAttribute('uv',new T.Float32BufferAttribute(uv,2));surface.setIndex(faces);surface.computeVertexNormals()
 const paint=new T.MeshStandardMaterial({color:0xe2e0d3,roughness:.67,metalness:.035,side:T.DoubleSide})
 paint.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 enclosurePoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nenclosurePoint=position;')
  s.fragmentShader='varying vec3 enclosurePoint;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec3 p=enclosurePoint;
   float streak=sin(p.x*29.+p.z*19.+sin(p.z*2.7))*.5+.5;
   float splash=1.-smoothstep(21.65,23.08,p.y);
   diffuseColor.rgb*=.96+.04*sin(p.z*3.8+p.x*.7)-.115*splash-.045*splash*streak;
   float joint=1.-smoothstep(.012,.035,abs(p.y-24.55));
   diffuseColor.rgb*=1.-.19*joint;`)
 }
 const casing=new T.Mesh(surface,paint);casing.castShadow=casing.receiveShadow=true;group.add(casing)
 const cap=new T.Mesh(new T.CylinderGeometry(.83,.84,.032,8,1,false,Math.PI/8),paint);cap.position.set(4,26.075,-1);group.add(cap)
 group.add(await fieldTower())
 return group
}
