import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import probe from './court-probe.jpg'
import stone from './yardSurveyConcrete.jpg'
import grit from './entry-stone.jpg'
import sandNormal from './entry-grain.jpg'
import weathering from './entry-weather.jpg'
import pores from './concrete_wall_006-nor_gl.jpg'

// Looking from the parking court towards the doors. Local metres.
export async function approach(){
 const root=new T.Group();root.name='Raised approach'
 const [wall,grain,relief,view,micro,weather]=await Promise.all([stone,grit,pores,probe,sandNormal,weathering].map(url=>new T.TextureLoader().loadAsync(url)))
 for(const t of [wall,grain,relief,micro,weather]){t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=6}
 wall.colorSpace=grain.colorSpace=T.SRGBColorSpace
 const slab=new T.MeshStandardMaterial({name:'Washed aggregate',color:0xf1e4cf,map:grain,normalMap:micro,normalScale:new T.Vector2(.54,.54),roughness:.79})
 slab.userData.mineral=weather
 slab.onBeforeCompile=s=>{
  s.uniforms.deposition={value:weather}
  s.fragmentShader='uniform sampler2D deposition;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   vec2 localP=(cameraPosition-vViewPosition*mat3(viewMatrix)).xz;
   float splitEdge=abs(localP.y+8.46);
   vec3 weathering=texture2D(deposition,localP*.158).rgb;
   float grit=texture2D(map,localP.yx*.78+weathering.bb*.012).g;
   float stain=smoothstep(.22,.76,weathering.g);
   float soil=smoothstep(1.02,1.48,splitEdge+.21*(grit-.4)+.23*(weathering.b-.5));
   vec3 chip=texture2D(deposition,localP.yx*.47).rgb;
   diffuseColor.rgb=vec3(.034,.028,.02)+diffuseColor.rgb*1.34;
   diffuseColor.rgb*=.73+.24*grit+.33*weathering.r+.18*chip.b;
   diffuseColor.rgb*=mix(vec3(.63,.61,.57),vec3(1.07),stain);
   diffuseColor.rgb*=mix(vec3(1.),vec3(.43,.44,.32),soil*(.56+.62*chip.g));`)
  .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   roughnessFactor=clamp(roughnessFactor+.19*(chip.b-.5)+.08*soil,.21,.93);`)
 }
 const lime=new T.MeshStandardMaterial({name:'Salt stained limewash',map:wall,normalMap:relief,normalScale:new T.Vector2(.18,.18),roughness:.86,color:0xe3dfcf})
 lime.userData.mineral=weather
 lime.onBeforeCompile=s=>{
  s.uniforms.deposition={value:weather}
  s.fragmentShader='uniform sampler2D deposition;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   vec3 here=cameraPosition-vViewPosition*mat3(viewMatrix);
   vec3 facing=abs(normalize(cross(dFdx(here),dFdy(here))));
   vec2 uvCast=facing.y>.63?here.xz:vec2(facing.x>.57?here.z:here.x,here.y);
   vec3 microWear=texture2D(deposition,uvCast*.87).rgb;
   float scaleMark=smoothstep(.62,.88,microWear.r);
   vec3 patinaWash=texture2D(deposition,uvCast*vec2(.274,.23)).rgb;
   float drips=texture2D(deposition,uvCast*vec2(.62,.068)+patinaWash.r*.047).r;
   float foot=1.-smoothstep(.0,.42,here.y-(1.73+.93*smoothstep(-41.51,-39.34,here.x))+.13*(patinaWash.g-.5));
   diffuseColor.rgb*=.27+.43*drips+.34*patinaWash.g+.13*patinaWash.b+.48*microWear.b-.22*scaleMark;
   diffuseColor.rgb*=mix(vec3(1.),vec3(.49,.52,.42),foot);
   diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.61,.46,.3),smoothstep(.79,.93,drips)*patinaWash.r);`)
 }
 const seam=new T.MeshStandardMaterial({name:'Terracotta inlay',color:0xaf8167,roughness:.81})
 const metal=new T.MeshStandardMaterial({name:'Brushed aluminium',color:0xbababa,roughness:.39,metalness:.66})
 const glass=new T.MeshStandardMaterial({name:'Entrance glass',color:0x274148,roughness:.15,metalness:.44})
 const soil=new T.MeshStandardMaterial({name:'Root bed',color:0x544735,map:grain,roughness:.98})
 const parts=new Map<T.Material,T.BufferGeometry[]>()
 function box(m:T.Material,x:number,y:number,z:number,l:number,h:number,w:number,r=0,angle=0){
  const g=r?new RoundedBoxGeometry(l,h,w,1,r):new T.BoxGeometry(l,h,w).toNonIndexed()
  g.rotateZ(angle).translate(x,y,z)
  const {position:p,normal:n,uv}=g.attributes
  const scale=m===slab?.59:.47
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
 // Close the raised soil bed at the foot of the staircase.
 box(lime,-41.55,1.70,z-2,.15,.51,1.08,.014)
 for(let k=0;k<6;k++){
  const x=-41.42+k*.36
  box(lime,x,1.79+.078*k,z-1.565,.365,.52+.156*k,.22,.012)
 }
 box(soil,-51.4,1.592,-6.28,12.53,.083,1.14)
 box(lime,-51.41,1.691,-5.71,12.48,.218,.11)
 // Raised planted strip between the parking court and the delivery lane.
 box(soil,-44.1,1.64,3.63,17.83,.28,3.54)
 for(const side of [-1,1]){
  for(let j=0;j<16;j++)box(lime,-52.44+1.115*j,1.72,3.63+side*1.77,1.108,.39,.14,.013)
  box(lime,-44.1+side*8.9,1.72,3.63,.139,.39,3.53,.013)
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
 const gasket=new T.MeshStandardMaterial({name:'Entrance · weather seal',color:0x161b1b,roughness:.73})
 const lamp=new T.MeshStandardMaterial({name:'Entrance · sheltered light',color:0xc3b19a,emissive:0xffda9e,emissiveIntensity:2.3})
 for(const side of [-1,1]){
  box(metal,end-.09,top+.13,z+side*.46,.055,.205,.865)
  for(const dy of [.31,1.12,1.96])box(metal,end-.127,top+dy,z+.932*side,.061,.135,.051,.015)
  for(const dy of [.93,1.32])box(metal,end-.114,top+dy,z+.113*side,.108,.025,.034,.005)
  for(const dz of [.047,.885,1.556])box(gasket,end-.067,top+1.09,z+side*dz,.038,2.18,.018)
  for(const dy of [.26,2.161])box(gasket,end-.07,top+dy,z+.465*side,.041,.022,.84)
  box(metal,end-.86,top+2.62,z+side*.8,.195,.063,1.07,.012)
  box(lamp,end-.86,top+2.58,z+side*.8,.115,.017,.96)
  box(metal,end-.207,top+1.13,z+side*1.65,.078,.264,.184,.009)
  box(gasket,end-.254,top+1.13,z+side*1.65,.023,.22,.151)
 }
 // Galvanised edge, rain channel, and steel kick strips in the same frame batches.
 box(metal,end-1.427,top+2.68,z,.056,.177,3.647,.012)
 box(gasket,end-1.46,top+2.71,z,.018,.046,3.61)
 for(let j=0;j<6;j++){
  const y=height(start+(j+.5)*run)
  for(const offset of [.052,.073,.094])box(soil,start+j*run+offset,y+.003,z,.007,.005,2.73)
 }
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
   float surround=smoothstep(.0,.56,2.61-(Pdoor.y-2.66));
   float vestibule=exp(-.64*abs(Pdoor.z+8.46))*surround;
   float junction=smoothstep(.011,.041,abs(Pdoor.z+8.46));
   outgoingLight*=.87+.13*junction;
   outgoingLight+=vec3(.072,.054,.031)*vestibule+vec3(.16,.165,.156)*protective;
   #include <opaque_fragment>`)
 }
 glass.envMapIntensity=1.23
 glass.normalMap=relief;glass.normalScale.setScalar(.013)
 for(const [m,list] of parts){
  const mesh=new T.Mesh(mergeGeometries(list)!,m);mesh.castShadow=mesh.receiveShadow=true;mesh.name=m.name
  root.add(mesh);list.forEach(g=>g.dispose())
 }
 return root
}
