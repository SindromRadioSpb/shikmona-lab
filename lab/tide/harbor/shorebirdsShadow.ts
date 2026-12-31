import * as T from 'three'
import type {Surface} from './navigation'

// The site's broad sun map is static and too coarse to resolve toes.
// Project the animated silhouette onto a local piece of the original
// terrain. The opaque sea still depth-tests the shadow in a rising wave.
export function shorebirdShadows(count:number,floor:Surface){
 const segments=8,side=segments+1,step=.04
 const ids:number[]=[],indices:number[]=[]
 const g=new T.BufferGeometry()
 const p=new T.BufferAttribute(new Float32Array(count*side*side*3),3).setUsage(T.DynamicDrawUsage)
 for(let i=0;i<count;i++)for(let a=0;a<side;a++)for(let b=0;b<side;b++){
  const k=ids.length;ids.push(i)
  if(a&&b)indices.push(k-side-1,k-side,k-1,k-1,k-side,k)
 }
 g.setAttribute('position',p);g.setAttribute('birdIndex',new T.Float32BufferAttribute(ids,1))
 g.setIndex(indices)
 const shapes=Array.from({length:count*5},()=>new T.Vector4())
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,
  polygonOffsetFactor:-1,polygonOffsetUnits:-1,uniforms:{shapes:{value:shapes}},
  vertexShader:`
   attribute float birdIndex;
   varying vec2 meter;
   flat varying int base;
   void main(){
    base=int(birdIndex)*5;
    meter=position.xz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,fragmentShader:`
   uniform vec4 shapes[${count*5}];
   varying vec2 meter;
   flat varying int base;
   float line(vec4 ends,float r,float r2,float blur){
    vec2 axis=ends.zw-ends.xy;
    float along=clamp(dot(meter-ends.xy,axis)/max(.0000001,dot(axis,axis)),0.,1.);
    float d=length(meter-ends.xy-axis*along)-mix(r,r2,along);
    return 1.-smoothstep(-blur,blur,d);
   }
   void main(){
    vec4 body=shapes[base],neck=shapes[base+1],legs=shapes[base+2];
    vec4 pose=shapes[base+3],beak=shapes[base+4];
    float aa=min(.027,length(fwidth(meter))*.51);
    float shade=max(line(body,.008,.036,.007+aa),line(neck,.032,.019,.007+aa));
    shade=max(shade,line(beak,.003,.002,.004+aa));
    vec2 hip=mix(body.xy,body.zw,.81);
    shade=max(shade,.86*max(line(vec4(hip,legs.xy),.003,.002,.002+aa),
     line(vec4(hip,legs.zw),.003,.002,.002+aa)));
    float foot=max(0.,1.-min(length(meter-legs.xy),length(meter-legs.zw))/.014);
    float ambient=1.-smoothstep(.001,.083,length(meter-pose.xy));
    float alpha=max(pose.z*shade,.44*foot+.21*ambient)*pose.w;
    gl_FragColor=vec4(.017,.014,.013,alpha);
   }`})
 const mesh=new T.Mesh(g,material)
 mesh.name='Sanderlings / grounding'
 mesh.layers.set(3)
 g.boundingSphere=new T.Sphere(new T.Vector3(28.5,0,-56.5),3)
 const centres=Array.from({length:count},()=>new T.Vector2())
 const v=new T.Vector3()
 function place(i:number,root:T.Matrix4,torso:T.Matrix4,head:T.Matrix4,left:T.Matrix4,right:T.Matrix4,
    ground:number,air:number,clear:boolean){
  const n=i*5,base=centres[i],x=root.elements[12],z=root.elements[14]
  const alpha=1-T.MathUtils.smoothstep(air,.005,.125)
  shapes[n+3].set(x,z,clear?.65:.16,alpha)
  if(!alpha)return
  const cx=Math.round((x-.035)/step)*step,cz=Math.round((z+.05)/step)*step
  if(cx!==base.x||cz!==base.y){
   base.set(cx,cz)
   for(let a=0;a<side;a++)for(let b=0;b<side;b++){
    const X=cx+step*(a-segments/2),Z=cz+step*(b-segments/2)
    p.setXYZ(i*side*side+a*side+b,X,floor(X,Z)+.00065,Z)
   }
   p.needsUpdate=true
  }
  function project(part:T.Matrix4,u:number,h:number){
   v.set(u,h,0).applyMatrix4(part).multiplyScalar(.001).applyMatrix4(root)
   const height=Math.max(0,v.y-ground)
   v.x-=height*.41;v.z+=height*.61
  }
  project(torso,-85,-5)
  shapes[n].set(v.x,v.z,0,0)
  project(torso,9,0)
  shapes[n].z=v.x;shapes[n].w=v.z
  shapes[n+1].set(v.x,v.z,0,0)
  project(head,53,28)
  shapes[n+1].z=v.x;shapes[n+1].w=v.z
  shapes[n+4].set(v.x,v.z,0,0)
  project(head,101,9)
  shapes[n+4].z=v.x;shapes[n+4].w=v.z
  project(left,0,0)
  shapes[n+2].set(v.x,v.z,0,0)
  project(right,0,0)
  shapes[n+2].z=v.x;shapes[n+2].w=v.z
 }
 return {mesh,place}
}
