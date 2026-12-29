import * as T from 'three'
import {contactGLSL} from './marineMesh'

/** Short, localized sheets of broken water at exposed stone lips. All airborne
 * drops start at the contact and share the phase of the incoming swell. */
export function impactSpray(reefHeight:(x:number,z:number)=>number,clock:{value:number},day:{value:number}){
 let seed=61537
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
 const sites:[number,number,number][]=[]
 const directions=[[1,0],[.86,.5],[.86,-.5]]
 for(let i=0;i<11000&&sites.length<68;i++){
  const x=-39+rand()*118,z=-115+rand()*187,y=reefHeight(x,z)
  if(y<-.03||y>.35||Math.hypot((x-81)*.8,z+119)<11)continue
  // Only exposed lips which face a drop into deeper water can launch a spray.
  if(directions.every(([dx,dz])=>reefHeight(x+dx*.65,z+dz*.65)>y-.24))continue
  if(sites.some(([sx,sz])=>Math.hypot(x-sx,z-sz)<3.2))continue
  sites.push([x,z,.56+.49*rand()])
 }
 const positions:number[]=[],motions:number[]=[],seeds:number[]=[]
 for(const [x,z,force] of sites){
  const skew=rand()*.28-.14
  for(let j=0;j<29;j++){
   const fan=rand()**1.15
   positions.push(x+rand()*.20,z+rand()*.48-.24,0)
   motions.push(.16+rand()*.80+fan*.48,(1.18+fan*2.50)*force,skew+(rand()-.5)*1.75)
   seeds.push(rand()*.29,rand(),.012+.037*rand()**1.55)
  }
 }
 // Jets share a launch point and local direction, with the smallest
 // droplets entrained in the fastest part of each fan. Position.z
 // records the elevation of the rebound above mean water level.
 const jet=(x:number,z:number,nx:number,nz:number,width:number,power:number,count:number)=>{
  for(let i=0;i<count;i++){
   const centre=(rand()-.5)*width,delay=rand()*.21
   const energy=power*(.55+.45*rand()),side=(rand()-.5)*1.52
   for(let j=0;j<12;j++){
    const offset=centre+.104*(rand()-.5),fan=rand()
    const speed=energy*(.25+rand()*1.05),skew=side+.77*(rand()-.5)
    positions.push(x-nz*offset+.044*nx,z+nx*offset+.044*nz,.13+.094*rand())
    motions.push(speed*nx-skew*nz,(2.05+fan*1.82)*energy,speed*nz+skew*nx)
    seeds.push(delay+.082*rand(),rand(),.0035+.019*(1.-fan)*rand())
   }
  }
 }
 jet(12.821,.448,1,0,1.42,1.14,30)
 jet(12.44,-.299,0,-1,.61,1.02,16)
 jet(14.258,-11.09,.989,.145,1.08,1.16,23)
 jet(4.64,7.7,1,0,1.39,1.07,19)
 for(const s of [3.8,5.05,6.7,7.56,9.8,11.4,12.8])
  jet(11.59+.145*s,2.605-.98943*s,.98943,.145,.79,.79,7)
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geometry.setAttribute('launch',new T.Float32BufferAttribute(motions,3))
 geometry.setAttribute('drop',new T.Float32BufferAttribute(seeds,3))
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{
  clock,day,size:{value:900}},vertexShader:`uniform float clock,day,size;
  ${contactGLSL}
  attribute vec3 launch,drop;varying float opacity;
  varying vec3 trail;
  void main(){
   vec2 xz=position.xy;
   float phase=incomingPhase(xz,clock);
   float pier=step(.01,position.z);
   float age=mod(phase-1.26+.31*pier+6.28318,6.28318)/1.15-drop.x;
   float strength=mix(1.,.72+.12*pier,day),speed=launch.y*strength;
   float duration=2.*speed/9.81;
   float h=age*speed-4.905*age*age;
   float t=clamp(age,0.,duration);
   vec3 at=vec3(xz.x+t*launch.x,h+.025+position.z,xz.y+t*launch.z);
   vec4 mv=viewMatrix*modelMatrix*vec4(at,1.);
   gl_Position=projectionMatrix*mv;
   // Project the ballistic velocity over a short exposure. A backlit
   // airborne drop becomes a soft streak instead of a frozen white dot.
   float projection=size*.5*projectionMatrix[1][1]/max(.1,-mv.z);
   vec3 velocity=mat3(modelViewMatrix)*vec3(launch.x,speed-9.81*t,launch.z);
   vec2 projected=(velocity.xy+mv.xy*velocity.z/max(.1,-mv.z))*vec2(1.,-1.);
   float lengthPx=length(projected);
   float pixels=projection*drop.z;
   float blur=min(5.5,lengthPx*projection/165.);
   gl_PointSize=clamp(pixels+blur,1.,11.);
   trail=vec3(lengthPx>.0001?projected/lengthPx:vec2(1.,0.),1.+blur/max(1.35,pixels));
   float visible=smoothstep(0.,.075,age)*(1.-smoothstep(duration*.65,duration,age));
   float burst=smoothstep(-.21,.73,sin(xz.x*.16+xz.y*.057+clock*.39)+.34*cos(clock*.68+xz.y*.12));
   opacity=visible*mix(burst,.56+.44*burst,pier)*smoothstep(.12,1.05,pixels)*(.41+.49*drop.y)*mix(1.,.86,day);
   opacity/=sqrt(trail.z);
  }`,fragmentShader:`varying float opacity;varying vec3 trail;void main(){
   vec2 q=(gl_PointCoord-.5)*2.;
   vec2 d=vec2(dot(q,trail.xy),dot(q,vec2(-trail.y,trail.x))*trail.z);
   float r=dot(d,d);
   if(r>1.||opacity<.004)discard;
   gl_FragColor=vec4(vec3(.83,.91,.92)*(1.13-.29*d.x),opacity*(1.-smoothstep(.26,1.,r)));
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`})
 const points=new T.Points(geometry,material);points.name='Breaking crests at exposed reef';points.frustumCulled=false
 const viewport=new T.Vector4()
 points.onBeforeRender=renderer=>{renderer.getCurrentViewport(viewport);material.uniforms.size.value=viewport.w}
 return points
}
