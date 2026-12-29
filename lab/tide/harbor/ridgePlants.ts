import * as T from 'three'
import type {RidgeContact} from './ridgeContact'

// Crossed clusters keep their azimuth under camera motion and reflection.
// Every baked view has a common ground line along the bottom of its cell.
export class RidgePlants{
 private readonly transforms:number[]=[]
 private readonly tint:number[]=[]
 private readonly tiles:number[]=[]
 constructor(private shade:RidgeContact){}
 add(x:number,z:number,ground:number,h:number,w:number,tile:number,angle:number,color:T.Color,depth=.12){
  const c=Math.cos(angle),s=Math.sin(angle)
  this.transforms.push(c*w,0,-s*w,0,0,h,0,0,s*w,0,c*w,0,x,ground-depth*h-.018,z,1)
  this.tint.push(color.r,color.g,color.b)
  this.tiles.push(tile)
  const mass=tile<4?.76:tile<8?.72:tile<12?.53:.43
  this.shade.plant(x,z,.73*w,.68*w,mass)
  if(tile>=12)this.shade.plant(x-.12*h,z+.15*h,w*.295,w*.216,.87)
  if(tile<4)this.shade.plant(x,z,w*.23,w*.19,.85)
 }
 mesh(map:T.Texture,planes:number,name:string){
  const g=new T.BufferGeometry(),p:number[]=[],uv:number[]=[],index:number[]=[],colors:number[]=[]
  for(let i=0;i<planes;i++){
   const angle=Math.PI*i/planes,c=Math.cos(angle),s=Math.sin(angle)
   for(const [side,top] of [[-.5,0],[.5,0],[.5,1],[-.5,1]]){
    const tilt=i%2===0?.11:-.083
    p.push(c*side-top*s*tilt,top*(1-i*.043),s*side+top*c*tilt)
    const value=top?1.07:.49
    colors.push(value,value,value*.96);uv.push(.5+side,.002+.996*top)
   }
   const k=i*4
   index.push(k,k+1,k+2,k,k+2,k+3)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('leafCell',new T.InstancedBufferAttribute(new Float32Array(this.tiles),1))
  g.setIndex(index)
  const m=new T.MeshBasicMaterial({map,side:T.DoubleSide,vertexColors:true,alphaTest:.29})
  m.name=name
  const cardRange=matchMedia('(pointer: coarse)').matches||innerWidth<650?14:21
  m.onBeforeCompile=s=>{
   s.uniforms.cardRange={value:cardRange}
   s.vertexShader='attribute float leafCell;uniform float cardRange;varying vec3 plantHue;\n'+s.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
    vec2 sampleCell=vec2(mod(leafCell,4.),3.-floor(leafCell*.25));
    vMapUv=(sampleCell+uv)*.25;
    plantHue=vec3(leafCell,uv.y,fract(dot(instanceMatrix[3].xz,vec2(.714,-.632))));`)
   s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    vec3 rooted=(modelMatrix*instanceMatrix[3]).xyz;
    float localRange=distance(rooted,cameraPosition);
    if(leafCell>=4.){
     float groundSprig=smoothstep(cardRange*.33,cardRange,localRange);
     float foot=leafCell>11.5?0.:.36;
     transformed*=mix(foot,1.,groundSprig);
    }`)
   s.fragmentShader='varying vec3 plantHue;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec3 branchColor=diffuseColor.rgb/max(diffuseColor.a,.43);
    float basal=(.45+.81*plantHue.y)*(.66+.74*plantHue.z);
    float straw=smoothstep(11.5,12.,plantHue.x);
    vec3 reflectedSoil=mix(vec3(.045,.051,.027),vec3(.213,.172,.084),straw)*basal;
    float yellow=step(4.,plantHue.x);
    vec3 variegated=mix(branchColor*vec3(.94,.96,.98),reflectedSoil,.29+.26*straw);
    float fringeLight=.49+.91*smoothstep(.02,.93,plantHue.y);
    vec3 hueShift=mix(vec3(.67,.87,.54),vec3(1.09,.87,.74),plantHue.z);
    diffuseColor.rgb=variegated*mix(vec3(1.),hueShift*fringeLight,straw*.78)+vec3(.012,.015,.011);
    // Reduce the visible buried edge of the alpha clusters at eye level.
    float rim=abs(fract(vMapUv.x*4.)-.5);
    float localCluster=1.-smoothstep(12.,52.,1./gl_FragCoord.w);
    float rootFeather=smoothstep(.06,.43,plantHue.y);
    float cut=abs(fract(17.07*vMapUv.x+plantHue.z+.82*plantHue.y)-.5);
    diffuseColor.a*=mix(1.,.17+rootFeather+.57*cut,localCluster*(1.-rootFeather)*yellow);
    diffuseColor.a*=1.-localCluster*smoothstep(.21,.475,rim)*(1.-smoothstep(.11,.65,plantHue.y));
    diffuseColor.a*=1.-.41*localCluster*(1.-smoothstep(.05,.34,plantHue.y));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.28,.59,.13))),.17+.03*yellow);
    #ifdef FOG_EXP2
     diffuseColor.rgb*=1.-.21*smoothstep(.00076,.0014,fogDensity);
    #endif`)
  }
  const mesh=new T.InstancedMesh(g,m,this.tiles.length)
  mesh.instanceMatrix.array.set(this.transforms)
  mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(this.tint),3)
  // Upload buffers above own their copies of the source numbers.
  this.tiles.length=this.tint.length=this.transforms.length=0
  mesh.name=name
  return mesh
 }
}
