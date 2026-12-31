import * as T from 'three'
import {coveredSamples} from './distantCentroid'

const samples=String.raw`
 uniform sampler2D renderCoat;
 float apartmentHash(vec2 a){
  vec3 p=fract(a.xyx*vec3(.1031,.1099,.13787));
  p+=dot(p,p.yzx+27.17);
  return fract((p.x+p.y)*p.z);
 }
 float recess(vec2 q,vec2 bounds,vec2 filterWidth){
  vec2 m=1.-smoothstep(bounds-filterWidth,bounds+filterWidth,abs(q));
  return m.x*m.y;
 }
 float lime(vec2 uv){
  return clamp(.54+1.22*texture2D(renderCoat,uv).g,.70,1.22);
 }
`
// The solar print is strong in direct sun. Retain only contact occlusion
// under the cloud dome. No change in fog density can relight the facades.
const cast=String.raw`
 float sunlit=.0;
 #if NUM_DIR_LIGHTS > 0
  sunlit=smoothstep(1.,3.6,directionalLights[0].color.g);
 #endif
 float shade=texture2D(houseContact,houseUV).r;
 vec3 shadowTint=mix(vec3(1.),vec3(.22,.257,.322),shade*(.42+.58*sunlit));
`
const shared='centroid varying vec2 houseUV;centroid varying vec2 face;centroid varying vec4 home;\n'

export function residentialFinish(material:T.MeshStandardMaterial,wear:T.Texture,shadow:T.DataTexture,walls:boolean){
 material.name=walls?'distant · balconies and limestone':'distant · roof felt'
 material.userData.renderCoat=wear
 material.userData.houseContact=shadow
 material.customProgramCacheKey=()=>walls?'carmel-walls':'carmel-roofs'
 material.onBeforeCompile=s=>{
  coveredSamples(s)
  s.uniforms.renderCoat={value:wear}
  s.uniforms.houseContact={value:shadow}
  s.vertexShader='attribute vec4 homeStyle; attribute vec2 cityUV;'+shared+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   houseUV=cityUV;face=uv;home=homeStyle;`)
  s.fragmentShader=shared+'uniform sampler2D houseContact;\n'+samples+s.fragmentShader
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+cast+(walls?plaster:roof))
  if(walls)s.fragmentShader=s.fragmentShader
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=mix(.89,.23+.11*tenant,exposedPane);`)
   .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
    metalnessFactor=.19*exposedPane;`)
   .replace('#include <aomap_fragment>',`#include <aomap_fragment>
    #if defined(USE_ENVMAP) && defined(RE_IndirectSpecular)
     reflectedLight.indirectSpecular+=min(iblRadiance,vec3(.93))*.11*exposedPane;
    #endif
    reflectedLight.indirectSpecular*=1.-.42*shade;`)
 }
}

const roof=String.raw`
 // Roof coordinates follow the main construction axis of each building.
 vec2 q=face*vec2(.87,.225)+home.y*.016;
 vec2 seam=abs(fract(q)-.5),pad=clamp(fwidth(q),.002,.75);
 vec2 dark=1.-smoothstep(vec2(.006),vec2(.018)+pad,seam);
 float marks=dot(dark,vec2(.16,.11)*(1.-smoothstep(vec2(.03),vec2(.31),pad)));
 float sheets=.94+.11*apartmentHash(floor(q));
 float chalk=lime(face*.184+.03*home.y)*lime(face*.036);
 float wash=lime(face.yx*vec2(.11,.43));
 vec3 tar=mix(vec3(.71,.69,.66),vec3(1.),smoothstep(.58,1.02,chalk*wash));
 diffuseColor.rgb*=sheets*(1.-marks)*chalk*tar*shadowTint;
`

// Each apartment is addressed by a continuous metric bay grid. Architectural
// widths repeat by stack, whereas curtains, glass and shutter stops vary by
// household. The near geometry uses the very same grid to place its slabs.
const plaster=String.raw`
 float unit=floor(home.y+.5),kind=floor(home.x+.5);
 vec2 cell=floor(face),p=fract(face)-.5,span=fwidth(face);
 float footprint=max(span.x,span.y);
 vec2 aa=clamp(span*.53,.004,.38);
 float resolve=1.-smoothstep(.21,.75,footprint);
 float fine=1.-smoothstep(.055,.21,footprint);
 float stack=apartmentHash(vec2(cell.x,unit));
 float tenant=apartmentHash(cell+unit),household=apartmentHash(cell.yx+unit+37.);
 float paint=apartmentHash(vec2(unit,29.));
 float hall=step(.87,stack);
 float service=step(4.5,kind);
 float civic=step(3.5,kind)-service;
 float modern=step(1.5,kind)*(1.-civic-service);
 float strip=(1.-step(1.5,kind))*step(.5,kind)+service;
 float broad=max(strip*step(.19,stack),max(civic,step(.61,stack)*modern));
 float utility=step(.77,stack)*(1.-modern)*(1.-civic);
 float blank=max(1.-smoothstep(1.18,1.96,home.w),step(.936,stack)*(1.-civic));
 // Avoid half a window disappearing into the hillside. Below the last
 // occupied bay the base becomes a plinth with a continuous damp band.
 float above=home.z+(p.y-.5)*3.09;
 float occupancy=smoothstep(-.27,.51,above)*(1.-blank);
 float sill=mix(.235,.295,broad)-.048*utility-.073*service;
 float halfWidth=mix(.216+.11*stack,.378+.049*paint,broad)-.061*utility-.043*service;
 vec2 opening=mix(vec2(halfWidth,sill),vec2(.137,.35),hall);
 vec2 w=p+vec2(0.,.038);
 float reveal=recess(w,opening+.028,aa)*occupancy;
 float window=recess(w,opening,aa)*occupancy;
 float glass=recess(w,opening-.023,aa)*occupancy;
 float lintel=recess(w+vec2(.0,opening.y+.007),vec2(opening.x+.032,.035),aa)*occupancy;
 float lip=recess(w-vec2(0.,opening.y+.036),vec2(opening.x+.049,.018),aa)*occupancy;
 float lower=1.-smoothstep(.06,1.89,home.z);
 float roofLine=1.-smoothstep(.0,.13,face.y);
 float seam=1.-smoothstep(.016,.024+aa.y,abs(p.y-.443));
 float drip=1.-smoothstep(.01,.084+aa.x,abs(abs(w.x)-opening.x));
 vec2 wallUV=face*vec2(.378,.352)+vec2(.051,.019)*unit;
 float patina=lime(wallUV)*lime(wallUV*.31);
 float streak=lime(wallUV*vec2(2.1,.47));
 float coating=clamp(.99+(patina-1.)*(1.11-.47*modern)+(streak-1.)*.84,.57,1.35);
 vec3 facade=diffuseColor.rgb*coating;
 // Behind the exposed Haifa walk-ups: screened utility stacks, pipes
 // and uneven bleaching under the old windows and the coping stone.
 float stackStain=1.-smoothstep(.008,.069+aa.x,.48-abs(p.x));
 float ledgeStain=smoothstep(.16,.45,w.y)*(1.-smoothstep(.31,.45,abs(w.x)));
 float runoff=clamp(1.4-streak+.16*tenant,0.,1.);
 facade*=1.-service*(.32*stackStain+.24*ledgeStain+.26*roofLine)*runoff;
 facade=mix(facade,facade*vec3(1.07,.98,.92),service*.68);
 facade*=mix(vec3(1.),vec3(.51,.473,.418),lower);
 facade*=1.-.24*roofLine-.11*seam*resolve-.22*drip*smoothstep(.21,.34,w.y)*resolve;
 // Paired flush window bands in the long walk-up blocks, cooler stone
 // strips on recent infill and a small number of tile-clad return walls.
 float revealBand=1.-smoothstep(.324,.371+aa.y,abs(w.y));
 facade*=1.-.18*strip*revealBand-.13*hall;
 vec2 tiles=face*vec2(4.1,8.);
 vec2 joints=abs(fract(tiles)-.5);
 float joint=1.-smoothstep(.016,.061+aa.x,min(joints.x,joints.y));
 facade*=1.-.19*joint*fine*step(.48,paint);
 vec3 trim=mix(vec3(.57,.568,.536),vec3(.089,.105,.106),max(modern*step(.44,paint),step(.85,paint)));
 // Sky in the upper panes, darker rooms below. The reflection horizon
 // slides with the eye, while the blinds stay attached to their windows.
 vec3 n=normalize(vNormal),view=normalize(vViewPosition);
 vec3 reflected=reflect(-view,n)*mat3(viewMatrix);
 float horizon=smoothstep(-.14,.22,reflected.y-.37*w.y+.06*(tenant-.5));
 vec3 room=mix(vec3(.028,.044,.051),vec3(.083,.094,.091),household);
 vec3 sky=mix(vec3(.071,.118,.146),vec3(.16,.235,.31),tenant);
 vec3 pane=mix(room,sky,horizon*(.31+.53*household));
 float sashCount=2.+broad+step(.64,paint)*strip-hall;
 float sashU=(w.x/opening.x*.5+.5)*sashCount;
 float resident=apartmentHash(vec2(17.*tenant+floor(sashU),household*19.));
 float reflections=lime(wallUV*vec2(.63,.24));
 pane*=mix(.71,1.41,resident)*reflections;
 pane*=1.-.38*smoothstep(.08,.24,w.y+.03*resident);
 float railDist=abs(fract(sashU+.5)-.5);
 float bars=(1.-smoothstep(.017,.042+aa.x*sashCount,railDist))*fine;
 float transom=(1.-smoothstep(.006,.014+aa.y,abs(w.y+.132)))*step(.48,household);
 float pulled=(1.-smoothstep(.14,.18+aa.x,opening.x-abs(w.x)))*step(.49,tenant);
 float curtain=max(pulled,.83*step(.86,resident)*step(.35,household))*(1.-civic);
 vec3 cloth=mix(vec3(.29,.254,.219),vec3(.59,.601,.56),household);
 float fold=.92+.074*cos(w.x*159.)+.073*sin(w.x*86.);
 pane=mix(pane,cloth*(.53+.32*resident)*mix(1.,fold,fine),curtain);
 float stop=mix(-.40,.39,clamp((household-.137)*1.23,0.,1.));
 float separate=step(.53,stack)*step(.64,tenant);
 stop=mix(stop,.84*(resident-.5),separate);
 float shutter=(1.-smoothstep(stop-aa.y,stop+aa.y,w.y))*step(.24,tenant)*(1.-.83*civic);
 vec3 slats=mix(vec3(.45,.428,.365),vec3(.77,.74,.685),tenant);
 slats=mix(slats,vec3(.196,.25,.252),step(.93,household)*modern);
 slats*=.89+.088*cos(w.y*155.)*(1.-smoothstep(.012,.046,span.y));
 float blindLip=1.-smoothstep(.009,.029+aa.y,abs(w.y-stop));
 pane=mix(pane,slats*(1.-.54*blindLip*fine),shutter);
 pane=mix(pane,trim,.89*max(bars,transom*fine));
 float screen=service*step(.57,stack);
 float grill=1.-smoothstep(.035,.082+aa.x*12.,abs(fract(w.x*13.)-.5));
 pane=mix(pane,mix(vec3(.046,.057,.054),vec3(.59,.56,.51),grill),screen*(.47+.32*fine));
 float recessShade=1.-smoothstep(.018,.112+aa.y,opening.y+w.y);
 float sideShade=1.-smoothstep(.019,.064+aa.x,opening.x+w.x);
 pane*=1.-.50*recessShade-.28*sideShade;
 vec3 wall=mix(facade,facade*.39,reveal);
 wall=mix(wall,trim*.84,window);
 wall=mix(wall,pane,glass);
 wall=mix(wall,facade*1.17,lip);
 wall*=1.-lintel*.27;
 // At grazing angles use the material's average energy, not flashing
 // pixel-sized windows. The near window details disappear continuously.
 vec3 avg=facade*(.81+.14*blank-.105*broad+.076*tenant);
 diffuseColor.rgb=mix(avg,wall,resolve)*shadowTint;
 float exposedPane=glass*(1.-shutter)*(1.-curtain)*(1.-screen)*resolve;
`

export function districtFinish(wear:T.Texture,gust:{value:number}){
 const mat=new T.MeshStandardMaterial({name:'distant · residential details',roughness:.81,envMapIntensity:.54})
 mat.userData.renderCoat=wear
 mat.onBeforeCompile=s=>{
  coveredSamples(s)
  s.uniforms.renderCoat={value:wear}
  s.uniforms.homeTime=gust
  const flags='centroid varying vec2 localBay;centroid varying float panel;centroid varying vec3 blockPoint;centroid varying float frontage,roomKey;\n'
  s.vertexShader='uniform float homeTime;attribute float usePanel;'+flags+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   localBay=uv;panel=usePanel;blockPoint=(instanceMatrix*vec4(position,1.)).xyz;
   frontage=length(instanceMatrix[0].xyz);
   roomKey=floor(dot(instanceMatrix[3].xyz,vec3(1.33,4.17,2.43)));
   if(usePanel==6.&&frontage<4.8){
    float sway=.013*sin(2.46*homeTime+blockPoint.x+.67*blockPoint.z);
    transformed.y+=sway/max(.062,length(instanceMatrix[1].xyz));
   }`)
  s.fragmentShader=flags+samples+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 dims=fwidth(localBay);
   float footprint=max(dims.x,dims.y),resolve=1.-smoothstep(.12,.54,footprint);
   vec2 q=localBay-.5;
   vec2 tol=clamp(dims*.56,.004,.26);
   float rim=recess(q,vec2(.466,.449),tol);
   float divider=1.-smoothstep(.012,.034+tol.x,abs(fract(localBay.x*3.+.5)-.5));
   float transom=1.-smoothstep(.009,.021+tol.y,abs(localBay.y-.81));
   float wet=.0;
   float age=lime((blockPoint.xz+blockPoint.y*vec2(.81,-.43))*.26);
   vec3 paint=diffuseColor.rgb;
   int style=int(panel+.5);
   if(style==1||style==8){
    vec3 glass=paint*mix(.56,1.47,smoothstep(.04,.76,localBay.y));
    // A tiny interpolation error in a hash key would turn a
    // single curtain into sparkling pixels at grazing incidence.
    float lane=apartmentHash(vec2(floor(localBay.x*3.),floor(roomKey+.5)));
    glass*=.74+.43*lane;
    float lowered=smoothstep(.26,.29,localBay.y)*step(.79,lane);
    float slats=.93+.07*cos(143.*localBay.y)*(1.-smoothstep(.012,.045,dims.y));
    glass=mix(glass,vec3(.36,.339,.301)*slats,.63*lowered);
    float trim=style==1?max(transom,divider):divider;
    diffuseColor.rgb=mix(glass,vec3(.41,.411,.39),resolve*max(trim,1.-rim));
    wet=.71;
   }else if(style==2||style==11){
    float visible=1.-smoothstep(.025,.103,dims.y);
    float slot=.77+.16*visible*cos(localBay.y*(style==2?94.:53.));
    diffuseColor.rgb*=mix(.43,slot,rim)*(.73+.27*localBay.y);
   }else if(style==3||style==9){
    float cells=style==9?max(1.,round(frontage/1.12)):9.;
    float grid=1.-smoothstep(.005,.025+tol.x*cells,abs(fract(localBay.x*cells+.5)-.5));
    float mid=1.-smoothstep(.009,.028+tol.y,abs(q.y));
    float border=max(1.-recess(q,vec2(.5-.023/frontage,.479),tol),mid);
    float fade=1.-smoothstep(.16,.7,footprint*cells);
    diffuseColor.rgb=mix(paint*(.83+.39*grid*fade),vec3(.26,.25,.235),resolve*border);
    diffuseColor.rgb+=vec3(.14,.15,.15)*grid*fade*(style==9?1.:.04);
    wet=style==9?.58:.49;
   }else if(style==4){
    float r=length(q*vec2(1.24,1.));
    float fan=1.-smoothstep(.342,.407+tol.x,r);
    float grille=.35+.11*cos(115.*r)*(1.-smoothstep(.026,.085,footprint));
    grille+=.26*(1.-smoothstep(.06,.11,r));
    diffuseColor.rgb*=mix(.93,grille,fan);
   }else if(style==5){
    wet=.55;
   }else if(style==6){
    diffuseColor.rgb*=.79+.18*cos(localBay.x*50.)*(1.-smoothstep(.032,.14,dims.x));
   }else if(style==7){
    diffuseColor.rgb*=mix(.51,1.,rim);
    diffuseColor.rgb*=1.-.35*recess(q-vec2(0.,.26),vec2(.33,.113),tol);
   }else{
    float stain=1.-smoothstep(.0,.17,localBay.y);
    diffuseColor.rgb*=age*(1.-.19*stain*resolve);
    if(style==10)diffuseColor.rgb*=.89+.12*localBay.y;
    if(style==13)diffuseColor.rgb*=.81+.19*localBay.y;
   }
  `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   roughnessFactor=mix(.83,.22,wet);`)
   .replace('#include <aomap_fragment>',`#include <aomap_fragment>
    if(style==3||style==9)reflectedLight.indirectSpecular*=.48;`)
 }
 return mat
}
