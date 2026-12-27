import * as T from 'three'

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
 for(const [x,z] of [[10.8,1.8],[13.03,.47],[14.26,-11.4],[10.98,-7.92],[-4.4,8.0],[4.72,7.9]])
  sites.push([x,z,.82])
 const positions:number[]=[],motions:number[]=[],seeds:number[]=[]
 for(const [x,z,force] of sites){
  const skew=rand()*.28-.14
  for(let j=0;j<29;j++){
   const fan=rand()**1.15
   positions.push(x+rand()*.20,z+rand()*.48-.24,force)
   motions.push(.16+rand()*.80+fan*.48,(1.18+fan*2.50)*force,skew+(rand()-.5)*1.75)
   seeds.push(rand()*.29,rand(),.012+.037*rand()**1.55)
  }
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geometry.setAttribute('launch',new T.Float32BufferAttribute(motions,3))
 geometry.setAttribute('drop',new T.Float32BufferAttribute(seeds,3))
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{
  clock,day,size:{value:900}},vertexShader:`uniform float clock,day,size;
  attribute vec3 launch,drop;varying float opacity;
  void main(){
   vec2 xz=position.xy;
   float phase=xz.x*.58+xz.y*.13+clock*1.15+.46*sin(xz.y*.18+xz.x*.05);
   float age=mod(phase-1.26+6.28318,6.28318)/1.15-drop.x;
   float strength=mix(1.,.72,day),speed=launch.y*strength;
   float duration=2.*speed/9.81;
   float h=age*speed-4.905*age*age;
   float t=clamp(age,0.,duration);
   vec3 at=vec3(xz.x+t*launch.x,h+.025,xz.y+t*launch.z);
   vec4 mv=viewMatrix*modelMatrix*vec4(at,1.);
   gl_Position=projectionMatrix*mv;
   float pixels=size*.5*projectionMatrix[1][1]*drop.z/max(.1,-mv.z);
   gl_PointSize=clamp(pixels,1.,7.);
   float visible=smoothstep(0.,.075,age)*(1.-smoothstep(duration*.65,duration,age));
   float burst=smoothstep(-.21,.73,sin(xz.x*.16+xz.y*.057+clock*.39)+.34*cos(clock*.68+xz.y*.12));
   opacity=visible*burst*smoothstep(.12,1.05,pixels)*(.33+.44*drop.y)*mix(1.,.76,day);
  }`,fragmentShader:`varying float opacity;void main(){
   vec2 q=(gl_PointCoord-.5)*2.;float r=dot(q,q);
   if(r>1.||opacity<.004)discard;
   gl_FragColor=vec4(vec3(.73,.81,.82),opacity*(1.-smoothstep(.26,1.,r)));
   #include <colorspace_fragment>
  }`})
 const points=new T.Points(geometry,material);points.name='Breaking crests at exposed reef';points.frustumCulled=false
 const pixels=new T.Vector2()
 points.onBeforeRender=renderer=>{renderer.getDrawingBufferSize(pixels);material.uniforms.size.value=pixels.y}
 return points
}
