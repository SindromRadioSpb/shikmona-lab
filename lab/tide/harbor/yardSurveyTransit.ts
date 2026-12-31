import * as T from 'three'
import {rails} from './railProfile'
import gravelUrl from './rail-gravel.webp'
import data from './yardSurveyTransit.json'

/** Coastal railway and road footbridge observed from Carmel in 047/085.
 * The alignments come from OSM. Deck elevation, cross sections, finishes and rail profiles are approximate.
 */
export async function coastalTransit(ground:(x:number,z:number)=>number){
 const group=new T.Group();group.name='Coastal transport corridor'
 const parts=new Map<string,{color:number,metal:number,mats:T.Matrix4[]}>()
 const position=new T.Vector3(),scale=new T.Vector3(),quat=new T.Quaternion(),direction=new T.Vector3(),up=new T.Vector3(0,1,0)
 const ballast:number[]=[],ballastUV:number[]=[],trackId:number[]=[]
 function matrix(key:string,color:number,metal:number){
  let entry=parts.get(key);if(!entry){entry={color,metal,mats:[]};parts.set(key,entry)}
  entry.mats.push(new T.Matrix4().compose(position,quat,scale))
 }
 function beam(key:string,color:number,metal:number,a:T.Vector3,b:T.Vector3,width:number,height:number){
  direction.copy(b).sub(a)
  const length=direction.length();if(length<.02)return
  position.copy(a).lerp(b,.5)
  const axisX=direction.normalize(),axisZ=new T.Vector3().crossVectors(axisX,up).normalize(),axisY=new T.Vector3().crossVectors(axisZ,axisX)
  quat.setFromRotationMatrix(new T.Matrix4().makeBasis(axisX,axisY,axisZ));scale.set(length,height,width)
  matrix(key,color,metal)
 }
 function column(key:string,color:number,metal:number,p:T.Vector3,dx:number,dy:number,dz:number){
  position.copy(p);quat.identity();scale.set(dx,dy,dz);matrix(key,color,metal)
 }
 const fence:number[]=[],meshUV:number[]=[]
 for(const [line,{sample,start,end}] of rails.entries()){
  const outside=line===0?1:-1
  // Tie spacing is measured along the line. The raised shoulders share
  // their cross section with the ballast texture and taper into the soil.
  const profile=[[-2.67,-.55],[-1.79,-.13],[1.79,-.13],[2.67,-.55]]
  for(let d=start;d<end;d+=6){
   const next=Math.min(d+6,end)
   const at=(t:number,s:number,h:number)=>sample(t,new T.Vector3(),s,h)
   for(let j=1;j<profile.length;j++){
    for(const [t,index] of [[d,j-1],[d,j],[next,j-1],[d,j],[next,j],[next,j-1]]){
     const [s,h]=profile[index],p=at(t,s,h)
     ballast.push(p.x,p.y,p.z);ballastUV.push(t,s);trackId.push(line)
    }
   }
   for(const s of [-.7525,.7525])beam('rail',0x665246,.56,at(d,s,-.062),at(next,s,-.062),.07,.125)
   if(d> -545&&d<155){
    for(let t=Math.ceil(d/.63)*.63;t<next-.0001;t+=.63){
     beam('concrete sleepers',0x898276,.03,at(t,-1.29,-.128),at(t,1.29,-.128),.25,.073)
     for(const side of [-1,1])beam('rail seats',0x493d33,.41,at(t,side*.62,-.082),at(t,side*.89,-.082),.163,.048)
    }
   }
   if(d< -720||d>522)continue
   // Beyond the field this is subpixel. Keep a welded mesh barrier along
   // both sides of the accessible section, including the bend by the park.
   const edge=outside*3.86
   for(const [t,h] of [[d,-.61],[next,-.61],[d,1.54],[d,1.54],[next,-.61],[next,1.54]]){
    const p=at(t,edge,h);fence.push(p.x,p.y,p.z);meshUV.push(t,h)
   }
   for(const t of [d,d+3]){
    column('galvanised posts',0x686a65,.34,at(t,edge,.565),.062,2.15,.062)
    column('footings',0x938a79,.04,at(t,edge,-.42),.21,.26,.21)
   }
   for(const h of [1.53,-.31])beam('galvanised posts',0x686a65,.34,at(d,edge,h),at(next,edge,h),.043,.048)
  }
  for(let d=-655;d<480;d+=97){
   const s=outside*3.17
   column('markers',0xd3cbb7,.07,sample(d,undefined,s,.04),.14,1.1,.14)
   column('reflectors',0x423830,.16,sample(d,undefined,s,.43),.149,.135,.149)
  }
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(ballast,3));geo.setAttribute('uv',new T.Float32BufferAttribute(ballastUV,2));geo.computeVertexNormals()
 geo.setAttribute('trackId',new T.Float32BufferAttribute(trackId,1))
 const grain=await new T.TextureLoader().loadAsync(gravelUrl)
 grain.colorSpace=T.SRGBColorSpace;grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.anisotropy=8
 const stone=new T.MeshStandardMaterial({color:0x988e83,map:grain,roughness:.95,side:T.DoubleSide})
 // The sun map is centred on the institute. Project the gap between
 // the running gear and the carriage roof onto the ballast instead.
 const spans=new T.Vector4(-5000,-5000,-5000,-5000)
 stone.userData.railSpans=spans
 stone.onBeforeCompile=shader=>{
  shader.uniforms.railSpans={value:spans}
  shader.vertexShader='attribute float trackId;varying float lineId;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlineId=trackId;')
  shader.fragmentShader='uniform vec4 railSpans;varying float lineId;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
   vec2 track=vMapUv;
   vec3 grit=texture2D(map,track*.31).rgb;
   float stoneTint=texture2D(map,track*.038).g;
   vec3 rock=diffuseColor.rgb*(.076+2.34*grit)*(.54+stoneTint*2.);
   float edge=fwidth(track.x/.63);
   float ties=(1.-smoothstep(.16,.24+min(edge,.23),abs(fract(track.x/.63)-.5)));
   ties=mix(ties,.39,smoothstep(.19,.73,edge))*(1.-smoothstep(1.21,1.34,abs(track.y)));
   float foot=abs(abs(track.y)-.7525);
   float rust=1.-smoothstep(.055,.42,foot);
   diffuseColor.rgb=mix(rock,vec3(.145,.131,.115)*(.72+.74*grit),ties*.84);
   diffuseColor.rgb*=1.-rust*vec3(.34,.48,.55);
   diffuseColor.rgb*=.64+.36*smoothstep(0.,.13,foot);
   vec2 extent=mix(railSpans.xy,railSpans.zw,lineId);
   float inside=min(track.x-extent.x,extent.y-track.x);
   float shade=smoothstep(-.4,.7,inside)*(1.-smoothstep(1.83,2.12,abs(track.y-.54)));
   diffuseColor.rgb*=1.-shade*vec3(.62,.59,.54);
  `)
 }
 const bed=new T.Mesh(geo,stone);bed.name='Rail ballast';bed.receiveShadow=true;group.add(bed)
 const wire=new T.BufferGeometry()
 wire.setAttribute('position',new T.Float32BufferAttribute(fence,3))
 wire.setAttribute('uv',new T.Float32BufferAttribute(meshUV,2))
 wire.computeVertexNormals()
 const zinc=new T.MeshStandardMaterial({color:0x545956,roughness:.68,metalness:.42,side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true})
 zinc.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec2 grid;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ngrid=uv;')
  shader.fragmentShader='varying vec2 grid;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 m=grid*vec2(15.,5.3);
   vec2 w=max(fwidth(m),vec2(.025));
   vec2 fine=1.-smoothstep(vec2(0.),w,abs(fract(m)-.5));
   vec2 strand=mix(fine*min(vec2(1.),vec2(.055,.025)/w),vec2(.055,.025),smoothstep(.3,.8,w));
   diffuseColor.a=min(1.,strand.x+strand.y+.03);
  `)
 }
 const barrier=new T.Mesh(wire,zinc);barrier.name='Railway perimeter';group.add(barrier)
 const [landSteps,crossing,seaSteps]=data.bridge
 const deck=14.8
 for(const [k,line] of [landSteps,crossing,seaSteps].entries()){
  const start=line[0],end=line[line.length-1]
  let total=0,run=0
  for(let i=1;i<line.length;i++)total+=Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1])
  const bottom=k===0?ground(start[0],start[1]):ground(end[0],end[1])
  for(let i=1;i<line.length;i++){
   const a=line[i-1],b=line[i],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz)
   if(length<.05)continue
   const nx=-dz/length,nz=dx/length
   const at=(dist:number,side:number,h:number)=>{
    const t=(run+dist)/total
    const y=k===1?deck:k===0?T.MathUtils.lerp(bottom+.1,deck,t):T.MathUtils.lerp(deck,bottom+.1,t)
    return new T.Vector3(a[0]+dx*dist/length+nx*side,y+h,a[1]+dz*dist/length+nz*side)
   }
   beam('deck',0xafaaa1,.07,at(0,0,-.12),at(length,0,-.12),2.72,.24)
   for(const side of [-1.36,1.36]){
    beam('fascia',0x9c8e86,.18,at(0,side,.075),at(length,side,.075),.106,.44)
    beam('oxide red handrails',0xaf8071,.18,at(0,side,1.18),at(length,side,1.18),.058,.064)
    beam('oxide red handrails',0xaf8071,.18,at(0,side,.62),at(length,side,.62),.038,.039)
    for(let d=0;d<length-.015;d+=1.38)column('posts',0xa28777,.22,at(d,side,.56),.054,1.13,.054)
   }
   if(k===1){
    for(let d=0;d<length;d+=4.7){
     let last=at(d,-1.36,1.18)
     for(let q=1;q<=6;q++){
      const angle=Math.PI*q/6,point=at(d,-1.36*Math.cos(angle),1.18+1.53*Math.sin(angle))
      beam('arched top',0xa19285,.20,last,point,.068,.051);last=point
     }
    }
    for(const d of [2.1,length-2.1]){
     const pos=at(d,0,0),floor=ground(pos.x,pos.z)
     column('bridge piers',0xb1aca2,.05,new T.Vector3(pos.x,(deck+floor)/2-.16,pos.z),.72,Math.max(.2,deck-floor-.31),2.31)
    }
   }
   run+=length
  }
 }
 for(const [key,part] of parts){
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({color:part.color,roughness:part.metal>.5?.5:.79,metalness:part.metal}),part.mats.length)
  part.mats.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.name=key;mesh.receiveShadow=true
  mesh.castShadow=key==='galvanised posts'||key==='markers'||key==='rail'
  group.add(mesh)
 }
 return group
}
