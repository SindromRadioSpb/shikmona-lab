import * as T from 'three'

/** Slanted rain occupies a moving volume outside the glazing; positions are in world metres. */
export function rainfall(){
 const vertices:number[]=[],seeds:number[]=[]
 let state=7
 const random=()=>((state=Math.imul(1664525,state)+1013904223|0)>>>0)/4294967296
 for(let i=0;i<1350;i++){
  const x=random()*24,y=random()*17,z=random()*24,a=random()
  vertices.push(x,y,z,x,y,z);seeds.push(a,a)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('seed',new T.Float32BufferAttribute(seeds,1))
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{clock:{value:0},nearEye:{value:new T.Vector3()}},
 vertexShader:`uniform float clock;uniform vec3 nearEye;attribute float seed;varying float alpha;
 void main(){
 vec3 p=position+vec3(-1.8,-8.4,1.15)*clock*(.89+seed*.22);
 p=nearEye+mod(p-nearEye,vec3(24.,17.,24.))-vec3(12.,8.,12.);
 // A floor-height cutoff avoids rain in tidal pools viewed from above.
 p+=float(gl_VertexID%2)*vec3(.025,.09+.13*seed,-.012);
 float dist=distance(p,cameraPosition);
 alpha=smoothstep(.6,3.,dist)*(1.-smoothstep(8.,15.,dist))*smoothstep(.1,.72,p.y)*(.045+.12*seed);
 vec2 delta=p.xz-vec2(11.9,2.65);float s=dot(delta,vec2(.145,-.98943)),t=dot(delta,vec2(-.98943,-.145));
 if(p.y<3.78&&s>-.4&&s<13.7&&t>-.3&&t<7.5)alpha=0.;
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`,fragmentShader:`varying float alpha;void main(){gl_FragColor=vec4(.82,.87,.92,alpha);}`})
 const lines=new T.LineSegments(g,mat);lines.frustumCulled=false
 return {lines,update(t:number,eye:T.Vector3){mat.uniforms.clock.value=t;mat.uniforms.nearEye.value.copy(eye)}}
}
