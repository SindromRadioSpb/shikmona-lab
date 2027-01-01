import * as T from 'three'
import {sculptApron} from './shore-apron'
import {fabricMaps,marineFinish} from './campusFabric'
import {cutLandwardGallery,cutServiceLights} from './campusCourt'
import {applyFacadeStudy,marineAtlas,rememberFacadeFrame} from './facadeStudy'
import {beachScrub,shelfMaps,tidalShelf} from './shore-shelf'
import reefNormalUrl from './rock_face_03-nor_gl.jpg'
export {surf} from './shore-water'
const maps=import.meta.glob('./{concrete_wall_006,coast_sand_rocks_02}-*.jpg',{eager:true,query:'?url',import:'default'}) as Record<string,string>
async function surfaces(name:string){
 const load=(t:string)=>new T.TextureLoader().loadAsync(maps['./'+name+'-'+t+'.jpg'])
 const [albedo,normal,roughness]=await Promise.all(['diff','nor_gl','rough'].map(load))
 albedo.colorSpace=T.SRGBColorSpace
 for(const tex of [albedo,normal,roughness]){tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=8}
 return {albedo,normal,roughness}
}
// Fetch the facade and beach scans with the model. Applying the scans
// still waits for the surveyed apertures and the common shelf textures.
export function siteScans(){
 return Promise.all([fabricMaps(),surfaces('concrete_wall_006'),marineAtlas(),
  new T.TextureLoader().loadAsync(reefNormalUrl),surfaces('coast_sand_rocks_02')] as const)
}
type Scans=Awaited<ReturnType<typeof siteScans>>
export async function inspectMaterials(model:T.Object3D,gust:{value:number},coast:Awaited<ReturnType<typeof shelfMaps>>,scans:Scans){
 const [fabric,concrete,study]=scans,stone=coast.capping
 cutLandwardGallery(model)
 cutServiceLights(model)
 model.updateWorldMatrix(true,true)
 stone.colorSpace=T.SRGBColorSpace;stone.wrapS=stone.wrapT=T.RepeatWrapping;stone.anisotropy=8
 concrete.albedo.repeat.set(1.9,1.9);concrete.normal.repeat.copy(concrete.albedo.repeat);concrete.roughness.repeat.copy(concrete.albedo.repeat)
 model.traverse(o=>{
  if(!(o instanceof T.Mesh))return
  o.castShadow=true;o.receiveShadow=true
  if(([] as T.Material[]).concat(o.material).some(m=>/glass|facade|panel|concrete|soaked|spandrel|under|roof|yard|louvre/i.test(m.name)))rememberFacadeFrame(o)
  for(const m of ([] as T.MeshStandardMaterial[]).concat(o.material)){
   if(m.userData.coastal)continue
   m.userData.coastal=true
   if(/rockDry|rockWet|limestone/i.test(m.name)){
    if(m.name==='rockWet shore stone'&&o.geometry.index){
     const block=o.geometry
     o.geometry=sculptApron(block,coast?.apron)
     block.dispose()
     m.vertexColors=true
    }
    m.map=stone;m.roughness=.82;m.metalness=0;m.color.set(0xe8f3ee)
    if(coast){m.normalMap=coast.rockNormal;m.normalScale.setScalar(.92)}
    m.onBeforeCompile=s=>{
     s.uniforms.shoreClock=gust
     s.vertexShader='varying vec3 localShelf;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalShelf=(modelMatrix*vec4(position,1.)).xyz;')
     s.fragmentShader='varying vec3 localShelf;uniform float shoreClock;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      vec3 point=localShelf;
      vec3 n=normalize(cross(dFdx(point),dFdy(point)));
      vec3 w=pow(abs(n),vec3(3.));
      w/=max(.01,dot(w,vec3(1.)));
      vec3 rock=texture2D(map,point.zy*.68).rgb*w.x+texture2D(map,point.xz*.68).rgb*w.y+texture2D(map,point.xy*.68).rgb*w.z;
      float salt=texture2D(map,point.xz*.25+point.y*.41).g;
      float poolPhase=point.x*.58+point.z*.13+shoreClock*1.15+.46*sin(point.z*.18+point.x*.05);
      float waterLine=.076+.057*sin(poolPhase)+.16*salt;
      float soaked=1.-smoothstep(waterLine-.018,waterLine+.15,point.y+.10*rock.g);
      float sprayBelt=smoothstep(.14,.51,point.y+salt*.27);
      float grain=dot(rock,vec3(.30,.59,.11));
      vec3 limestone=mix(rock,vec3(grain),.48)*vec3(1.22,1.14,1.06);
      diffuseColor.rgb*=limestone*mix(vec3(.37,.46,.39),vec3(1.),sprayBelt)*mix(1.,.54,soaked);
     `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor=mix(.89,.36+.17*salt,soaked);`)
    }
    continue
   }
   const glass=/glass/i.test(m.name),wall=/facade|panel|concrete|soaked|spandrel|under|rock|roof|yard/i.test(m.name)
   if(/leaf/i.test(m.name)){
    m.side=T.DoubleSide;m.color.multiplyScalar(.84);m.roughness=.74
    m.onBeforeCompile=shader=>{
     shader.uniforms.gust=gust
     shader.vertexShader='uniform float gust; varying float leafHeight;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      float phase=position.y*2.+position.x*1.6+gust*2.4;
      float bend=smoothstep(7.,13.,position.y);
      transformed.x+=bend*(.14*sin(gust*1.5+position.z*.32)+.04*sin(phase));
      transformed.z+=.09*bend*cos(gust*1.9+position.y*.8);
      leafHeight=position.y;`)
     shader.fragmentShader='varying float leafHeight;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      diffuseColor.rgb*=.76+.24*smoothstep(6.,14.,leafHeight);`)
    };continue
   }
   if(/insignia/i.test(m.name)){m.visible=false;continue}
   if(/louvre/i.test(m.name)){
    m.color.set(0xcfc6a9);m.metalness=.18;m.roughness=.62
    applyFacadeStudy(m,study,'hood');continue
   }
   if(!glass&&!wall)continue
   if(/yard/i.test(m.name)){
    // The access slab is horizontal. Wall UVs collapse into long stripes
    // here and make every drain and palm appear to float.
    m.map=concrete.albedo;m.roughness=.86;m.metalness=.01
    m.color.set(0xd2d2d0);m.bumpMap=concrete.roughness;m.bumpScale=.025
    m.onBeforeCompile=s=>{
     s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
      vec2 slab=(modelMatrix*vec4(position,1.)).xz;
      vMapUv=slab*.47;vBumpMapUv=slab*.58;`)
     s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      vec2 slab=vMapUv/.47;
      float wear=texture2D(map,slab.yx*.127).g;
      vec2 joint=abs(fract(slab/vec2(3.5,3.1)+.17)-.5);
      float gap=max(joint.x,joint.y);
      float line=smoothstep(.495-max(.001,fwidth(gap)),.5,gap);
      float bed=length(slab-vec2(-29.6,-12.6));
      float rim=smoothstep(.69,.72,bed)*(1.-smoothstep(.82,.84,bed));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.25,.24,.22),.24);
      diffuseColor.rgb*=.88+.56*wear-.32*line;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.29,.27,.22),rim);
      diffuseColor.rgb*=mix(vec3(.28,.23,.16),vec3(1.),smoothstep(.50,.76,bed));`)
    }
    continue
   }
   if(wall){
    m.normalMap=concrete.normal;m.normalScale.setScalar(.25)
    m.userData.albedo=concrete.albedo
    m.map=null
    const c=/soaked|under/i.test(m.name)?0x808785:/yard|roof/i.test(m.name)?0xc1bdb0:0xdfdfd5
    m.color.set(c)
    m.roughnessMap=concrete.roughness
   }
   if(glass){m.color.set(0x768b90);m.vertexColors=false}
   m.metalness=glass?.24:.06;m.roughness=glass?.19:.72;m.envMapIntensity=glass?.93:.76
   m.customProgramCacheKey=()=>glass?'estuary-glass':'estuary-concrete'
   m.onBeforeCompile=s=>{
    s.uniforms.gust=gust
    s.uniforms.concreteGrain={value:concrete.albedo}
    s.vertexShader='varying vec3 portPos;varying vec3 portN;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nportPos=(modelMatrix*vec4(transformed,1.)).xyz;portN=normalize(mat3(modelMatrix)*normal);')
    s.fragmentShader=`uniform float gust;uniform sampler2D concreteGrain;varying vec3 portPos;varying vec3 portN;
     float hsh(vec2 p){return fract(sin(dot(p,vec2(23.31,71.73)))*17839.13);}
     float grain(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hsh(i),hsh(i+vec2(1,0)),f.x),mix(hsh(i+vec2(0,1)),hsh(i+1.),f.x),f.y);}
    `+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      vec3 P=portPos,N=normalize(portN);
      float u=abs(N.x)>.65?P.z:P.x;
      vec2 q=vec2(u,P.y);
      float damp=1.-smoothstep(.4,2.3,P.y+.23*sin(u*1.1));
      float streak=grain(vec2(u*5.,P.y*.22))*.5+grain(vec2(u*19.,P.y*.73))*.5;
      ${glass?`
       vec3 eye=normalize(cameraPosition-P);
       float offset=(abs(N.x)>.65?eye.z:eye.x)/max(.3,abs(dot(N,eye)));
       vec2 behind=vec2(u+.72*offset,P.y);
       float bay=floor(behind.x/2.8);
       float blinds=step(.6,hsh(vec2(bay,floor(P.y/3.))));
       float louver=smoothstep(.12,.28,abs(fract(behind.y*14.7)-.5))*blinds;
       float roomLight=pow(hsh(vec2(bay,floor(P.y/3.))),8.);
       diffuseColor.rgb=mix(diffuseColor.rgb*.8,vec3(.34,.28,.18),roomLight*.34);
       float split=fract(behind.x/1.46);float frame=smoothstep(.018,.048,min(split,1.-split));
       diffuseColor.rgb*=mix(.28,.73+.32*louver,frame);
       roughnessFactor=clamp(.12+streak*.11,.1,.3);
      `:`
       vec2 wallUV=abs(N.y)>.65?P.xz*.31:q*vec2(.38,.41);
       vec3 sampleC=texture2D(concreteGrain,wallUV).rgb;
       float detail=clamp(dot(sampleC,vec3(.30,.56,.14))*2.7,.14,.83);
       float weathering=mix(.70,1.12,grain(q*.45+P.z*.017));
       diffuseColor.rgb*=(.58+.79*detail)*weathering;
       float pore=grain(q*120.);
       float drips=smoothstep(.64,.90,grain(vec2(u*2.1+grain(q*.8)*.16,P.y*.42)));
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.32,.29,.24),drips*.19);
       float seam=min(abs(fract(P.y*.331+.12)-.5),abs(fract(u*.401+.24)-.5));
       float cavity=1.-smoothstep(.001,.005+fwidth(seam),seam);
       diffuseColor.rgb*=1.-cavity*.18;
       float salt=smoothstep(.65,.83,streak+.12*grain(q*.9));
       diffuseColor.rgb*=.91+.12*grain(q*.32)+.12*pore-.18*streak;
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.63,.58,.47),salt*.15);
       float waterline=.35+.18*sin(gust*1.3+P.x*.64+P.z*.27);
       diffuseColor.rgb*=mix(vec3(.61,.69,.65),vec3(1.),smoothstep(waterline-.09,waterline+.22,P.y));
       diffuseColor.rgb*=1.-damp*.24;roughnessFactor=clamp(roughnessFactor-.23*damp+.09*(pore-.5),.3,.91);
      `}
     `).replace('#include <opaque_fragment>',`\n      vec3 pp=portPos;float edgeShadow=exp(-max(0.,pp.y-3.85)*1.4);\n      float underside=1.-smoothstep(-.72,.05,normalize(portN).y);\n      outgoingLight*=1.-.44*underside;outgoingLight*=1.-.24*edgeShadow*(1.-smoothstep(2.8,5.,pp.y));\n      ${glass?'float upperEdge=min(abs(pp.y-8.8),min(abs(pp.y-12.55),abs(pp.y-15.62)));outgoingLight*=.68+.30*smoothstep(.0,.63,upperEdge);':''}\n      #include <opaque_fragment>`)
   }
   applyFacadeStudy(m,study,glass?'glass':'wall')
   if(glass||!/roof|rock/i.test(m.name))marineFinish(m,fabric,glass?'pane':'original')
  }
 })
}
export async function coastMaterials(model:T.Object3D,maps:Awaited<ReturnType<typeof shelfMaps>>,scans:Scans){
 const [,,,normal,beach]=scans
 normal.wrapS=normal.wrapT=T.RepeatWrapping;normal.anisotropy=8
 const old=new Set<T.Material>()
 const original:T.Mesh[]=[]
 model.traverse(o=>{if(o instanceof T.Mesh)original.push(o)})
 for(const o of original){
  for(const m of ([] as T.Material[]).concat(o.material))old.add(m)
  if(/Kurkar/.test(o.name)){
   o.removeFromParent();o.geometry.dispose()
   continue
  }
  if(/scrub/i.test(o.name)){
   const bushes=await beachScrub(o.geometry)
   o.parent!.add(bushes);o.removeFromParent();o.geometry.dispose()
   continue
  }
  const m=new T.MeshStandardMaterial({map:beach.albedo,normalMap:beach.normal,roughnessMap:beach.roughness,roughness:.92,side:T.DoubleSide,transparent:true,depthWrite:false})
  m.forceSinglePass=true
  m.normalScale.setScalar(.58)
  const pos=o.geometry.getAttribute('position'),uv=new Float32Array(pos.count*2)
  // The Blender front plate originally extended 1.7 km behind the optical set.
  // Retain only the wet berm here. Inland relief and the actual courtyard take over
  // immediately behind this strip in the freely orbitable scene.
  const kept:number[]=[],ix=o.geometry.index
  if(ix){
   for(let i=0;i<ix.count;i+=3){
    const a=ix.getX(i),b=ix.getX(i+1),c=ix.getX(i+2)
    const x=(pos.getX(a)+pos.getX(b)+pos.getX(c))/3,z=(pos.getZ(a)+pos.getZ(b)+pos.getZ(c))/3
    const edge=-6.4+.022*z+4.9*Math.sin((111-z)*.105+.38)+2.5*Math.sin((111-z)*.34+.15)
    if(Math.abs(z)<139&&x>edge-13&&x<edge+15)kept.push(a,b,c)
   }
   o.geometry.setIndex(kept)
  }
  for(let i=0;i<pos.count;i++){uv[i*2]=pos.getX(i)*.41;uv[i*2+1]=pos.getZ(i)*.41}
  o.geometry.setAttribute('uv',new T.BufferAttribute(uv,2));o.material=m;o.receiveShadow=true
  m.userData.observation=maps.observation
  m.onBeforeCompile=s=>{
   s.uniforms.surveySea={value:maps.observation}
   s.vertexShader='varying vec3 beachP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbeachP=position;')
   s.fragmentShader='varying vec3 beachP;uniform sampler2D surveySea;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    float fine=dot(diffuseColor.rgb,vec3(.30,.57,.13));
    vec3 grain=texture2D(map,beachP.xz*.063+vec2(.19,.43)).rgb;
    float mottled=clamp(dot(grain,vec3(.30,.57,.13))*1.75,.05,.82);
    float wet=1.-smoothstep(.07,.82,beachP.y+.12*sin(beachP.x*.67+beachP.z*.21));
    float strand=-6.4+.022*beachP.z+4.9*sin((111.-beachP.z)*.105+.38)+2.5*sin((111.-beachP.z)*.34+.15);
    float beachX=beachP.x-strand;
    float edge=smoothstep(-12.8,-3.8,beachX)*(1.-smoothstep(9.,14.8,beachX))*(1.-smoothstep(123.,138.5,abs(beachP.z)));
    vec2 uvSurvey=(beachP.xz-vec2(-80.,-150.))/300.;
    float seaCoverage=texture2D(surveySea,uvSurvey).b*step(0.,min(min(uvSurvey.x,uvSurvey.y),min(1.-uvSurvey.x,1.-uvSurvey.y)));
    diffuseColor.a*=edge*(1.-seaCoverage);
    diffuseColor.rgb=mix(vec3(.133,.107,.071),vec3(.62,.53,.39),clamp(.12+.49*fine+.59*mottled,0.,1.));
    diffuseColor.rgb*=mix(vec3(.48,.53,.51),vec3(.92,.91,.86),1.-wet);
    roughnessFactor=.86-wet*.37;
   `)
  }
 }
 model.add(tidalShelf(maps,normal))
 for(const m of old)m.dispose()
}
