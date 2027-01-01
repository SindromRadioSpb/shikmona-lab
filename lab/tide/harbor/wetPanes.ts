import * as T from 'three'

/** Animated water film and drops in the actual oblique plane of the glazing. */
export function wetPanes(){
 const group=new T.Group(),mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{t:{value:0}},
 vertexShader:'varying vec2 at;varying vec3 wp;void main(){at=uv;wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec2 at;varying vec3 wp;uniform float t;
 float rand(vec2 p){return fract(sin(dot(p,vec2(73.17,31.91)))*4583.64);}
 void main(){
 vec2 grid=vec2(at.x*21.,at.y*14.);vec2 id=floor(grid);float seed=rand(id);
 vec2 p=fract(grid)-.5; p.x-=(rand(id+2.)-.5)*.70;
 float drift=seed>.84?fract(t*(.07+.06*seed)+seed)-.5:seed-.5;
 p.y-=drift*.76; p.x+=.016*sin(drift*13.+seed*7.);
 vec2 q=p/vec2(.032+.038*seed,.046+.055*seed);
 float r=length(q);float edge=1.-smoothstep(.75,1.10,r);
 float shine=exp(-7.*dot(q-vec2(-.28,.4),q-vec2(-.28,.4)));
 float track=(1.-smoothstep(.006,.025,abs(p.x)))*smoothstep(.04,.24,p.y)*step(.84,seed);
 vec3 eye=normalize(cameraPosition-wp);float rim=pow(1.-abs(dot(eye,vec3(.36,0.,.93))),3.);
 gl_FragColor=vec4(mix(vec3(.25,.39,.45),vec3(1.),shine),edge*(.18+.55*shine)+track*.075+.014+rim*.03);
 #include <colorspace_fragment>
 }`})
 for(const [a,b] of [[-2.6,-1.65],[-1.65,-.43],[-.43,.84],[.84,2.12],[2.12,3]]){
  const points=[[a,.69],[b,.69],[b,2.25+.18*(b+2.6)],[a,2.25+.18*(a+2.6)]]
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points.flatMap(([x,z])=>[x+.06,z-1.1175,-(1.75+.39*x+1.09)]),3))
  g.setAttribute('uv',new T.Float32BufferAttribute([0,0,b-a,0,b-a,1,0,1],2));g.setIndex([0,1,2,0,2,3]);group.add(new T.Mesh(g,mat))
 }
 return {group,material:mat}
}
