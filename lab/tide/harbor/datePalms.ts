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
  [-48.8,-.85,9.44,2.65,false],[-50.4,1.62,11.45,2.40,true],[-52.8,4.10,12.75,2.50,true],
  [-56.0,4.85,8.95,2.05,true],[-33.9,-19.2,12.3,3.36,false],[-46.4,-17.8,8.8,2.24,false]]
 for(const [x,z,h,breadth,fan] of palms){
  const y=ground(x,z)-.12,lean=p((random()-.55)*.95,0,(random()-.4)*1.1)
  const trunkPart:number[]=[],uv:number[]=[],ix:number[]=[]
  const rings=22,sides=18
  for(let j=0;j<=rings;j++){
   const t=j/rings,r=(fan?.186:.239)+.14*(1-t)**3+.029*Math.sin(t*23.1)+.099*t**8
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
   const radius=(fan?.20:.243)+.075*t**8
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
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`outgoingLight+=diffuseColor.rgb*vec3(.105,.12,.065);
   #include <opaque_fragment>`)
 }
 const canopy=new T.Mesh(leaves,green);canopy.castShadow=canopy.receiveShadow=true;group.add(canopy)
 return group
}
