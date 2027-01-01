import * as T from 'three'
import {architectureRooms} from './architectureRooms'
import {entranceGlass} from './architecturePortal'
import {architectureRoof} from './architectureRoof'
import lettering from './entrance-name.json'
import {landwardGallery} from './facadeStudyEntrance'
import inlandReference from './facadeStudyInlandGlass.jpg'
import {emblem} from './facadeStudy'
import {surveyWings} from './campusWings'
import {cutRegisteredAtrium,cutLandwardGallery,openWorkrooms} from './campusCourt'
import aerialReference from './campus-aerial-roof.jpg'
import wholeRoofReference from './campus-registered-roof.jpg'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {fabricMaps,marineFinish} from './campusFabric'
import {surveyedPoint} from './campusSurvey'
import wingGlassUrl from './facadeStudyWingGlass.jpg'
import concreteNormal from './concrete_wall_006-nor_gl.jpg'
import membraneColor from './campus-bitumen-diff.jpg'
import membraneNormal from './campus-bitumen-nor_gl.jpg'
import membraneRough from './campus-bitumen-rough.jpg'
import upperReference from './facadeStudySouthUpper.jpg'
import lowerReference from './facadeStudySouthLower.jpg'
import galleryReference from './facadeStudyLoggia.jpg'

const point=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const vertical=point(0,1,0)

// The upper return now ends at X ≈ −0.67 at the nameplate. The previous
// 14.59 m panel started at −3.295, hiding the end of the Hebrew name
// inside the next wing. Place the plan hinge in the existing space
// between words and compensate the sloping half for the survey transform.
const signHinge=4.6,wordSpace=(.29610+.33506)*.5,signLength=12.18
const pivot=point(signHinge,16.31,10.467)
const scaleOnReturn=surveyedPoint(pivot.clone().add(point(1,0,0))).distanceTo(pivot)
export function marineLetterX(u:number){
 return signHinge+(u-wordSpace)*signLength/(u<=wordSpace?1:scaleOnReturn)
}

/** Keep metric texture coordinates across sloped soffits, copings and adjoining wall panels. */
class Fabric {
 private parts=new Map<T.Material,T.BufferGeometry[]>()
 place(material:T.Material,g:T.BufferGeometry,span=4,retainUV=false){
  const position=g.getAttribute('position'),normal=g.getAttribute('normal')
  const uv=new Float32Array(position.count*2)
  for(let i=0;i<position.count;i++){
   const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
   const nx=Math.abs(normal.getX(i)),ny=Math.abs(normal.getY(i)),nz=Math.abs(normal.getZ(i))
   uv[2*i]=(nx>ny&&nx>nz?z:x)/span
   uv[2*i+1]=(ny>nx&&ny>nz?z:y)/span
  }
  if(!retainUV)g.setAttribute('uv',new T.BufferAttribute(uv,2))
  let parts=this.parts.get(material)
  if(!parts){parts=[];this.parts.set(material,parts)}
  parts.push(g.index?g.toNonIndexed():g)
  if(g.index)g.dispose()
 }
 box(mat:T.Material,x:number,y:number,z:number,w:number,h:number,d:number,tilt=0){
  const g=new T.BoxGeometry(w,h,d)
  if(tilt)g.rotateX(tilt)
  this.place(mat,g.translate(x,y,z))
 }
 tube(mat:T.Material,a:T.Vector3,b:T.Vector3,r:number,sides=12){
  const dir=b.clone().sub(a)
  const mid=a.clone().lerp(b,.5)
  const g=new T.CylinderGeometry(r,r,dir.length(),sides)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(vertical,dir.normalize()))
  this.place(mat,g.translate(mid.x,mid.y,mid.z))
 }
 finish(){
  const group=new T.Group()
  group.name='South elevation, offset roofs and central gallery'
  for(const [material,parts] of this.parts){
   const g=mergeGeometries(parts)!
   const mesh=new T.Mesh(g,material)
   mesh.castShadow=mesh.receiveShadow=true
   mesh.name=material.name
   group.add(mesh)
   for(const part of parts)part.dispose()
  }
  return group
 }
}

async function finishMaps(){
 const loader=new T.TextureLoader()
 const [maps,[nw,roof,nr,rr,upper,lower,gallery,wingMap,inlandMap]]=await Promise.all([fabricMaps(),Promise.all(
  [concreteNormal,membraneColor,membraneNormal,membraneRough,upperReference,lowerReference,galleryReference,wingGlassUrl,inlandReference].map(u=>loader.loadAsync(u)))])
 for(const tex of [nw,roof,nr,rr]){tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=8}
 inlandMap.colorSpace=wingMap.colorSpace=roof.colorSpace=T.SRGBColorSpace;wingMap.anisotropy=8
 const interiors=[upper,lower,gallery].map((map,i)=>{
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  return new T.MeshStandardMaterial({name:'Interior behind photographed bay '+i,map,roughness:.85})
 })
 return {
  maps,interiors,wingMap,inlandMap,precast:new T.MeshStandardMaterial({name:'Marine aggregate precast',map:maps.cast,normalMap:nw,normalScale:new T.Vector2(.27,.27),roughness:.91}),
  membrane:new T.MeshStandardMaterial({name:'Granulated roofing',map:roof,normalMap:nr,roughnessMap:rr,normalScale:new T.Vector2(.20,.20),roughness:.89})
 }
}

export async function campusArchitecture(){
 const [{maps,precast,membrane,interiors,wingMap,inlandMap},rooms]=await Promise.all([finishMaps(),architectureRooms(fabricMaps().then(m=>m.cast))])
 marineFinish(precast,maps,'precast')
 // Shallow wet patches are concentrated around the four roof drains.
 membrane.onBeforeCompile=shader=>{
  shader.uniforms.roofSediment={value:maps.mineral}
  shader.vertexShader='varying vec2 roofLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nroofLocal=position.xz;')
  shader.fragmentShader=`uniform sampler2D roofSediment;varying vec2 roofLocal;
   float roofHash(vec2 p){return fract(sin(dot(p,vec2(17.13,73.8)))*19753.13);}
   float roofNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(roofHash(i),roofHash(i+vec2(1.,0.)),f.x),mix(roofHash(i+vec2(0.,1.)),roofHash(i+1.),f.x),f.y);}
  `+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    vec2 p=roofLocal;
    float drain=min(min(distance(p,vec2(20.8,6.8)),distance(p,vec2(-2.8,7.1))),min(distance(p,vec2(-19.1,-13.4)),distance(p,vec2(-8.4,-2.5))));
    float wet=1.-smoothstep(.4,3.4,drain+roofNoise(p*.87)*1.55);
    float tower=max(abs(p.x-4.),abs(p.y+1.))-1.126;
    float dirt=1.-smoothstep(.12,1.03,tower+.35*roofNoise(p*3.4));
    vec2 plant=max(abs(p-vec2(.55,5.77))-vec2(1.04,1.66),vec2(0.));
    float shadow=1.-smoothstep(.05,.64,length(plant));
    diffuseColor.rgb*=1.-.38*dirt-.41*shadow;
    float wear=roofNoise(p*.33+vec2(19.,-.7));
    // Weathered mineral coating. Roll width follows the physical seams.
    vec3 gravel=texture2D(roofSediment,p*vec2(.142,.26)+.026*wear).rgb;
    vec3 saltBed=texture2D(roofSediment,mat2(.24,.068,-.068,.24)*p).rgb;
    float roll=(p.x+6.395)/1.38;
    float footprint=clamp(fwidth(roll),.001,.34);
    float joint=abs(fract(roll+.5)-.5);
    float overlap=(1.-smoothstep(.003,.028+footprint,joint))*min(1.,.054/footprint);
    float weathering=mix(.91,1.06,roofHash(vec2(floor(roll),49.1)));
    float ridge=min(abs(p.y+8.13),abs(p.y-8.27));
    float splash=(1.-smoothstep(.039,.42,ridge))*smoothstep(7.1,8.,p.x);
    float soil=mix(.71,1.14,clamp(.30+.65*gravel.g+.32*saltBed.g+.23*wear,0.,1.));
    float hatches=length(max(vec2(0.),abs(p-vec2(16.,-2.))-vec2(.43,.50)));
    float service=1.-smoothstep(.0,.69,hatches+gravel.g*.14);
    diffuseColor.rgb*=mix(.84,1.04,wear)*weathering*soil;
    diffuseColor.rgb*=1.-.21*overlap-.20*splash-.39*service-.32*wet;
    diffuseColor.rgb*=mix(vec3(.97,.974,.96),vec3(.81,.81,.758),smoothstep(.44,.78,wear)*saltBed.g);
    roughnessFactor=clamp(roughnessFactor-.16*wear-.39*wet+.075*overlap,.17,.94);`)
 }
 const f=new Fabric()
 const finish=(name:string,color:number,roughness:number,metalness=0)=>
  new T.MeshStandardMaterial({name,color,roughness,metalness})
 const lamp=new T.MeshStandardMaterial({name:'Loggia · recessed lights',color:0xc9c2b3,emissive:0xffe1ba,emissiveIntensity:.69})
 const seal=finish('Recessed seal and drip groove',0x39403e,.90)
 const sill=finish('Faded anodized aluminium',0x89908d,.42,.66)
 const fascia=finish('Warm sunshade enamel',0xbcb7a8,.65,.20)
 const deep=finish('Recess lining',0x515857,.92)
 const coping=finish('Folded parapet flashing',0x93938a,.50,.43)
 const vent=finish('Dull galvanized plant',0x9da39d,.53,.60)
 const covered=finish('Opaque infill in old window frames',0x9b9f97,.66,.15)
 const tan=finish('Ochre gantry finish',0xad7442,.65,.28)
 const roller=finish('Sand-coloured screening',0xa18669,.91,.10)
 const canvas=finish('Weathered awning canvas',0xae805b,.96)
 canvas.side=T.DoubleSide
 canvas.userData.fabric=maps.cast
 canvas.onBeforeCompile=s=>{
  s.uniforms.canvasFibre={value:maps.cast}
  s.fragmentShader='uniform sampler2D canvasFibre;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec3 place=cameraPosition-vViewPosition*mat3(viewMatrix);
   vec3 slope=normalize(cross(dFdx(place),dFdy(place)));
   vec2 sheet=vec2(place.x,abs(slope.y)>.7?place.z:place.y);
   float fresh=texture2D(canvasFibre,sheet*vec2(.243,.761)).g;
   float weave=texture2D(canvasFibre,sheet*vec2(4.5,.73)).r;
   float joint=abs(fract((sheet.x+17.35)/1.24+.5)-.5);
   float width=clamp(fwidth(sheet.x),.001,.2);
   float seam=(1.-smoothstep(.002,.012+width*.4,joint))*(1.-smoothstep(.012,.14,width));
   float oxide=1.-smoothstep(.03,.15,fresh);
   diffuseColor.rgb*=.83+.48*fresh+.29*weave-.22*oxide-.23*seam;
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.247,.172,.088),.31*oxide);
  `).replace('#include <opaque_fragment>',`
   if(!gl_FrontFacing)outgoingLight+=diffuseColor.rgb*vec3(1.,.89,.76)*(.164+.093*fresh)*(1.-.48*seam);
   #include <opaque_fragment>`)
 }
 const canopies=finish('Pale raised roof covers',0xbbbdb5,.42,.26)
 const glass=[0x6b7b7e,0x526167,0x849097,0x49565a].map((color,i)=>
  new T.MeshPhysicalMaterial({name:'Window bay '+i,color,metalness:.23,roughness:.21,
   clearcoat:.32,clearcoatRoughness:.22,envMapIntensity:.75,transparent:true,opacity:.35,depthWrite:false}))
 for(const m of glass)marineFinish(m,maps,'screen')
 marineFinish(fascia,maps,'canopy')
 marineFinish(sill,maps,'aluminium')
 const box=f.box.bind(f),tube=f.tube.bind(f)
 function wall(x0:number,x1:number,y0:number,y1:number,z:number,depth:number){
  box(precast,(x0+x1)/2,(y0+y1)/2,z+depth/2,x1-x0,y1-y0,depth)
 }
 function cap(x:number,y:number,z:number,w:number,d:number){
  box(coping,x,y,z,w,.055,d)
 }
 function roof(x:number,z:number,w:number,d:number,y:number,parapet:number){
  // Roof runs terminate against physical upstands. The cover has its own repeat scale.
  const floor=new T.BoxGeometry(w,.040,d).translate(x,y,z)
  f.place(membrane,floor,19.6)
  for(const side of [-1,1]){
   const endZ=z+side*d*.5,endX=x+side*w*.5
   box(precast,x,y+parapet/2,endZ,w,parapet,.17)
   box(precast,endX,y+parapet/2,z,.17,parapet,d)
   cap(x,y+parapet+.024,endZ,w+.18,.22);cap(endX,y+parapet+.024,z,.22,d+.18)
   // Bitumen returns against the curb, darker at its inside edge.
   box(seal,x,y+.052,endZ-side*.12,w-.18,.075,.051)
   box(seal,endX-side*.12,y+.052,z,.051,.075,d-.18)
  }
  for(let seam=x-w/2+1.30;seam<x+w/2-.2;seam+=1.38)
   box(membrane,seam,y+.025,z,.054,.012,d-.34)
 }
 // Precast horizontal ribbon with vertical expansion joints in the same plane.
 function ribbon(x0:number,x1:number,y0:number,y1:number,z:number,depth:number,width=2.8){
  const count=Math.ceil((x1-x0)/width),pitch=(x1-x0)/count
  box(deep,(x0+x1)/2,(y0+y1)/2,z+depth*.6,x1-x0,y1-y0,depth*.77)
  for(let i=0;i<count;i++)wall(x0+i*pitch+.008,x0+(i+1)*pitch-.008,y0+.012,y1-.012,z,depth*.68)
  // Return the exposed edge over the dark backing. At oblique angles the
  // former ribbon showed a black rectangle at the end of each storey.
  for(const edge of [x0,x1])box(precast,edge,(y0+y1)/2,z+depth*.533,.046,y1-y0,depth*.941)
 }
 // A recessed window assembly, with a spandrel and selective opaque replacement panels.
 const faceSouth=(z:number)=>z<-11.49&&z>-12
 function windows(x0:number,x1:number,y0:number,y1:number,z:number,count:number,seed:number,loggia=false,facing=1){
  const pitch=(x1-x0)/count,total=x1-x0,center=(x1+x0)/2,h=y1-y0
  // The southern image is sampled behind the independent glass, trim and projecting hood.
  // The opposite atrium only uses the same diffuse interior finish through individual panes.
  const entry=loggia?2:y0>11?0:1
  const back=new T.PlaneGeometry(total-.05,h-.06)
  const inset=back.getAttribute('uv')
  if(!loggia&&y0>=8.19&&faceSouth(z)){
   const span=25.16+1.8
   for(let j=0;j<inset.count;j++)inset.setX(j,(25.16-x1+inset.getX(j)*total)/span)
  }
  if(facing>0)back.rotateY(Math.PI)
  const galleryCourt=loggia&&facing>0
  const cavity=galleryCourt ? .94 : .26
  f.place(interiors[entry],back.translate(center,y0+h/2,z+cavity*facing),1,true)
  box(deep,center,y0+h/2,z+(galleryCourt?1.10:.45)*facing,total,h,.08)
  if(galleryCourt){
   for(const y of [y0+.054,y0+2.04,y1-.084]){
    box(precast,center,y,z+.532,total,.125,1.04)
    box(seal,center,y,z+.025,total,.11,.065)
   }
   for(let i=0;i<count;i++){
    const x=x0+pitch*(i+.5)
    for(let j=0;j<2;j++){
     const top=j===0?y0+1.976:y1-.152
     const drop=[.19,.675,.20,.54,1.10,.34][(i+3*j)%6]
     box(covered,x,top-.5*drop,z+.19,pitch-.121,drop,.031)
     box(coping,x,top-drop,z+.184,pitch-.078,.038,.053)
     if((i+j)%3===0){
      box(vent,x,top-.154,z+.668,pitch*.74,.094,.207)
      box(lamp,x,top-.21,z+.66,pitch*.70,.032,.19)
     }
    }
    box(sill,x-pitch/2,12.53,z+.468,.115,4.45,.894)
    if(!(i%2))for(let j=0;j<5;j++){
     const w=.07+(i+j)%3*.019,height=.20+.04*(j%4)
     box(j%3===0?roller:covered,x-.5+.156*j,12.3+height*.5,z+.547,w,height,.224)
    }
   }
  }
  box(seal,center,y1-.057,z-.101*facing,total,.078,.107)
  box(coping,center,y0-.017,z-.176*facing,total+.04,.032,.272)
  box(seal,center,y0-.048,z-.281*facing,total+.04,.024,.047)
  for(const end of [x0,x1])box(deep,end,y0+h/2,z+.205*facing,.045,h,.48)
  for(const edge of [y0,y1])box(deep,center,edge,z+.206*facing,total,.048,.49)
  box(seal,center,y0+.038,z,total,.079,.14);box(sill,center,y1-.045,z,total,.085,.12)
  box(sill,center,y0-.035,z-.055*facing,total+.09,.060,.27)
  for(let i=0;i<count;i++){
   const s=x0+i*pitch,mid=s+pitch*.5,open=(i*13+seed)%11
   const m=glass[(i*7+seed)%glass.length]
   box(sill,s+.024,y0+h/2,z-.026*facing,.052,h,.1)
   box(!loggia&&open===1?covered:m,mid,y0+h/2,z+.046*facing,pitch-.063,h-.08,.033)
   if(!loggia){
    const bar=y0+h*(open<2?.52:.72)
    box(sill,mid,bar,z-.024*facing,pitch-.05,.039,.09)
    if(open===6||open===2){
     const depth=z+.145*facing
     for(let k=0;k<(open===2?4:7);k++)box(sill,mid,y1-.079-.076*k,depth,pitch-.148,.022,.069,-.41*facing)
     for(const side of [-1,1])box(seal,mid+pitch*.37*side,(y1+bar)/2,depth-.036*facing,.015,y1-bar,.016)
    }
    if(open===0||open===3||open===8)box(open===8?roller:covered,mid,(bar+y1)/2,z+.09*facing,pitch-.10,y1-bar-.08,.031)
   }else{
    box(deep,mid-pitch*.16,y0+h/2,z+.223*facing,.13,h-.08,.09)
    box(sill,mid,y0+h*.44,z-.024*facing,pitch-.05,.063,.09)
   }
  }
  box(sill,x1-.024,y0+h/2,z-.026*facing,.049,h,.1)
 }
 function hood(x0:number,x1:number,y:number,z:number,reach:number){
  const width=x1-x0,count=Math.max(2,Math.round(width/1.93))
  const strip=width/count,tilt=-.24
  for(let i=0;i<count;i++){
   const mid=x0+(i+.5)*strip
   box(fascia,mid,y-.15,z-reach/2,strip-.019,.067,reach/Math.cos(tilt),tilt)
   box(sill,mid,y-.15+reach*.5*Math.tan(tilt),z-reach,strip-.014,.074,.052)
   const x=mid-strip*.43
   tube(sill,point(x,y-.74,z+.34),point(x,y-.25,z-reach+.13),.032,6)
   box(sill,x,y-.54,z+.28,.078,.98,.086)
   box(seal,x,y-.718,z+.272,.128,.12,.107)
   box(coping,mid,y-.151,z-.14,strip-.021,.12,.123)
   tube(sill,point(x,y-.09,z+.22),point(x,y-.28,z-reach+.07),.025,6)
  }
 }
 // The dark under-slab of the low glass storey stops at a concrete
 // upstand in 144 and 157. Follow the surveyed footprint of that slab,
 // keeping the passage soffit and the dry head clearance underneath.
 const fasciaCorner=22.50,fasciaZ=8.10
 for(const [ax,bx] of [[4.60,10.51],[10.51,16.43],[16.43,fasciaCorner]]){
  const cx=(ax+bx)/2,width=bx-ax
  box(precast,cx,4.075,fasciaZ+.044,width-.014,.675,.205)
  box(coping,cx,4.417,fasciaZ+.045,width,.026,.223)
  box(seal,cx,3.738,fasciaZ+.106,width,.014,.029)
 }
 for(let i=0;i<5;i++){
  const dz=2*fasciaZ/5,z=fasciaZ-(i+.5)*dz
  box(precast,fasciaCorner+.05,4.075,z,.222,.675,dz-.014)
  box(coping,fasciaCorner+.05,4.417,z,.239,.026,dz)
  box(seal,fasciaCorner+.11,3.738,z,.025,.014,dz)
 }
 // The south end seen from the tidal pools has two window rows divided by broad precast walls.
 const east0=-1.8,east1=25.16,face=-11.95
 box(deep,(east0+east1)/2,11.5,face+.83,east1-east0,10.98,.07)
 // Close the stepped gap between the corrected south and marine elevations.
 box(precast,east1-.061,11.465,face+1.35,.152,11.05,1.897)
 // The original marine ribbon stops short of the later southern return.
 // Close the back of the reveal and turn its sills around the corner.
 for(const [y0,y1,inset,start] of [[7.39,8.85,.52,-9.28],[10.78,12.52,1.64,-9.04],[14.48,15.69,.16,-9.62]]){
  const inner=face+1.35,x=east1-inset
  box(precast,(x+east1)*.5,(y0+y1)*.5,inner+.53,inset,y1-y0,.33)
  box(covered,x,(y0+y1)*.5,(start+inner+.49)*.5,.082,y1-y0,start-inner-.49)
  for(const edge of [y0+.025,y1-.025])box(coping,x,edge,(start+inner+.49)*.5,.17,.05,start-inner-.49)
 }
 // South tip of the plant floor. Deep grilled return in the previously
 // open end, with two small service lights below the bent edge flashing.
 const endFace=24.92
 box(precast,22.71,3.957,-9.30,4.43,.34,5.04)
 box(precast,22.71,5.64,-9.30,4.43,.38,5.04)
 box(precast,22.58,4.807,-9.42,3.79,1.43,5.12)
 for(const z of [-11.34,-7.11])box(precast,22.79,4.79,z,4.34,1.44,.78)
 for(const z of [-10.06,-8.39]){
  box(seal,endFace-.212,4.78,z,.072,1.34,1.672)
  for(const dz of [-.81,.81])box(sill,endFace-.09,4.78,z+dz,.25,1.34,.049)
  for(let j=0;j<9;j++){
   const slat=new T.BoxGeometry(.159,.037,1.56).rotateZ(-.47)
   f.place(coping,slat.translate(endFace-.099,4.23+j*.136,z))
  }
  box(sill,endFace-.08,4.153,z,.298,.06,1.68)
 }
 box(coping,endFace+.008,5.831,-9.54,.136,.062,5.79)
 box(precast,20.62,4.876,-7.03,.47,1.71,.52)
 for(const y of [7.38,10.75,14.47])box(seal,east1+.022,y,face+1.35,.021,.018,1.82)
 for(const [bottom,top] of [[5.85,8.20],[10.32,12.06],[14.08,16.97]])ribbon(east0,east1,bottom,top,face,1.1)
 for(const [bottom,top] of [[8.20,10.32],[12.06,14.08]]){
  windows(east0+.20,10.60,bottom,top,face+.28,7,2)
  wall(10.6,11.17,bottom,top,face,.77)
  windows(11.17,east1-.16,bottom,top,face+.28,8,5)
  for(const edge of [east0+.10,east1-.08])box(precast,edge,(bottom+top)/2,face+.41,.20,top-bottom,.82)
 }
 hood(4.6,east1,10.58,face,.97)
 // A white box leader and a pair of narrow service risers cross the
 // alternating belts at the bright corner of 125. Keep them outside
 // the projecting apron and return over the existing parapet.
 const drainX=8.16,drainZ=face-.31
 box(fascia,drainX,11.83,drainZ,.294,10.87,.195)
 box(fascia,drainX,17.27,face+.018,.294,.207,.853)
 tube(fascia,point(drainX,6.42,drainZ),point(drainX,6.09,face+.10),.115,8)
 for(const level of [7.61,10.67,11.86,14.69,16.68]){
  box(coping,drainX,level,drainZ,.319,.067,.22)
  box(sill,drainX,level,face-.15,.12,.058,.32)
 }
 for(const x of [12.05,12.53]){
  tube(coping,point(x,17.37,face+.22),point(x,17.37,face-.177),.068,8)
  tube(coping,point(x,17.37,face-.177),point(x,13.81,face-.177),.064,8)
  tube(coping,point(x,13.81,face-.177),point(x,13.67,face+.29),.062,8)
  for(const level of [14.5,16.02])box(sill,x,level,face-.098,.163,.037,.294)
 }
 for(const [x,y] of [[9.01,5.29],[24.87,5.48]])box(sill,x,y,face-.502,.076,.094,.116)
 const slack=new T.CatmullRomCurve3([point(9.01,5.29,face-.55),point(15,4.76,face-.64),point(19.82,4.85,face-.64),point(24.87,5.48,face-.51)])
 f.place(seal,new T.TubeGeometry(slack,19,.019,5,false))
 ribbon(8.95,24.94,3.78,5.84,face-.47,1.36)
 windows(8.99,24.90,5.84,7.11,face-.19,8,9)
 // Set the lower row in a genuinely recessed bay. Short triangular brackets carry the cantilever.
 for(const x of [9.25,18.1,24.56])
  box(precast,x,5.12,face+.61,.29,2.56,2.08)
 roof(8.7,.15,32.79,19.87,17.065,.16)
 roof(11.70,-10.71,26.72,2.40,17.057,.14)

 // Tall west wing. Three substantial returns frame a real opening where the two wings meet.
 // The gallery glass sits over four metres behind the outer jambs, with interior posts behind it.
 const west0=-22.65,west1=-1.81,front=-15.86,recess=-11.53
 const left=-16.5,right=-6.40
 wall(west0,left,9.82,16.84,front,5.85)
 wall(right,west1,9.82,16.84,front,5.85)
 wall(left,right,15.03,16.84,front,5.85)
 box(precast,(left+right)/2,14.91,(front+recess)/2,right-left,.19,recess-front)
 box(membrane,(left+right)/2,10.12,(front+recess)/2,right-left,.13,recess-front)
 for(const x of [left+.08,right-.08]){
  box(precast,x,12.53,(front+recess)/2,.14,4.81,recess-front)
  box(seal,x,10.273,(front+recess)/2,.169,.136,recess-front)
 }
 windows(left+.095,right-.095,10.22,14.93,recess,6,1,true)
 const railZ=recess-.71
 box(sill,(left+right)/2,12.21,railZ,right-left-.20,.13,1.08)
 tube(sill,point(left+.15,13.10,railZ-.48),point(right-.15,13.10,railZ-.48),.040)
 // Return the catwalk to the slab on triangular brackets, with a
 // second handrail and maintenance tray under the recessed soffit.
 box(seal,(left+right)/2,12.131,railZ-.498,right-left-.20,.021,.081)
 box(vent,(left+right)/2,14.717,railZ-.529,right-left-.23,.141,.128)
 box(coping,(left+right)/2,12.368,railZ-.472,right-left-.20,.118,.047)
 tube(sill,point(left+.15,12.729,railZ-.48),point(right-.15,12.729,railZ-.48),.023)
 for(let k=0;k<=6;k++){
  const x=left+.174+(right-left-.348)*k/6
  box(vent,x,11.816,recess-.113,.113,.712,.147)
  box(coping,x,12.092,railZ,.115,.121,1.281)
  tube(sill,point(x,11.511,recess-.164),point(x,12.106,railZ-.469),.052,5)
  box(vent,x,14.694,railZ-.34,.078,.254,1.84)
  box(vent,x,14.738,railZ-.53,.106,.181,.132)
  if(k<6&&!(k%2)){
   box(coping,x+.786,14.617,railZ-.52,1.187,.086,.188)
   box(lamp,x+.786,14.566,railZ-.52,1.083,.019,.169)
  }
 }
 const balusters=Math.ceil((right-left-.3)/.31)
 for(let j=0;j<=balusters;j++){
  const x=left+.15+(right-left-.30)*j/balusters
  tube(sill,point(x,12.25,railZ-.48),point(x,13.10,railZ-.48),.021)
 }
 for(const x of [left-3.,right+2.40]){
  box(seal,x,13.28,front-.005,.027,6.8,.035)
 }
 // The second, landward flat roof sits alongside the main roof with the atrium between.
 roof(-13.80,-7.78,17.72,16.12,16.86,.31)
 // An upper glazed link above the land-side lower roof, visible from the oblique aerial.
 box(precast,-21.75,13.54,-2.54,1.57,6.64,6.46)
 box(precast,-16.67,16.53,-.04,8.91,.58,1.56)
 windows(-20.98,-12.64,10.89,16.18,-2.34,5,4,true,-1)
 for(const x of [-20.91,-18.15,-15.39,-12.68])box(sill,x,13.60,-1.42,.135,5.44,.22)
 box(deep,-16.81,13.10,-1.86,8.46,.145,.71)
 // East-facing shell returns; the side nearest the launch apron carries a softer strip of glass.
 box(precast,west0+.14,13.31,-8.43,.26,7.06,14.55)

 // Lower terrace projects forward. Its apron and hood wrap across the south face.
 const lower0=-26.0,lower1=-1.92,lower=-18.48
 ribbon(lower0,lower1,8.30,10.04,lower,3.15)
 windows(lower0+.17,lower1-.16,6.88,8.33,lower+.33,12,7)
 hood(lower0,lower1,8.5,lower,.9)
 ribbon(lower0,lower1,5.73,6.89,lower,2.74)
 // Fascia, end returns and rainwater pipe at the exposed corner in 037/125.
 for(const edge of [lower0+.075,lower1-.075]){
  box(precast,edge,7.59,lower+1.22,.17,1.47,2.44)
  box(precast,edge,7.89,lower+2.81,.21,4.29,1.14)
 }
 for(const x of [-19.6,-3.5]){
  tube(coping,point(x,10.20,lower+.41),point(x,10.20,lower-.19),.079,8)
  tube(coping,point(x,10.20,lower-.19),point(x,8.59,lower-.19),.079,8)
  tube(coping,point(x,8.59,lower-.19),point(x,8.36,lower+.12),.079,8)
  for(const level of [8.85,9.64])box(sill,x,level,lower-.11,.183,.037,.19)
 }
 // Short sections of the roof guard visible above the concrete in 037.
 for(const x of [-20.4,-8.2,-4.20]){
  const z=front+.42
  for(const xx of [x-1.34,x,x+1.34])tube(sill,point(xx,16.84,z),point(xx,17.88,z),.023,6)
  tube(sill,point(x-1.34,17.88,z),point(x+1.34,17.88,z),.027,6)
 }
 // The underside of the old terrace used to end on a dark vertical
 // plane suspended above the yard. The service return now reaches grade.
 box(precast,(lower0+lower1)/2,3.03,lower+1.95,lower1-lower0,5.48,.27)
 box(precast,lower0+.23,3.61,lower+1.49,.413,4.29,1.71)
 box(precast,lower0+.21,5.80,lower+1.68,.49,.29,3.38)
 for(const x of [-23.63,-20.2,-14.92,-10.82,-7.05]){
  box(deep,x,4.49,lower+1.793,2.63,1.14,.07)
  for(const y of [3.905,5.075])box(sill,x,y,lower+1.76,2.71,.058,.141)
  for(const dx of [-1.304,0,1.304])box(coping,x+dx,4.48,lower+1.75,.05,1.165,.09)
  for(let i=0;i<5;i++)box(sill,x,4.17+i*.171,lower+1.732,2.54,.033,.09,-.48)
 }
 // The low plant bank in 026 is visible from under the return and from above.
 for(const x of [-23.31,-22.16]){
  const z=-12.44
  box(covered,x,10.73,z,.99,1.06,1.22)
  box(coping,x,11.287,z,1.05,.055,1.28)
  box(deep,x-.504,10.73,z,.04,.82,.99)
  for(let i=0;i<7;i++)box(sill,x-.542,10.39+.111*i,z,.055,.036,.98)
  for(const dx of [-.27,.27])box(vent,x+dx,10.187,z,.069,.167,1.26)
 }
 for(const z of [-11.17,-10.44]){
  f.place(vent,new T.CylinderGeometry(.164,.231,.91,12).translate(-23.25,10.60,z))
  f.place(coping,new T.CylinderGeometry(.273,.284,.075,12).translate(-23.25,11.07,z))
 }
 for(const x of [lower0+.35,-17.45,-9.28,lower1-.35])box(precast,x,3.64,lower+.69,.55,4.27,1.31)
 box(precast,-24.40,8.12,-14.25,3.28,3.92,8.40)
 // Narrow vents at the end of the service wing sit over the dark panel reveals.
 for(const [base,h] of [[5.73,1.16],[8.30,1.74]]){
  const x=lower1+.035,z=lower+1.56
  for(let i=1;i<6;i++)box(sill,x,base+h*i/6,z,.057,.038,1.58)
  for(const edge of [-.81,.81])box(sill,x,base+h*.5,z+edge,.061,h,.052)
 }
 roof((lower0+lower1)/2,-13.88,lower1-lower0,9.04,10.09,.18)
 // The low arrival building and the screened equipment pad below the canopy.
 box(precast,12.82,1.98,-7.93,20.66,3.71,4.18)
 for(let i=0;i<5;i++)box(seal,3.0+i*4.18,1.98,-10.032,.021,3.60,.027)
 for(const [x,w,h] of [[12.44,1.34,2.32],[18.94,.82,.61]]){
  box(seal,x,h/2+.19,-10.063,w+.09,h+.09,.080)
  box(covered,x,h/2+.19,-10.113,w,h,.034)
  if(h>1){box(sill,x+w*.31,1.23,-10.16,.043,.13,.081)}
 }
 // The ochre portal frame is visible in the 2024 south view; the 2025 photograph shows fabric on it.
 const shadeX=-11.15,shadeZ=-20.10,w=12.4,d=4.44,y=5.72
 for(const x of [shadeX-w/2,shadeX+w/2])for(const z of [shadeZ-d/2,shadeZ+d/2]){
  box(tan,x,2.96,z,.19,5.53,.19)
  box(sill,x,.34,z,.36,.12,.37)
 }
 for(const z of [shadeZ-d/2,shadeZ+d/2])box(tan,shadeX,y-.12,z,w+.31,.27,.21)
 for(const x of [shadeX-w/2,shadeX+w/2])box(tan,x,y-.13,shadeZ,.21,.25,d+.14)
 const strip=new T.PlaneGeometry(w+.16,d+.23,24,9).rotateX(-Math.PI/2)
 const pos=strip.getAttribute('position')
 for(let i=0;i<pos.count;i++){
  const localX=pos.getX(i)/w+.5,localZ=pos.getZ(i)/d+.5
  const sag=.48*Math.sin(Math.PI*localX)**2+.19*Math.sin(Math.PI*localZ)**2
  pos.setY(i,y+.11-sag+.065*Math.sin(4*Math.PI*localX)*Math.sin(Math.PI*localZ))
 }
 strip.computeVertexNormals();f.place(canvas,strip.translate(shadeX,0,shadeZ))
 for(const x of [shadeX-w/2,shadeX+w/2]){
  for(const z of [shadeZ-d/2,shadeZ+d/2]){
   tube(tan,point(x,4.65,z),point(x+.97*Math.sign(shadeX-x),5.53,z),.066,6)
   tube(tan,point(x,4.70,z),point(x,5.53,z+.92*Math.sign(shadeZ-z)),.066,6)
   box(tan,x,5.50,z,.29,.46,.27)
   for(const level of [5.35,5.62])box(sill,x,level,z-.145,.047,.047,.035)
  }
 }
 for(let i=1;i<5;i++){
  const x=shadeX-w/2+i*w/5
  box(tan,x,5.18,shadeZ,.116,.165,d+.11)
  for(const z of [shadeZ-d/2,shadeZ+d/2])box(tan,x,5.37,z,.119,.34,.129)
 }

 // On the 2025 southern view a front valance hangs over two bays; a lower shade runs towards the yard.
 for(const [cx,width,drop] of [[-7.15,4.60,1.65],[-11.00,2.93,1.36]]){
  const screen=new T.PlaneGeometry(width,drop,18,6)
  const q=screen.getAttribute('position')
  for(let i=0;i<q.count;i++){
   const sx=q.getX(i),sy=q.getY(i)
   q.setZ(i,.024*Math.cos(sx*8.7)*(.61-sy/drop)+.040*Math.cos(sx*2.8))
   q.setY(i,sy-.10*Math.cos(sx*1.07))
  }
  screen.computeVertexNormals()
  f.place(canvas,screen.translate(cx,y-drop/2,shadeZ-d/2-.04))
 }
 const apron=new T.PlaneGeometry(8.35,3.6,25,6).rotateX(-Math.PI/2)
 const aPos=apron.getAttribute('position')
 for(let i=0;i<aPos.count;i++){
  const ax=aPos.getX(i)/8.35+.5,az=aPos.getZ(i)/3.6+.5
  aPos.setY(i,4.53+.92*ax-.37*Math.sin(Math.PI*ax)-.13*Math.sin(Math.PI*az)*Math.sin(Math.PI*ax))
 }
 apron.computeVertexNormals();f.place(canvas,apron.translate(-21.41,0,-20.0))
 for(const z of [-21.80,-18.20]){
  tube(sill,point(-25.54,.18,z),point(-25.54,4.55,z),.050)
  for(const yy of [3.976,4.39,4.518])box(vent,-25.54,yy,z,.155,.061,.154)
  tube(sill,point(-25.54,3.981,z),point(-24.93,4.505,z),.029,6)
  const edge=Array.from({length:10},(_,i)=>{
   const t=i/9
   return point(-25.58+t*8.35,4.51+.92*t-.37*Math.sin(Math.PI*t),z)
  })
  f.place(seal,new T.TubeGeometry(new T.CatmullRomCurve3(edge),14,.025,6))
 }
 tube(sill,point(-25.54,4.491,-21.8),point(-25.54,4.491,-18.20),.052,8)
 // On the aerial photo two staggered rows of pale rounded covers interrupt the dark roof.
 const profile=new T.Shape()
 profile.moveTo(-.59,0);profile.quadraticCurveTo(-.4,.40,0,.40);profile.quadraticCurveTo(.4,.4,.59,0);profile.lineTo(-.59,0)
 // Low plant penthouses form separate silhouettes behind the roof parapets.
 for(const [x,z,w,d,h] of [[-19.62,-6.80,3.18,3.04,1.49],[-12.20,-12.40,2.82,2.43,1.10]]){
  box(precast,x,16.88+h/2,z,w,h,d)
  cap(x,16.88+h+.04,z,w+.16,d+.18)
  box(deep,x,17.37,z-d/2-.034,w*.76,.68,.065)
  for(let j=0;j<6;j++)box(sill,x,17.11+j*.102,z-d/2-.082,w*.73,.037,.052)
 }
 for(const [x,z,level] of [[20.8,6.8,17.065],[-2.8,7.1,17.065],[-19.1,-13.4,16.86],[-8.4,-2.5,16.86]]){
  f.place(seal,new T.CylinderGeometry(.22,.25,.057,18).translate(x,level+.050,z))
  for(let k=-2;k<=2;k++)box(sill,x+k*.062,level+.087,z,.019,.024,.37-.039*Math.abs(k))
 }
 // 006 and 046 show a pale fascia with raised blue letters. The GLB
 // decal was coplanar with the cladding and broke up on the plan hinge.
 const signPanel=finish('Seaward enamel nameplate',0xece8da,.66,.06)
 signPanel.onBeforeCompile=s=>{
  s.uniforms.signWear={value:maps.cast}
  s.vertexShader='varying vec2 labelPoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlabelPoint=position.xy;')
  s.fragmentShader='varying vec2 labelPoint;uniform sampler2D signWear;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float grit=texture2D(signWear,labelPoint*vec2(.35,.49)).g;
   float run=texture2D(signWear,labelPoint*vec2(1.07,.12)).g;
   float rim=smoothstep(.39,.491,abs(labelPoint.y-16.31)+.031*run);
   diffuseColor.rgb*=clamp(.84+.41*grit+.21*run-rim*.29,.59,1.17);`)
 }
 const signLeft=marineLetterX(-.027),signRight=marineLetterX(1.027),signCenter=(signLeft+signRight)*.5
 box(signPanel,signCenter,16.31,10.38,signRight-signLeft,.991,.168)
 box(coping,signCenter,16.828,10.38,signRight-signLeft+.12,.046,.228)
 box(coping,signCenter,15.799,10.38,signRight-signLeft+.04,.035,.187)
 const indigo=finish('Seaward raised name',0x194768,.54,.17)
 for(const x of [signLeft+.066,signHinge,signRight-.106]){
  box(sill,x,16.31,10.472,.038,.974,.027)
  for(const y of [15.936,16.685])box(seal,x,y,10.492,.047,.046,.018)
 }
 for(const [outline,...holes] of lettering){
  const vertices=(path:number[][])=>path.map(([u,v])=>new T.Vector2(marineLetterX(u),(v-.5)*.716))
  const shape=new T.Shape(vertices(outline))
  for(const h of holes)shape.holes.push(new T.Path(vertices(h)))
  const letters=new T.ExtrudeGeometry(shape,{depth:.07,bevelEnabled:false})
  f.place(indigo,letters.translate(0,16.31,10.467))
 }
 // Inclined lamps above the inscription can be seen on the Academy's close photograph.
 for(let j=0;j<7;j++){
  const x=marineLetterX((j+.5)/7)
  tube(sill,point(x,16.96,10.19),point(x,17.58,10.65),.027)
  box(seal,x,17.58,10.67,.29,.105,.23,-.48)
  box(signPanel,x,17.524,10.692,.239,.016,.19,-.48)
 }
 // Walk pads between the service roof and its step down to the maintenance passage.
 for(let i=0;i<12;i++)box(coping,-14.05+i*.74,16.913,-6.61,.71,.055,.79)
 for(const [x,z] of [[-20.88,-13.98],[-19.96,-14.38],[1.44,-8.55],[2.08,-8.55]]){
  f.place(vent,new T.CylinderGeometry(.135,.18,.67,16).translate(x,17.43,z))
  f.place(vent,new T.CylinderGeometry(.26,.30,.083,20).translate(x,17.80,z))
 }
 const existing=f.finish()
 cutRegisteredAtrium(existing)
 const [photo,wholeRoof]=await Promise.all([aerialReference,wholeRoofReference].map(url=>new T.TextureLoader().loadAsync(url)))
 wholeRoof.colorSpace=T.SRGBColorSpace;wholeRoof.anisotropy=8
 photo.wrapS=photo.wrapT=T.RepeatWrapping;photo.colorSpace=T.SRGBColorSpace;photo.anisotropy=8
 const surveyMaterial=membrane.clone()
 surveyMaterial.map=photo;surveyMaterial.name='Eldadi roof aggregate, corrected for the light'
 surveyMaterial.onBeforeCompile=membrane.onBeforeCompile
 const principal=surveyMaterial.clone()
 principal.map=wholeRoof;principal.name='Registered photographic surface on four roof corners'
 principal.onBeforeCompile=surveyMaterial.onBeforeCompile
 const wingGlass=new T.MeshStandardMaterial({name:'Cloud reflections between gallery frames',map:wingMap,roughness:.24,metalness:.16,envMapIntensity:.73})
 marineFinish(wingGlass,maps,'pane')
 const built=new Fabric(),plan=surveyWings(built,{
  concrete:precast,roof:surveyMaterial,principal,dark:deep,metal:sill,light:fascia,glass:wingGlass,screen:glass[0],lamp,cover:covered,back:interiors[2]
 })
 const lanterns=plan.north
 for(const [start,dist,count] of [[.26,.38,4],[.21,.59,5]]){
  for(let i=0;i<count;i++){
   const u=start+i*.115,a=lanterns[0],b=lanterns[1],c=lanterns[2],d=lanterns[3]
   const x=(a[0]+(b[0]-a[0])*u)*(1-dist)+(d[0]+(c[0]-d[0])*u)*dist
   const z=(a[1]+(b[1]-a[1])*u)*(1-dist)+(d[1]+(c[1]-d[1])*u)*dist
   built.box(seal,x,17.02,z,1.54,.13,1.63);built.box(vent,x,17.16,z,1.39,.18,1.48)
   const cap=new T.ExtrudeGeometry(profile,{depth:1.23,bevelEnabled:false,curveSegments:8})
   cap.translate(0,0,-.615).rotateY(Math.PI/2);built.place(canopies,cap.translate(x,17.25,z))
  }
 }
 // Service penthouse and ventilation on the second, landward roof.
 built.box(precast,-13.36,17.73,1.14,3.22,1.62,3.28)
 built.box(coping,-13.36,18.57,1.14,3.43,.11,3.50)
 for(let i=0;i<2;i++)built.place(vent,new T.CylinderGeometry(.19,.23,1.0,16).translate(-13.05+i*.69,19.10,1.42))
 for(const x of [.4,3.1])built.box(canopies,x,17.36,-11.56,1.97,.88,1.32)
 architectureRoof(built,{vent,seal,sill,fascia,coping,precast})
 const inlandGlass=new T.MeshStandardMaterial({name:'Milky and clear landward glazing',map:inlandMap,roughness:.23,metalness:.18,envMapIntensity:.9})
 marineFinish(inlandGlass,maps,'pane')
 const surveyed=built.finish()
 cutLandwardGallery(surveyed);cutLandwardGallery(existing)
 openWorkrooms(surveyed)
 const sampleGlass=new T.MeshStandardMaterial({name:'Sample room glazing',map:maps.cast,color:0x8bb4b8,roughness:.19,metalness:.12})
 entranceGlass(sampleGlass,maps.mineral)
 const entrance=new Fabric()
 const entranceBadge=landwardGallery(entrance,{wall:precast,cover:covered,shade:deep,frame:sill,light:fascia,seal,roof:membrane,inland:inlandGlass,inner:interiors[2],reflect:glass[0],sampleGlass,lamp})
 const west=entrance.finish()
 for(const child of west.children)if(child instanceof T.Mesh&&child.material===sampleGlass)child.castShadow=false
 existing.add(surveyed,west,entranceBadge,rooms)
 // The blank core between the lower shoulder and the high marine wing carries the blue emblem in 006/046.
 const badge=emblem(3.27)
 const [a,b]=plan.north.slice(1,3)
 const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz),u=.85
 badge.rotation.y=-Math.atan2(-dz,-dx)
 badge.position.set(a[0]+dx*u+dz/length*.14,15.35,a[1]+dz*u-dx/length*.14)
 existing.add(badge)
 return existing
}
