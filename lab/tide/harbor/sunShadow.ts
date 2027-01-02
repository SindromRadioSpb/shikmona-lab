import * as T from 'three'
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js'

/** Sun and sky visibility for the whole walk in one depth atlas.
 *
 *  near | mid     three nested sun windows around the visitor or the subject
 *  far  | sky     and one view straight down, used for ambient grounding
 *
 * Terrain and sea shaders sit at the 16 sampler limit, so every window has to
 * share the single comparison sampler three.js already binds for the sun.
 * Windows are snapped to whole texels and redrawn only when the visitor has
 * left the middle of one, so edges never swim. People are drawn every frame
 * over a stored copy of the static depth, which costs no campus triangles. */

/** Distance of the light plane from the world origin. Shared by all windows,
 * so a single depth can be compared in any of them. */
export const sunReach=600
export const skyTop=60,skyRange=90

/** Passed through the otherwise unused map size of the directional shadow.
 * The uniform is declared as a matrix in coastalLight.ts. */
class Windows extends T.Vector2{
 readonly elements=new Float32Array(16)
}
type Layer={camera:T.OrthographicCamera,half:number,x:number,y:number,next:[number,number],stale:boolean,store:T.WebGLRenderTarget,column:number,row:number}

/** Recentre a window only after a quarter of it has been walked. */
export function snapWindow(value:number,current:number,half:number,texels:number,force:boolean){
 if(!force&&Math.abs(value-current)<=half*.25)return current
 const step=2*half/texels*8
 return Math.round(value/step)*step
}
/** Half-width of the sharpest window. Long lenses look at a distant subject:
 * cover what the frame shows, not the metres around the tripod. */
export function subjectWindow(distance:number,fov:number,aspect:number){
 return T.MathUtils.clamp(distance*Math.tan(fov*Math.PI/360)*Math.max(1,aspect)*.72,15,62)
}

export function sunShadow(renderer:T.WebGLRenderer,scene:T.Scene,sun:T.DirectionalLight,compact:boolean){
 const n=compact?1024:renderer.capabilities.maxTextureSize>=4096?2048:1024
 const plate=(size:number,compare:boolean)=>{
  const depthTexture=new T.DepthTexture(size,size,T.UnsignedIntType)
  depthTexture.minFilter=depthTexture.magFilter=compare?T.LinearFilter:T.NearestFilter
  if(compare)depthTexture.compareFunction=T.LessEqualCompare
  // The colour plane is never read. One byte instead of three.js' RGBA8.
  return new T.WebGLRenderTarget(size,size,{format:T.RedFormat,generateMipmaps:false,depthTexture})
 }
 const atlas=plate(2*n,true)
 const scratch=plate(n,false)
 const ortho=()=>{const c=new T.OrthographicCamera(-1,1,1,-1,0,2*sunReach);c.matrixAutoUpdate=false;c.layers.enable(3);return c}
 const layer=(half:number,column:number,row:number,store=scratch):Layer=>({camera:ortho(),half,x:Infinity,y:Infinity,next:[Infinity,Infinity],stale:true,store,column,row})
 const near=layer(16,0,0,plate(n,false)),mid=layer(54,1,0,plate(n,false)),far=layer(196,0,1),sky=layer(compact?30:34,1,1)
 const all=[near,mid,far,sky]
 const windows=new Windows(n,n)
 sun.shadow.mapSize=windows
 sun.shadow.map=atlas
 sun.shadow.autoUpdate=false
 // Three.js draws the casters itself: cut-outs, skins, instancing and
 // material sides stay correct. Only the frustum and target are ours.
 const key=new T.DirectionalLight()
 key.castShadow=true;key.layers.set(30);key.matrixAutoUpdate=false
 const shadow=key.shadow as T.DirectionalLight['shadow']&{_frustum:T.Frustum}
 shadow.mapSize.set(n,n);shadow.autoUpdate=true
 shadow.updateMatrices=()=>{}
 const stage=new T.Scene();stage.matrixWorldAutoUpdate=false
 const idle=new T.Camera();idle.layers.set(30)
 const tiny=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
 const actors=new T.Scene();actors.matrixWorldAutoUpdate=false
 const body=new T.MeshDepthMaterial({side:T.DoubleSide});actors.overrideMaterial=body
 const copy=new T.ShaderMaterial({depthFunc:T.AlwaysDepth,colorWrite:false,uniforms:{source:{value:null as T.Texture|null},origin:{value:new T.Vector2()}},
  vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`uniform highp sampler2D source;uniform vec2 origin;
   void main(){gl_FragDepth=texelFetch(source,ivec2(gl_FragCoord.xy-origin),0).r;gl_FragColor=vec4(0.);}`})
 const quad=new FullScreenQuad(copy)
 const ray=new T.Vector3(),right=new T.Vector3(),top=new T.Vector3(),vertical=new T.Vector3(0,1,0)
 const basis=new T.Matrix4(),clip=new T.Matrix4()
 const centre=new T.Vector3(),p=new T.Vector3()
 let time=-1,live=false
 function aim(l:Layer){
  const c=l.camera,h=l.half
  if(l===sky){
   // Mirrored on purpose. Three.js draws back faces into shadow maps; the
   // flip turns them into the upper faces a stone shows to the sky.
   c.left=h;c.right=-h;c.top=h;c.bottom=-h;c.near=0;c.far=skyRange
   basis.makeBasis(new T.Vector3(1,0,0),new T.Vector3(0,0,-1),new T.Vector3(0,1,0));basis.setPosition(l.x,skyTop,l.y)
  }else{
   c.left=-h;c.right=h;c.top=h;c.bottom=-h
   basis.makeBasis(right,top,ray)
   basis.setPosition(p.copy(right).multiplyScalar(l.x).addScaledVector(top,l.y).addScaledVector(ray,sunReach))
  }
  c.updateProjectionMatrix();c.matrix.copy(basis);c.matrixWorld.copy(basis);c.matrixWorldInverse.copy(basis).invert()
 }
 function place(l:Layer,force:boolean){
  const x=l===sky?centre.x:centre.dot(right),y=l===sky?centre.z:centre.dot(top)
  const nx=snapWindow(x,l.next[0],l.half,n,force||!isFinite(l.x)),ny=snapWindow(y,l.next[1],l.half,n,force||!isFinite(l.y))
  if(!force&&nx===l.next[0]&&ny===l.next[1])return
  // The old picture stays valid at its old place until the new one is drawn.
  l.next=[nx,ny];l.stale=true
 }
 function pack(){
  const e=windows.elements
  for(const [i,l] of [near,mid].entries()){
   e[i*4]=far.half/l.half;e[i*4+1]=(far.x-l.x)/(2*l.half);e[i*4+2]=(far.y-l.y)/(2*l.half);e[i*4+3]=l.half
  }
  e[8]=sky.x;e[9]=sky.y;e[10]=.5/sky.half;e[11]=far.half
  sun.shadow.matrix.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1)
   .multiply(clip.multiplyMatrices(far.camera.projectionMatrix,far.camera.matrixWorldInverse))
 }
 function draw(l:Layer){
  [l.x,l.y]=l.next;aim(l)
  clip.multiplyMatrices(l.camera.projectionMatrix,l.camera.matrixWorldInverse)
  shadow._frustum.setFromProjectionMatrix(clip)
  shadow.camera=l.camera;shadow.map=l.store
  stage.children=[key,...scene.children]
  renderer.shadowMap.needsUpdate=true
  renderer.setRenderTarget(tiny);renderer.render(stage,idle)
  stage.children=[];l.stale=false
 }
 function compose(l:Layer,moving:boolean){
  atlas.viewport.set(l.column*n,l.row*n,n,n);atlas.scissor.copy(atlas.viewport);atlas.scissorTest=true
  copy.uniforms.source.value=l.store.depthTexture;copy.uniforms.origin.value.set(l.column*n,l.row*n)
  renderer.setRenderTarget(atlas);quad.render(renderer)
  if(moving)renderer.render(actors,l.camera)
 }
 return {
  windows,atlas,
  /** Groups whose bodies move every frame. They must not cast on their own. */
  actors(groups:T.Object3D[]){actors.children=groups},
  /** Static casters or the light changed. */
  refresh(){for(const l of all)l.stale=true},
  /** `force` fills all windows at once; otherwise at most one static window
   * is redrawn per frame, so a walking visitor never pays for two. */
  update(focus:T.Vector3,half:number,direction:T.Vector3,day:boolean,seconds:number,force=false){
   p.copy(direction).normalize()
   const turned=ray.distanceToSquared(p)>1e-10
   if(turned){ray.copy(p);right.crossVectors(vertical,ray).normalize();top.crossVectors(ray,right)}
   centre.copy(focus)
   const resized=Math.abs(near.half-half)>.5
   if(resized){near.half=half;mid.half=Math.max(54,half*3)}
   // A change of place outruns the windows: fill them all in the same frame.
   const left=(l:Layer)=>isFinite(l.x)&&Math.max(Math.abs((l===sky?centre.x:centre.dot(right))-l.x),Math.abs((l===sky?centre.z:centre.dot(top))-l.y))>l.half*.7
   const jump=force||turned||resized||left(near)||left(sky)
   for(const l of all)place(l,jump)
   let moving=false
   if(day)for(const g of actors.children)for(const child of g.children){
    if(!child.visible||!child.layers.isEnabled(0))continue
    if(p.setFromMatrixPosition(child.matrixWorld).distanceTo(centre)<mid.half){moving=true;break}
   }
   const todo=all.filter(l=>l.stale),work=jump||todo.length===all.length?todo:todo.slice(0,1)
   const refresh=moving&&time!==seconds||live&&!moving
   if(!work.length&&!refresh)return false
   const target=renderer.getRenderTarget(),auto=renderer.autoClear,pending=renderer.shadowMap.needsUpdate
   try{
    for(const l of work){renderer.autoClear=true;draw(l);renderer.autoClear=false;compose(l,moving&&(l===near||l===mid))}
    renderer.autoClear=false
    if(refresh)for(const l of [near,mid])if(!work.includes(l))compose(l,moving)
   }finally{
    renderer.setRenderTarget(target);renderer.autoClear=auto;renderer.shadowMap.needsUpdate=pending
   }
   live=moving;time=seconds;pack()
   return all.some(l=>l.stale)
  },
  dispose(){
   sun.shadow.map=null
   for(const t of new Set([atlas,tiny,...all.map(l=>l.store)])){t.depthTexture?.dispose();t.dispose()}
   copy.dispose();body.dispose();quad.dispose();key.dispose()
  }
 }
}
