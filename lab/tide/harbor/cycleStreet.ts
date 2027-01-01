import * as T from 'three'
import {cycleStart,cycleEnd,cyclePoint} from './cycleProfile'
import {coveredSamples} from './distantCentroid'

export type Weather={value:number}
export type Floor=(x:number,z:number)=>number
export const surface=.076

/** Kerbs and both wheel contact points read the same profile as the road.
 * The pale seaward walk is separate from the two-way asphalt cycle track. */
export function cyclePaving(terrain:T.Group,slab:T.Texture,wet:Weather){
 const ground=terrain.getObjectByName('Shikmona land') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
 const aggregate=ground.material.userData.fieldSoils
 const pos:number[]=[],uv:number[]=[],index:number[]=[],colour:number[]=[]
 // Negative offset is west of northbound traffic. The low separation
 // strip and the edge apron share vertices along the curved direction.
 const profiles=[
  [-5.16,-.084,0x78726a],[-5.16,.128,0xada69a],[-5.01,.134,0xe1d9c4],
  [-1.783,.134,0xe1d9c4],[-1.71,.143,0xada79b],[-1.508,.147,0x8e8d82],
  [-1.462,surface,0x67645c],[-1.41,surface,0xffffff],[0,surface,0xffffff],
  [1.41,surface,0xffffff],[1.462,surface,0x67645c],[1.49,.132,0xbebbae],
  [1.69,.136,0xb4b1a4],[1.87,.13,0xb4aea0],[1.905,.071,0x7e7768],
  [1.989,.071,0xffffff],[5.23,.068,0xffffff],[8.713,.071,0xffffff],
  [8.825,.071,0x737270],[8.85,.163,0xc2baaa],[9.093,.157,0xbcb29c],
  [9.46,.109,0xb3a98e],[9.67,-.028,0x625b46]
 ]
 const p=new T.Vector3(),tint=new T.Color()
 const count=profiles.length
 for(let d=cycleStart;d<=cycleEnd;d+=.5){
  for(let k=0;k<count;k++){
   const [side,h,c]=profiles[k]
   cyclePoint(d,side,p)
   const n=pos.length/3
   pos.push(p.x,p.y+h,p.z);uv.push(d,side)
   tint.setHex(c);colour.push(tint.r,tint.g,tint.b)
   if(k>0&&d>cycleStart)index.push(n-count-1,n,n-1,n-count-1,n-count,n)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colour,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(index);g.computeVertexNormals()
 const material=new T.MeshStandardMaterial({name:'Humphrey / cycleway and paving',vertexColors:true,side:T.DoubleSide,roughness:.825,map:slab,envMapIntensity:.57})
 material.onBeforeCompile=s=>{
  coveredSamples(s)
  s.uniforms.streetAtlas={value:aggregate};s.uniforms.cycleRain=wet
  s.fragmentShader=`precision highp sampler2DArray;
   uniform sampler2DArray streetAtlas;
   uniform float cycleRain;
  `+s.fragmentShader.replace('#include <map_fragment>',`
    vec2 c=vMapUv;
    float d=c.x,lane=abs(c.y);
    float tarmac=1.-smoothstep(1.427,1.464,lane);
    float aa=clamp(.52*fwidth(c.y),.002,.51);
    vec2 dx=dFdx(c),dy=dFdy(c);
    // Same local 1K scan as the coast road. One scale retains the
    // aggregate, while the lower frequency carries salt and run marks.
    float grit=pow(textureGrad(streetAtlas,vec3(c/13.6,0.),dx/13.6,dy/13.6).a,2.2);
    mat2 turn=mat2(.74,-.67,.67,.74);
    float stones=pow(textureGrad(streetAtlas,vec3(turn*c/4.62,0.),turn*dx/4.62,turn*dy/4.62).a,2.2);
    float damp=cycleRain*clamp(1.23-1.92*grit,.31,.98);
    float grain=clamp(.21+4.23*grit+2.34*stones,.42,1.71);
    vec3 asphalt=vec3(.087,.048,.038)*grain;
    float worn=1.-smoothstep(.05,.23,abs(lane-.719+.024*sin(c.x*.21)));
    asphalt*=1.-.209*worn;
    float edge=1.-smoothstep(.022,.047+aa,abs(lane-1.257));
    float dash=1.-smoothstep(.184,.21+fwidth(c.x)*.08,abs(fract(c.x*.255)-.5));
    float divider=(1.-smoothstep(.034,.04+aa,lane))*dash;
    float paint=max(edge,divider)*min(.89,.089/aa)*smoothstep(.43,1.06,grain);
    asphalt=mix(asphalt,vec3(.61,.587,.492)*grain,paint);
    float dryEdge=smoothstep(1.08,1.43,lane);
    asphalt=mix(asphalt,vec3(.154,.113,.074)*grain,dryEdge*.36);
    vec3 scanned=texture2D(map,c/2.72).rgb;
    vec2 tile=vec2(c.x*2.18,c.y*3.58);
    tile.x+=.5*mod(floor(tile.y),2.);
    vec2 area=fwidth(c)*vec2(2.18,3.58);
    vec2 joint=(1.-smoothstep(vec2(.006),vec2(.032)+area,abs(fract(tile+.5)-.5)))*(1.-smoothstep(.078,.6,area));
    float seam=max(joint.x,joint.y)*step(c.y,-1.777);
    float lip=step(1.46,lane)*(1.-step(c.y,-1.788));
    float cut=1.-smoothstep(.013,.061+aa,abs(fract(d)-.48));
    float crack=max(seam,lip*cut);
    vec3 walk=vec3(.33,.288,.224)*(.37+1.53*scanned+.165*grain)*(1.-.35*crack);
    walk*=1.-.27*(1.-smoothstep(.0,.23,abs(c.y+1.672)));
    float scuff=smoothstep(.05,.27,scanned.r)*grain;
    float weather=texture2D(map,vec2(c.x*.141,c.y*.75)).r;
    walk*=.764+.098*grain+.466*weather+.075*scuff;
    float road=smoothstep(1.866,1.925,c.y)*(1.-smoothstep(8.79,8.85,c.y));
    float tyre=abs(abs(fract((c.y-1.903)/3.46)-.5)-.222);
    vec3 city=vec3(.045,.049,.052)*(.14+.79*grain+.26*weather);
    city*=.95+.16*smoothstep(.015,.089,tyre);
    float segment=1.-smoothstep(.13,.187+.027*fwidth(d),abs(fract(d*.105)-.5));
    float centre=(1.-smoothstep(.047,.057+aa,abs(c.y-5.376)))*segment;
    float stripe=1.-smoothstep(.05,.062+aa,abs(abs(c.y-5.376)-3.102));
    city=mix(city,vec3(.293,.286,.221)*grain,centre*min(.72,.09/aa));
    city=mix(city,vec3(.411,.288,.073)*grain,stripe*min(.69,.09/aa));
    float patina=.51+.49*smoothstep(.005,.442,abs(c.y-1.902));
    patina*=1.-.273*(1.-smoothstep(.02,.35,abs(c.y+1.474)));
    float lightStain=.77+.53*weather+.142*scanned.r;
    patina*=mix(1.,lightStain,lip);
    float joints=step(1.42,lane)*(1.-smoothstep(.002,.009+fwidth(c.x),abs(fract(c.x*.663)-.5)));
    walk*=1.-.236*joints;
    vec3 surface=mix(mix(walk,asphalt,tarmac),city,road);
    diffuseColor.rgb*=surface*(1.-.28*damp)*patina;
   `).replace('#include <roughnessmap_fragment>',`
    float roughnessFactor=.87-.513*damp;
   `)
 }
 const mesh=new T.Mesh(g,material);mesh.name='Hubert Humphrey / separated path'
 mesh.receiveShadow=true
 terrain.add(mesh)
}

function markings(){
 const pos:number[]=[],ix:number[]=[]
 function line(a:number,b:number,c:number,d:number,width:number){
  const dx=c-a,dy=d-b,l=Math.hypot(dx,dy),x=-dy*width/(2*l),y=dx*width/(2*l),n=pos.length/3
  pos.push(a+x,0,b+y,c+x,0,d+y,c-x,0,d-y,a-x,0,b-y)
  ix.push(n,n+1,n+2,n,n+2,n+3)
 }
 for(const x of [-.296,.296]){
  const p=(j:number)=>j*Math.PI/13
  for(let j=0;j<26;j++)line(x+.151*Math.cos(p(j)),-.128+.151*Math.sin(p(j)),x+.151*Math.cos(p(j+1)),-.128+.151*Math.sin(p(j+1)),.032)
 }
 for(const [a,b,c,d] of [
  [-.296,-.128,-.138,.112],[-.296,-.128,-.032,-.129],[-.032,-.129,.131,.091],
  [-.032,-.129,-.15,.157],[-.138,.096,.137,.087],[.297,-.129,.119,.189],
  [-.203,.166,-.083,.166],[.09,.191,.207,.207],
  [0,.488,0,1.305],[0,1.286,.179,1.016],[0,1.286,-.179,1.016]
 ])line(a,b,c,d,b>.4?.066:.032)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(ix);g.computeVertexNormals()
 return g
}

/** Icons are painted in the cycling direction, one per side. */
export function cycleSymbols(terrain:T.Group){
 const mat=new T.MeshStandardMaterial({name:'Cycle / mineral road paint',side:T.DoubleSide,roughness:.864,color:0xd1cfc0})
 const frames:T.Matrix4[]=[],a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
 const across=new T.Vector3(),along=new T.Vector3(),normal=new T.Vector3()
 for(let d=163;d<cycleEnd-5;d+=38){
  for(const s of [-1,1]){
   cyclePoint(d,.712*s,a);cyclePoint(d+s,.712*s,b);cyclePoint(d,-.568*s,c)
   along.subVectors(b,a).normalize()
   across.subVectors(c,a).normalize()
   normal.crossVectors(along,across).normalize()
   across.crossVectors(normal,along)
   a.y+=surface+.004
   frames.push(new T.Matrix4().makeBasis(across,normal,along).setPosition(a))
  }
 }
 const batch=new T.InstancedMesh(markings(),mat,frames.length)
 batch.name='Cycle / directional markings'
 frames.forEach((m,i)=>batch.setMatrixAt(i,m))
 terrain.add(batch)
}
