import * as T from 'three'
import {marineFog} from './marineSeaOuter'
import {sailingPoint,offshoreHeight} from './sloopCourse'

// Transparent wake follows previous points on the course, including in
// turns. No propeller plumes when travelling under sail.
export function sloopWake(compact:boolean){
 const rows=compact?42:79,cols=compact?12:24
 const geom=new T.BufferGeometry(),idx:number[]=[],uv:number[]=[]
 const pos=new T.Float32BufferAttribute(new Float32Array((rows+1)*(cols+1)*3),3)
 pos.setUsage(T.DynamicDrawUsage)
 for(let i=0;i<=rows;i++){
  const u=i/rows,d=21*u+32*u*u
  for(let j=0;j<=cols;j++){
   const k=i*(cols+1)+j
   uv.push(d,(2*j/cols-1)*(1.12+.362*d))
   if(i&&j)idx.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1)
  }
 }
 geom.setIndex(idx);geom.setAttribute('position',pos);geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geom.boundingSphere=new T.Sphere(new T.Vector3(),58)
 const material=new T.MeshBasicMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true})
 const trail={value:0},light={value:1}
 material.onBeforeCompile=s=>{
  s.uniforms.pathDistance=trail;s.uniforms.sailDay=light
  s.vertexShader='varying vec2 wakeAt;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwakeAt=uv;')
  s.fragmentShader=`varying vec2 wakeAt;uniform float pathDistance,sailDay;
   float randomTip(vec2 p){
    vec3 r=fract(p.xyx*.1031);r+=dot(r,r.yzx+33.33);
    return fract((r.x+r.y)*r.z);
   }
   float rip(vec2 p){
    vec2 a=floor(p),m=fract(p);m=m*m*(3.-2.*m);
    return mix(mix(randomTip(a),randomTip(a+vec2(1,0)),m.x),
               mix(randomTip(a+vec2(0,1)),randomTip(a+1.),m.x),m.y);
   }
  `+s.fragmentShader.replace('#include <color_fragment>',`
   float d=wakeAt.x,w=abs(wakeAt.y),age=max(0.,d-11.4);
   vec2 q=wakeAt-vec2(pathDistance,0.);
   float shape=rip(q*vec2(1.61,2.02));
   float speck=rip(q*vec2(7.7,16.)+2.2*shape);
   float lace=rip(q*vec2(20.3,31.)-speck);
   float v=(shape-.5)*.34+(speck-.5)*.148;
   float foam=smoothstep(.21,.68,.37*shape+.41*speck+.22*lace);
   float hull=min(1.963,.092+.51*d-.034*d*d+.000521*d*d*d);
   float fore=mix(hull,.328*d+.52,smoothstep(2.35,6.46,d));
   float front=exp(-abs(w-fore+v)/(.133+.016*d))*(1.-smoothstep(6.,39.,d));
   float forward=exp(-abs(w-hull+v*.75)/.255)*(1.-smoothstep(7.37,13.8,d));
   float stern=exp(-abs(w-1.43-.182*age+1.34*v)/(.34+.021*age))*smoothstep(9.,12.7,d)*(1.-smoothstep(17.,46.,d));
   float streaks=smoothstep(.24,.98,cos(.96*d+.3*w*w/(1.+age*.15)+v*1.85));
   float disturbance=exp(-.54*w/(1.+.04*age))*streaks*smoothstep(9.,13.,d)*(1.-smoothstep(19.,49.,d));
   float white=clamp((front*.62+.89*forward+.81*stern+.27*disturbance)*(.18+.82*foam),0.,.96);
   float shade=(1.-smoothstep(1.72,3.35,w))*smoothstep(.6,6.,d)*(1.-smoothstep(11.,14.,d))*.64;
   float total=white+(1.-white)*shade;
   float mask=1.-smoothstep(.64+.362*d,1.119+.362*d,w);
   diffuseColor=vec4(mix(vec3(.005,.022,.033),mix(vec3(.51,.6,.68),vec3(.86,.95,1.),sailDay),
     white/max(.001,total)),total*mask*smoothstep(.03,.97,d));
  `).replace('#include <fog_fragment>',marineFog)
 }
 const mesh=new T.Mesh(geom,material)
 mesh.name='Gal / bow wave and stern quarter wake';mesh.layers.set(3)
 const station=new T.Vector3()
 function update(distance:number,time:number,day:boolean,origin:T.Vector3){
  trail.value=distance;light.value=day?1:0
  for(let i=0;i<=rows;i++){
   const d=uv[i*(cols+1)*2]
   sailingPoint(distance+5.974-d,station)
   const a=Math.sin(station.z),b=Math.cos(station.z)
   for(let j=0;j<=cols;j++){
    const k=i*(cols+1)+j,v=uv[k*2+1]
    const x=station.x-a*v,z=station.y+b*v
    const water=offshoreHeight(x,z,time,day)
    const curl=.103*Math.exp(-Math.abs(Math.abs(v)-.34*d-.33)*2.7)*(1-T.MathUtils.smoothstep(d,3,12))
    pos.setXYZ(k,x-origin.x,water+curl+.023,z-origin.z)
   }
  }
  pos.needsUpdate=true
 }
 return {mesh,update}
}
