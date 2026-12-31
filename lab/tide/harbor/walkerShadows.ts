import * as T from 'three'

// Mobile rigs must not invalidate the large static map for the campus,
// trees and architecture. Render only the survey and trail actors from the
// light. Reuse the actual triangles below them for depth-tested reception.
// This pass has its own sampler budget, separate from the terrain shader.
export function walkerShadows(renderer:T.WebGLRenderer,land:T.Mesh,path:T.Mesh,actors:T.Group[],compact:boolean){
 const scene=new T.Scene()
 scene.matrixWorldAutoUpdate=false
 scene.children=actors
 const caster=new T.MeshDepthMaterial({side:T.DoubleSide})
 scene.overrideMaterial=caster
 const resolution=compact?768:1280
 const atlas=new T.WebGLRenderTarget(resolution,resolution,{
  minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false,
  depthTexture:new T.DepthTexture(resolution,resolution,T.UnsignedIntType)
 })
 const sun=new T.OrthographicCamera(-22,22,22,-22,1,146)
 const matrix=new T.Matrix4()
 const uniform={casterDepth:{value:atlas.depthTexture},sunFromWorld:{value:matrix},
  spacing:{value:1/resolution},opacityFactor:{value:.62}}
 const receiver=new T.ShaderMaterial({uniforms:uniform,side:T.DoubleSide,transparent:true,
  depthWrite:false,polygonOffset:true,polygonOffsetFactor:-.67,polygonOffsetUnits:-1,forceSinglePass:true,
  vertexShader:`uniform mat4 sunFromWorld;
   varying vec3 fromSun;
   void main(){
    vec4 w=modelMatrix*vec4(position,1.);
    fromSun=(sunFromWorld*w).xyz*.5+.5;
    gl_Position=projectionMatrix*viewMatrix*w;
   }`,
  fragmentShader:`uniform highp sampler2D casterDepth;
   uniform float spacing,opacityFactor;
   varying vec3 fromSun;
   void main(){
    vec2 uv=fromSun.xy;
    vec2 boundary=min(uv,1.-uv);
    float outside=min(boundary.x,boundary.y);
    if(outside<=.002)discard;
    float occ=0.;
    vec2 sub=fract(uv/spacing-.5);
    for(int i=-1;i<=2;i++)for(int j=-1;j<=2;j++){
     vec2 offset=vec2(float(i),float(j))-sub;
     vec2 w=max(vec2(0.),vec2(1.5)-abs(offset))*min(vec2(1.),vec2(2.)-abs(offset));
     float d=texture2D(casterDepth,uv+spacing*offset).r;
     occ+=w.x*w.y*step(d+.000035,fromSun.z);
    }
    vec2 norm=vec2(0.);
    for(int i=-1;i<=2;i++){
     vec2 d=abs(vec2(float(i))-sub);
     norm+=max(vec2(0.),vec2(1.5)-d)*min(vec2(1.),vec2(2.)-d);
    }
    occ/=norm.x*norm.y;
    if(occ<.002)discard;
    gl_FragColor=vec4(.006,.009,.018,occ*opacityFactor*smoothstep(.002,.07,outside));
   }`})
 const group=new T.Group()
 group.name='Trail / moving shadows';group.visible=false
 // Small grid of independently culled patches in the door-to-tell strip.
 // Positions stay in the coordinate frame shared with land and paving.
 function cover(source:T.Mesh,clip:boolean){
  source.updateWorldMatrix(true,false)
  const p=source.geometry.getAttribute('position'),ix=source.geometry.index!
  const point=new T.Vector3()
  const tiles=new Map<number,number[]>()
  for(let k=0;k<ix.count;k+=3){
   const a=ix.getX(k)
   point.fromBufferAttribute(p,a).applyMatrix4(source.matrixWorld)
   if(clip&&(point.z< -212||point.z> -40||point.x< -76||point.x>73))continue
   const key=Math.floor(point.x/21)+50*Math.floor(point.z/21)
   let list=tiles.get(key)
   if(!list){list=[];tiles.set(key,list)}
   list.push(a,ix.getX(k+1),ix.getX(k+2))
  }
  for(const indices of tiles.values()){
   const g=new T.BufferGeometry()
   const coords=new Float32Array(indices.length*3)
   indices.forEach((key,i)=>point.fromBufferAttribute(p,key).applyMatrix4(source.matrixWorld).toArray(coords,i*3))
   g.setAttribute('position',new T.BufferAttribute(coords,3))
   g.computeBoundingSphere()
   const patch=new T.Mesh(g,receiver)
   patch.name='Tel / shadow receiver';patch.layers.set(3)
   patch.renderOrder=-4
   group.add(patch)
  }
 }
 cover(land,true);cover(path,false)
 const center=new T.Vector3(),aim=new T.Vector3(),light=new T.Vector3(),last=new T.Vector3(Infinity,0,0)
 const frustum=new T.Frustum(),position=new T.Vector3()
 let lastTime=-1,lastSun=0
 function update(cam:T.PerspectiveCamera,time:number,day:boolean,sunRay:T.Vector3){
  const eye=cam.position
  group.visible=false
  if(!day||eye.x< -74||eye.x>85||eye.z< -223||eye.z> -33||eye.y>40)return
  cam.getWorldDirection(aim)
  center.copy(eye).addScaledVector(aim,10);center.y=Math.min(10,eye.y)
  const low=sunRay.y<12
  let near=false
  for(const actor of actors){
   for(const child of actor.children){
    if(!child.visible||!child.layers.isEnabled(0))continue
    position.setFromMatrixPosition(child.matrixWorld)
    if(position.distanceToSquared(center)<(low?35*35:23*23)){near=true;break}
   }
  }
  if(!near)return
  group.visible=true
  if(time===lastTime&&lastSun===sunRay.y&&last.distanceToSquared(center)<.05)return
  last.copy(center);lastTime=time;lastSun=sunRay.y
  center.x=Math.round(center.x*4)/4;center.z=Math.round(center.z*4)/4
  light.copy(sunRay).normalize()
  sun.position.copy(center).addScaledVector(light,71)
  sun.top=low?8:20;sun.bottom=-sun.top
  sun.updateProjectionMatrix();sun.lookAt(center);sun.updateMatrixWorld(true)
  matrix.multiplyMatrices(sun.projectionMatrix,sun.matrixWorldInverse)
  frustum.setFromProjectionMatrix(matrix)
  for(const patch of group.children)patch.visible=frustum.intersectsObject(patch)
  uniform.opacityFactor.value=low?.49:.54
  const target=renderer.getRenderTarget(),shadows=renderer.shadowMap.needsUpdate
  try{
   renderer.shadowMap.needsUpdate=false
   renderer.setRenderTarget(atlas)
   renderer.render(scene,sun)
  }finally{
   renderer.setRenderTarget(target);renderer.shadowMap.needsUpdate=shadows
  }
 }
 return {group,update,dispose(){scene.children=[];caster.dispose();atlas.dispose()}}
}
