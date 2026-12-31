import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import type {Surface,WalkSurface} from './navigation'
import {shadowFor} from './promenadePeople'
import {observerRig} from './fieldObserverRig'
import {fieldTablet,totalStation} from './fieldObserverGear'
import {fieldWear} from './fieldObserverWear'
import observerURL from './fieldObserver.glb?url'

export const surveySite={
 person:{x:52.68,z:-150.28,yaw:.27},
 instrument:{x:53.79,z:-149.64,yaw:1.78}
}

export async function loadFieldObserver(){
 const asset=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(observerURL)
 return asset.scene
}

function tripodShadow(survey:ReturnType<typeof totalStation>,ground:Surface){
 const {x,y,z}=survey.mesh.position
 const g=new T.PlaneGeometry(2.84,3.28,15,17).rotateX(-Math.PI/2)
 const pos=g.getAttribute('position')
 for(let i=0;i<pos.count;i++)pos.setY(i,ground(x+pos.getX(i),z+pos.getZ(i))-y+.009)
 const feet=survey.feet.map(p=>new T.Vector2(p.x-x,p.z-z))
 const sun={value:1}
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,
  uniforms:{feet:{value:feet},sun},
  vertexShader:`varying vec2 place;
   void main(){place=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 place;uniform vec2 feet[3];uniform float sun;
   float segment(vec2 p,vec2 a,vec2 b,float width){
    vec2 v=b-a;
    float t=clamp(dot(v,p-a)/max(.0001,dot(v,v)),0.,1.);
    float d=length(p-a-v*t);
    return 1.-smoothstep(.53*width,1.43*width,d);
   }
   void main(){
    vec2 direction=mix(vec2(.06,.17),vec2(-35.,53.)/78.,sun);
    float shade=segment(place,direction*1.18,direction*1.57,.124),anchor=0.;
    for(int i=0;i<3;i++){
     shade=max(shade,segment(place,feet[i],direction*1.24,.034));
     anchor=max(anchor,1.-smoothstep(.01,.127,length(place-feet[i])));
    }
    gl_FragColor=vec4(.017,.016,.014,max(shade*mix(.085,.53,sun),anchor*.67));
   }`
 })
 const mesh=new T.Mesh(g,mat)
 mesh.position.copy(survey.mesh.position);mesh.layers.set(3)
 mesh.name='Field survey / tripod shadow'
 return {mesh,sun}
}

// The observer is not a walkable platform. Only vertical planes enter the
// navigation index. Two diameters also exclude a direct spawn at the base.
export function indexObserver(nav:WalkSurface,ground:Surface){
 for(const [site,radius] of [[surveySite.person,.35],[surveySite.instrument,.625]] as const){
  const {x,z}=site,y=ground(x,z)
  const point=(i:number,h:number)=>({x:x+radius*Math.sin(i*Math.PI/4),y:y+h,z:z+radius*Math.cos(i*Math.PI/4)})
  for(let i=0;i<10;i++){
   const start=i<8?i:(i-8)*2,end=i<8?i+1:start+4
   const a=point(start,-.21),b=point(end,-.21),c=point(end,2.14),d=point(start,2.14)
   nav.add(a,b,c);nav.add(a,c,d)
  }
 }
}

export function fieldObserver(person:Awaited<ReturnType<typeof loadFieldObserver>>,ground:Surface){
 const group=new T.Group(),actor=new T.Group()
 group.name='Field survey / observation site'
 actor.name='Field survey / field technician'
 const {x,z,yaw}=surveySite.person,gear=surveySite.instrument
 const anchor=new T.Vector3(x,ground(x,z),z)
 const slope=new T.Vector3((ground(x+.18,z)-ground(x-.18,z))/.36,0,(ground(x,z+.18)-ground(x,z-.18))/.36)
 actor.position.copy(anchor);actor.position.y-=.004
 actor.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(-slope.x,1,-slope.z).normalize())
 actor.rotateY(yaw)
 const glasses=fieldWear(person)
 const clock={value:0}
 const tablet=fieldTablet(clock),tripod=totalStation(ground,gear.x,gear.z,gear.yaw)
 const cast=shadowFor(person,false),equipment=tripodShadow(tripod,ground)
 actor.add(person,tablet)
 group.add(actor,cast.mesh,tripod.mesh,equipment.mesh)
 group.updateMatrixWorld(true)
 person.traverse(node=>{
  if(!(node instanceof T.SkinnedMesh))return
  const mat=node.material as T.MeshStandardMaterial
  mat.side=T.FrontSide;mat.envMapIntensity=.56;mat.metalness=0;mat.roughness=.93
  if(mat.map)mat.map.anisotropy=4
  node.receiveShadow=true
  // gltfpack quantises the positions and stores a decode scale on the
  // mesh. Transform the metre-space envelope back into that same space.
  node.boundingSphere=new T.Sphere(anchor.clone().add(new T.Vector3(0,.86,0)),1.17)
   .applyMatrix4(node.matrixWorld.clone().invert())
 })
 const animate=observerRig(person,tablet)
 function update(time:number,day:boolean){
  clock.value=time
  glasses.visible=day
  animate(time)
  cast.update(anchor,slope,false)
  equipment.sun.value=0
 }
 update(0,true)
 return {group,update,index:(nav:WalkSurface)=>indexObserver(nav,ground)}
}
