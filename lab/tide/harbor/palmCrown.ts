import * as T from 'three'
import {gardenRandom} from './gardenSprigs'

const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const up=V(0,1,0),tau=Math.PI*2
const unit=(a:number)=>V(Math.cos(a),0,Math.sin(a))
const mix=T.MathUtils.lerp

/** Actual folded geometry. Compact wind-combed fans by the road,
 * longer arching fronds on the other side. */
export class PalmCrown {
 private positions:number[]=[]
 private colors:number[]=[]
 private weights:number[]=[]
 private triangles:number[]=[]
 private vertex(p:T.Vector3,color:T.Color,shade:number,weight:number){
  const i=this.positions.length/3
  this.positions.push(p.x,p.y,p.z)
  this.colors.push(color.r*shade,color.g*shade,color.b*shade)
  this.weights.push(weight)
  return i
 }
 private stem(a:T.Vector3,b:T.Vector3,side:T.Vector3,w:number,r:number,tint:T.Color,f:number,g:number){
  const normal=V(0,0,0).crossVectors(side,b.clone().sub(a)).normalize()
  for(const [axis,t] of [[side,-1],[normal,-.55],[side,1],[normal,.65],[side,-1]] as const){
   this.vertex(a.clone().addScaledVector(axis,w*t),tint,.64+.13*t,f)
   this.vertex(b.clone().addScaledVector(axis,r*t),tint,.81+.11*t,g)
  }
  const n=this.weights.length-10
  for(let i=n;i<n+8;i+=2)this.triangles.push(i,i+1,i+3,i,i+3,i+2)
 }
 fan(apex:T.Vector3,size:number,seed:number){
  const rand=gardenRandom(seed)
  const turn=rand()*tau,offset=rand()*.6
  const drift=unit(3.87+offset*.53).multiplyScalar(.36+rand()*.31)
  const count=23+Math.floor(10*rand())
  const dryCount=Math.floor(rand()**1.7*12)+2
  for(let j=0;j<count+dryCount;j++){
   const dead=j>=count,age=Math.min(j/count,1)
   const angle=turn+j*2.399963+(rand()-.5)*.61
   const out=unit(angle),side=unit(angle+Math.PI/2)
   const ageT=age+.075*(rand()-.5)
   const base=apex.clone().addScaledVector(up,.17-.72*ageT-.19*Number(dead))
   const spread=dead?.19+.32*rand():.24+.75*Math.sin(ageT*2.46)
   const radius=size*spread*(.77+rand()*.34)
   const lift=dead?-.23-.49*rand():size*mix(1.02,-.68,ageT)
   const tip=base.clone().addScaledVector(out,radius).addScaledVector(up,lift)
    .addScaledVector(drift,dead?.29:.39+rand()*.57)
   const mid=base.clone().lerp(tip,.45).addScaledVector(up,.082+.105*rand())
   const stemColor=new T.Color(0x788355).lerp(new T.Color(0x947b55),ageT)
   this.stem(base,mid,side,.054,.034,stemColor,0,.15)
   this.stem(mid,tip,side,.034,.026,stemColor,.15,.36)
   const facing=dead?-1.42+.32*rand():1.13-1.87*ageT+.53*(rand()-.5)
   const spine=out.clone().multiplyScalar(Math.cos(facing)).addScaledVector(up,Math.sin(facing))
   side.applyAxisAngle(spine,(rand()-.5)*1.13)
   const normal=side.clone().cross(spine).normalize()
   const wide=dead?.58+.43*rand():.86+.54*rand()
   const len=size*(.68+.33*rand())*(dead?.93:1)
   const pieces=dead?12+Math.floor(rand()*5):23+Math.floor(rand()*13)
   const slump=dead?.44+.23*rand():.21+.51*ageT+.17*rand()
   const tint=dead?new T.Color(0x4e382a).lerp(new T.Color(0x9c7e4e),rand()):
    new T.Color(0x304c32).lerp(new T.Color(0x748657),.05+.57*rand()+.21*age)
   function edge(a:number,r:number,fold:number){
    const d=len*r
    return tip.clone().addScaledVector(spine,d*Math.cos(a)).addScaledVector(side,d*Math.sin(a))
     .addScaledVector(normal,fold+.13*d*Math.sin(a)**2).addScaledVector(up,-d*r*slump)
     .addScaledVector(drift,(dead?.25:.38)*r*r)
   }
   const core=this.vertex(tip,tint,.45,.36)
   let last=-1
   for(let k=0;k<pieces;k++){
    const a=(2*k/pieces-1)*wide,b=(2*(k+1)/pieces-1)*wide,m=.5*(a+b)
    const length=(.78+.22*Math.cos(m))*(.77+.28*rand())*(rand()<(dead?.31:.07)?.54+.36*rand():1)
    const shade=.67+.35*rand(),split=.40+.15*rand()
    const left=last<0?this.vertex(edge(a,.41,-.012),tint,.68*shade,.56):last
    const right=this.vertex(edge(b,.41,-.012),tint,.71*shade,.56)
    const ridge=this.vertex(edge(m,.47,.032),tint,1.12*shade,.56)
    const p=this.vertex(edge(mix(a,m,.17),Math.max(split,length*.78),-.016),tint,.66*shade,.76)
    const q=this.vertex(edge(mix(b,m,.17),Math.max(split,length*.78),-.016),tint,.83*shade,.76)
    const spineEnd=this.vertex(edge(m,Math.max(.52,length*.83),.011),tint,shade,.76)
    const point=edge(m+(rand()-.5)*.091,Math.max(length,.61),-.021)
    point.y-=size*(.06+.15*rand())*(.22+.77*age)
    const scar=rand()<(dead?.59:.21)?tint.clone().lerp(new T.Color(0x9b7d4d),.42):tint
    const end=this.vertex(point,scar,.83*shade,.94)
    this.triangles.push(core,left,ridge,core,ridge,right,left,p,ridge,p,spineEnd,ridge,
     ridge,spineEnd,q,ridge,q,right,p,end,spineEnd,spineEnd,end,q)
    last=right
   }
  }
 }
 feather(apex:T.Vector3,size:number,seed:number){
  const rand=gardenRandom(seed),turn=rand()*tau
  const drift=unit(4.13+rand()*.5).multiplyScalar(.29+.25*rand())
  const count=30+Math.floor(rand()*10)
  for(let j=0;j<count;j++){
   const angle=turn+j*2.399963+(rand()-.5)*.51
   const age=j/count
   const out=unit(angle),side=unit(angle+Math.PI/2)
   const reach=size*(.17+.89*Math.sin(age*2.48))*(.84+.31*rand())
   const lift=size*(.94-.73*age)*(.93+.25*rand()),sag=size*(.08+age*age*.77)
   const sweep=(rand()-.5)*.63,leeward=.51+.87*rand()
   const rib=(t:number)=>apex.clone().addScaledVector(out,.06+reach*t)
    .addScaledVector(side,sweep*t*t).addScaledVector(drift,leeward*t*t)
    .addScaledVector(up,.14-.49*age+lift*Math.sin(t*1.76)-sag*t*t)
   const fall=age>.86
   const shade=fall?new T.Color(0x745836).lerp(new T.Color(0x95814a),rand()):
    new T.Color(0x2d4933).lerp(new T.Color(0x71814e),rand()*.74)
   const spine=shade.clone().lerp(new T.Color(0xa69c63),.44)
   const steps=29+Math.floor(rand()*11)
   for(let k=0;k<steps;k++){
    const t=k/steps,u=(k+1)/steps,start=rib(t),end=rib(u)
    const w=.035-.03*t
    const n=this.vertex(start.clone().addScaledVector(side,w),spine,.67,t)
    this.vertex(start.clone().addScaledVector(side,-w),spine,.73,t)
    this.vertex(end.clone().addScaledVector(side,-w+.03/steps),spine,.75,u)
    this.vertex(end.clone().addScaledVector(side,w-.03/steps),spine,.72,u)
    this.triangles.push(n,n+1,n+2,n,n+2,n+3)
    if(k<3)continue
    for(const s of [-1,1]){
     if(rand()<(fall?.19:.05))continue
     const p=start.clone().lerp(end,.72*rand())
     const len=(.17+.51*Math.sin(Math.PI*t)**.62)*(.79+.38*rand())*size/2.43
     const flare=.16+.42*rand()-.22*age,curve=.24+.37*t
     const mid=p.clone().addScaledVector(side,s*len*.51).addScaledVector(out,curve*len*.26).addScaledVector(up,len*flare)
     const tip=p.clone().addScaledVector(side,s*len*.89).addScaledVector(out,len*curve).addScaledVector(up,len*(flare-.28-.34*age))
     const width=(.029+.027*Math.sin(t*Math.PI))*(.73+.52*rand())
     const lit=.41+.42*t+.29*rand()
     const a=this.vertex(p,shade,lit,t)
     this.vertex(mid.clone().addScaledVector(out,-width),shade,lit,t+.06)
     this.vertex(mid.clone().addScaledVector(up,width*.62),shade,lit*1.19,t+.08)
     this.vertex(mid.clone().addScaledVector(out,width),shade,lit*.81,t+.06)
     this.vertex(tip,shade.clone().lerp(new T.Color(0xaf9b6e),.057+age*.14),lit,t+.14)
     this.triangles.push(a,a+1,a+2,a,a+2,a+3,a+1,a+4,a+2,a+2,a+4,a+3)
    }
   }
   // Reinforce the bare lower stem where it joins the crown.
   this.stem(rib(0),rib(3/steps),side,.068,.033,spine,0,3/steps)
  }
 }
 mesh(wind:{value:number}){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
  g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
  g.setAttribute('flex',new T.Float32BufferAttribute(this.weights,1))
  g.setIndex(this.triangles);g.computeVertexNormals()
  const material=new T.MeshStandardMaterial({name:'Palm leaves',side:T.DoubleSide,vertexColors:true,roughness:.74,envMapIntensity:.63})
  material.onBeforeCompile=s=>{
   s.uniforms.palmWind=wind
   s.vertexShader='attribute float flex;uniform float palmWind;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    float gust=sin(palmWind*1.33+position.x*.43+position.z*.32);
    transformed.x+=.097*flex*flex*gust;transformed.z+=.063*flex*flex*sin(palmWind*1.91+position.y*.74);`)
   s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
    float aPalm=abs(dot(normal,normalize(vViewPosition)));
    outgoingLight+=diffuseColor.rgb*vec3(.104,.118,.074)*(1.-.62*aPalm);
    #include <opaque_fragment>`)
  }
  const canopy=new T.Mesh(g,material);canopy.castShadow=canopy.receiveShadow=true;canopy.name=material.name
  return canopy
 }
}
