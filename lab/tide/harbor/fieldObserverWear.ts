import * as T from 'three'
import {Assembly} from './fieldObserverGear'

const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const rim=0x302b29,rubber=0x202729,steel=0x89908c

// Rest-space accessories follow the same skeleton as the face and sleeve.
// The hemisphere of each lens bows slightly outward at the bridge.
function polarisedGlasses(){
 const frame=new Assembly()
 const group=new T.Group()
 group.name='Field survey / polarised glasses'
 const p:number[]=[],tri:number[]=[]
 const count=28
 for(const side of [-1,1]){
  const outline:T.Vector3[]=[]
  const lens=(u:number,w:number)=>{
   const x=.0415+.0305*u
   const y=1.524+.0212*w+.0035*u
   const z=.127-.036*(x/.079)**2.23-.004*w*w
   return v(x*side,y,z)
  }
  const center=p.length/3
  p.push(...lens(0,0).toArray())
  for(let ring=1;ring<=2;ring++)for(let i=0;i<count;i++){
   const a=side*i*Math.PI*2/count
   const arc=(q:number)=>Math.sign(q)*Math.abs(q)**.76*ring*.5
   const point=lens(arc(Math.cos(a)),arc(Math.sin(a)))
   if(ring===2)outline.push(point)
   const k=p.length/3,next=center+(ring-1)*count+1+(i+1)%count
   p.push(...point.toArray())
   if(ring===1)tri.push(center,k,next)
   else tri.push(k-count,k,next,k-count,next,next-count)
  }
  frame.curve(outline,.00265,rim,true)
  frame.curve([lens(.88,.48),v(.079*side,1.538,.081),
   v(.081*side,1.534,.047),v(.08*side,1.527,.011),v(.078*side,1.503,-.016)],.0032,rim)
  frame.rod(v(.078*side,1.538,.083),v(.080*side,1.537,.071),.0042,steel,10)
  frame.box(.013*side,1.517,.119,.005,.012,.014,rim,.002)
 }
 frame.curve([v(-.014,1.534,.126),v(0,1.536,.128),v(.014,1.534,.126)],.0028,rim)
 const glass=new T.BufferGeometry()
 glass.setAttribute('position',new T.Float32BufferAttribute(p,3))
 glass.setIndex(tri);glass.computeVertexNormals()
 const tint=new T.MeshStandardMaterial({name:'Field survey / lens',side:T.DoubleSide,color:0x1c3541,
  metalness:.43,roughness:.19,envMapIntensity:1.42})
 group.add(frame.mesh('Field survey / frames'),new T.Mesh(glass,tint))
 return group
}

function watch(){
 const parts=new Assembly(),center=v(0,.222,-.002)
 parts.rod(v(0,.209,-.002),v(0,.235,-.002),.0337,rubber,20,.76)
 const radial=(r:number)=>center.clone().add(v(.975*r,0,-.222*r))
 parts.rod(radial(.029),radial(.039),.0228,rubber,24)
 parts.rod(radial(.039),radial(.041),.0211,steel,24)
 parts.rod(radial(.041),radial(.0415),.0187,0x17292d,24,.19)
 parts.rod(v(.035,.243,-.009),v(.035,.248,-.009),.0045,0xba601e)
 parts.beam(radial(.042),radial(.042).add(v(.003,.009,.012)),.00145,.00145,0xe3e2d6)
 parts.beam(radial(.042),radial(.042).add(v(-.002,.003,-.007)),.0016,.0016,0xe3e2d6)
 const mesh=parts.mesh('Field survey / wristwatch')
 mesh.scale.setScalar(100)
 return mesh
}

export function fieldWear(person:T.Object3D){
 person.updateMatrixWorld(true)
 const head=person.getObjectByName('Head')!
 const glasses=polarisedGlasses()
 glasses.applyMatrix4(head.matrixWorld.clone().invert())
 head.add(glasses)
 person.getObjectByName('LeftForeArm')!.add(watch())
 const sleeve=person.getObjectByName('RightArm')!.matrixWorld.clone().invert()
 person.traverse(node=>{
  if(!(node instanceof T.SkinnedMesh))return
  // gltfpack stores the metre-space decode transform on the mesh node.
  // Project an original embroidered wave patch onto the bind-pose sleeve
  // before skinning so its threads stay with the cloth when the arm bends.
  const decode=node.matrix.clone(),material=node.material as T.MeshStandardMaterial
  material.onBeforeCompile=s=>{
   s.uniforms.sleeve={value:sleeve}
   s.uniforms.decodeRest={value:decode}
   const vary='centroid varying vec3 sleevePoint;centroid varying vec3 restPoint;\n'
   s.vertexShader='uniform mat4 sleeve,decodeRest;'+vary+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    vec4 restPose=decodeRest*vec4(position,1.);
    sleevePoint=(sleeve*restPose).xyz;restPoint=restPose.xyz;`)
   s.fragmentShader=vary+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 patchUV=vec2(sleevePoint.z+.54,9.8-sleevePoint.y);
    float dist=length(patchUV);
    float aa=clamp(fwidth(dist),.045,1.6);
    float weight=smoothstep(1.75,2.36,sleevePoint.x)*(1.-smoothstep(3.72-aa,3.72+aa,dist));
    float thread=clamp(.62+1.41*diffuseColor.g,.62,1.28);
    float edge=1.-smoothstep(.04,.19+aa,abs(dist-3.21));
    float wave=patchUV.y+.79+.33*sin(patchUV.x*1.36);
    float crest=min(abs(wave),abs(wave+.85));
    float ripple=(1.-smoothstep(.068,.223+aa,crest))*(1.-smoothstep(2.20,2.55,abs(patchUV.x)));
    vec3 dye=mix(vec3(.011,.071,.099),vec3(.63,.71,.64),max(ripple,edge));
    dye=mix(dye,vec3(.94,.50,.10),1.-smoothstep(.70-aa,.70+aa,length(patchUV-vec2(.27,1.17))));
    diffuseColor.rgb=mix(diffuseColor.rgb,dye*thread,weight);
    float brim=smoothstep(1.47,1.557,restPoint.y)*(1.-smoothstep(1.562,1.577,restPoint.y));
    diffuseColor.rgb*=1.-.35*brim*(1.-smoothstep(.063,.101,abs(restPoint.x)));
    float boots=1.-smoothstep(.006,.126,restPoint.y);
    diffuseColor.rgb*=1.-.52*boots;`)
  }
 })
 return glasses
}
