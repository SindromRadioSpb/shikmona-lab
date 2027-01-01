import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import atlasUrl from './facadeStudyMarine.jpg'
import outline from './facadeStudyEmblem.json'

type Kind='wall'|'glass'|'hood'

// Centre, length and number of bays in the GLB *before* the surveyed
// plan correction. The recessed middle course has its own frame grid.
export const seawardBays=[
 {bottom:4.22,top:5.67,front:[7.8,25.6,18],end:[.20,13.50,9]},
 {bottom:7.46,top:8.76,front:[8.6,32.1,22],end:[-.30,19.10,13]},
 {bottom:10.85,top:12.48,front:[8.20,30.55,21],end:[-.17,18.40,13]},
 {bottom:14.55,top:15.57,front:[8.7,32.6,22],end:[-.15,19.50,13]}
] as const
const vec=(v:readonly number[])=>'vec3('+v.map(n=>n.toFixed(4)).join(',')+')'
const bayLayout=seawardBays.map(({bottom,top,front,end})=>
 `if(fp.y>${bottom-.02} && fp.y<${top+.02}){
   glazingBand=vec2(${bottom},${top}); layoutBay=endFace?${vec(end)}:${vec(front)};
  }`).join('\n')

/** All assignments use original facade coordinates so the mapped windows, panels and seams
 * stay attached to the same surfaces when the seaward end is surveyed into its final shape. */
export async function marineAtlas(){
 const map=await new T.TextureLoader().loadAsync(atlasUrl)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 return map
}
export function rememberFacadeFrame(mesh:T.Mesh){
 const g=mesh.geometry as T.BufferGeometry
 if(g.hasAttribute('studyRest'))return
 const p=g.getAttribute('position'),normal=g.getAttribute('normal')
 const points=new Float32Array(p.count*3),normals=new Float32Array(p.count*3)
 const matrix=new T.Matrix3().getNormalMatrix(mesh.matrixWorld),v=new T.Vector3()
 for(let i=0;i<p.count;i++){
  v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld).toArray(points,i*3)
  v.fromBufferAttribute(normal,i).applyNormalMatrix(matrix).toArray(normals,i*3)
 }
 g.setAttribute('studyRest',new T.BufferAttribute(points,3))
 g.setAttribute('studyRestNormal',new T.BufferAttribute(normals,3))
}
export function applyFacadeStudy(m:T.MeshStandardMaterial,map:T.Texture,kind:Kind){
 const previous=m.onBeforeCompile.bind(m),previousKey=m.customProgramCacheKey()
 m.customProgramCacheKey=()=>previousKey+'-shikmona-selection-'+kind
 m.userData.marineAtlas=map
 m.onBeforeCompile=(s,r)=>{
  previous(s,r)
  s.uniforms.measuredCoast={value:map}
  s.vertexShader='attribute vec3 studyRest,studyRestNormal;varying vec3 studyP,studyN;\n'+s.vertexShader
   .replace('#include <begin_vertex>','#include <begin_vertex>\nstudyP=studyRest;studyN=studyRestNormal;')
  s.fragmentShader=`varying vec3 studyP,studyN;uniform sampler2D measuredCoast;
   vec3 sampledBand(float row,float u,float v){
    return texture2D(measuredCoast,vec2(clamp(u,.001,.999),(5.-row+clamp(v,.023,.977))/6.)).rgb;
   }
  `+s.fragmentShader.replace('#include <metalnessmap_fragment>',`
   {
    vec3 fp=studyP,fn=normalize(studyN);
    // The inclined sheet normal is mostly vertical. Compare horizontal
    // components so the end shades use Z even on their sloping faces.
    bool endFace=abs(fn.x)>abs(fn.z);
    bool seaward=fp.x>17.||fp.z>5.;
    float start=endFace?-10.2:-7.82;
    float span=endFace?20.3:33.1;
    float hpos=endFace?-fp.z:fp.x;
    if(fp.x<-9.0){start=endFace?-9.7:-22.7;span=endFace?19.:15.;}
    float u=clamp((hpos-start)/span,0.,1.);
    ${kind==='hood'?`
     if(seaward){
      float ridge=fp.y>12.?15.81:fp.x< -9.?9.97:8.95;
      float sweep=clamp(1.-(ridge-fp.y)/.54,0.,1.);
      vec3 enamel=sampledBand(3.,u,sweep);
      // Individual folds, oxide at the fixings, a rusted drip edge
      // and a bleached lip. Keep the photographed 144 colour sequence.
      float count=endFace?8.:12.;
      float strip=clamp(u*count,.0,count-.001);
      float joint=min(fract(strip),1.-fract(strip));
      float filterWidth=clamp(fwidth(strip),.002,.16);
      float key=fract((floor(strip)+.31)*.618+.47*step(12.,fp.y)+.24*step(17.,fp.x));
      float seam=1.-smoothstep(.005,.021+filterWidth,joint);
      float rust=smoothstep(.155,.35,enamel.r-enamel.b);
      float root=smoothstep(.74,.98,sweep+.15*rust+.074*key);
      float hem=1.-smoothstep(.07,.141,sweep);
      float scale=clamp(.27*seam+.64*root+.16*hem+.44*rust,0.,1.);
      vec3 panel=enamel*vec3(1.14,1.085,.94)*(.87+.24*key);
      vec3 oxidized=mix(vec3(.131,.057,.027),vec3(.343,.181,.078),key);
      panel=mix(panel,oxidized,scale*(.38+.48*rust+.13*key));
      diffuseColor.rgb=panel*(1.-.36*seam-.18*hem);
      roughnessFactor=.49+.31*scale;
     }`:kind==='glass'?`
     if(seaward&&abs(fn.y)<.25&&fp.x> -7.65&&(endFace?fp.x>20.:fp.z>6.51)){
      vec2 glazingBand=vec2(10.85,12.48);
      vec3 layoutBay=vec3(8.2,30.55,21.);
      ${bayLayout}
      float panes=layoutBay.z;
      float bay=((hpos-layoutBay.x)/layoutBay.y+.5)*panes;
      float channel=(fp.y-glazingBand.x)/(glazingBand.y-glazingBand.x);
      float column=clamp(floor(bay),0.,panes-1.);
      float sector=step(10.8,fp.y)*(1.-step(12.51,fp.y));
      float inner=clamp(bay-column,.027,.973);
      float salt=fract(column*.71812+glazingBand.x*.119+(endFace?.17:.0));
      float shot=floor(salt*7.99);
      if(endFace&&sector>.5){
       // Light, dark and turquoise infills cluster in photo 144.
       shot=column<3.?column:column<4.?3.:column<5.?4.:column<6.?1.:column<7.?5.:column<8.?3.:
        column<9.?1.:column<10.?5.:column<12.?6.:7.;
      }
      vec2 ref=vec2((shot+inner)/8.,(.998-sector+clamp(channel,.037,.963))/6.);
      vec2 continuous=vec2(bay*.125,channel/6.);
      vec3 pane=textureGrad(measuredCoast,ref,dFdx(continuous),dFdy(continuous)).rgb;
      vec2 edge=min(vec2(inner,channel),1.-vec2(inner,channel));
      vec2 filterWidth=clamp(fwidth(vec2(bay,channel)),.003,.16);
      float rim=1.-smoothstep(.025,.048+filterWidth.x,edge.x);
      float bead=1.-smoothstep(.012,.047+filterWidth.y,edge.y);
      float head=smoothstep(.414,.475,channel)*sector;
      float sill=sector*(1.-smoothstep(.024,.052+filterWidth.y,abs(channel-.425)));
      float shade=1.-smoothstep(.01,.149,edge.x);
      float occluded=smoothstep(.68,.992,channel);
      vec3 glassTint=mix(vec3(.91,1.02,1.07),vec3(1.02,1.13,1.17),salt);
      if(sector>.5){
       // The lower run of 144 contains both translucent panels and
       // clear openings. Short shelf edges are set behind the glass
       // with parallax, and clipped at the jambs of their own bay.
       vec3 toEye=normalize(cameraPosition-portPos);
       float lateral=endFace?-toEye.z:toEye.x;
       vec2 innerPoint=vec2(inner,channel)-vec2(lateral,toEye.y)*.39/max(.46,abs(dot(toEye,normalize(portN))));
       float rackHeight=.116+.13*salt;
       float shelf=(1.-smoothstep(.009,.021+filterWidth.y,abs(innerPoint.y-rackHeight)))*step(.16,innerPoint.x);
       float folder=1.-smoothstep(.012,.028+filterWidth.y,abs(innerPoint.y-rackHeight-.041));
       folder*=smoothstep(.095,.12,innerPoint.x)*(1.-smoothstep(.41,.48,innerPoint.x));
       float clear=step(2.5,shot)*(1.-step(4.5,shot));
       pane=mix(pane,vec3(.48,.468,.389),clear*salt*(.24*shelf+.16*folder));
       float blue=step(5.5,shot)*(1.-step(6.5,shot))*(1.-head);
       pane*=mix(vec3(1.),vec3(.53,1.32,1.47),blue);
      }
      pane*=glassTint*(1.-.19*shade-.18*head-.43*occluded);
      pane=mix(pane,vec3(.055,.087,.099),head*.34);
      vec3 surround=mix(vec3(.28,.305,.31),vec3(.51,.536,.514),sector);
      float rails=max(max(rim,bead),sill);
      diffuseColor.rgb=mix(mix(diffuseColor.rgb,pane,.852),surround,rails*.84);
      roughnessFactor=mix(.17+.089*salt,.52,rails);
     }else if(seaward&&abs(fn.y)<.25){
      bool middle=(fp.y>10.6&&fp.y<12.7)||(fp.y>4.&&fp.y<5.7);
      float low=fp.y>14.?14.55:fp.y>10.6?10.85:fp.y>8.7?8.81:fp.y>7.3?7.46:fp.y>5.5?5.62:4.22;
      float height=middle?1.57:fp.y>14.?1.03:1.29;
      float bayCount=floor(span/1.45+.5),column=clamp(floor(u*bayCount),0.,bayCount-1.);
      float variant=mod(column+(fp.y>12.?1.:fp.y<8.7?3.:0.)+(endFace?0.:4.),8.);
      float localU=clamp(fract(u*bayCount),.026,.974);
      vec3 pane=sampledBand(middle?5.:4.,(variant+localU)/8.,clamp((fp.y-low)/height,0.,1.));
      diffuseColor.rgb=mix(diffuseColor.rgb,pane,.93);
      roughnessFactor=.17+.06*fract(column*.618+low);
     }`:`
     if(seaward&&abs(fn.y)<.40&&fp.y>5.69&&fp.y<17.1){
      float row=fp.y>15.65?0.:fp.y>12.46?1.:2.;
      float lo=fp.y>15.65?15.67:fp.y>12.46?12.48:fp.y>9.8&&fp.x< -9.?9.85:fp.y>8.7?8.83:fp.y>7.0?7.02:5.73;
      float hi=row<.5?17.03:row<1.5?14.49:lo>9.8?10.58:lo>8.7?10.79:lo>7.?8.74:7.4;
      float localY=clamp((fp.y-lo)/(hi-lo),0.,1.);
      vec3 relief=sampledBand(row,u,localY);
      if(fp.x>=-7.82&&((endFace&&fp.x>22.)||(!endFace&&fp.z>9.))){
       // Mineral bloom down the joints, chalk under the awning and
       // dark runoff immediately beneath the exposed aluminium strips.
       float phase=fract(u*(endFace?8.:12.));
       float nearJoint=1.-smoothstep(.002,.086,min(phase,1.-phase)+.034*(relief.g-.42));
       float streak=.39+.61*grain(vec2(hpos*5.43,fp.y*.37));
       float edge=1.-smoothstep(.0,.23,1.-localY+.11*relief.g);
       float stain=clamp(streak*nearJoint*(.29+.61*localY)+.34*edge,0.,1.);
       relief*=1.-.37*stain;
       float peel=smoothstep(.41,.63,relief.g+.15*(streak-.56));
       relief=mix(relief,vec3(.587,.57,.492),peel*.29);
      }
      float contact=1.;
      #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
       contact=clamp(dot(vColor.rgb,vec3(.27,.60,.13)),.29,1.);
      #endif
      diffuseColor.rgb=mix(diffuseColor.rgb,relief*(.72+.28*contact),.89);
      roughnessFactor=.77;
     }`}
   }
   #include <metalnessmap_fragment>`)
 }
}

/** A few noticeably pale drain stacks and the asymmetric old canopy brackets on the two exposed faces. */
export function facadeFittings(){
 const group=new T.Group(),pipes:T.BufferGeometry[]=[],metals:T.BufferGeometry[]=[],oxidized:T.BufferGeometry[]=[]
 const p=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
 function bar(a:T.Vector3,b:T.Vector3,r:number,parts:T.BufferGeometry[],sides=8){
  const dir=b.clone().sub(a);if(dir.lengthSq()<1e-6)return
  const shape=new T.CylinderGeometry(r,r,dir.length(),sides)
  shape.applyQuaternion(new T.Quaternion().setFromUnitVectors(p(0,1,0),dir.normalize())).translate(...a.clone().lerp(b,.5).toArray())
  parts.push(shape.toNonIndexed());shape.dispose()
 }
 function curve(points:T.Vector3[],r:number,parts:T.BufferGeometry[]){
  const g=new T.TubeGeometry(new T.CatmullRomCurve3(points),points.length*3,r,8,false)
  parts.push(g.toNonIndexed());g.dispose()
 }
 for(const [end,u,low] of [[true,6.0,12.46],[true,-6.1,15.23],[false,20.13,12.48]] as [boolean,number,number][]){
  const at=(d:number,y:number)=>end?p(25.30+d,y,u):p(u,y,10.27+d)
  const straight=at(.54,(17.02+low)/2)
  const pipe=new T.BoxGeometry(end?.19:.28,17.02-low,end?.28:.19).translate(...straight.toArray())
  pipes.push(pipe.toNonIndexed());pipe.dispose()
  curve([at(.54,16.93),at(.54,17.20),at(.47,17.35),at(.29,17.42),
   at(.03,17.42),at(-.26,17.31),at(-.33,17.01)],.107,pipes)
  // Return the leader into the header. A loose elbow used to end in
  // front of the middle window with an open gap visible from the side.
  curve([at(.54,low+.10),at(.54,low-.05),at(.46,low-.21),at(.29,low-.28),at(.04,low-.30),
   at(-.19,low-.25),at(-.32,low-.06),at(-.34,low+.12)],.105,pipes)
  for(let y=low+.64;y<17.;y+=1.58){
   const pos=at(.54,y),c=new T.BoxGeometry(end?.213:.30,.037,end?.30:.213).translate(...pos.toArray())
   metals.push(c.toNonIndexed());c.dispose()
   bar(at(.49,y),at(-.12,y),.024,metals)
  }
 }
 // 006/144. Cable lengths, clip positions and the protected expansion
 // joint are reconstructed in the same pre-hinge frame as the awnings.
 for(const end of [true,false]){
  const at=(u:number,r:number,y:number)=>end?p(r,y,u):p(u,y,r)
  const high=end?25.28:10.28,low=end?25.13:10.33
  const pane=end?23.494:9.389
  const ties=end?[-8.74,-6.92,-2.18,.89,4.24,8.27]:[19.33,21.76,24.22]
  for(const [i,u] of ties.entries()){
   const d=(i%2?1:-1)*(.024+.021*(i%3))
   curve([at(u,high-.38,16.945),at(u,high-.33,17.21),at(u,high+.018,17.19),
    at(u+d,high+.039,16.76),at(u-.065,high+.067,16.19),at(u,high+.027,15.83),
    at(u+.018,high-.071,15.768)],.0165,i%3===1?metals:oxidized)
   for(const y of [16.87,15.92])bar(at(u-.11,high+.037,y),at(u+.089,high+.037,y),.017,metals,5)
  }
  const drops=end?[-7.45,-3.63,-.55,3.15,6.83]:[.17,6.49,13.32,19.72]
  for(const [i,u] of drops.entries()){
   const offset=(i%2?-.13:.086)
   const mat=i%3===1?pipes:oxidized
   curve([at(u,pane+.018,11.54),at(u+.039,pane+.135,11.116),
    at(u+offset,low-.21,10.87),at(u+offset,low+.072,10.78),
    at(u+.044,low+.062,10.39),at(u-.078,low+.065,9.61),
    at(u,low+.05,9.16),at(u+.086,low+.18,8.83)],.017,mat)
   bar(at(u-.127,low+.032,9.614),at(u+.046,low+.032,9.614),.019,metals,6)
   if(i%2===0){
    const root=end?24.664:9.871
    curve([at(u,root+.06,8.68),at(u-.045,root+.119,7.79),at(u+.079,low+.044,7.32),
     at(u+.162,low+.18,7.08),at(u+.237,low+.065,7.11),at(u+.229,low-.019,7.23)],.014,oxidized)
   }
  }
  // A single protected vertical joint returns behind the sill rather
  // than painting one continuous streak across the glazing.
  const joint=end?.17-18.40/26:8.20+30.55/42
  const brace=new T.BoxGeometry(end?.21:.19,1.91,end?.19:.21)
   .translate(...at(joint,(high+low)*.5-.021,11.65).toArray())
  pipes.push(brace.toNonIndexed());brace.dispose()
  for(const y of [10.89,12.43])bar(at(joint,pane,y),at(joint,high+.046,y),.038,metals,6)
 }
 // Brackets terminate on the actual metal sill and on the folded lip of
 // each sunshade. Values are the unsurveyed GLB dimensions, not a guess
 // from the projected screen width. The hinge transformation is applied
 // to the stays together with the glazing and its corresponding panels.
 for(const [cx,cz,w,d,sill,lip,root,tipX,tipZ] of [
  [8.6,.30,32.10,19.10,7.416,8.363,8.863,25.83,11.03],
  [8.7,.15,32.60,19.50,14.507,15.223,15.728,25.98,10.98]
 ]){
  for(const end of [false,true]){
   const half=(end?d:w)/2,count=Math.round(2*half/1.46)
   const front=end?tipX:tipZ,wall=end?cx+w/2:cz+d/2
   const pt=(u:number,r:number,y:number)=>end?p(r,y,cz+u):p(cx+u,y,r)
   const reach=end?d/2+.41:w/2+.42
   // Thin hem along the lower edge, interrupted at the original pan joints.
   const panels=end?8:12
   for(let k=0;k<panels;k++){
    const a=-reach+2*reach*k/panels,b=-reach+2*reach*(k+1)/panels
    bar(pt(a+.02,front,lip-.038),pt(b-.02,front,lip-.038),.028,metals,4)
    if(k>0)bar(pt(a,front-.81,root+.092),pt(a,front,lip+.054),.015,oxidized,5)
   }
   for(let j=0;j<=count;j++){
    const u=half*(j*2/count-1)
    const toe=pt(u,wall+.026,sill+.026),nose=pt(u,front-.047,lip-.038)
    bar(toe,nose,.032,metals,4)
    bar(pt(u,wall+.026,root-.08),toe,.025,metals,4)
    bar(pt(u,wall+.026,root-.08),pt(u,front-.78,root+.003),.028,metals,4)
    if(j%2===0)bar(pt(u,front-.78,root+.003),nose,.027,metals,4)
    if(j%3!==1)bar(pt(u-.057,wall+.065,sill+.049),pt(u+.057,wall+.065,sill+.049),.032,oxidized,6)
    if((j+Number(end))%8===3)curve([
     pt(u+.06,front-.77,root+.045),pt(u+.11,front-.76,lip-.14),
     pt(u+.16,front-.80,sill-.11),pt(u+.07,front-.84,sill-.24),
     pt(u-.075,front-.84,sill-.16)],.014,oxidized)
   }
  }
 }
 for(const [parts,color,roughness,metalness] of [
  [pipes,0xd7d6c6,.62,.08],[metals,0x98998c,.52,.54],[oxidized,0x645e4e,.82,.20]
 ] as [T.BufferGeometry[],number,number,number][]){
  const mesh=new T.Mesh(mergeGeometries(parts)!,new T.MeshStandardMaterial({color,roughness,metalness}))
  mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);parts.forEach(g=>g.dispose())
 }
 return group
}

/** Physical sign on the blind core, traced in local study photo 031. */
export function emblem(width:number){
 const shape=new T.Shape(outline.map(([x,y])=>new T.Vector2(x*width,-y*width)))
 const g=new T.ExtrudeGeometry(shape,{depth:.058,bevelEnabled:true,bevelSize:.013,bevelThickness:.014,bevelSegments:1})
 const m=new T.MeshStandardMaterial({color:0x246e9c,metalness:.18,roughness:.57})
 const mesh=new T.Mesh(g,m);mesh.name='Blue relief on the blind stair core';mesh.castShadow=mesh.receiveShadow=true
 return mesh
}
