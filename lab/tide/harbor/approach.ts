import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import probe from './court-probe.jpg'
import stone from './yardSurveyConcrete.jpg'
import grit from './coast_sand_rocks_02-diff.jpg'
import pores from './concrete_wall_006-nor_gl.jpg'

// Looking from the parking court towards the doors. Local metres.
export async function approach(){
 const root=new T.Group();root.name='Raised approach'
 const [wall,grain,relief,view]=await Promise.all([stone,grit,pores,probe].map(url=>new T.TextureLoader().loadAsync(url)))
 for(const t of [wall,grain,relief]){t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=6}
 wall.colorSpace=grain.colorSpace=T.SRGBColorSpace
 const slab=new T.MeshStandardMaterial({name:'Washed aggregate',color:0xe8dcc9,map:grain,normalMap:relief,normalScale:new T.Vector2(.22,.22),roughness:.79})
 slab.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   float gritLevel=dot(diffuseColor.rgb,vec3(.3,.55,.15));
   vec2 grainP=vMapUv;
   float coarse=texture2D(map,grainP.yx*1.74).r;
   float gritFactor=texture2D(normalMap,grainP*.84).g;
   float pit=texture2D(normalMap,grainP*1.78).r;
   float streak=texture2D(map,grainP*.158).r;
   float grit=texture2D(map,grainP*.58+vec2(.17,.37)).g;
   float pock=texture2D(normalMap,grainP*.54).x;
   float brokenEdge=clamp(abs(dFdx(grainP.x))+abs(dFdy(grainP.y)),0.,1.);
   diffuseColor.rgb=vec3(.68,.585,.447)*(.055+.30*gritLevel+.25*coarse+.41*gritFactor+.2*pit+.30*streak);
   diffuseColor.rgb*=.67+.52*grit+.46*pock;
   diffuseColor.rgb*=1.-.38*(1.-smoothstep(.29,.41,gritFactor))*(1.-brokenEdge);`)
 }
 const lime=new T.MeshStandardMaterial({name:'Salt stained limewash',map:wall,normalMap:relief,normalScale:new T.Vector2(.18,.18),roughness:.86,color:0xe3dfcf})
 const seam=new T.MeshStandardMaterial({name:'Terracotta inlay',color:0xaf8167,roughness:.81})
 const metal=new T.MeshStandardMaterial({name:'Brushed aluminium',color:0xbababa,roughness:.39,metalness:.66})
 const glass=new T.MeshStandardMaterial({name:'Entrance glass',color:0x274148,roughness:.15,metalness:.44})
 const soil=new T.MeshStandardMaterial({name:'Root bed',color:0x544735,map:grain,roughness:.98})
 const parts=new Map<T.Material,T.BufferGeometry[]>()
 let seed=6257
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
 function box(m:T.Material,x:number,y:number,z:number,l:number,h:number,w:number,r=0,angle=0){
  const g=r?new RoundedBoxGeometry(l,h,w,1,r):new T.BoxGeometry(l,h,w).toNonIndexed()
  g.rotateZ(angle).translate(x,y,z)
  const {position:p,normal:n,uv}=g.attributes
  const scale=m===slab?1.22:.63
  for(let i=0;i<p.count;i++){
   uv.setXY(i,(Math.abs(n.getX(i))>.6?p.getZ(i):p.getX(i))*scale,(Math.abs(n.getY(i))>.6?p.getZ(i):p.getY(i))*scale)
  }
  if(!parts.has(m))parts.set(m,[])
  parts.get(m)!.push(g)
 }
 const z=-8.46,start=-41.5,run=.36,rise=.155,count=6,base=1.73,top=base+rise*count
 const height=(x:number)=>base+rise*T.MathUtils.clamp(Math.floor((x-start)/run)+1,0,count)
 for(let i=0;i<count;i++){
  const x=start+(i+.5)*run,y=height(x)
  box(slab,x,(y+1.4)/2,z,run,y-1.4,2.92,.009)
  box(lime,x-run/2+.018,y-.022,z,.053,.044,2.91,.008)
 }
 for(const [a,b,y] of [[-73,start,base],[start+count*run,-23.9,top]]){
  const n=Math.ceil((b-a)/1.46),length=(b-a)/n
  // The inlay carries the surface through the 9 mm bevel. Otherwise
  // a small stride can land in the seam on the upper landing.
  box(seam,(a+b)/2,y-.068,z,b-a+.046,.129,2.91)
  for(let j=0;j<n;j++){
   for(const side of [-1,1])box(slab,a+(j+.5)*length,(y+1.34)/2,z+side*.748,length-.057,y-1.34,1.404,.008)
  }
 }
 // Sloping parapet, expansion joints and an open landing towards the parking court.
 const slope=Math.atan2(top-base,run*count)
 box(lime,start+run*3,(top+base)/2+.39,z+1.57,Math.hypot(run*6,top-base),1.49,.21,.015,slope)
 for(let i=0;i<10;i++){
  const length=1.55,x=start+run*6+(i+.5)*length
  box(lime,x,2.55,z+1.57,length-.009,2.13,.216,.012)
  box(lime,x,3.62,z+1.57,length-.007,.062,.242,.01)
 }
 for(let j=0;j<17;j++){
  const x=-41-j*.98
  if(j<2)box(lime,x,2.14,z+1.57,.99,.99,.21)
  if(j>2)box(lime,x,1.72,z+1.57,.97,.39,.21)
  if(j>4&&j!==10)box(lime,x,1.69,z-1.56,.97,.32,.21)
 }
 for(let j=0;j<19;j++){
  const x=-41.05+j*.89,y=height(x)
  box(lime,x,(1.42+y+.19)*.5,z-1.545,.881,y+.19-1.42,.18,.012)
  box(soil,x,y-.09,z-2.036,.89,.27,.80)
  box(lime,x,(1.39+y+.12)*.5,z-2.48,.89,y+.12-1.39,.13)
 }
 // Recessed glazing, door rails and handles at the head of the steps.
 const end=-28.15
 box(lime,end-.66,top+2.701,z,1.54,.135,3.61,.016)
 for(const sign of [-1,1]){
  box(metal,end-.72,top+2.62,z+sign*1.58,1.47,.117,.078)
  box(lime,end+.362,top+1.34,z+sign*1.63,.81,2.68,.21,.01)
 }
 // Dark gasket and entrance mat below the door leaves.
 box(soil,end-1.05,top+.006,z,1.36,.014,2.16)
 for(let i=0;i<29;i++)box(metal,end-1.7+i*.046,top+.016,z,.012,.007,2.1)
 box(glass,end,top+1.32,z,.09,2.64,3.21)
 for(const dz of [-1.6,-.93,0,.93,1.60])box(metal,end-.056,top+1.32,z+dz,.11,2.64,.066)
 for(const y of [0,.9,2.21,2.64])box(metal,end-.057,top+y,z,.105,.076,3.27)
 for(const dz of [-.113,.113])box(metal,end-.16,top+1.12,z+dz,.042,.47,.036,.014)
 // Panorama rendered at the actual door, never a background. Reflect
 // the eye ray through each pane and correct for the offset from the probe.
 view.colorSpace=T.SRGBColorSpace;view.wrapS=T.RepeatWrapping
 glass.userData.courtView=view
 glass.onBeforeCompile=s=>{
  s.uniforms.courtView={value:view}
  s.fragmentShader='uniform sampler2D courtView;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 Pdoor=cameraPosition-vViewPosition*mat3(viewMatrix);
   vec3 Rdoor=normalize(reflect(normalize(Pdoor-cameraPosition),vec3(-1.,0.,0.)));
   float depthDoor=Rdoor.y<-.1?min(14.,(Pdoor.y-2.66)/(-Rdoor.y)):10.;
   vec3 lookupDoor=normalize(Pdoor+Rdoor*max(2.,depthDoor)-vec3(-28.54,4.18,-8.46));
   vec2 probeUV=vec2(.5+atan(-lookupDoor.z,-lookupDoor.x)/6.2831853,.5+asin(lookupDoor.y)/3.14159265);
   float grime=texture2D(normalMap,vNormalMapUv).g;
   vec3 planeReflection=texture2D(courtView,probeUV+.001*(grime-.5)).rgb;
   float protective=1.-smoothstep(.012,.018,abs(Pdoor.y-4.06));
   outgoingLight=mix(outgoingLight,planeReflection*vec3(.64,.74,.8),.42+.26*(1.-abs(Rdoor.x)));
   outgoingLight+=vec3(.14,.15,.14)*protective;
   #include <opaque_fragment>`)
 }
 glass.envMapIntensity=1.23
 glass.normalMap=relief;glass.normalScale.setScalar(.013)
 for(const [m,list] of parts){
  const mesh=new T.Mesh(mergeGeometries(list)!,m);mesh.castShadow=mesh.receiveShadow=true;mesh.name=m.name
  root.add(mesh);list.forEach(g=>g.dispose())
 }
 const pos:number[]=[],colors:number[]=[],faces:number[]=[]
 // Branches share a rooted axis. Leaves alternate along secondary shoots
 // so that the hedge reads as a volume from behind and between the stems.
 for(let i=0;i<105;i++){
  const a=i*2.39996,u=Math.sin(a),w=Math.cos(a),v=.42+rand()*1.08
  const r=(.82+.18*rand())*Math.sqrt(1-(v-.48)**2*.72)
  const stem=pos.length/3
  for(const f of [0,.48,1]){
   const radius=.023-.018*f
   for(let j=0;j<3;j++){
    const phi=2.094395*j
    pos.push(u*r*f+Math.cos(phi)*radius,v*f-.055,w*r*f+Math.sin(phi)*radius)
    colors.push(.053+.023*f,.04+.02*f,.018)
   }
  }
  for(let j=0;j<6;j++){
   const k=stem+j,n=stem+(j%3===2?j-2:j+1)
   faces.push(k,n,k+3,k+3,n,n+3)
  }
  for(let j=0;j<8;j++){
   const reach=.48+.073*j,x=u*r*reach,z=w*r*reach,y=v*reach-.055
   const k=pos.length/3,s=.028+.033*rand(),l=.115+.13*rand(),phi=a+(j%2?1:-1)*(.51+.78*rand())
   const pitch=.14*(rand()-.27),twist=(rand()-.5)*.057
   for(const [f,bend] of [[0,0],[.31,.79],[.68,.91],[1,0],[.68,-.91],[.31,-.79]]){
    pos.push(x+s*Math.cos(phi)*bend+l*Math.sin(phi)*f,y+pitch*f+twist*bend+.014*Math.abs(bend),z-s*Math.sin(phi)*bend+l*Math.cos(phi)*f)
   }
   const t=new T.Color(0x37441e).lerp(new T.Color(0x909d4c),rand()**2).multiplyScalar((.36+.57*v)*reach)
   for(const f of [.41,.8,1.02,1.09,.82,.61])colors.push(t.r*f,t.g*f,t.b*f)
   faces.push(k,k+1,k+5,k+5,k+1,k+2,k+5,k+2,k+4,k+4,k+2,k+3)
  }
 }
 const leaves=new T.BufferGeometry()
 leaves.setAttribute('position',new T.Float32BufferAttribute(pos,3));leaves.setAttribute('color',new T.Float32BufferAttribute(colors,3));leaves.setIndex(faces);leaves.computeVertexNormals()
 const hedge=new T.InstancedMesh(leaves,new T.MeshStandardMaterial({name:'Evergreen hedge',vertexColors:true,side:T.DoubleSide,roughness:.86}),62)
 for(let i=0;i<62;i++){
  const left=i<39,x=left?-41.46+i*.419:-45-(i-39)*.56,y=height(x)
  const width=.46+rand()*.22
  const h=left?.6+.29*rand()+.16*Math.sin(x):.45+rand()*.29
  hedge.setMatrixAt(i,new T.Matrix4().makeRotationY(rand()*6.28).scale(new T.Vector3(width,h,width)).setPosition(x,y-.025,z+(left?-2.04:2.10)))
  hedge.setColorAt(i,new T.Color().setScalar(.65+rand()*.49))
 }
 hedge.castShadow=hedge.receiveShadow=true;hedge.name='Approach · hedge';root.add(hedge)
 return root
}
