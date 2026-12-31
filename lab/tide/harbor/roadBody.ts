import * as T from 'three'
import {coveredSamples} from './distantCentroid'

export type RoadWeather={value:number}
export type Point=[number,number,number]
export const sides=[-1,1] as const
export const ink=0x13181e,tyre=0x1e2024,steel=0xa7acb1,glass=0x20313c,paint=0xffffff
type Shader=Parameters<T.Material['onBeforeCompile']>[0]

/** Shadow of the pedestrian bridge, in survey coordinates like distantTerrain.
 * Test each point against the finite deck, not just the centre of the car. */
export function deckShade(shader:Shader,wet:RoadWeather){
 coveredSamples(shader)
 shader.uniforms.roadRain=wet
 const header='uniform float roadRain;centroid varying vec3 avenuePoint;\n'
 shader.vertexShader=header+shader.vertexShader.replace('#include <project_vertex>',`
  avenuePoint=(instanceMatrix*vec4(transformed,1.)).xyz;
  #include <project_vertex>`)
 shader.fragmentShader=header+shader.fragmentShader.replace('#include <aomap_fragment>',`
  #include <aomap_fragment>
  vec2 delta=avenuePoint.xz+vec2(.7721,-.2594)*max(0.,14.66-avenuePoint.y)-vec2(-331.55,17.71);
  float span=dot(delta,vec2(.68448,.72903));
  float crossWay=abs(dot(delta,vec2(-.72903,.68448)));
  float shade=(1.-smoothstep(1.12,1.77,crossWay))*smoothstep(-.6,.24,span)*(1.-smoothstep(32.7,33.56,span));
  reflectedLight.directDiffuse*=1.-.94*shade;
  reflectedLight.directSpecular*=1.-.94*shade;
  reflectedLight.indirectDiffuse*=1.-.23*shade;
  reflectedLight.indirectSpecular*=1.-.32*shade;`)
}

export function roadFinish(wet:RoadWeather,parked=false){
 const material=new T.MeshStandardMaterial({name:'Avenue / enamel, glass and lamps',vertexColors:true,side:T.DoubleSide})
 material.customProgramCacheKey=()=>parked?'avenue/parked':'avenue/traffic'
 material.onBeforeCompile=shader=>{
  deckShade(shader,wet)
  const head='centroid varying vec3 carPoint;centroid varying vec2 enamel;\n'
  // UV.x selects colour-matched panels. Only these take the instance
  // tint so the headlights, glass, trim and plates retain their colours.
  shader.vertexShader=head+shader.vertexShader.replace('#include <color_vertex>',`
   vColor=vec4(color.rgb,1.);
   #ifdef USE_INSTANCING_COLOR
    vColor.rgb*=mix(vec3(1.),instanceColor,uv.x);
   #endif
   carPoint=position;enamel=uv;`)
  // Keep the original parking matrices for the housing and collision
  // survey, even while a detailed replacement is shown in close views.
  if(parked)shader.vertexShader='attribute float nearCar;\n'+shader.vertexShader.replace(
   '#include <project_vertex>','#include <project_vertex>\nif(nearCar>.5)gl_Position=vec4(2.,2.,2.,1.);')
  shader.fragmentShader=head+shader.fragmentShader
   .replace('#include <color_fragment>',`
    #include <color_fragment>
    float pane=1.-step(.17,abs(enamel.y));
    float dirt=(1.-smoothstep(.09,.51,carPoint.y+.03*sin(carPoint.x*13.2)))*(.14-.056*roadRain);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.117,.097,.078),dirt*enamel.x);
    diffuseColor.rgb*=.62+.38*smoothstep(.0,.29,carPoint.y);`)
   .replace('#include <roughnessmap_fragment>',`
    float roughnessFactor=max(.088,abs(enamel.y)-roadRain*.051+dirt*.86);`)
   .replace('#include <metalnessmap_fragment>',`
    float metalnessFactor=.09+.24*enamel.x+.28*(1.-smoothstep(.32,.46,enamel.y))*(1.-pane);`)
   .replace('#include <emissivemap_fragment>',`
    totalEmissiveRadiance+=diffuseColor.rgb*max(0.,-enamel.y);`)
   .replace('#include <opaque_fragment>',`
    vec3 reflected=reflect(-normalize(vViewPosition),normal)*mat3(viewMatrix);
    float horizon=smoothstep(-.09,.33,reflected.y);
    float glint=.6+.4*sin(dot(reflected,vec3(11.7,8.,18.1))+carPoint.x*.81);
    outgoingLight+=vec3(.055,.092,.14)*pane*(.12+horizon)*(.64+glint);
    #include <opaque_fragment>`)
 }
 return material
}

/** Indexed, colour-baked sections. All geometry follows the same X-forward,
 * Y-up convention as the detailed cars already parked at the institute. */
const sphere=new T.SphereGeometry(1,10,7)
export class RoadMesh{
 private pos:number[]=[]
 private uv:number[]=[]
 private rgb:number[]=[]
 private ix:number[]=[]
 private color=new T.Color()

 panel(points:Point[],tint:number,finish=.54,painted=0,upper?:number){
  const start=this.pos.length/3
  for(const [i,p] of points.entries()){
   this.pos.push(...p)
   const c=this.color.setHex(i>=2&&upper!==undefined?upper:tint)
   this.rgb.push(c.r,c.g,c.b)
   this.uv.push(painted,finish)
   if(i>=2)this.ix.push(start,start+i-1,start+i)
  }
 }
 box(x:number,y:number,z:number,length:number,height:number,width:number,tint:number,finish=.55,painted=0){
  const a=x-length/2,b=x+length/2,u=y-height/2,v=y+height/2,p=z-width/2,q=z+width/2
  for(const s of [p,q])this.panel([[a,u,s],[b,u,s],[b,v,s],[a,v,s]],tint,finish,painted)
  for(const r of [a,b])this.panel([[r,u,p],[r,u,q],[r,v,q],[r,v,p]],tint,finish,painted)
  for(const t of [u,v])this.panel([[a,t,p],[b,t,p],[b,t,q],[a,t,q]],tint,finish,painted)
 }
 disc(center:Point,axis:0|1|2,r:number,c:number,finish=.37,steps=12){
  const circle:Point[]=[]
  for(let i=0;i<steps;i++){
   const p:Point=[...center],a=i*Math.PI*2/steps
   p[(axis+1)%3]+=r*Math.sin(a);p[(axis+2)%3]+=r*Math.cos(a)
   circle.push(p)
  }
  this.panel(circle,c,finish)
 }
 // Smooth sections for curved fittings, people and swept mirror arms.
 oval(x:number,y:number,z:number,a:number,b:number,c:number,tint:number,tilt=0,finish=.74){
  const start=this.pos.length/3,color=this.color.setHex(tint)
  const vertices=sphere.attributes.position,cs=Math.cos(tilt),sn=Math.sin(tilt)
  for(let i=0;i<vertices.count;i++){
   const u=vertices.getX(i)*a,v=vertices.getY(i)*b
   this.pos.push(x+u*cs-v*sn,y+u*sn+v*cs,z+vertices.getZ(i)*c)
   this.rgb.push(color.r,color.g,color.b)
   this.uv.push(0,finish)
  }
  for(const i of sphere.index!.array)this.ix.push(start+i)
 }
 rod(a:Point,b:Point,r:number,c:number,n=6){
  const axis=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize()
  const u=new T.Vector3(0,1,0)
  if(Math.abs(axis.y)>.91)u.set(1,0,0)
  u.cross(axis).normalize()
  const v=new T.Vector3().crossVectors(axis,u)
  const point=(p:Point,k:number):Point=>{
   const x=r*Math.cos(2*Math.PI*k/n),y=r*Math.sin(2*Math.PI*k/n)
   return [p[0]+x*u.x+y*v.x,p[1]+x*u.y+y*v.y,p[2]+x*u.z+y*v.z]
  }
  for(let k=0;k<n;k++)this.panel([point(a,k),point(a,k+1),point(b,k+1),point(b,k)],c,.44)
 }
 build(){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
  g.setIndex(this.ix);g.computeVertexNormals()
  return g
 }
}

/** A seated adult seen through smoked glass. Heights are relative to the
 * sternum so the same figure fits both a low saloon and a raised bus seat. */
export function seated(m:RoadMesh,x:number,y:number,z:number,shirt:number,hair:number,driver=false){
 const skin=driver?0x996146:0x95644f
 m.oval(x-.028,y-.085,z,.134,.288,.195,shirt,-.07)
 m.oval(x+.006,y+.143,z,.062,.117,.059,skin,-.2)
 m.oval(x+.036,y+.267,z,.099,.128,.081,skin,.064)
 m.oval(x+.004,y+.334,z,.108,.082,.087,hair,-.18)
 m.oval(x-.046,y+.279,z,.057,.091,.071,hair)
 m.oval(x+.128,y+.258,z,.021,.024,.022,skin)
 for(const side of sides){
  m.oval(x+.022,y+.257,z+side*.079,.017,.028,.013,skin)
  m.oval(x+.104,y+.291,z+side*.04,.018,.009,.02,0x402e2b)
  const arm=z+side*.186
  m.oval(x+.013,y-.033,arm,.069,.15,.067,shirt,.249)
  if(driver){
   const elbow:Point=[x+.082,y-.153,arm],hand:Point=[x+.308,y-.042,z+side*.133]
   m.rod(elbow,hand,.046,skin,8)
   m.oval(...hand,.051,.047,.042,skin)
  }
 }
}

// Price of the full interiors is paid only beside the road. These matching
// envelopes carry the same axle centres through the more distant views.
export const vehicles={
 Saloon:{length:4.766,width:1.851,height:1.459,axles:[-1.354,1.439],tracks:[1.580,1.576],radius:.324},
 Hatchback:{length:4.181,width:1.787,height:1.463,axles:[-1.3445,1.2435],tracks:[1.537,1.532],radius:.313},
 Estate:{length:4.766,width:1.851,height:1.513,axles:[-1.354,1.439],tracks:[1.58,1.576],radius:.324},
 Bus:{length:12.2,width:2.55,height:3.365,axles:[-2.65,3.25],tracks:[1.887,2.167],radius:.49}
}
export type RoadStyle=keyof typeof vehicles
export type Car=Exclude<RoadStyle,'Bus'>
export const cars:Car[]=['Saloon','Hatchback','Estate']

export function distantCar(kind:Car,parked=false){
 const m=new RoadMesh()
 const {length:L,width:W,height:h,axles,radius:r}=vehicles[kind]
 const nose=L/2,w=W/2,boot=kind==='Saloon'?1.631:nose-.204
 // y, half width, rear, front, plan radius
 const profile=[
  [.135,w-.119,-nose+.131,nose-.152,.15],
  [.323,w-.032,-nose+.01,nose,.175],
  [.697,w-.026,-nose,nose-.065,.176],
  [.874,w-.098,-nose+.114,nose-.674,.153],
  [.933,w-.102,-boot,1.136,.087],
  [h-.082,w-.226,kind==='Saloon'?-1.034:-boot+.235,.386,.107],
  [h,w-.352,kind==='Saloon'?-.863:-boot+.381,.232,.097]
 ]
 let prev:Point[]=[]
 for(const [i,[y,z,a,b,t]] of profile.entries()){
  const ring:Point[]=[[a+t,y,-z],[b-t,y,-z],[b,y,-z+t],[b,y,z-t],[b-t,y,z],[a+t,y,z],[a,y,z-t],[a,y,-z+t]]
  if(i)for(let j=0;j<8;j++){
   const k=(j+1)%8
   const quad:Point[]=[prev[j],prev[k],ring[k],ring[j]]
   if(i===5&&j%2===0)m.panel(quad,glass,.135,0,0x415663)
   else if(i===1)m.panel(quad,0x343536,.67)
   else m.panel(quad,i===2?0xd4d9df:paint,.302,1)
  }
  prev=ring
 }
 m.panel(prev,paint,.28,1)
 for(const s of sides){
  const z=(w+.003)*s
  for(const x of axles){
   m.disc([x,r,z],2,r,tyre,.84,parked?8:12)
   m.disc([x,r,z+.011*s],2,r*.606,steel,.32,parked?8:12)
   if(!parked)m.disc([x,r,z+.016*s],2,r*.346,0x595c63,.46,8)
  }
  for(const x of (kind==='Saloon'?[-.264]:[-1.071,-.244]))
   m.panel([[x,.921,(w-.08)*s],[x+.103,.921,(w-.08)*s],[x+.111,h-.078,(w-.201)*s],[x+.01,h-.078,(w-.201)*s]],ink,.46)
  m.panel([[axles[0]+.35,.204,z],[axles[1]-.34,.204,z],[axles[1]-.34,.249,z],[axles[0]+.35,.249,z]],ink)
  // Window waist and the two mirrors.
  m.panel([[-boot,.906,(w-.081)*s],[1.116,.884,(w-.081)*s],[1.11,.915,(w-.082)*s],[-boot,.932,(w-.082)*s]],steel,.26)
  if(!parked)m.box(.794,1.026,(w+.031)*s,.19,.119,.232,0xa9b1b7,.26,1)
  m.panel([[nose,.496,.389*s],[nose-.012,.548,.691*s],[nose-.082,.689,.732*s],[nose-.041,.642,.399*s]],0xe1e5de,parked?.28:-.72)
  m.panel([[-nose-.005,.525,.451*s],[-nose-.015,.551,.722*s],[-nose-.011,.7,.717*s],[-nose-.008,.681,.457*s]],0xb20d09,parked?.31:-.37)
  const x=s*nose
  m.panel([[x,.298,-.462],[x,.298,.462],[x,.515,.378],[x,.515,-.378]],ink)
  m.panel([[x+.012*s,.374,-.242],[x+.012*s,.374,.242],[x+.012*s,.496,.242],[x+.012*s,.496,-.242]],0xffbd2a)
 }
 return m.build()
}

/** A local road plane covers both the contact and the projected roof.
 * The shadow direction matches the deck calculation and the fixed sun. */
export function vehicleContact(capacity:number,wet:RoadWeather){
 const plane=new T.PlaneGeometry(2,2).rotateX(-Math.PI/2)
 const params=new T.InstancedBufferAttribute(new Float32Array(4*capacity),4)
 params.setUsage(T.DynamicDrawUsage)
 plane.setAttribute('carSize',params)
 const material=new T.ShaderMaterial({name:'Avenue / shade',transparent:true,depthWrite:false,
  uniforms:{rain:wet},vertexShader:`
   attribute vec4 carSize;
   varying vec2 groundP,drop;
   varying vec4 vehicle;
   void main(){
    vehicle=carSize;
    vec2 sun=vec2(-.7721,.2594);
    drop=vec2(dot(sun,normalize(instanceMatrix[0].xz)),dot(sun,normalize(instanceMatrix[2].xz)))*carSize.z;
    groundP=position.xz*(carSize.xy+vec2(.58)+abs(drop)*.5)+.5*drop;
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(groundP.x,0.,groundP.y,1.);
   }`,fragmentShader:`
   varying vec2 groundP,drop;
   varying vec4 vehicle;
   uniform float rain;
   float body(vec2 p,vec2 halfSize,float blur){
    vec2 d=abs(p)-halfSize+vec2(.28);
    return 1.-smoothstep(.28-blur,.28+blur,length(max(d,vec2(0.))));
   }
   void main(){
    vec2 p=groundP;
    float bus=step(3.,vehicle.x);
    float under=body(p,vehicle.xy*vec2(.98,.965),.29);
    vec2 gap=abs(p-vec2(.05+.25*bus,0.))-vec2(vehicle.w,vehicle.y-.116);
    float wheels=1.-smoothstep(.07,.32,length(gap));
    // Convex shadow of a roof running from the footprint to the tip.
    // The oblique sides are bounded by the normal to the sun vector.
    vec2 axis=normalize(vec2(-drop.y,drop.x));
    vec2 q=p-drop*.5;
    vec2 e=abs(q)-.5*abs(drop)-vehicle.xy*vec2(.984,.985);
    float side=abs(dot(q,axis))-dot(vehicle.xy,abs(axis))+.085;
    float envelope=1.-smoothstep(-.134,.143,max(side,max(e.x,e.y)));
    float roof=body(p-drop,vehicle.xy*mix(vec2(.53,.79),vec2(.95,.98),bus),.108);
    float waist=body(p-drop*.48,vehicle.xy*vec2(.95,.98),.098);
    float lower=body(p-drop*.17,vehicle.xy*vec2(.984,.98),.098);
    float directShade=mix(max(roof,max(waist,lower)),envelope,bus);
    float occlusion=max(max(under*.71,wheels*.89),directShade*mix(.54,.11,rain));
    gl_FragColor=vec4(.009,.011,.016,occlusion);
   }`})
 const shade=new T.InstancedMesh(plane,material,capacity)
 shade.name='Avenue / contact'
 shade.instanceMatrix.setUsage(T.DynamicDrawUsage)
 return {shade,params}
}
