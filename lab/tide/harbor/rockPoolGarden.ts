import * as T from 'three'
import {poolCentre} from './rockPoolMotion'
import {poolProjection,waterLight,poolCaustics} from './rockPoolOptics'

// Loose limestone, fragments of shell and short algal tufts interspersed
// with bare sand. Root heights are read from the original pool tile.
function substrate(compact:boolean){
 const p:number[]=[],pigment:number[]=[],data:number[]=[],face:number[]=[]
 const tint=new T.Color(),cx=poolCentre.x,cz=poolCentre.z
 let seed=52493
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296
 const tau=Math.PI*2
 function vertex(x:number,y:number,z:number,light:number,u:number,t:number,kind:number){
  p.push(x,y,z)
  pigment.push(tint.r*light,tint.g*light,tint.b*light)
  data.push(u,t,kind)
 }
 function triangulate(a:number,b:number,c:number,d:number){
  face.push(a,b,c,a,c,d)
 }
 function stone(x:number,z:number,size:number,side:number,shell:boolean,theta:number){
  const first=p.length/3,n=shell?12:compact?6:size>.018?10:7
  const dx=Math.cos(theta),dz=Math.sin(theta),type=shell?2:1
  const rise=Math.min(.026,size*(shell?.68:.31+.47*random()))
  for(let j=0;j<=n;j++){
   const a=j*tau/n,u=Math.cos(a),v=Math.sin(a)
   const r=size*(1+.08*Math.sin(a*3+theta)+.11*Math.cos(4*a+z))
   const X=r*(dx*u-side*dz*v),Z=r*(dz*u+side*dx*v)
   const ridge=shell?(j%2===0?1:.74):1+.22*Math.sin(3*a+z)
   vertex(x+X*1.5,.0001,z+Z*1.5,.05,j/n,0,0)
   vertex(x+X*.96,.0002,z+Z*.96,.12,j/n,1,0)
   vertex(x+X,.0004,z+Z,.34,j/n,0,type)
   vertex(x+X*.69,rise*.64*ridge,z+Z*.69,.85*ridge,j/n,.63,type)
   vertex(x+X*.22+dx*r*.18,rise*.91*ridge,z+Z*.22+dz*r*.18,1.11*ridge,j/n,.88,type)
   if(j){
    const k=first+j*5
    triangulate(k-5,k,k+1,k-4)
    triangulate(k-3,k+2,k+3,k-2)
    triangulate(k-2,k+3,k+4,k-1)
   }
  }
  const centre=p.length/3
  vertex(x+dx*size*.17,rise,z+dz*size*.17,1.18,.5,1,type)
  for(let i=0;i<n;i++)face.push(first+i*5+4,first+(i+1)*5+4,centre)
 }
 function tuft(x:number,z:number,edge:boolean){
  const blades=15
  for(let j=0;j<blades;j++){
   const theta=random()*tau,a=Math.cos(theta),b=Math.sin(theta)
   const w=.0015+.0041*random(),reach=.014+random()*.05
   const height=(edge?.046:.024)*(.36+.64*random())
   tint.setHex(random()>.26?0x5d652e:0x704524).multiplyScalar(.5+random()*.63)
   if(compact&&j%2===1)continue
   const pieces=compact?4:7
   for(let k=0;k<=pieces;k++){
    const t=k/pieces,rx=reach*t**1.56+.006,rz=.008*Math.sin(7*t+theta)
    const width=w*(.67+.42*Math.sin(t*4.03))*(1.-t**4*.93)
    for(const s of [-1,1]){
     const d=rz+s*width
     vertex(x+rx*a-d*b,.0005+height*t+.58*width*s*Math.sin(7*t+theta),z+rx*b+d*a,.32+.72*t,s,t,3)
    }
    if(k){const m=p.length/3;triangulate(m-4,m-3,m-1,m-2)}
   }
  }
 }
 // Fine relief is visible on the exposed bottom between the pebbles.
 // The old photograph still supplies the broader colour at the rim.
 const divisions=compact?34:60
 for(let j=0;j<=divisions;j++)for(let i=0;i<=divisions;i++){
  const u=i/divisions,v=j/divisions,k=p.length/3
  vertex(cx+(u-.5)*4.24,-.004,cz+(v-.5)*4.24,1,u,v,4)
  if(i&&j&&Math.hypot(u-.5,v-.5)<.494)triangulate(k-divisions-2,k-1,k,k-divisions-1)
 }
 const palette=[0x504a3f,0x867460,0x756349,0x998568,0xaaa089,0xb7a893,0xd1c4ad]
 for(let k=0;k<78;k++){
  const angle=tau*random(),r=1.92*Math.sqrt(random())
  const x=cx+r*Math.cos(angle),z=cz+r*Math.sin(angle)
  const scatter=.068+random()*.21,scale=.52+.81*random()
  for(let j=0;j<13;j++){
   const a=random()*tau,d=scatter*Math.sqrt(random())
   const size=(.005+.029*random()**2.2)*scale
   const X=x+Math.cos(a)*d,Z=z+Math.sin(a)*d
   if(Math.hypot(X-cx,Z-cz)>1.955)continue
   const shell=random()<.095
   tint.setHex(shell?0xd5c8ad:palette[Math.floor(random()*palette.length)])
   const side=.57+.41*random()
   if(compact&&j%3===1){if(!shell)random();continue}
   stone(X,Z,size,side,shell,a)
  }
  if(k%3===1||r>1.53)tuft(x,z,r>1.69)
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(p,3))
 geometry.setAttribute('pigment',new T.Float32BufferAttribute(pigment,3))
 geometry.setAttribute('surfaceData',new T.Float32BufferAttribute(data,3))
 geometry.setIndex(face);geometry.computeVertexNormals()
 return geometry
}

export function rockPoolGarden(uniforms:Record<string,T.IUniform>,compact:boolean){
 const vary='varying vec3 point,stone,form,unitNormal;\n'
 const material=new T.ShaderMaterial({uniforms,transparent:true,side:T.DoubleSide,defines:{BED_PASS:1},
  vertexShader:poolProjection+vary+`
   attribute vec3 surfaceData,pigment;
   uniform sampler2D basinMap;
   void main(){
    point=position;
    form=surfaceData;stone=pigment;
    unitNormal=normal;
    vec2 uv=(point.xz-vec2(67.,-129.))/24.;
    point.y+=textureLod(basinMap,uv,0.).r*2.4-1.6;
    if(form.z>2.5&&form.z<3.5){
     float surge=sin(.58*78.94+.13*(-110.8)+poolClock*1.15+.46*sin(-110.8*.18+78.94*.05));
     float curl=sin(poolClock*1.24+point.z*2.15+point.x*.68);
     point.xz+=form.y*form.y*vec2(.013*curl,-.008-.021*surge);
    }
    gl_Position=throughGlass(exitPoint(point),point.y);
    if(form.z>3.5)gl_Position.z+=.08*gl_Position.w;
   }`,
  fragmentShader:waterLight+poolCaustics+vary+`
   uniform sampler2D limestone,aggregate,relief;
   uniform float splitLine;
   void main(){
    if(gl_FragCoord.y<splitLine)discard;
    vec3 normal=normalize(unitNormal);
    if(normal.y<.0)normal=-normal;
    vec2 uv=point.xz*5.26+point.y*vec2(1.86,1.23);
    vec2 cell=mat2(.8,.6,-.6,.8)*point.xz/1.27;
    vec2 tx=dFdx(cell)*.46875,ty=dFdy(cell)*.46875;
    vec3 pores=texture2D(limestone,uv).rgb;
    vec3 L=sunInWater();
    float caustic=sunlightAt(point,L);
    float contact=clamp(.95+4.51*(pores.g-.145),.29,1.64);
    float diffuse=.18+clearWater*max(0.,dot(normal,L))*caustic;
    vec3 pigment=stone*vec3(.76,.89,.80)*contact*diffuse;
    vec3 transmittance=exp(point.y*vec3(1.42,.82,.67));
    vec3 colour=mix(vec3(.027,.104,.109),pigment,transmittance);
    float alpha=.92;
    if(form.z>3.5){
     vec2 at=vec2(.015625,.515625)+.46875*fract(cell);
     vec3 grit=textureGrad(aggregate,at,tx,ty).rgb;
     vec3 grain=textureGrad(relief,at,tx,ty).rgb;
     float pits=.82+.53*(grain.b-.41)+1.75*(pores.g-.145);
     vec3 n=normalize(vec3(grain.x*2.-1.,1.,grain.y*2.-1.));
     float fine=.25+.85*clearWater*max(.07,dot(n,L))*caustic;
     vec3 grains=grit*vec3(.67,.86,.81)*pits*fine;
     colour=mix(vec3(.019,.102,.118),grains,transmittance);
     alpha=.61*(1.-smoothstep(1.59,2.,length(point.xz-vec2(78.55,-113.71))));
    }else if(form.z<.5){alpha=.53*form.y;colour=vec3(.006,.026,.026);}
    else if(form.z>2.5){alpha=.79;colour*=.79+.19*form.y+.11*cos(form.x*3.14);}
    else if(form.z>1.5)colour*=.91+.22*cos(form.x*37.699);
    colour*=mix(vec3(1.),vec3(.91,.66,.54),lateSun);
    gl_FragColor=vec4(colour,alpha);
   }`})
 material.forceSinglePass=true
 const bed=new T.Mesh(substrate(compact),material)
 bed.name='Rock pool / bottom debris and algae';bed.renderOrder=0;bed.frustumCulled=false
 return bed
}
