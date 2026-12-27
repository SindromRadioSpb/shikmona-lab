import * as T from 'three'
import data from './yardSurveyTransit.json'

/** Coastal railway and road footbridge observed from Carmel in 047/085.
 * The alignments come from OSM. Deck elevation, cross sections, finishes and rail profiles are approximate.
 */
export function coastalTransit(ground:(x:number,z:number)=>number){
 const group=new T.Group();group.name='Coastal transport corridor'
 const parts=new Map<string,{color:number,metal:number,mats:T.Matrix4[]}>()
 const position=new T.Vector3(),scale=new T.Vector3(),quat=new T.Quaternion(),direction=new T.Vector3(),up=new T.Vector3(0,1,0)
 const ballast:number[]=[],ballastUV:number[]=[]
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
 let trackIndex=0
 for(const route of data.tracks){
  let run=0
  for(let i=1;i<route.length;i++){
   const a=route[i-1],b=route[i],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz)
   if(length<.01)continue
   const nx=-dz/length,nz=dx/length,count=Math.ceil(length/7)
   const at=(t:number,s:number,h:number)=>{
    const x=a[0]+dx*t+nx*s,z=a[1]+dz*t+nz*s
    return new T.Vector3(x,ground(x,z)+h,z)
   }
   for(let k=0;k<count;k++){
    const t=k/count,u=(k+1)/count
    for(const [f,s] of [[t,-2.14],[t,2.14],[u,2.14],[t,-2.14],[u,2.14],[u,-2.14]]){
     const p=at(f,s,.115);ballast.push(p.x,p.y,p.z);ballastUV.push(run+length*f,s)
    }
    for(const s of [-.725,.725])beam('rail',0x675a4e,.42,at(t,s,.19),at(u,s,.19),.081,.11)
   }
   if(trackIndex===0){
    for(let along=Math.ceil(run/53)*53;along<run+length;along+=53){
     const base=at((along-run)/length,-3.18,0),p=base.clone();p.y+=2.45
     column('poles',0x949690,.31,p,.13,4.9,.13)
    }
   }
   run+=length
  }
  trackIndex++
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(ballast,3));geo.setAttribute('uv',new T.Float32BufferAttribute(ballastUV,2));geo.computeVertexNormals()
 const stone=new T.MeshStandardMaterial({color:0x605b52,roughness:.95,side:T.DoubleSide})
 stone.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec2 track;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntrack=uv;')
  shader.fragmentShader='varying vec2 track;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float noise=fract(sin(dot(floor(track*14.1),vec2(23.79,81.44)))*27541.8);
   float edge=clamp(fwidth(track.x/.63),.016,.65);
   float ties=(1.-smoothstep(.13,.17+edge,abs(fract(track.x/.63)-.5)))*(1.-smoothstep(1.23,1.28,abs(track.y)));
   diffuseColor.rgb*=.72+.41*noise;
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.063,.056,.047),ties*.76);`)
 }
 group.add(new T.Mesh(geo,stone))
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
  part.mats.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.name=key;mesh.receiveShadow=true;group.add(mesh)
 }
 return group
}
