import * as T from 'three'
import {coveredSamples} from './distantCentroid'

/** Reconstructed Mediterranean apartment facades. The reveal, glass,
 * floor edge and shutters share a metre-registered bay grid. The trace of
 * each block and each storey remains anchored to its original footprint. */
export function residentialFinish(material:T.MeshStandardMaterial){
 material.name='distant · balconies and limestone'
 material.onBeforeCompile=s=>{
  coveredSamples(s)
  s.vertexShader='attribute float bldStyle; centroid varying float variant; centroid varying vec2 face; centroid varying vec3 district;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   face=uv;variant=bldStyle;district=position;`)
  s.fragmentShader=`
   centroid varying float variant; centroid varying vec2 face; centroid varying vec3 district;
   float apartmentHash(vec2 a){
    vec3 p=fract(a.xyx*vec3(.1031,.1099,.13787));
    p+=dot(p,p.yzx+27.17);
    return fract((p.x+p.y)*p.z);
   }
   float recess(vec2 q,vec2 bounds,vec2 filterWidth){
    vec2 m=1.-smoothstep(bounds-filterWidth,bounds+filterWidth,abs(q));
    return m.x*m.y;
   }
  `+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float unit=floor(variant*863.+.5);
   vec2 cell=floor(face);
   vec2 p=fract(face)-.5;
   vec2 span=fwidth(face);
   vec2 blur=clamp(span*.54,.008,.37);
   float block=apartmentHash(vec2(unit,38.));
   float stack=apartmentHash(vec2(cell.x,unit));
   float tenant=apartmentHash(cell+unit);
   float household=apartmentHash(cell.yx+unit+37.);
   float lightWell=step(.82,stack)*step(.37,block);
   float blank=step(.89,stack)*(1.-lightWell)*step(.23,block);
   float openBay=step(.52,stack)*(1.-blank)*(1.-lightWell);
   float balcony=step(.65,block);
   float sill=mix(.23,.33,openBay);
   vec2 opening=vec2(mix(.245+.108*block,.452,openBay),sill);
   opening=mix(opening,vec2(.144,.402),lightWell);
   float dimension=1.-smoothstep(.29,.84,max(span.x,span.y));
   float reveal=recess(p,opening,blur)*(1.-blank);
   float window=recess(p-vec2(.016,-.02),opening-.028,blur)*(1.-blank);
   float lintel=recess(p-vec2(.0,opening.y-.063),vec2(opening.x+.028,.107),blur);
   float rail=recess(p-vec2(.0,-.205),vec2(.451,.061),blur)*openBay;
   float split=recess(p,vec2(.009,.306),blur)*window;
   float ledge=recess(p-vec2(.0,-.455),vec2(.51,.056),blur);
   vec3 facade=diffuseColor.rgb;
   vec3 localDust=vec3(1.,.989,.962);
   // Recessed strips and a few discoloured stacks remain visible even
   // when a balcony is smaller than a pixel.
   float grime=.5+.5*sin(.37*district.x+.34*district.z+unit+sin(district.y*.61)*.44);
   facade*=mix(vec3(.86,.90,.92),localDust,.39+.47*grime);
   facade*=.91+.13*apartmentHash(vec2(unit,cell.x));
   facade*=1.-.38*lightWell;
   vec3 pane=mix(vec3(.018,.027,.034),vec3(.089,.124,.159),tenant);
   pane*=.86+.61*household;
   vec3 trim=mix(vec3(.52,.55,.52),vec3(.076,.084,.091),step(.65,block));
   float shutter=clamp((household-.32)*1.39,0.,1.);
   float lowered=smoothstep(.49-shutter-blur.y,.49-shutter+blur.y,p.y)*step(.47,household)*(1.-lightWell);
   float stripe=1.-smoothstep(.13,.34,max(span.x,span.y));
   vec3 slats=facade*(.74+.25*tenant)*vec3(.96,.99,1.);
   slats*=.96+.044*cos(p.y*89.)*stripe;
   pane=mix(pane,slats,lowered);
   vec3 wall=mix(facade,facade*.29,reveal);
   wall=mix(wall,pane,window);
   wall=mix(wall,trim,split*.74);
   wall*=1.-.33*lintel*reveal-.18*ledge*(.37+.63*balcony);
   wall=mix(wall,facade*.87,rail);
   float hood=recess(p-vec2(.0,.324),vec2(.425,.031),blur)*step(.83,tenant);
   wall=mix(wall,mix(vec3(.11,.17,.17),vec3(.31,.19,.125),household),hood*window);
   float ac=recess(p-vec2(.253,-.308),vec2(.124,.082),blur)*step(.77,tenant);
   wall=mix(wall,facade*1.12,ac);
   float grille=recess(p-vec2(.26,-.31),vec2(.074,.051),blur)*ac;
   wall*=1.-.67*grille;
   float weather=clamp(.76+grime*.13+.19*tenant,.74,1.05);
   float joint=1.-smoothstep(.012,.028+blur.y,abs(p.y+.439));
   float seep=1.-smoothstep(.01,.081+blur.x,abs(abs(p.x)-opening.x));
   wall*=1.-.18*joint*dimension-.11*seep*step(.19,-p.y)*dimension;
   wall*=mix(vec3(1.),localDust*weather,.68);
   float parapet=(.02+.11*balcony)*(1.-smoothstep(.03,.38,-face.y));
   wall*=1.-parapet;
   // Sun and sky colour are supplied by the same lighting as the campus.
   vec3 average=facade*(.73+.09*blank-.18*openBay+.073*tenant);
   diffuseColor.rgb=mix(average,wall,dimension);
   float exposedPane=window*(1.-lowered)*dimension;
  `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   roughnessFactor=mix(.84,.32,exposedPane);`)
 }
}

/** Partition incidental details by city block, instead of combining
 * every balcony from the coast to the summit into one bounding sphere. */
export function districtFittings(parts:[T.Matrix4[],number,number?][]){
 type Batch={poses:T.Matrix4[],colors:number[],styles:number[]}
 const groups=new Map<number,Batch>()
 for(const [list,rgb,style=0] of parts){
  const tone=new T.Color(rgb)
  for(const matrix of list){
   const p=matrix.elements
   const key=1000*Math.floor(p[12]/440)+Math.floor(p[14]/465)
   let batch=groups.get(key)
   if(!batch){batch={poses:[],colors:[],styles:[]};groups.set(key,batch)}
   batch.poses.push(matrix)
   const weather=.86+.18*Math.abs(Math.sin(p[12]*3.78+p[14]*1.21+p[13]*.42))
   batch.colors.push(tone.r*weather,tone.g*weather,tone.b*weather)
   batch.styles.push(style)
  }
  list.length=0
 }
 const root=new T.Group()
 const mat=new T.MeshStandardMaterial({name:'distant · residential details',roughness:.84,envMapIntensity:.49})
 mat.onBeforeCompile=s=>{
  coveredSamples(s)
  const flags='centroid varying vec2 localBay;centroid varying float panel;\n'
  s.vertexShader='attribute float usePanel;'+flags+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   localBay=uv;panel=usePanel;`)
  s.fragmentShader=flags+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float footprint=max(fwidth(localBay).x,fwidth(localBay).y);
   float resolve=1.-smoothstep(.16,.66,footprint);
   float jamb=abs(fract(localBay.x*3.)-.5);
   float divider=1.-smoothstep(.016,.036+.35*footprint,jamb);
   float track=1.-smoothstep(.007,.031+.45*footprint,abs(localBay.y-.79));
   if(panel>.5&&panel<1.5){
    vec3 glass=diffuseColor.rgb*mix(.52,1.24,smoothstep(.07,.73,localBay.y));
    diffuseColor.rgb=mix(glass,vec3(.26,.258,.239),resolve*max(divider,track));
   }
   if(panel>1.5&&panel<2.5)diffuseColor.rgb*=.78+.16*resolve*cos(localBay.y*57.);
   if(panel>2.5)diffuseColor.rgb*=.41+.43*resolve*divider;`)
 }
 for(const {poses,colors,styles} of groups.values()){
  const geometry=new T.BoxGeometry()
  geometry.setAttribute('usePanel',new T.InstancedBufferAttribute(new Float32Array(styles),1))
  const unit=new T.InstancedMesh(geometry,mat,poses.length)
  unit.name=mat.name
  unit.instanceColor=new T.InstancedBufferAttribute(new Float32Array(colors),3)
  poses.forEach((pose,i)=>unit.setMatrixAt(i,pose))
  root.add(unit)
 }
 groups.clear()
 return root
}
