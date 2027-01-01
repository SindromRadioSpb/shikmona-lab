import * as T from 'three'
import {machine,type bicycle} from './cycleBike'

/** Project the moving limbs and bike onto the instantaneous road plane.
 * The campus sun map is static and cannot track an actor this far away. */
export function rollingShade(frame:T.Group,rider:T.Object3D,bike:ReturnType<typeof bicycle>){
 const links:[T.Object3D,T.Object3D,number][]=[]
 const bone=(name:string)=>rider.getObjectByName(name)!
 function segment(a:string,b:string,r:number){links.push([bone(a),bone(b),r])}
 segment('Hips','Spine02',.166);segment('Spine02','Spine',.157)
 segment('Spine','neck',.143);segment('neck','Head',.082)
 for(const side of ['Left','Right']){
  segment(side+'Arm',side+'ForeArm',.057)
  segment(side+'ForeArm',side+'Hand',.044)
  segment(side+'UpLeg',side+'Leg',.089)
  segment(side+'Leg',side+'Foot',.058)
  segment(side+'Foot',side+'ToeBase',.062)
 }
 const crown=rider.getObjectByName('Cycle / vented helmet and sun glasses')!
 const n=links.length+8,limbs=new Float32Array(n*8)
 const sun={value:.54},weave=new T.Vector2()
 const mat=new T.ShaderMaterial({name:'Cycle / contact',transparent:true,depthWrite:false,
  uniforms:{alpha:sun,castSlope:{value:weave},links:{value:limbs}},
  vertexShader:`varying vec2 p;
   void main(){
    p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`varying vec2 p;
   uniform vec4 links[${n*2}];uniform vec2 castSlope;uniform float alpha;
   float rim(float centre){
    vec2 q=p-vec2(0.,centre);
    float divisor=castSlope.x<0.?min(-.0001,castSlope.x):max(.0001,castSlope.x);
    float u=clamp(q.x/divisor,0.,.702);
    float radial=length(vec2(u-.351,q.y-u*castSlope.y));
    float edge=abs(radial-.351)*max(.15,min(1.,abs(castSlope.x)));
    float stroke=1.-smoothstep(.005,.036,edge);
    return stroke*(1.-smoothstep(.006,.038,abs(q.x-u*castSlope.x)));
   }
   void main(){
    float shade=0.;
    for(int i=0;i<${n*2};i+=2){
     vec4 a=links[i],b=links[i+1];vec2 v=b.xy-a.xy;
     float t=clamp(dot(p-a.xy,v)/max(.000001,dot(v,v)),0.,1.);
     float d=length(p-a.xy-t*v),blur=.008+.031*mix(a.z,b.z,t);
     shade=max(shade,1.-smoothstep(a.w-blur,a.w+blur,d));
    }
    float contact=length(vec2(abs(p.x)*1.98,abs(abs(p.y-.102)-.544)));
    float tyre=1.-smoothstep(.028,.129,contact);
    float ambient=.21*(1.-smoothstep(.08,1.,length(vec2(p.x*2.9,(p.y-.08)/.89))));
    float occ=max(max(tyre*.86,ambient),alpha*max(shade,max(rim(-.442),rim(.646))));
    gl_FragColor=vec4(.012,.012,.013,occ);
   }`})
 const shadow=new T.Mesh(new T.PlaneGeometry(5.37,6.73).rotateX(-Math.PI/2),mat)
 shadow.position.y=.003;shadow.name='Cycle / moving shadow'
 frame.add(shadow)
 const inv=new T.Matrix4(),matrix=new T.Matrix4(),delta=new T.Vector3(),q=new T.Quaternion()
 const p=new T.Vector3(),v=new T.Vector3()
 let cursor=0,sx=0,sz=0
 function write(r:number){
  limbs[cursor++]=p.x+p.y*sx;limbs[cursor++]=p.z+p.y*sz
  limbs[cursor++]=p.y;limbs[cursor++]=r
 }
 function point(obj:T.Object3D,r:number){
  p.setFromMatrixPosition(obj.matrixWorld).applyMatrix4(inv);write(r)
 }
 function frameLink(a:number[],b:number[],r:number){
  p.fromArray(a).applyMatrix4(matrix);write(r)
  p.fromArray(b).applyMatrix4(matrix);write(r)
 }
 const parts:[number[],number[],number][]=[
  [[0,.351,-.442],machine.seat,.026],[[0,.351,-.442],[0,.289,0],.018],
  [[0,.289,0],machine.seat,.031],[[0,.289,0],[0,.823,.47],.029],
  [[0,.791,-.145],[0,.851,.47],.024],[[0,.351,.646],machine.handle,.024],
  [[-.34,1.049,.451],[.34,1.049,.451],.015]
 ]
 function update(day:boolean,light?:T.DirectionalLight){
  inv.copy(frame.matrixWorld).invert()
  if(light)delta.subVectors(light.position,light.target.position)
  else delta.set(35,78,-53)
  delta.normalize().applyQuaternion(frame.getWorldQuaternion(q).invert())
  sx=-delta.x/Math.max(.48,delta.y);sz=-delta.z/Math.max(.48,delta.y)
  sun.value=day?.58:.15
  cursor=0
  for(const [a,b,r] of links){point(a,r);point(b,r)}
  point(bone('Head'),.11)
  p.set(0,1.704,0).applyMatrix4(crown.matrixWorld).applyMatrix4(inv);write(.11)
  matrix.multiplyMatrices(inv,bike.group.matrixWorld)
  for(const [a,b,r] of parts)frameLink(a,b,r)
  v.set(0,1,0).applyMatrix4(matrix)
  weave.set(v.x+v.y*sx,v.z+v.y*sz)
 }
 return {shadow,update}
}
