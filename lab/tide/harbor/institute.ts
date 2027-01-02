import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import shellUrl from './institute.glb?url'
import skyUrl from './institute-sky.webp'
import {fabricMaps} from './campusFabric'
import {architectureRooms} from './architectureRooms'
import {entranceGlass} from './architecturePortal'

/** Shell of the institute from scripts/institute.py (survey of eight photographs).
 * Inside the shaders `hallP` is the survey frame: u seaward, height, v north. */
const ANGLE=10*Math.PI/180,AXIS=[9.14,6.4],AT=[-1.5,-1]
export const towerAxis=new T.Vector3(AT[0],0,AT[1])
/** Survey plan position to scene metres. */
export function fromSurvey(u:number,v:number,y=0){
 const a=u-AXIS[0],b=v-AXIS[1],c=Math.cos(ANGLE),s=Math.sin(ANGLE)
 return new T.Vector3(AT[0]+a*c-b*s,y,AT[1]+a*s+b*c)
}
/** True over the footprint, grown by `margin` metres. */
export function underInstitute(x:number,z:number,margin=0){
 const a=x-AT[0],b=z-AT[1],c=Math.cos(ANGLE),s=Math.sin(ANGLE),u=AXIS[0]+a*c+b*s,v=AXIS[1]-a*s+b*c
 return [[-10.1,9.7,3.3,23.4],[-15.5,-5.2,-1.8,8.6],[5,21,-7.8,7.2],[1,11,-13.3,-2.6]].some(([u0,u1,v0,v1])=>u>u0-margin&&u<u1+margin&&v>v0-margin&&v<v1+margin)
}
const frame=`
 vec3 hallW=cameraPosition-vViewPosition*mat3(viewMatrix);
 vec2 hallQ=hallW.xz-vec2(${AT[0].toFixed(3)},${AT[1].toFixed(3)});
 const float hallC=${Math.cos(ANGLE).toFixed(6)},hallS=${Math.sin(ANGLE).toFixed(6)};
 vec3 hallP=vec3(${AXIS[0]}+hallQ.x*hallC+hallQ.y*hallS,hallW.y,${AXIS[1]}-hallQ.x*hallS+hallQ.y*hallC);
 vec3 hallN=normalize(cross(dFdx(hallP),dFdy(hallP)));
 vec3 hallA=abs(hallN);
 vec2 hallUV=hallA.y>.6?hallP.xz:vec2(hallA.x>hallA.z?hallP.z:hallP.x,hallP.y);
`
const tools=`
 uniform sampler2D hallSky,hallCast,hallMineral;
 uniform float hallRain;
 float hallHash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));q+=dot(q,q.yzx+19.19);return fract((q.x+q.y)*q.z);}
 // Two scales of one scan under different rotations: no repeat is visible on a 20 m band.
 float hallTwo(sampler2D m,vec2 p,float s){return .5*texture2D(m,p*s).g+.5*texture2D(m,mat2(.796,-.605,.605,.796)*p*s*.37+.31).g;}
`
const baked=`
 // Sky and bounce from Cycles, divided by what an open surface of this slope receives.
 float skyOpen=.61+.39*hallN.y;
 float skySeen=clamp(pow(texture2D(hallSky,vHallUv).r,2.)/skyOpen,0.,1.25);
 reflectedLight.indirectDiffuse*=skySeen;
 reflectedLight.indirectSpecular*=min(1.,skySeen*1.1);
`
const cast=`
 // Bands are 1.7 m high with one pour joint at half height; panels 3.66 m wide.
 float vertical=1.-smoothstep(.3,.7,hallA.y);
 vec2 pane=vec2(hallUV.x/3.66+.37*floor(hallP.y/3.46),(hallP.y-.02)/1.73);
 vec2 inPane=fract(pane);
 float aa=clamp(fwidth(hallUV.x)+fwidth(hallUV.y),.0006,.2);
 float jointY=min(abs(inPane.y-.5),.5)*1.73,jointX=min(inPane.x,1.-inPane.x)*3.66;
 float keep=1.-smoothstep(.03,.16,aa);
 float seamY=(1.-smoothstep(.010,.022+aa,jointY))*keep,seamX=(1.-smoothstep(.006,.014+aa,jointX))*keep*.75;
 keep*=step(hallP.y,20.6);seamY*=keep;seamX*=keep;                  // the tower head is cast in one piece per plate
 float seam=max(seamY,seamX)*vertical;
 float broad=hallTwo(hallMineral,hallUV+hallP.y*.03,.061),mid=hallTwo(hallCast,hallUV,.29),fine=texture2D(hallCast,hallUV*1.9).g;
 float tone=hallHash(floor(pane)+floor(hallP.y/1.73)*7.);
 // Painted cement, grey-green; paler where the old coat shows, as in 026, 031 and 125.
 // Level set by 026, 046, 183 and 204, where the median of a sunlit band is 195 to 207.
 vec3 paint=vec3(.392,.392,.322)*(.90+.17*tone);
 paint*=.86+.52*(mid-.23)+.34*(fine-.23)+.30*(broad-.3);
 // The old coat survives under the copings and peels in sharp-edged islands.
 float coping=smoothstep(.75,.0,(1.-inPane.y)*1.73);
 float flake=smoothstep(.478,.500,broad*.72+mid*.60+.16*(fine-.23)+.045*coping)*smoothstep(.34,.56,hallTwo(hallMineral,hallUV+7.,.113)+.25*tone);
 paint=mix(paint,vec3(.52,.508,.436)*(.9+.3*(fine-.1)),flake*.72*vertical);
 // Rain carries dirt down from the open tops and out of the joints.
 float below=(1.-inPane.y)*1.73;
 float comb=texture2D(hallMineral,vec2(hallUV.x*.83+tone,hallP.y*.045)).g;
 float comb2=texture2D(hallMineral,vec2(hallUV.x*.21+.4,hallP.y*.021)).g;
 float run=smoothstep(.44,.22,comb)*(1.-smoothstep(.05,1.45,below+comb2*.9))*vertical;
 run*=smoothstep(.0,.30,below+.25*(comb2-.3))*smoothstep(.0,.5,jointX);
 float pier=smoothstep(3.4,.3,hallP.y);
 paint*=1.-.62*run*(.55+comb2);
 // Long black tongues where water leaves the roof; narrow, a few per panel.
 float tongue=smoothstep(.25,.13,texture2D(hallMineral,vec2(hallUV.x*1.9+.7*tone,hallP.y*.031+.2)).g)*(1.-smoothstep(.25,2.6,below+1.73*step(.5,hallHash(floor(pane)+3.))))*vertical*keep;
 paint*=1.-.55*tongue;
 paint=mix(paint,paint*vec3(.80,.71,.58),.42*smoothstep(.33,.2,comb2)*vertical);
 paint*=1.-.34*seamY-.22*seamX;
 paint*=1.-.10*smoothstep(.05,.0,jointY-.02)*vertical;
 paint=mix(paint,paint*vec3(.60,.63,.52),pier*(.35+.5*mid));
 // Splash zone: dark algae film up to half a metre over the water.
 paint=mix(paint,vec3(.055,.062,.040),smoothstep(.85,.1,hallP.y+.5*(mid-.23))*.85);
 paint*=1.-.22*hallRain*(.35+.65*step(.5,hallN.y));
 diffuseColor.rgb=paint;
 roughnessFactor=clamp(.86+.12*(fine-.23)-.10*flake-.30*hallRain*step(.5,hallN.y),.3,.97);
 float relief=.0022*(fine-.23)+.0035*(mid-.23)+.0012*flake-.004*seam;
 {vec3 sX=dFdx(-vViewPosition),sY=dFdy(-vViewPosition),rx=cross(sY,normal),ry=cross(normal,sX);float det=dot(sX,rx);
  normal=normalize(max(abs(det),1e-9)*normal-sign(det)*(dFdx(relief)*rx+dFdy(relief)*ry)*(1.-smoothstep(.02,.1,aa)));}
`
const sheet=(rgb:string,rust:string)=>`
 float grime=hallTwo(hallMineral,hallUV+hallP.y*.2,.37),spot=texture2D(hallCast,hallUV*1.3).g;
 float wash=texture2D(hallMineral,vec2(hallUV.x*.9,hallP.y*.11+hallUV.y*.05)).g;
 diffuseColor.rgb=${rgb}*(.78+.42*grime+.26*(spot-.2));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.105,.050),${rust}*smoothstep(.30,.16,wash+.35*(spot-.23)));
 diffuseColor.rgb*=1.-.35*smoothstep(.32,.15,grime);
 roughnessFactor=clamp(.58+.3*(spot-.2)-.2*hallRain,.25,.95);
`
const membrane=`
 float gravel=texture2D(hallCast,hallP.xz*1.7).g,pond=hallTwo(hallMineral,hallP.xz,.083);
 diffuseColor.rgb=vec3(.235,.222,.195)*(.70+.9*gravel)*(.75+.7*pond);
 {float lap=abs(fract(hallP.z/1.02)-.5)*1.02;diffuseColor.rgb*=1.-.28*(1.-smoothstep(.0,.03+fwidth(hallP.z),.51-lap));}
 roughnessFactor=mix(.93,.25,hallRain*smoothstep(.34,.22,pond));
`
// Cast slabs of the court, 1.5 m square, with sand in the joints and old damp.
const paving=`
 vec2 slab=hallP.xz/1.5,inSlab=fract(slab),cell=floor(slab);
 float gap=min(min(inSlab.x,1.-inSlab.x),min(inSlab.y,1.-inSlab.y))*1.5,aa=clamp(fwidth(hallP.x)+fwidth(hallP.z),.001,.4);
 float worn=hallTwo(hallMineral,hallP.xz,.13),grit=texture2D(hallCast,hallP.xz*1.3).g,stain=hallTwo(hallMineral,hallP.xz+9.,.047);
 diffuseColor.rgb=vec3(.285,.268,.232)*(.90+.16*hallHash(cell))*(.72+.62*worn+.34*(grit-.23));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.288,.208),.45*smoothstep(.34,.52,stain+.5*(grit-.23)));
 float joint=(1.-smoothstep(.006,.014+aa,gap))*min(1.,.02/max(.004,aa));
 diffuseColor.rgb*=1.-.46*joint;
 float puddle=hallRain*smoothstep(.36,.24,stain);
 diffuseColor.rgb*=1.-.38*hallRain;roughnessFactor=mix(.90-.25*hallRain,.10,puddle);
`
// Each pane looks into a box room: floor, ceiling, walls, blinds. Nothing is
// drawn behind the glass, so the depth costs one short calculation per pixel.
const glass=`
 vec3 ray=normalize(hallW-cameraPosition);ray=vec3(ray.x*hallC+ray.z*hallS,ray.y,-ray.x*hallS+ray.z*hallC);
 bool alongV=hallA.x>hallA.z;
 float into=alongV?(ray.x>0.?1.:-1.):(ray.z>0.?1.:-1.);
 vec3 local=alongV?vec3(hallP.z,hallP.y,0.):vec3(hallP.x,hallP.y,0.);
 vec3 dir=alongV?vec3(ray.z,ray.y,abs(ray.x)):vec3(ray.x,ray.y,abs(ray.z));
 // North block and south pod share one set of floors; the other two are half a storey lower.
 bool upper=(hallP.z>3.2&&hallP.x<9.75&&!(hallP.x<-10.2||hallP.z<8.7&&hallP.y<10.65&&hallP.x<-5.))||(hallP.z<-2.5&&hallP.x<11.1&&hallP.y<10.7);
 float base=upper?6.29:4.50,storey=floor((local.y-base)/3.45),floorY=base+storey*3.45;
 float wide=3.66,room=floor(local.x/wide),seed=hallHash(vec2(room+17.*storey,hallA.x>hallA.z?floor(hallP.x+30.5):floor(hallP.z+70.5)));
 float seed2=fract(seed*17.31),depth=mix(3.2,6.4,seed2);
 vec3 lo=vec3(room*wide+.06,floorY,0.),hi=vec3((room+1.)*wide-.06,floorY+3.02,depth);
 vec3 t1=((mix(lo,hi,step(0.,dir)))-local)/(abs(dir)+1e-4)*sign(dir+1e-5);
 t1=abs(t1);float tHit=min(t1.x,min(t1.y,t1.z));vec3 at=local+dir*tHit;
 float deepness=at.z/depth;
 vec3 inside=mix(vec3(.50,.49,.44),vec3(.40,.45,.46),seed)*.62;
 if(tHit==t1.y)inside=dir.y<0.?vec3(.22,.20,.17):vec3(.55)+.9*step(.44,fract(at.x/1.22))*step(.40,fract(at.z/1.22))*step(.55,seed);
 else if(tHit==t1.z){float shelf=step(at.y-floorY,.95+.9*step(.5,fract(at.x*.41+seed)))*step(.35,seed2);inside=mix(inside,vec3(.20,.16,.11)*(.5+hallHash(floor(vec2(at.x*5.,at.y*3.)))),shelf);}
 inside*=mix(.34,.05,smoothstep(.0,.8,deepness))*vec3(.88,1.,1.03);
 // Furniture at the sill and blinds dropped to a height of their own.
 float bay=floor(hallUV.x/1.22),own=hallHash(vec2(bay,storey+40.*seed));
 // Blinds in every third or fourth bay; the tall gallery over the court has none.
 bool gallery=!alongV&&hallP.z>4.6&&hallP.z<5.2&&hallP.x<7.3;
 // The south rooms live behind drawn blinds, whole runs of them painted over (125, 183, 026).
 bool south=!alongV&&hallN.z<0.&&!gallery;
 float hang=south&&own>(hallP.y>14.5?.22:.52)?.45+.9*fract(own*7.7):own>.66&&!gallery?(own-.60)*2.3:0.,drop=(floorY+2.75-hallP.y)/1.75;
 float blind=step(drop,hang)*step(.0,drop+1.);
 float slat=.82+.18*smoothstep(.2,.5,abs(fract(hallP.y*18.)-.5))*(1.-smoothstep(.02,.05,fwidth(hallP.y)));
 vec3 cloth=mix(vec3(.30,.285,.24),vec3(.17,.215,.22),step(.45,fract(own*9.)))*slat;
 if(south)cloth=mix(vec3(.46,.43,.355),vec3(.30,.265,.20),step(.72,fract(own*9.)))*mix(slat,1.,.6);
 vec3 behind=mix(inside,cloth,blind*.9);
 float salt=smoothstep(.20,.52,hallTwo(hallMineral,hallUV+own,.61)),edge=texture2D(hallCast,hallUV*.9+own).g;
 diffuseColor.rgb=behind*.95+vec3(.012,.014,.013)*salt;
 roughnessFactor=.045+.10*salt+.05*edge;
 // Old sheets are not flat: each one throws the sky in a slightly different place.
 vec2 warp=(vec2(own,fract(own*31.))-.5)*.030+(vec2(texture2D(hallMineral,hallUV*.17+own).g,texture2D(hallMineral,hallUV.yx*.13+own).g)-.32)*.05;
 normal=normalize(normal+mat3(viewMatrix)*vec3(warp.x*hallA.z*hallC,warp.y,warp.x*hallA.x));
`
// Two surfaces per sheet and a faint green body: about twice the mirror of bare glass.
const paneLight=`
 reflectedLight.directDiffuse*=.55;
 // The disc of a low sun is straw-yellow to the camera, only its light on a wall is orange.
 {float disc=dot(reflectedLight.directSpecular,vec3(.2126,.7152,.0722));reflectedLight.directSpecular=min(vec3(6.),mix(vec3(disc)*vec3(1.18,1.,.70),reflectedLight.directSpecular,.22)*.55);}
 float facing=abs(dot(normal,normalize(vViewPosition)));
 // Films and different batches of glass: neighbouring panes do not mirror equally.
 float batch=.55+1.1*hallHash(vec2(floor(hallUV.x/1.22)+3.,floor(hallP.y/1.73)));
 reflectedLight.indirectSpecular*=mix(vec3(2.5,3.05,3.2)*batch,vec3(1.1),pow(1.-facing,3.));
`
type Recipe={code:string;lit?:boolean;color?:number;rough?:number;metal?:number;env?:number;walk?:boolean}
const recipes:Record<string,Recipe>={
 paving:{code:paving,lit:true,walk:true},
 concrete:{code:cast,lit:true,walk:true},
 roof:{code:membrane,lit:true},
 awning:{code:sheet('vec3(.64,.575,.43)','.72'),lit:true},
 board:{code:sheet('vec3(.70,.69,.64)','.45'),lit:true},
 dark:{code:'diffuseColor.rgb=vec3(.016);'},
 alu:{code:sheet('vec3(.60,.60,.57)','.16'),metal:.25,env:.9},
 galv:{code:sheet('vec3(.46,.47,.46)','.45'),metal:.35},
 strut:{code:sheet('vec3(.56,.52,.42)','.85')},
 cable:{code:'diffuseColor.rgb=vec3(.045,.044,.040);'},
 sign:{code:sheet('vec3(.020,.150,.420)','.10'),rough:.5},
 door:{code:sheet('vec3(.050,.085,.080)','.3')},
 glass:{code:glass,env:1.35}
}
export async function institute(rain={value:0}){
 const loader=new T.TextureLoader()
 const [asset,sky,{cast:scan,mineral}]=await Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(shellUrl),loader.loadAsync(skyUrl),fabricMaps()])
 sky.flipY=false;sky.anisotropy=4;sky.channel=0
 const group=asset.scene;group.name='Institute'
 group.traverse(o=>{
  if(!(o instanceof T.Mesh))return
  const key=o.name.replace('Institute','').replace(/^[_ ]+/,'').split(/[_ .]/)[0],r=recipes[key]
  if(!r)throw new Error('Institute part without a material: '+o.name)
  const old=o.material as T.Material,m=new T.MeshStandardMaterial({name:'Institute · '+key,roughness:r.rough??.8,metalness:r.metal??0,envMapIntensity:r.env??1,side:key==='glass'?T.DoubleSide:T.FrontSide})
  old.dispose()
  m.userData.ownSky=!!r.lit;if(r.lit)m.defines={...m.defines,COAST_OWN_SKY:''}
  m.userData.hall=[sky,scan,mineral]
  m.customProgramCacheKey=()=>'institute/'+key
  m.onBeforeCompile=s=>{
   Object.assign(s.uniforms,{hallSky:{value:sky},hallCast:{value:scan},hallMineral:{value:mineral},hallRain:rain})
   if(r.lit)s.vertexShader='varying vec2 vHallUv;\n'+s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n vHallUv=uv;')
   s.fragmentShader=tools+(r.lit?'varying vec2 vHallUv;\n':'')+s.fragmentShader
    .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+frame+r.code)
    .replace('#include <aomap_fragment>','#include <aomap_fragment>\n'+(r.lit?baked:key==='glass'?paneLight:''))
  }
  o.material=m;o.castShadow=key!=='glass'&&key!=='cable';o.receiveShadow=true
  // Walls and posts stop the visitor; frames, struts and cables are out of reach.
  if(!r.walk)o.userData.interiorOnly=true
 })
 return group
}

/** The furnished lobby and sample room behind the doors, with the long window of the latter. */
export async function entranceBlock(){
 const maps=fabricMaps(),[rooms,{mineral,cast:scan}]=await Promise.all([architectureRooms(maps.then(m=>m.mineral)),maps])
 const pane=new T.MeshStandardMaterial({name:'Sample room glazing',map:scan,color:0x8bb4b8,roughness:.19,metalness:.12});entranceGlass(pane,mineral)
 for(let i=0;i<4;i++){
  const m=new T.Mesh(new T.PlaneGeometry(1.13,2.26).rotateY(-Math.PI/2).translate(-26.52,3.25,-14.05+i*1.14),pane);m.userData.interiorOnly=true;rooms.add(m)
 }
 rooms.name='Lobby and sample room'
 return rooms
}
