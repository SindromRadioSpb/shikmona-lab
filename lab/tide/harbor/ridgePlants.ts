import * as T from 'three'
import {coveredSamples} from './distantCentroid'
import type {RidgeContact} from './ridgeContact'

// Crossed clusters keep their azimuth under camera motion and reflection.
// Every baked view has a common ground line along the bottom of its cell.
export class RidgePlants{
 private readonly transforms:number[]=[]
 private readonly tint:number[]=[]
 private readonly tiles:number[]=[]
 constructor(private shade:RidgeContact){}
 add(x:number,z:number,ground:number,h:number,w:number,tile:number,angle:number,color:T.Color,depth=.12){
  // The exposed ridge beside the fixed 085 lens carries low brush.
  // Limit tall crowns there in world space, never in camera space, so
  // turning towards the road cannot make a foreground tree pop in.
  if(x< -770&&x> -1130&&z> -12&&z<298){
   const dx=x+1089.17,dz=z-158.85,across=dx*.138+dz*.99
   const distance=dx*.99-dz*.138
   const strip=1-T.MathUtils.smoothstep(Math.abs(across),Math.max(22,distance*.146),Math.max(41,distance*.218))
   const available=Math.max(.13,Math.min(.019*distance,127.7-distance*.176-ground))
   const factor=1-strip*(1-Math.min(1,available/h))
   h*=factor
   w*=factor
  }
  const c=Math.cos(angle),s=Math.sin(angle)
  this.transforms.push(c*w,0,-s*w,0,0,h,0,0,s*w,0,c*w,0,x,ground-depth*h-.018,z,1)
  this.tint.push(color.r,color.g,color.b)
  this.tiles.push(tile)
  const mass=tile<4?.76:tile<8?.72:tile<12?.53:.43
  this.shade.plant(x,z,.73*w,.68*w,mass)
  if(tile>=12)this.shade.plant(x-.12*h,z+.15*h,w*.295,w*.216,.87)
  if(tile<4)this.shade.plant(x,z,w*.23,w*.19,.85)
 }
 mesh(map:T.Texture,planes:number,name:string,cell=420){
  const g=new T.BufferGeometry(),p:number[]=[],uv:number[]=[],index:number[]=[],colors:number[]=[]
  const compact=matchMedia('(pointer: coarse)').matches||innerWidth<650
  // Bent lobes preserve the silhouette at a grazing angle. Full desktop
  // crowns have a raised central fold, with darker, lower inner flanks.
  const wings=compact||cell<100?1:2
  for(let i=0;i<planes;i++){
   const angle=Math.PI*i/planes,c=Math.cos(angle),s=Math.sin(angle)
   for(let j=0;j<=wings;j++){
    const side=j/wings-.5,inner=1-2*Math.abs(side)
    for(let top=0;top<=1;top++){
     const bend=(i%2===0?1:-1)*(.15*inner-.068+top*.063)
     const k=p.length/3
     p.push(c*side-s*bend,top*(.91+.13*inner-i*.034),s*side+c*bend)
     const value=top?.87+.26*inner:.32
     colors.push(value,value,value*.96);uv.push(.5+side,.002+.996*top)
     if(j&&top)index.push(k-3,k-1,k-2,k-2,k-1,k)
    }
   }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index)
  const m=new T.MeshBasicMaterial({map,side:T.DoubleSide,vertexColors:true,alphaTest:.22,alphaToCoverage:true})
  m.name=name
  const cardRange=compact?14:21
  m.onBeforeCompile=s=>{
   coveredSamples(s)
   s.uniforms.cardRange={value:cardRange}
   s.vertexShader='attribute float leafCell;uniform float cardRange;centroid varying vec3 plantHue;\n'+s.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
    vec2 sampleCell=vec2(mod(leafCell,4.),3.-floor(leafCell*.25));
    vMapUv=(sampleCell+.012+.976*uv)*.25;
    plantHue=vec3(leafCell,uv.y,fract(dot(instanceMatrix[3].xz,vec2(.714,-.632))));`)
   s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    vec3 rooted=(modelMatrix*instanceMatrix[3]).xyz;
    float localRange=distance(rooted,cameraPosition);
    float sweep=fract(dot(rooted.xz,vec2(.12,.66)));
    transformed.xz+=vec2(.25*sweep-.14,.24*plantHue.z-.16)*position.y;
    transformed.y*=1.+.34*(plantHue.z-.5)*uv.x+.23*(sweep-.5);
    if(leafCell>=4.){
     float groundSprig=smoothstep(cardRange*.33,cardRange,localRange);
     float foot=leafCell>11.5?0.:.36;
     transformed*=mix(foot,1.,groundSprig);
    }`)
   s.fragmentShader='centroid varying vec3 plantHue;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec3 branchColor=diffuseColor.rgb/max(diffuseColor.a,.43);
    float basal=(.45+.81*plantHue.y)*(.66+.74*plantHue.z);
    float straw=smoothstep(11.5,12.,plantHue.x);
    vec3 reflectedSoil=mix(vec3(.045,.051,.027),vec3(.165,.151,.073),straw)*basal;
    float yellow=step(4.,plantHue.x);
    vec3 variegated=mix(branchColor*vec3(.94,.96,.98),reflectedSoil,.29+.26*straw);
    float fringeLight=.39+.82*smoothstep(.02,.93,plantHue.y);
    vec3 hueShift=mix(vec3(.67,.87,.54),vec3(1.09,.87,.74),plantHue.z);
    diffuseColor.rgb=variegated*mix(vec3(1.),hueShift*fringeLight,straw*.78)+vec3(.012,.015,.011);
    // Reduce the visible buried edge of the alpha clusters at eye level.
    float rim=abs(fract(vMapUv.x*4.)-.5);
    float localCluster=1.-smoothstep(12.,52.,1./gl_FragCoord.w);
    float edgeDark=.83-.24*rim+.55*plantHue.y;
    float canopy=.71+.56*plantHue.z;
    diffuseColor.rgb*=mix(vec3(.58,.77,.57),vec3(.96,.94,.77),canopy)*edgeDark;
    float textureLight=clamp(.27+3.81*dot(branchColor,vec3(.28,.59,.13)),.46,1.24);
    diffuseColor.rgb*=mix(.76+.46*plantHue.z,textureLight,.65);
    diffuseColor.a*=.92+.17*plantHue.z;
    diffuseColor.a*=mix(.74,1.13,smoothstep(.034,.27,plantHue.y));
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
  // A single bounding sphere used to cover both the city and the
  // promenade. Partition by rooted positions, with exact instance tint
  // and atlas cell preserved in each cullable batch.
  const root=new T.Group(),buckets=new Map<number,number[]>()
  for(let i=0;i<this.tiles.length;i++){
   const key=1000*Math.floor(this.transforms[16*i+12]/cell)+Math.floor(this.transforms[16*i+14]/cell)
   if(!buckets.has(key))buckets.set(key,[])
   buckets.get(key)!.push(i)
  }
  for(const ids of buckets.values()){
   const batch=g.clone(),tiles=new Float32Array(ids.length)
   batch.setAttribute('leafCell',new T.InstancedBufferAttribute(tiles,1))
   const mesh=new T.InstancedMesh(batch,m,ids.length)
   const tints=new Float32Array(ids.length*3)
   ids.forEach((i,j)=>{
    tiles[j]=this.tiles[i]
    for(let k=0;k<16;k++)mesh.instanceMatrix.array[16*j+k]=this.transforms[16*i+k]
    for(let k=0;k<3;k++)tints[3*j+k]=this.tint[3*i+k]
   })
   mesh.name=name
   mesh.instanceColor=new T.InstancedBufferAttribute(tints,3)
   mesh.computeBoundingSphere()
   mesh.boundingSphere!.radius+=4
   root.add(mesh)
  }
  buckets.clear()
  this.tiles.length=this.tint.length=this.transforms.length=0
  return root
 }
}
