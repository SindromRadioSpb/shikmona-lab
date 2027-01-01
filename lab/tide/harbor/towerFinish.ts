import * as T from 'three'
import {fieldTower} from './fieldTower'
import {towerWeather} from './towerWeather'
import {fabricMaps} from './campusFabric'

// Reuse the scans requested by campusArchitecture() and the photographed
// coating already on the tower plates. The UV atlas has one column per
// face. Only the recessed plates use it, not the concrete shaft or hatch.
function exposedPanels(study:T.Group,maps:Awaited<ReturnType<typeof fabricMaps>>,rain:{value:number}){
 for(const panel of study.children){
  if(!(panel instanceof T.Mesh)||!(panel.material instanceof T.MeshStandardMaterial))continue
  const m=panel.material
  if(!m.map||m.map.wrapS===T.RepeatWrapping)continue
  panel.name=m.name='IOLR roof / radome panels'
  m.userData.castSample=maps.cast;m.userData.mineralSample=maps.mineral
  m.onBeforeCompile=s=>{
   s.uniforms.towerCast={value:maps.cast};s.uniforms.towerSalt={value:maps.mineral};s.uniforms.towerRain=rain
   s.vertexShader='centroid varying vec3 plate;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    plate=vec3((fract(uv.x*8.)-.0629)/.8742,(uv.y-.05456)/.89088,position.y);`)
   s.fragmentShader='centroid varying vec3 plate;uniform sampler2D towerCast,towerSalt;uniform float towerRain;\n'+s.fragmentShader
    .replace('#include <map_fragment>',`#include <map_fragment>
     float sideIndex=floor(vMapUv.x*8.);
     float materialIndex=fract(sideIndex*.66+.43);
     vec2 wornUV=vec2(plate.x*.77+sideIndex*.36,plate.z*.42);
     float chips=texture2D(towerCast,wornUV*2.84).g;
     float salt=texture2D(towerSalt,wornUV).g;
     float trail=texture2D(towerSalt,vec2(plate.x*3.13+materialIndex,plate.z*.116)).g;
     float edge=min(min(plate.x,1.-plate.x),min(plate.y,1.-plate.y));
     float rim=1.-smoothstep(.004,.056,edge+.027*(chips-.24));
     float neck=1.-smoothstep(.02,.76,1.-plate.y+.26*(salt-.29));
     float seam=1.-smoothstep(.008,.083,abs(abs(plate.x-.5)-.464)+.05*(salt-.26));
     float streak=clamp(.72-trail*1.76,.0,.56)*(neck+.46*seam);
     float clean=smoothstep(.19,.52,salt+.36*(chips-.17));
     float whiten=clamp(.34+.33*clean+.18*materialIndex,.21,.80);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.518,.525,.503),whiten*.54);
     diffuseColor.rgb*=clamp(.84+.39*chips+.18*salt+.06*materialIndex,.65,1.18);
     diffuseColor.rgb*=1.-.32*rim-.26*streak-.08*seam;
     diffuseColor.rgb*=mix(vec3(1.),vec3(.69,.725,.75),towerRain*(.56+.49*streak));
    `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
     roughnessFactor=clamp(.63+.13*(chips-.22)+.11*rim-.26*towerRain,.27,.84);`)
  }
 }
}

/** Radiused edges retain the photographed panel silhouette. The cap and its mast stay at the original datum. */
export async function towerFinish(clock={value:0},rain={value:0}){
 const group=new T.Group()
 const [study,maps]=await Promise.all([fieldTower(),fabricMaps()])
 const elevation=[[21.55,1.30],[21.60,1.36],[22.55,2.50],[22.63,2.57],[22.72,2.59],
  [24.47,2.59],[24.57,2.58],[24.65,2.53],[25.74,1.62],[25.84,1.55],[26.04,.86],[26.08,.81]]
 const corners=Array.from({length:8},(_,i)=>new T.Vector2(Math.cos(Math.PI/8+i*Math.PI/4),-Math.sin(Math.PI/8+i*Math.PI/4)))
 const loop:T.Vector2[]=[]
 for(let i=0;i<8;i++){
  const a=corners[i],b=corners[(i+1)%8],c=corners[(i+2)%8]
  loop.push(a.clone().lerp(b,.038),a.clone().lerp(b,.11),a.clone().lerp(b,.89),a.clone().lerp(b,.962))
  const bend=new T.QuadraticBezierCurve(a.clone().lerp(b,.962),b,b.clone().lerp(c,.038))
  loop.push(bend.getPoint(.33),bend.getPoint(.67))
 }
 const vertices:number[]=[],uv:number[]=[],faces:number[]=[]
 for(let j=0;j<elevation.length;j++)for(let i=0;i<loop.length;i++){
  const [y,r]=elevation[j],a=loop[i];vertices.push(4+a.x*r,y,-1+a.y*r);uv.push(i/loop.length,(y-21.55)/4.53)
  if(j){const p=(j-1)*loop.length+i,q=(j-1)*loop.length+(i+1)%loop.length
   faces.push(p,q,p+loop.length,p+loop.length,q,q+loop.length)}
 }
 const surface=new T.BufferGeometry()
 surface.setAttribute('position',new T.Float32BufferAttribute(vertices,3));surface.setAttribute('uv',new T.Float32BufferAttribute(uv,2));surface.setIndex(faces);surface.computeVertexNormals()
 const paint=new T.MeshStandardMaterial({color:0xe2e0d3,roughness:.67,metalness:.035,side:T.DoubleSide})
 paint.userData.capMineral=maps.mineral
 paint.onBeforeCompile=s=>{
  s.uniforms.capMineral={value:maps.mineral}
  s.uniforms.capRain=rain
  s.vertexShader='varying vec3 enclosurePoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nenclosurePoint=(modelMatrix*vec4(position,1.)).xyz;')
  s.fragmentShader='varying vec3 enclosurePoint;uniform sampler2D capMineral;uniform float capRain;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec3 p=enclosurePoint;
   float streak=sin(p.x*29.+p.z*19.+sin(p.z*2.7))*.5+.5;
   float splash=1.-smoothstep(21.65,23.08,p.y);
   diffuseColor.rgb*=.96+.04*sin(p.z*3.8+p.x*.7)-.115*splash-.045*splash*streak;
   float joint=1.-smoothstep(.012,.035,abs(p.y-24.55));
   diffuseColor.rgb*=1.-.19*joint;
   if(p.y>26.064){
    vec2 q=p.xz-vec2(4.,-1.);
    vec2 d=abs(q);
    float rim=max(max(d.x,d.y),dot(d,vec2(.7071)));
    float r=min(length(q),min(length(q+vec2(.57,.2)),length(q-vec2(.74,.02))));
    float salt=texture2D(capMineral,q*.64).g;
    float contact=1.-smoothstep(.073,.195,r+.059*(salt-.22));
    float lip=smoothstep(.69,.79,rim);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.65,.53,.45),contact);
    diffuseColor.rgb*=clamp(.68+.78*salt-.22*lip,.53,1.21)*(1.-.22*capRain);
   }`).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   roughnessFactor-=.26*capRain;`)
 }
 const casing=new T.Mesh(surface,paint);casing.castShadow=casing.receiveShadow=true;group.add(casing)
 const cap=new T.Mesh(new T.CylinderGeometry(.83,.84,.032,8,1,false,Math.PI/8),paint)
 cap.position.set(4,26.075,-1);cap.receiveShadow=true;group.add(cap)
 exposedPanels(study,maps,rain)
 group.add(study,towerWeather(clock,rain,maps.cast))
 return group
}
