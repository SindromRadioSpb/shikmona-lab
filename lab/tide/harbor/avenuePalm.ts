import * as T from 'three'
import {gardenRandom} from './gardenSprigs'
import {coveredSamples} from './distantCentroid'

// The roadside instances are normalised to the full height of the tree.
// Each frond carries its own drooping leaflets on a bowed rachis.
export function avenuePalm(compact:boolean){
 const xyz:number[]=[],colors:number[]=[],indices:number[]=[]
 const random=gardenRandom(8457),tint=new T.Color()
 function vertex(p:T.Vector3,color:number,light:number){
  const i=xyz.length/3
  xyz.push(p.x,p.y,p.z)
  tint.setHex(color).multiplyScalar(light)
  colors.push(tint.r,tint.g,tint.b)
  return i
 }
 const ring=9
 for(const [i,[y,r,light]] of [[0,.032,.45],[.083,.022,.76],[.51,.016,1],[.77,.019,.87],[.804,.028,.65],[.856,.023,.38],[.89,.012,.45]].entries()){
  for(let j=0;j<ring;j++){
   const a=j*2*Math.PI/ring
   const k=vertex(new T.Vector3(.016*y*y+r*Math.cos(a),y,r*Math.sin(a)),0x87725b,light*(.72+.42*random()))
   if(i){
    const n=j+1===ring?k+1-ring:k+1
    indices.push(k-ring,k,n,n,n-ring,k-ring)
   }
  }
 }
 const count=compact?24:34
 for(let j=0;j<count;j++){
  const rank=j/count,angle=j*2.39996+.29*random()
  const c=Math.cos(angle),s=Math.sin(angle),dry=rank>.82
  const length=(.243+.062*random())*(dry?.81:1)
  const elevation=1.54-1.84*rank+.27*(random()-.5)
  const bend=1.15+.52*random()+rank*.59
  const color=dry?0x967343:rank<.21?0x899344:random()<.54?0x556733:0x43552b
  const origin=new T.Vector3(.013,.87-.048*rank,0)
  function point(t:number,side=0,drop=0){
   const theta=elevation-bend*t
   const width=length*(Math.sin(elevation)-Math.sin(theta))/bend
   const height=length*(Math.cos(theta)-Math.cos(elevation))/bend
   return new T.Vector3(c*width-s*side,height-drop,s*width+c*side).add(origin)
  }
  const pairs=compact?9:15
  let last=0
  for(let k=0;k<=pairs;k++){
   const t=k/pairs,w=.0038*(1-.8*t)
   const a=vertex(point(t,-w),0x97783e,.53+t*.66)
   vertex(point(t,w),0x9b874c,.5+t*.71)
   if(k){
    indices.push(last,last+1,a,a,last+1,a+1)
    for(const side of [-1,1]){
     const spread=.045*(.74+.52*random())*Math.sin(t*2.98)**.55
     const light=(.72+.44*random())*(.71+.53*t)
     const tip=point(t+.09,side*spread,spread*(.22+.82*random()+rank*.48))
     const i=vertex(tip,color,light)
     const root=side===1?last+1:last
     const edge=vertex(point(t-.065),color,light*.56)
     indices.push(root,i,edge,edge,i,side===1?a+1:a)
    }
   }
   last=a
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.setIndex(indices);geo.computeVertexNormals()
 return geo
}

export function avenuePalmMaterial(wind:{value:number}){
 const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.84,envMapIntensity:.66,name:'Avenue / date palms'})
 material.onBeforeCompile=shader=>{
  coveredSamples(shader)
  shader.uniforms.avenueWind=wind
  shader.vertexShader='uniform float avenueWind;varying vec3 frond;\n'+shader.vertexShader
   .replace('#include <begin_vertex>',`#include <begin_vertex>
    frond=position;
    float freeEnd=smoothstep(.04,.22,length(position.xz));
    float gust=sin(1.45*avenueWind+instanceMatrix[3].z*.24+position.x*8.);
    transformed+=freeEnd*vec3(-.008*gust,.004*sin(2.9*avenueWind+position.z*27.),.004*gust);`)
  shader.fragmentShader='varying vec3 frond;\n'+shader.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>
    float stem=(1.-smoothstep(.024,.033,length(frond.xz-vec2(.016*frond.y*frond.y,0.))))*(1.-smoothstep(.8,.87,frond.y));
    float ring=frond.y*62.+.21*sin(frond.x*173.+frond.z*197.);
    float cut=1.-smoothstep(.03,.24,abs(fract(ring)-.5));
    diffuseColor.rgb*=1.-.48*stem*cut*(1.-smoothstep(.16,.65,fwidth(ring)));
    diffuseColor.rgb*=.64+.36*smoothstep(.02,.145,length(frond.xz))+.36*stem;
   `)
   .replace('#include <opaque_fragment>',`outgoingLight+=diffuseColor.rgb*.24*(1.-stem);
    #include <opaque_fragment>`)
 }
 return material
}
