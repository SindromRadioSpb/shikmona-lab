import * as T from 'three'

type Point=[number,number,number]
type Course=(t:number,offset:number)=>Point

/** Site 106. Units are metres. Cast kerbs sit proud of the paving and
 * remain separate units as the road climbs. Keep a single material and
 * draw per side of a straight stretch, independent of the number of joints.
 */
export function kerbFinish(grain:T.Texture,wear:T.Texture){
 const m=new T.MeshStandardMaterial({name:'Mineral paint / kerbs',vertexColors:true,roughness:.81,bumpMap:grain,bumpScale:.0024,roughnessMap:wear})
 m.onBeforeCompile=s=>{
  s.vertexShader='attribute vec3 edgeProfile;varying vec3 castEdge;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncastEdge=edgeProfile;')
  s.fragmentShader='varying vec3 castEdge;\n'+s.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>
    vec2 stoneUV=vRoughnessMapUv;
    vec3 wash=texture2D(roughnessMap,stoneUV*vec2(.77,.86)).rgb;
    vec3 fleck=texture2D(roughnessMap,stoneUV*vec2(2.69,2.21)+wash.gr*.029).rgb;
    vec3 grit=texture2D(bumpMap,stoneUV*.92).rgb;
    float foot=1.-smoothstep(.002,.081,castEdge.x+.016*(wash.r-.47));
    float shoulder=castEdge.y;
    float impact=castEdge.z;
    float scar=dot(wash,vec3(.37,.19,.09))+.31*fleck.r+.16*grit.g;
    float loss=smoothstep(.596,.715,scar+.066*shoulder+.104*impact+.068*foot);
    float whiteDust=smoothstep(.55,.79,grit.r+.37*(wash.g-.53));
    vec3 fade=mix(diffuseColor.rgb,vec3(.323,.285,.245),.28*whiteDust);
    vec3 chip=mix(vec3(.076,.068,.052),vec3(.33,.318,.29),clamp(1.48*grit.g+.42*fleck.g,0.,1.));
    diffuseColor.rgb=mix(fade,chip,loss);
    diffuseColor.rgb*=clamp(.49+.59*wash.g+.38*fleck.b+.46*grit.g,.50,1.49);
    diffuseColor.rgb*=1.-foot*vec3(.35,.405,.48);
   `)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=clamp(.312+.67*roughnessFactor+.18*loss+.061*wash.g,.34,.97);`)
 }
 return m
}
export function kerbCourse(pt:Course,side:number,segment:number,count:number,material:T.Material){
 let seed=11529+segment*1771+side*1122
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296
 const vertices:number[]=[],indices:number[]=[],colors:number[]=[],uv:number[]=[],wear:number[]=[]
 const first=segment===0&&side<0?4:0
 const tag=new T.Color()
 for(let i=first;i<count;i++){
  const start=pt(i/count,side*2.75),end=pt((i+1)/count,side*2.75)
  const dx=end[0]-start[0],dz=end[2]-start[2],len=Math.hypot(dx,dz)
  const c=dx/len,s=dz/len
  const height=.129+(rand()-.5)*.007
  const hue=rand()
  tag.set(i%2===0?0xcac7ba:side>0?0xaf5547:0x527896)
  tag.lerp(new T.Color(0xa3a093),.055+.16*hue).multiplyScalar(.87+.19*rand())
  const crack=.08+.84*rand(),damage=.48+rand()*.52,skew=rand()-.5
  const gap=.0021+rand()*.0013,base=vertices.length/3
  // Exterior bottom, shaft, two chamfers and the top. Duplicate the two
  // right-angle turns at the toe and keep the upper arris slightly soft.
  const rings=[0,.011,.038,.113,.261,.397,.52,.67,.81,.937,.986,1]
  const span=10
  for(let ring=0;ring<rings.length;ring++){
   const f=rings[ring],along=gap+f*(len-2*gap)
   const edge=Math.min(f,1-f)
   const endBevel=1-T.MathUtils.smoothstep(edge,0,.014)
   const breakage=damage*Math.exp(-Math.pow((f-crack)*13,2))*(.56+.44*rand())
   const top=height-.005*endBevel+.0016*(rand()-.5)-.007*breakage
   const chip=.006+breakage*.022+.0015*rand()
   const width=.100-.007*endBevel
   const profile=[
    [-width,-.024,0],[-width,top-.014-chip,.18],[-width+.004,top-.008-chip*.52,.82],
    [-width+.011,top-.002,1],[-width+.029+chip,top,.13],
    [width-.029-chip,top,.13],[width-.011,top-.002,1],[width-.004,top-.008-chip*.52,.82],
    [width,top-.014-chip,.18],[width,-.024,0]
   ]
   for(const [lateral,rise,risk] of profile){
    const offset=lateral+skew*(f-.5)*.006+rand()*.00066
    const x=start[0]+c*along-s*offset,z=start[2]+s*along+c*offset
    const y=start[1]+(end[1]-start[1])*f+rise
    const weight=(.88+.11*rand())*(1-.19*endBevel)
    vertices.push(x,y,z)
    colors.push(tag.r*weight,tag.g*weight,tag.b*weight)
    uv.push((x+.23*z)*2.7,(z-.23*x+1.13*rise)*2.13)
    wear.push(rise,risk,Math.min(1,breakage+endBevel*.81))
   }
   if(ring)for(let j=0;j<span-1;j++){
    const a=base+(ring-1)*span+j,b=base+(ring-1)*span+(j+1)%span
    indices.push(a,b,b+span,a,b+span,a+span)
   }
  }
  const last=base+(rings.length-1)*span
  for(let j=1;j<span-1;j++)indices.push(base,base+j+1,base+j,last,last+j,last+j+1)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setAttribute('edgeProfile',new T.Float32BufferAttribute(wear,3))
 g.setIndex(indices);g.computeVertexNormals()
 const mesh=new T.Mesh(g,material);mesh.name='Cast kerbs / '+segment+' / '+side
 mesh.castShadow=mesh.receiveShadow=true
 // Support only on the crown. Narrow grout joints must not jitter the eye.
 mesh.userData.walkPlane=[[first/count,-.1],[1,-.1],[1,.1],[first/count,.1]].map(([f,off])=>{
  const p=pt(f,side*2.75+off);return new T.Vector3(p[0],p[1]+.13,p[2])
 })
 return mesh
}
