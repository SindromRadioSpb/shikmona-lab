import * as T from 'three'
import barkUrl from './date-diff.jpg'
import barkNormalUrl from './date-nor_gl.jpg'

/** Feather palms along the marine yard. Stems, rachises and folded pinnae remain volumetric from overhead. */
export async function yardPalms(ground:(x:number,z:number)=>number,wind:{value:number}){
 const [bark,normal]=await Promise.all([barkUrl,barkNormalUrl].map(url=>new T.TextureLoader().loadAsync(url)))
 for(const tex of [bark,normal]){tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=8}
 bark.colorSpace=T.SRGBColorSpace
 const wood=new T.MeshStandardMaterial({map:bark,normalMap:normal,roughness:.89,color:0xc2b4a1})
 wood.normalScale.set(.7,.7)
 const group=new T.Group();group.name='Courtyard feather palms'
 const blades:number[]=[],tones:number[]=[],flex:number[]=[],faces:number[]=[]
 let state=78191
 const random=()=>((state=Math.imul(1664525,state)+1013904223|0)>>>0)/4294967296
 function vertex(p:T.Vector3,color:T.Color,motion:number){
  const i=blades.length/3;blades.push(p.x,p.y,p.z);tones.push(color.r,color.g,color.b);flex.push(motion);return i
 }
 const p=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
 const up=p(0,1,0)
 // Two distinct crown architectures are visible in 001, 026, 031, 041 and 106.
 // The tall windswept pairs stand along the access yard; a single larger feather palm marks the south gallery.
 const palms:[number,number,number,number,boolean][]=[
  [-29.6,-12.6,10.45,3.1,false],[-35.4,-17.8,12.35,2.45,true],[-38.5,-17.4,10.17,2.15,true],
  [-47.6,1.21,9.44,2.35,true],[-48.8,2.52,11.45,2.30,true],[-50.7,3.48,12.75,2.34,true],
  [-52.45,3.67,9.61,1.90,true],[-44.7,2.26,8.56,1.82,true],[-42.4,2.68,7.82,1.74,true],[-33.9,-19.2,12.3,3.36,false],[-46.4,-17.8,8.8,2.24,false],[-68.4,2.95,10.38,2.1,true],[-64.9,-17.88,8.89,2.07,true]]
 for(const [x,z,h,breadth,fan] of palms){
  const y=ground(x,z)-.12,lean=p((random()-.55)*.95,0,(random()-.4)*1.1)
  const trunkPart:number[]=[],uv:number[]=[],ix:number[]=[]
  const rings=22,sides=18
  for(let j=0;j<=rings;j++){
   const t=j/rings,r=(fan?.142:.226)+(fan?.058:.104)*(1-t)**3+.029*Math.sin(t*23.1)+.099*t**8
   for(let k=0;k<=sides;k++){
    const a=k/sides*2*Math.PI
    trunkPart.push(x+lean.x*t*t+r*Math.cos(a),y+h*t,z+lean.z*t*t+r*Math.sin(a))
    uv.push(k/sides*1.07,t*h/1.3)
    if(j&&k){const i=j*(sides+1)+k;ix.push(i-1,i,i-sides-1,i-1,i-sides-1,i-sides-2)}
   }
  }
  const trunk=new T.BufferGeometry();trunk.setAttribute('position',new T.Float32BufferAttribute(trunkPart,3));trunk.setAttribute('uv',new T.Float32BufferAttribute(uv,2));trunk.setIndex(ix);trunk.computeVertexNormals()
  const stem=new T.Mesh(trunk,wood);stem.castShadow=stem.receiveShadow=true;group.add(stem)
  const crown=p(x+lean.x,y+h,z+lean.z),offset=random()*6.28
  // Pruned old frond bases form a rough spiral just below the crown, particularly clear in 106.
  const scarTone=new T.Color(fan?0x665649:0x776751)
  for(let j=0;j<(fan?43:33);j++){
   const t=.66+.33*j/(fan?43:33),a=offset+j*2.399963
   const radius=(fan?.149:.226)+.075*t**8
   const outward=p(Math.cos(a),0,Math.sin(a)),along=p(-outward.z,0,outward.x)
   const center=p(x+lean.x*t*t,y+h*t,z+lean.z*t*t).addScaledVector(outward,radius-.018)
   const n=vertex(center.clone().addScaledVector(along,-.118),scarTone,0)
   vertex(center.clone().addScaledVector(along,.119),scarTone,0)
   vertex(center.clone().addScaledVector(outward,.12).addScaledVector(up,.22),scarTone.clone().multiplyScalar(1.18),0)
   vertex(center.clone().addScaledVector(up,-.16),scarTone.clone().multiplyScalar(.69),0)
   faces.push(n,n+3,n+2,n+2,n+3,n+1)
  }
  if(fan){
   // Palmate blades grow from a long petiole. Pleats separate into pointed segments at the outer edge.
   for(let j=0;j<35;j++){
    const age=j/34,az=offset+j*2.399963+(random()-.5)*.7
    const ray=p(Math.cos(az),0,Math.sin(az)),side=p(-ray.z,0,ray.x)
    const sweep=p(-.63,0,.21).multiplyScalar(.52+random()*.57)
    const reach=breadth*(.45+.25*Math.sin(Math.PI*age))*(.82+.31*random())
    const root=crown.clone().addScaledVector(up,.11-age*.43)
    const wrist=root.clone().addScaledVector(ray,reach*.84).addScaledVector(sweep,.46)
    wrist.y+=1.47-age*2.58
    const stemColor=new T.Color(0x787b54).lerp(new T.Color(0x9b8b65),age)
    const petiole=vertex(root.clone().addScaledVector(side,-.04),stemColor,.0)
    vertex(root.clone().addScaledVector(side,.04),stemColor,0)
    vertex(wrist.clone().addScaledVector(side,.026),stemColor,.50)
    vertex(wrist.clone().addScaledVector(side,-.026),stemColor,.50)
    faces.push(petiole,petiole+2,petiole+1,petiole,petiole+3,petiole+2)
    const size=breadth*(.43+.14*random())*(1.-age*.15)
    const base=new T.Color(age>.89?0x8b7954:0x495b42).lerp(new T.Color(age>.89?0x957f53:0x7e8b64),random()*.71)
    const spokes=16+Math.floor(random()*5)
    const blade=(angle:number,r:number,fold:number)=>{
     const outward=Math.cos(angle)*r
     return wrist.clone().addScaledVector(ray,outward).addScaledVector(side,Math.sin(angle)*r)
      .addScaledVector(sweep,r*r*.34).addScaledVector(up,outward*(.33-.79*age)-r*r*(.26+.52*age)+fold)
    }
    for(let k=0;k<spokes;k++){
     const s=-1.17+2.34*k/spokes,e=-1.17+2.34*(k+1)/spokes,m=(s+e)*.5
     const length=size*(.6+.4*Math.cos(m))*(.88+.16*random())
     const tip=blade(m,length,0),left=blade(s,length*.67,-.025),crest=blade(m,length*.63,.070),right=blade(e,length*.67,-.025)
     const tone=base.clone().multiplyScalar(.87+.2*random())
     const n=vertex(wrist,tone.clone().multiplyScalar(.78),.49)
     vertex(left,tone,.8);vertex(crest,tone.clone().multiplyScalar(1.09),.8)
     vertex(right,tone.clone().multiplyScalar(.90),.8);vertex(tip,tone.clone().multiplyScalar(.86),1.08)
     faces.push(n,n+1,n+2,n,n+2,n+3,n+1,n+4,n+2,n+2,n+4,n+3)
    }
   }
   continue
  }
  for(let j=0;j<48;j++){
   const age=j/47,az=offset+j*2.39996+(random()-.5)*.37
   const ray=p(Math.cos(az),0,Math.sin(az)),side=p(-ray.z,0,ray.x)
   const reach=breadth*(.42+.7*Math.sin(age*Math.PI*.82))*(.86+.27*random())
   const uplift=(2.45-2.30*age)*(.83+.35*random()),sag=.18+2.48*age*age,twist=(random()-.5)*.78
   const rib=(t:number)=>crown.clone().addScaledVector(ray,.09+reach*t).addScaledVector(side,twist*t*t)
     .addScaledVector(new T.Vector3(0,1,0),uplift*Math.sin(t*Math.PI*.65)-sag*t*t-.30*age)
   const shade=new T.Color(age>.88?0x725c3b:0x2e4536).lerp(new T.Color(age>.88?0xa99769:0x637451),random()*.72)
   const spine=shade.clone().lerp(new T.Color(0xa29264),.54)
   const pieces=31+Math.floor(random()*10)
   for(let k=0;k<pieces;k++){
    const t=k/pieces,tt=(k+1)/pieces,a=rib(t),b=rib(tt),width=.036*(1.-t*.86)
    const i=vertex(a.clone().addScaledVector(side,-width),spine,t)
    vertex(a.clone().addScaledVector(side,width),spine,t)
    vertex(b.clone().addScaledVector(side,width*.96),spine,tt)
    vertex(b.clone().addScaledVector(side,-width*.96),spine,tt)
    faces.push(i,i+2,i+1,i,i+3,i+2)
    if(t<.065)continue
    for(const s of [-1,1]){
     if(random()<.048)continue
     const start=a.clone().lerp(b,random()*.69)
     const length=(.18+.57*Math.sin(Math.PI*t)**.7)*(.81+.33*random())*(breadth/3)
     const ridge=start.clone().addScaledVector(side,s*length*.50).addScaledVector(ray,length*(.13+.13*age))
     ridge.y+=length*(.18-.44*age)
     const tip=start.clone().addScaledVector(side,s*length*.91).addScaledVector(ray,length*(.38+.2*t))
     tip.y+=length*(.07-.79*age)-.08*random()
     const bladeWidth=(.040+.026*Math.sin(Math.PI*t))*(.75+.4*random())
     const lit=shade.clone().multiplyScalar(.68+.43*t+.21*random())
     const mid=ridge.clone();mid.y+=bladeWidth*.55
     const n=vertex(start,lit,t)
     vertex(ridge.clone().addScaledVector(ray,-bladeWidth),lit,t)
     vertex(mid,lit.clone().multiplyScalar(1.15),t+.05)
     vertex(ridge.clone().addScaledVector(ray,bladeWidth),lit.clone().multiplyScalar(.86),t)
     vertex(tip,lit.clone().lerp(new T.Color(0xa49a66),.13+age*.15),t+.13)
     faces.push(n,n+1,n+2,n,n+2,n+3,n+1,n+4,n+2,n+2,n+4,n+3)
    }
   }
  }
 }
 const leaves=new T.BufferGeometry()
 leaves.setAttribute('position',new T.Float32BufferAttribute(blades,3));leaves.setAttribute('color',new T.Float32BufferAttribute(tones,3));leaves.setAttribute('flex',new T.Float32BufferAttribute(flex,1));leaves.setIndex(faces);leaves.computeVertexNormals()
 const green=new T.MeshStandardMaterial({vertexColors:true,roughness:.63,metalness:.02,side:T.DoubleSide,envMapIntensity:.7})
 green.onBeforeCompile=s=>{
  s.uniforms.palmWind=wind
  s.vertexShader='attribute float flex;uniform float palmWind;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   float gust=sin(palmWind*1.33+position.x*.43+position.z*.32);
   transformed.x+=.16*flex*flex*gust;transformed.z+=.092*flex*flex*sin(palmWind*2.11+position.y*.74);`)
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`outgoingLight+=diffuseColor.rgb*vec3(.046,.056,.028);
   #include <opaque_fragment>`)
 }
 const canopy=new T.Mesh(leaves,green);canopy.castShadow=canopy.receiveShadow=true;group.add(canopy,courtShrubs(ground))
 return group
}
/** Salt-pruned foliage in 027/086/176. Generate folded sprays once
 * and vary orientation, colour, spread and height per planting. */
function courtShrubs(ground:(x:number,z:number)=>number){
 let seed=921
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
 const pos:number[]=[],color:number[]=[],ix:number[]=[]
 const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
 const point=(p:T.Vector3,c:T.Color,k:number)=>{
  pos.push(...p.toArray());color.push(c.r*k,c.g*k,c.b*k)
  return pos.length/3-1
 }
 for(let j=0;j<62;j++){
  const a=2.399963*j,reach=.65*Math.sqrt((j+.2)/62)
  const out=V(Math.cos(a),0,Math.sin(a)),side=V(-out.z,0,out.x)
  const tip=out.clone().multiplyScalar(reach*(.77+.29*rand()))
  tip.y=(.97-.61*(reach/.65)**3)*(.84+.29*rand())
  const base=V(tip.x*.24,.12,tip.z*.24)
  const twig=new T.Color(0x554732)
  const anchor=point(base.clone().addScaledVector(side,.021),twig,.36)
  point(base.clone().addScaledVector(side,-.021),twig,.4);point(tip,twig,.78)
  ix.push(anchor,anchor+1,anchor+2)
  const leaf=new T.Color(rand()>.94?0x967a47:0x3c4b24).lerp(new T.Color(0x838548),rand()*.82)
  for(let k=0;k<7;k++){
   const f=.28+.11*k,tone=(.25+.66*f)*(.56+.56*rand())
   const root=base.clone().lerp(tip,f)
   const blade=side.clone().multiplyScalar((k%2===0?-1:1)*(.067+.046*rand())).addScaledVector(out,.052+.097*rand())
   blade.y=.028+.119*rand()
   const across=V(-blade.z,.014,blade.x).multiplyScalar(.22)
   const mid=root.clone().addScaledVector(blade,.51)
   const n=point(root,leaf,.54*tone)
   const edgeA=mid.clone().add(across),edgeB=mid.clone().sub(across)
   const end=root.clone().add(blade)
   point(edgeA,leaf,tone)
   point(edgeB,leaf,.89*tone)
   point(end,leaf,1.28*tone)
   point(edgeA.clone().lerp(end,.51).addScaledVector(across,.18),leaf,1.06*tone)
   point(edgeB.clone().lerp(end,.51).addScaledVector(across,-.18),leaf,.95*tone)
   ix.push(n,n+1,n+2,n+2,n+1,n+4,n+2,n+4,n+5,n+5,n+4,n+3)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(color,3))
 geo.setIndex(ix);geo.computeVertexNormals()
 const beds:[number,number,number,number][]=[]
 function row(x:number,z:number,dx:number,dz:number,count:number,h:number,spread:number){
  for(let i=0;i<count;i++){
   const f=i/Math.max(count-1,1)
   beds.push([x+dx*f+(rand()-.5)*.36,z+dz*f+(rand()-.5)*.36,h*(.72+.56*rand()),spread*(.82+.41*rand())])
  }
 }
 row(-43,-17.63,-19,-.54,20,1.14,1.25)
 row(-63,-18.02,-13,.18,12,1.82,1.58)
 row(-71,-.27,-11,.32,11,1.25,1.37)
 row(-68,3.12,15,-.19,13,.98,1.17)
 row(-47.5,-.48,4.26,.05,7,1.34,1.06)
 row(-38.6,-17.23,8,.35,11,1.05,1.25)
 row(-30.03,-16.04,.03,2.25,5,.72,.88)
 row(-33.81,-5.54,0,4.81,7,.72,.74)
 row(-64.5,-20.91,-8.4,-3.71,8,2.55,2.2)
 row(-39.6,-30.66,-23,-1.78,16,.43,.83)
 // Mounded hedge behind the raised entrance and along the lower driveway.
 row(-56.3,-5.88,10.26,.21,16,.79,.87)
 row(-52.4,4.29,15.64,.46,22,2.59,2.28)
 row(-55.6,5.69,13.3,1.01,12,.74,1.10)
 row(-48.7,2.6,12.24,.68,15,1.28,1.48)
 row(-66.3,-4.96,6.07,.36,8,.95,1.12)
 row(-41.1,-10.54,11.7,.05,19,1.12,.92)
 const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.87,envMapIntensity:.55})
 const shrubs=new T.InstancedMesh(geo,mat,beds.length)
 shrubs.name='Salt-pruned shrubs';shrubs.receiveShadow=shrubs.castShadow=true
 beds.forEach(([x,z,h,w],i)=>{
  const y=(Math.abs(z+10.54)<.48&&x>=-41.4?1.73+.93*T.MathUtils.smoothstep(x,-41.5,-39.34):Math.max(ground(x,z),x> -57&&z> -17?1.66:0))-.067
  const q=new T.Quaternion().setFromEuler(new T.Euler((rand()-.5)*.28,rand()*6.28,.08*(rand()-.5)))
  shrubs.setMatrixAt(i,new T.Matrix4().compose(V(x,y,z),q,V(w,h,w*(.75+.35*rand()))))
  shrubs.setColorAt(i,new T.Color(.85+rand()*.24,.92+rand()*.31,.79+.34*rand()))
 })
 return shrubs
}
