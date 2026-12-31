import * as T from 'three'
import type {Surface} from './navigation'
import {tell,telPoint} from './telCut'
import {gardenRandom} from './gardenSprigs'

/** Plain galvanised uprights and thin welded mesh around the excavation.
 * The same ribbon supplies collision triangles in the walking model. */
export function excavationFence(floor:Surface){
 const random=gardenRandom(5378)
 const {h,w}=tell
 const group=new T.Group()
 group.name='Tel / conservation perimeter'
 const posts:T.Matrix4[]=[],mounts:T.Matrix4[]=[],pos:number[]=[],uv:number[]=[],indices:number[]=[]
 const rectangle=[[-w,-h],[w,-h],[w,h],[-w,h],[-w,-h]]
 const scale=new T.Vector3(),q=new T.Quaternion(),v=new T.Vector3(),tilt=new T.Euler()
 for(let k=0;k<4;k++){
  const [a,b]=rectangle[k],[c,d]=rectangle[k+1],length=Math.hypot(c-a,d-b)
  const count=Math.ceil(length/2.54)
  const point=(f:number)=>{
   const {x,z}=telPoint(a+(c-a)*f,b+(d-b)*f)
   return new T.Vector3(x,floor(x,z),z)
  }
  for(let i=0;i<count;i++){
   const from=point(i/count),to=point((i+1)/count)
   const height=1.19+random()*.038
   const post=from.clone()
   post.y+=height/2-.07
   q.setFromEuler(tilt.set((random()-.5)*.013,-tell.angle,(random()-.5)*.017))
   posts.push(new T.Matrix4().compose(post,q,scale.set(.052,height+.18,.052)))
   for(const y of [.18,.94]){
    v.copy(from);v.y+=y
    mounts.push(new T.Matrix4().compose(v,q,scale.set(.057,.038,.074)))
   }
   for(let j=0;j<=5;j++){
    const f=j/5,p=point((i+f)/count),top=T.MathUtils.lerp(from.y,to.y,f)+1.11-.024*Math.sin(Math.PI*f)
    const n=pos.length/3
    pos.push(p.x,p.y-.16,p.z,p.x,top,p.z)
    const s=(i+f)*length/count
    uv.push(s,p.y-top-.16,s,0)
    if(j)indices.push(n-2,n-1,n,n,n-1,n+1)
   }
  }
 }
 const surface=new T.BufferGeometry()
 surface.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 surface.setAttribute('uv',new T.Float32BufferAttribute(uv,2));surface.setIndex(indices)
 surface.computeVertexNormals()
 const net=new T.MeshStandardMaterial({color:0x5b584e,metalness:.47,roughness:.64,side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true})
 net.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec2 measure;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nmeasure=uv;')
  shader.fragmentShader='varying vec2 measure;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 q=measure*vec2(9.25,7.5);
    vec2 px=max(vec2(.012),fwidth(q));
    vec2 line=abs(fract(q+.5)-.5);
    vec2 wire=mix(1.-smoothstep(vec2(.006),.013+.57*px,line),vec2(.024),smoothstep(.48,1.35,px));
    wire=mix(wire*min(vec2(1.),.041/px),vec2(.03),smoothstep(.44,1.2,px));
    float edge=1.-smoothstep(.002,.008+fwidth(measure.y),abs(measure.y));
    diffuseColor.a=clamp(max(edge,wire.x+wire.y),.0,.87)*smoothstep(-1.24,-1.08,measure.y);`)
 }
 const curtain=new T.Mesh(surface,net);curtain.name='Tel / wire mesh';group.add(curtain)
 for(const [i,list] of [posts,mounts].entries()){
  const batch=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({color:i?0x3c362d:0x847d70,metalness:.42,roughness:.63}),list.length)
  list.forEach((m,k)=>batch.setMatrixAt(k,m))
  batch.name=i?'Tel / retaining clips':'Tel / fence posts'
  batch.receiveShadow=batch.castShadow=true
  group.add(batch)
 }
 return group
}
