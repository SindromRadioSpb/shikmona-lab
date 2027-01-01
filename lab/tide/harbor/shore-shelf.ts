import * as T from 'three'
import {weatherRock} from './shoreStones'
import {encrustation} from './littoral'
import {poolLedges,sillDepth,sillGLSL} from './marineSeaPool'
import {rockPoolRim,etchedRim} from './rockPoolRim'
import {outerLedges} from './marineSeaOuter'
import {tileFaces} from './beachMesh'
import {groundHeight} from './landscape'
import {apronRelief,registerLedge} from './shore-apron'
import cappingUrl from './rock_face_03-diff.jpg'
import {impactSpray} from './shore-spray'
import {boulderRegion, selectedCoastMaps} from './shore-selection'
import reliefUrl from './shore-relief.png'
import poolShapeUrl from './shore-pool-shape.png'
import poolUrl from './shore-pool.jpg'
import kurkarUrl from './shore-kurkar.jpg'
import foamUrl from './marineSea-foam.webp'
import observationUrl from './shore-observation.png'
import outcropUrl from './shore-outcrop.png'
import grassUrl from './foliage.png'

export const tidalRegion = {x:-80,z:-150,width:300,depth:300}
export const poolRegion = {x:67,z:-129,width:24,depth:24}
// Approximate envelope of the roof edge projected into the 2021 survey.
// It contaminates both the photographic whitewater and the inferred reef.
function wingOcclusion(x:number,z:number){
 if(x<=-22||x>=34||z<2||z>41)return 0
 const margin=z-(21.2+.42*x-.0041*x*x)
 return (1-T.MathUtils.smoothstep(Math.abs(margin),3.4,8))*T.MathUtils.smoothstep(x,-22,-15)
  *(1-T.MathUtils.smoothstep(x,24,34))
}
// Camera match to Or Bialik's 4:3 frame, with a 496:1140 crop of the 1200px image.
export const projectPool=`
 vec2 poolPhotoUV(vec3 point){
   vec3 d=point-vec3(81.,2.,-119.);
   vec2 f=normalize(vec2(-.49,.872));
   float ahead=dot(d.xz,f),side=dot(d.xz,vec2(-f.y,f.x));
   float along=max(.05,ahead*.9921-d.y*.1254);
   vec2 pixel=vec2(480.,360.)+720.*vec2(side,-(ahead*.1254+d.y*.9921))/along;
   return vec2(pixel.x/960.,(pixel.y-297.6)/386.4);
 }
`

export async function shelfMaps(){
 const loader=new T.TextureLoader()
 const [[relief,poolShape,pool,kurkar,foam,observation,outcrop,capping],selected]=await Promise.all([
  Promise.all([reliefUrl,poolShapeUrl,poolUrl,kurkarUrl,foamUrl,observationUrl,outcropUrl,cappingUrl].map(url=>loader.loadAsync(url))),
  selectedCoastMaps(loader)
 ])
 for(const tex of [relief,poolShape,pool,observation,outcrop])tex.flipY=false
 for(const tex of [pool,kurkar,capping]){tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8}
 for(const tex of [kurkar,foam,capping]){tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=8}
 return {apron:apronRelief(),capping,relief,poolShape,pool,kurkar,foam,observation,outcrop,shoreTime:{value:0},shoreDay:{value:0},...selected}
}
type ShelfMaps=Awaited<ReturnType<typeof shelfMaps>>

// The water and terrain use the same metre-to-texel registration. This keeps the
// optical depth and foam edge fixed to the actual ledge when either camera moves.
export const shelfCoordinates=`
 ${sillGLSL}
 float wingOcclusion(vec2 p){
  float margin=p.y-(21.2+.42*p.x-.0041*p.x*p.x);
  return (1.-smoothstep(3.4,8.,abs(margin)))*smoothstep(-22.,-15.,p.x)
   *(1.-smoothstep(24.,34.,p.x));
 }
 vec2 reliefUV(vec2 p){return (p-vec2(-80.,-150.))/300.;}
 vec2 poolUV(vec2 p){return (p-vec2(67.,-129.))/24.;}
 float validUV(vec2 uv){vec2 m=min(uv,1.-uv);return step(0.,min(m.x,m.y));}
 float tidalConfidence(vec2 uv){
  vec2 m=min(uv,1.-uv);
  return smoothstep(.002,.043,min(m.x,m.y));
 }
 vec3 readShelf(vec2 p){
  vec2 uv=reliefUV(p),local=poolUV(p);
  vec3 world=texture2D(reefMask,uv).rgb*tidalConfidence(uv);
  vec3 basin=texture2D(poolShape,local).rgb;
  float blend=basin.b*validUV(local);
  vec3 shelf=mix(world,vec3(basin.r,1.,max(.94,basin.g)),blend);
  if(blend>.01)shelf.r-=sillDepth(p)/2.4;
  vec2 activeBank=(p-vec2(25.,-79.))/vec2(30.,29.);
  vec3 boulder=texture2D(selectedBank,activeBank).rgb;
  float coverage=boulder.g*validUV(activeBank);
  shelf.r=max(shelf.r,boulder.r*coverage);
  shelf.g=max(shelf.g,coverage);
  float channel=1.-smoothstep(.35,1.22,length((p-vec2(39.4,-65.4))/vec2(4.6,5.4)));
  shelf.b=max(shelf.b,max(channel*.88,coverage*(.26+.38*smoothstep(.54,.69,boulder.r))));
  return shelf;
 }`

function sampler(texture:T.Texture,rect:typeof tidalRegion){
 const image=texture.source.data as HTMLImageElement|HTMLCanvasElement
 const canvas=image instanceof HTMLCanvasElement?image:document.createElement('canvas')
 if(image instanceof HTMLImageElement){canvas.width=image.naturalWidth;canvas.height=image.naturalHeight}
 const ctx=canvas.getContext('2d',{willReadFrequently:true})!
 if(image!==canvas)ctx.drawImage(image,0,0)
 const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data
 const w=canvas.width,h=canvas.height
 return (x:number,z:number,channel:number)=>{
  const u=(x-rect.x)/rect.width*(w-1),v=(z-rect.z)/rect.depth*(h-1)
  if(u<0||v<0||u>w-1||v>h-1)return 0
  const i=Math.floor(u),j=Math.floor(v),du=u-i,dv=v-j
  const k=(i+j*w)*4+channel,dx=i<w-1?4:0,dz=j<h-1?w*4:0
  return ((pixels[k]*(1-du)+pixels[k+dx]*du)*(1-dv)+(pixels[k+dz]*(1-du)+pixels[k+dx+dz]*du)*dv)/255
 }
}
export function tidalShelf(maps:ShelfMaps,normal:T.Texture){
 const regional=sampler(maps.relief,tidalRegion),local=sampler(maps.poolShape,poolRegion)
 const mid=sampler(maps.outcrop,{x:51,z:-114,width:37,depth:27})
 const rawHeight=(x:number,z:number)=>{
  const blend=local(x,z,2)
  const broad=regional(x,z,0)*2.4-1.6
  const detail=T.MathUtils.lerp(broad,mid(x,z,0)*.69-.36,mid(x,z,2))
  return T.MathUtils.lerp(detail,local(x,z,0)*2.4-1.6,blend)-sillDepth(x,z)
 }
 const getHeight=(x:number,z:number)=>T.MathUtils.lerp(rawHeight(x,z),-1.528,wingOcclusion(x,z))
 const chosen=sampler(maps.rockBank,boulderRegion)
 const mat=new T.MeshStandardMaterial({map:maps.kurkar,normalMap:normal,roughness:.76,metalness:.025,side:T.DoubleSide})
 mat.normalScale.set(.46,.46)
 Object.assign(mat.userData,maps)
 mat.onBeforeCompile=s=>{
  s.uniforms.grains={value:maps.beachGrains};s.uniforms.poolShape={value:maps.poolShape};s.uniforms.poolColor={value:maps.pool};s.uniforms.outcrop={value:maps.outcrop}
  s.uniforms.face022={value:maps.face022};s.uniforms.selectedRock={value:maps.rockSurface};s.uniforms.selectedPores={value:maps.rockNormal};s.uniforms.selectedBank={value:maps.rockBank};s.uniforms.shoreTime=maps.shoreTime
  s.vertexShader='varying vec3 ledge;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nledge=position;')
  s.fragmentShader='varying vec3 ledge;uniform sampler2D grains,poolShape,poolColor,outcrop,selectedRock,selectedPores,selectedBank,face022;uniform float shoreTime;\n'+projectPool+s.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   vec2 p=ledge.xz;
   vec2 uv=(p-vec2(67.,-129.))/24.;
   float blend=texture2D(poolShape,uv).g*step(0.,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
   vec2 shot=poolPhotoUV(ledge);
   blend*=smoothstep(.0,.03,min(min(shot.x,shot.y),min(1.-shot.x,1.-shot.y)));
   vec3 photograph=texture2D(poolColor,shot).rgb;
   vec3 sample2=texture2D(map,p*.39+vec2(.26,.17)).rgb;
   vec3 rock=mix(diffuseColor.rgb,sample2,.34);
   float broad=sin(p.x*.57+sin(p.y*.65))*cos(p.y*.39+p.x*.18);
   float pores=clamp(dot(rock,vec3(.32,.54,.14))*3.,0.,1.);
   float wet=1.-smoothstep(-.09,.28,ledge.y+.045*broad);
   float seam=smoothstep(.63,.94,cos(p.x*2.7+p.y*.77+sample2.r*4.2));
   float alveoli=clamp((sample2.g-rock.r)*4.7+.41,0.,1.);
   rock*=.82+.13*broad+.11*pores-.12*seam;
   rock*=mix(vec3(.28,.33,.27),vec3(.63,.58,.49),1.-wet);
   rock=mix(rock,rock*vec3(.43,.50,.42),wet*alveoli*.54);
   vec3 surfaceN=normalize(cross(dFdx(ledge),dFdy(ledge)));
   float tidePool=1.-smoothstep(3.43,4.48,distance(p,vec2(78.55,-113.71)));
   vec3 rounded=normalize(vNormal*mat3(viewMatrix));
   surfaceN=normalize(mix(surfaceN,rounded*sign(dot(rounded,surfaceN)),.84*tidePool));
   // The source photograph resolves faces looking toward its own lens.
   // On the back of the ledge use rock grain instead of stretching it.
   vec3 rayToPhoto=normalize(vec3(81.,2.,-119.)-ledge);
   float fromLens=smoothstep(.64,.97,dot(normalize(cameraPosition-ledge),rayToPhoto));
   float transfer=smoothstep(.08,.55,abs(dot(surfaceN,rayToPhoto)))*(.14+.86*fromLens);
   blend*=mix(1.,transfer,tidePool);
   float cut=1.-smoothstep(.18,.78,abs(surfaceN.y));
   rock*=1.-cut*.31;photograph*=1.-cut*.25;
   diffuseColor.rgb=mix(rock,photograph*mix(vec3(.32,.39,.32),vec3(.62,.57,.51),1.-wet),blend*.95);
   vec2 middle=(p-vec2(51.,-114.))/vec2(37.,27.);
   float visibleRock=texture2D(outcrop,middle).g*step(0.,min(min(middle.x,middle.y),min(1.-middle.x,1.-middle.y)));
   visibleRock*=mix(1.,transfer*smoothstep(.0,.015,middle.y),tidePool);
   vec3 delta=vec3(ledge.x,.094,ledge.z)-vec3(81.,2.,-119.);
   float axis=max(.05,dot(delta,vec3(-.56220184,.04164458,.82595086)));
   vec2 px=vec2(928.83,396.03)+1179.88*vec2(dot(delta,vec3(-.826668,0.,-.56268998)),-dot(delta,vec3(.02343299,.99913249,-.03442624)))/axis;
   vec3 algae=texture2D(poolColor,vec2(px.x/1600.,(px.y-496.)/644.)).rgb;
   diffuseColor.rgb=mix(diffuseColor.rgb,algae*mix(vec3(.40,.50,.41),vec3(.64,.69,.55),1.-wet),visibleRock*.98);
   vec2 bankUv=(p-vec2(25.,-79.))/vec2(30.,29.);
   float nearStone=texture2D(selectedBank,bankUv).g*
    step(0.,min(min(bankUv.x,bankUv.y),min(1.-bankUv.x,1.-bankUv.y)));
   // The hand-traced channel shoulders now extend above the old 8-bit
   // elevation ceiling. Use their own rock material up to the rim.
   float channelFace=step(35.,p.x)*step(p.x,42.)*step(-68.6,p.y)*step(p.y,-64.7);
   nearStone=max(nearStone,channelFace);
   vec3 weights=pow(abs(surfaceN)+.001,vec3(4.));
   weights/=dot(weights,vec3(1.));
   vec3 fleck=texture2D(selectedRock,ledge.zy*1.12).rgb*weights.x+
    texture2D(selectedRock,ledge.xz*1.12).rgb*weights.y+
    texture2D(selectedRock,ledge.xy*1.12).rgb*weights.z;
   float mineral=texture2D(selectedRock,p*.19+ledge.y*.21).g;
   float lastWash=.088+.12*mineral+.042*sin(p.y*3.1+p.x*.62+sin(p.x*.78));
   float saturated=1.-smoothstep(lastWash-.028,lastWash+.045,ledge.y);
   float dampHalo=1.-smoothstep(lastWash+.03,lastWash+.16,ledge.y);
   float film=1.-smoothstep(.005,.055,abs(ledge.y-lastWash-.024*sin(shoreTime*1.08+p.y*.93)));
   // The shell and pore scales follow the ledge through every heading.
   vec2 seamUV=vec2(ledge.x+.57*ledge.z,ledge.y+.26*ledge.x-.28*ledge.z);
   vec3 granules=texture2D(grains,seamUV*2.85+.036*fleck.rg).rgb;
   float bedding=seamUV.y+.09*mineral+.027*fleck.g;
   float fracture=abs(fract(bedding*3.6+.43*mineral)-.5);
   float split=(1.-smoothstep(.015,.088,fracture))*(1.-smoothstep(.005,.07,fwidth(bedding)));
   float cavity=1.-smoothstep(.06,.23,fleck.g+.17*granules.r);
   float patina=clamp(.70+.83*granules.r-.23*split-.28*cavity,.39,1.30);
   vec3 nativeRock=fleck*vec3(.42,.36,.26)*(.72+.72*mineral);
   nativeRock*=mix(vec3(1.),vec3(.73,.75,.66),dampHalo);
   nativeRock*=mix(vec3(1.),vec3(.27,.33,.26),saturated);
   nativeRock*=1.-.22*cut;
   // Reproject only the photographed surfaces. Depth/normal checks hand the
   // unseen flanks back to their independent, continuous volumetric material.
   vec3 toPoint=ledge-vec3(41.,1.10,-69.);
   vec2 heading=normalize(vec2(-41.,69.)),across=vec2(-heading.y,heading.x);
   float hor=dot(toPoint.xz,heading),farAxis=hor*.984562-toPoint.y*.175033;
   vec2 imagePixel=vec2(236.,270.)+450.*vec2(dot(toPoint.xz,across),-(hor*.175033+toPoint.y*.984562))/max(.04,farAxis);
   vec2 imageUV=vec2(imagePixel.x/472.,(imagePixel.y-145.)/327.);
   vec4 observedFace=texture2D(face022,imageUV);
   float within=smoothstep(0.,.15,min(min(imageUV.x,imageUV.y),min(1.-imageUV.x,1.-imageUV.y)));
   float viewFace=smoothstep(-.12,.27,dot(surfaceN,normalize(-toPoint)));
   float coverage=observedFace.a*within*viewFace*(1.-smoothstep(4.6,6.8,hor))*nearStone;
   vec3 sampleRock=observedFace.rgb*vec3(.47,.47,.43)*mix(.25,.91,1.-saturated*.77);
   nativeRock=mix(nativeRock,sampleRock,coverage*.73)*patina;
   // Fluted weathering in the intertidal sandstone. Avoid stretching
   // the photographs across vertical faces or interpolating their sky.
   vec2 etched=vec2(dot(ledge,vec3(.74,.18,-.61)),ledge.y+.09*p.x+.18*p.y);
   vec3 micro=ledge*4.12+fleck.g*.009;
   vec3 grit=texture2D(selectedRock,micro.yz).rgb*weights.x+
      texture2D(selectedRock,micro.xz).rgb*weights.y+
      texture2D(selectedRock,micro.xy).rgb*weights.z;
   vec3 specks=texture2D(grains,etched*7.4).rgb;
   float hollow=1.-smoothstep(.104,.262,grit.g+.086*specks.r);
   float shellFleck=smoothstep(.40,.72,specks.g+.16*grit.r);
   float notch=1.-smoothstep(.025,.086,abs(ledge.y-.124+.09*grit.r));
   float groove=abs(fract(etched.y*2.1+.44*mineral+.18*grit.r+.078*sin(7.9*etched.x))-.5);
   float breaks=(1.-smoothstep(.007,.065,groove))*(1.-smoothstep(.011,.096,fwidth(etched.y)));
   float porosity=clamp(.58+1.74*grit.g+.34*shellFleck-.69*hollow-.27*breaks-.26*notch,.17,1.62);
   nativeRock*=mix(vec3(1.),vec3(.95,.93,.89)*porosity,channelFace);
   nativeRock=mix(nativeRock,nativeRock*vec3(.41,.57,.34),dampHalo*hollow);
   diffuseColor.rgb=mix(diffuseColor.rgb,nativeRock,nearStone);
   float reefGrain=clamp(dot(fleck,vec3(.30,.54,.16))*2.2+.49,.60,1.32);
   // Cross-cut faces otherwise inherit a stretched photographic top projection.
   diffuseColor.rgb=mix(diffuseColor.rgb,nativeRock,cut*(1.-nearStone)*.74);
   diffuseColor.rgb*=mix(1.,reefGrain*patina,(1.-nearStone)*(.28+.12*wet));
   roughnessFactor=mix(mix(mix(.86,.35,wet),.67,visibleRock),
    mix(.93,.54,saturated)-film*.08-.115*grit.g,nearStone);
  `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   vec2 gritTilt=texture2D(selectedPores,seamUV*2.85).rg*2.-1.;
   mat3 poreFrame=getTangentFrame(-vViewPosition,normal,seamUV);
   normal=normalize(poreFrame*vec3(gritTilt*(.19+.40*nearStone),1.));
   vec2 gx=texture2D(selectedPores,micro.yz).rg*2.-1.;
   vec2 gy=texture2D(selectedPores,micro.xz).rg*2.-1.;
   vec2 gz=texture2D(selectedPores,micro.xy).rg*2.-1.;
   vec3 rough=vec3(.0,gx)*weights.x+vec3(gy.x,0.,gy.y)*weights.y+vec3(gz,.0)*weights.z;
   vec3 gritNormal=mat3(viewMatrix)*rough*(.57+.91*channelFace);
   // Salt honeycombing and a dark intertidal band on the pool rim.
   // Keep the large changes to colour from the registered photograph.
   vec2 poolRange=(p-vec2(78.7,-113.45))/vec2(5.4,5.);
   float rim=1.-smoothstep(.64,1.04,length(poolRange));
   float waterMark=.062+.039*mineral+.018*sin(shoreTime*1.47+dot(p,vec2(.78,.41)));
   float dampRim=1.-smoothstep(waterMark-.038,waterMark+.079,ledge.y+.078*(grit.g-.26));
   float bite=1.-smoothstep(.071,.22,grit.r+.015*fleck.g);
   vec3 toast=mix(vec3(1.13,1.04,.89),vec3(.34,.46,.36),dampRim);
   float pitted=clamp(.72+1.78*grit.g+.31*granules.r-.4*bite-.16*breaks,.33,1.61);
   vec3 crossCut=mix(fleck*.49,grit*.31,.57)*vec3(.58,.64,.48);
   diffuseColor.rgb=mix(diffuseColor.rgb,crossCut,cut*max(visibleRock*.92,rim*.76));
   diffuseColor.rgb*=1.-visibleRock*(.15+.37*dampRim);
   diffuseColor.rgb*=mix(vec3(1.),toast*pitted,rim);
   roughnessFactor=mix(roughnessFactor,.82-.42*dampRim+.08*bite,rim);
   ${etchedRim}
   // Daylight limestone is paler and greyer than the evening photographs suggest.
   diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11))),diffuseColor.rgb,.66)*1.06;
   gritNormal+=mat3(viewMatrix)*rough*rim*1.46;
   normal=normalize(normal+gritNormal-normal*dot(gritNormal,normal));`)
 }
 const root=new T.Group()
 function patch(x0:number,z0:number,x1:number,z1:number,step:number,selected=false){
  const nx=Math.ceil((x1-x0)/step),nz=Math.ceil((z1-z0)/step),count=(nx+1)*(nz+1)
  const heights=new Float32Array(count),indices=new Int32Array(count).fill(-1)
  const dx=(x1-x0)/nx,dz=(z1-z0)/nz,row=nx+1
  const pos:number[]=[],uv:number[]=[],tri:number[]=[]
  // Omit vertices under opaque water unless a neighbouring triangle rises into view.
  // The near bank can therefore carry centimetre-scale detail without transferring an empty grid.
  const pool=x0===poolRegion.x&&z0===poolRegion.z
  const refine=pool&&!matchMedia('(pointer: coarse)').matches&&innerWidth>=650
  const extra=new Map<number,number>()
  const append=(x:number,z:number,y:number)=>{
   const index=pos.length/3
   // The height map saturates at +0.8 m. Round off the clipped crowns and
   // weather the exposed edges in 3D. Keep the surveyed water contact fixed.
   let rise=0,drift=0
   if(step<.10&&y>.012){
    const dry=Math.min(1,(y-.012)*9)
    const u=x+.58*z,v=z-.41*x
    const bed=Math.sin(u*12+v*3)+.55*Math.sin(v*23-u*9)+.34*Math.sin(43*u-32*v)
    const cut=Math.max(0,Math.cos(15*v+2*Math.sin(u*5)+y*6)-.75)
    const crown=Math.max(0,y-.66)
    rise=dry*((selected?.018:.011)*bed-.14*cut)
    if(selected&&crown>0){
     // A clipped plateau on the selected bank slopes away towards exposed edges.
     const rim=Math.min(chosen(x-.17,z,0),chosen(x+.17,z,0),chosen(x,z-.17,0),chosen(x,z+.17,0))
     rise+=crown*(.67+.35*Math.sin(u*2+v*2)-1.02*(1-T.MathUtils.smoothstep(rim,.40,.96)))
    }
    drift=dry*(.017*Math.sin(22*y+5*u)+.012*Math.sin(v*27+y*17))
    if(pool){
     drift*=.42
     const seam=Math.sin(x*6.8-z*1.46+.43*Math.sin(z*6.92+x*.84))
     const pits=Math.max(0,Math.sin(x*45.22+z*21.7)*Math.cos(x*11.37-z*38.8))
     rise-=dry*(.045*Math.max(0,1-Math.abs(seam)*4.7)+.025*pits)
    }
   }
   pos.push(x+drift,y+rise,z-drift*.67);uv.push((x+.24*y)*1.28,(z+.41*y)*1.28)
   return index
  }
  const vertex=(k:number)=>{
   if(indices[k]<0)indices[k]=append(x0+(k%row)*dx,z0+Math.floor(k/row)*dz,heights[k])
   return indices[k]
  }
  const level=(x:number,z:number)=>Math.abs(x-78.57)<4.03&&Math.abs(z+113.63)<4.13?2:1
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
   const k=j*row+i,x=x0+i*dx,z=z0+j*dz
   const channel=selected&&x>35&&x<42&&z> -68.6&&z< -64.7
   heights[k]=channel?-1.4:selected?chosen(x,z,0)*2.4-1.6:getHeight(x,z)
   if(i===0||j===0)continue
   const a=k-row-1,b=k-row,c=k-1
   if(Math.max(heights[k],heights[a],heights[b],heights[c])<-.53)continue
   if(refine&&Math.abs(x-78.57)<4.22&&Math.abs(z+113.63)<4.32){
    // Stitch the 37.5 mm lip into the original 75 mm reef without a
    // crack at the transition or an extra draw for the close camera.
    tileFaces(tri,level(x,z),[level(x-dx,z),level(x,z+dz),level(x+dx,z),level(x,z-dz)],(u,v)=>{
     if(Number.isInteger(u)&&Number.isInteger(v))return vertex(a+u+v*row)
     const key=((j+v)*row*2+i+u)*2
     const known=extra.get(key)
     if(known!==undefined)return known
     const xx=x+(u-1)*dx,zz=z+(v-1)*dz
     const index=append(xx,zz,getHeight(xx,zz))
     extra.set(key,index)
     return index
    })
    continue
   }
   const ia=vertex(a),ib=vertex(b),ic=vertex(c),id=vertex(k)
   tri.push(ia,ic,ib,ib,ic,id)
  }
  if(!tri.length)return
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(tri);g.computeVertexNormals()
  const mesh=new T.Mesh(g,mat);mesh.receiveShadow=true;root.add(mesh)
  if(pool)root.add(rockPoolRim(g,!refine))
 }
 // Use the original UV metres on the new closed shoulders as well.
 const channel=maps.specimens.channel
 const bankPos=channel.getAttribute('position'),bankUv=new Float32Array(bankPos.count*2)
 for(let i=0;i<bankPos.count;i++){
  bankUv[i*2]=(bankPos.getX(i)+.24*bankPos.getY(i))*1.28
  bankUv[i*2+1]=(bankPos.getZ(i)+.41*bankPos.getY(i))*1.28
 }
 channel.setAttribute('uv',new T.BufferAttribute(bankUv,2))
 const shoulders=new T.Mesh(channel,mat)
 shoulders.name='Channel shoulders 022'
 shoulders.receiveShadow=shoulders.castShadow=true
 root.add(shoulders,encrustation(channel))
 patch(boulderRegion.x,boulderRegion.z,boulderRegion.x+boulderRegion.width,boulderRegion.z+boulderRegion.depth,.049,true)
 patch(-32,-128,24,130,.28)
 patch(34,-148,110,-129,.27)
 patch(34,-129,67,-114,.27);patch(34,-114,51,-105,.27);patch(51,-114,67,-105,.075);patch(91,-129,110,-105,.27)
 patch(67,-129,91,-105,.075)
 root.add(poolLedges(maps,getHeight),outerLedges(maps))
 patch(34,-105,51,-87,.27);patch(51,-105,88,-87,.075);patch(88,-105,110,-87,.27)
 patch(34,-87,110,-59,.27)
 // Storm-deposited stones collect in fissures and on the lip of the drying bench.
 // Sampling the same relief keeps the dark foot of each pebble on the actual ground.
 let seed=1531
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
 const stones:T.Matrix4[]=[],tones:T.Color[]=[]
 for(let i=0;i<7100;i++){
  const south=rand()<.27,z=south?-139+rand()*66:-126+rand()*249
  const edge=south?76-(z+117)*.47+3*Math.sin((z+117)*.09):-6.4+.022*z+4.9*Math.sin((111-z)*.105+.38)+2.5*Math.sin((111-z)*.34+.15)
  const x=edge+(rand()-.49)*20,y=rawHeight(x,z)
  if(y<-.22||y>.33||(!south&&Math.abs(z)<19)||local(x,z,2)>.05)continue
  const length=.035+.26*rand()**3,width=length*(.42+.48*rand()),height=length*(.23+.32*rand())
  const orientation=new T.Quaternion().setFromEuler(new T.Euler((rand()-.5)*.23,rand()*Math.PI,(rand()-.5)*.31))
  const pale=rand()**1.5
  // Consume the same random draws before removing spurious chips. This
  // keeps the unrelated stone ridge and its collision field registered.
  if(wingOcclusion(x,z)>.01)continue
  stones.push(new T.Matrix4().compose(new T.Vector3(x,y+height*.26,z),orientation,new T.Vector3(length,height,width)))
  tones.push(new T.Color().setRGB(.079+.27*pale,.074+.21*pale,.057+.13*pale).multiplyScalar(y<.08?.68:1.))
 }
 // Low, broken ledge by the seaward piles (144 and 152). No walk surface.
 // Keep its long axis parallel to the return wall, with two tidal channels.
 const ledge:T.Matrix4[]=[],shades:T.Color[]=[]
 for(let i=0;i<327;i++){
  const z=-19+rand()*32
  if(Math.abs(z+4.7)<1.2||Math.abs(z-4)<.82)continue
  const offset=rand()**1.8*3.8
  // The 149/152 panoramas show a clear channel before the offshore ridge.
  // A few chips break the waterline at the ends of the passage.
  const rubble=i%6===0&&Math.abs(z+3.)>7.
  const x=(rubble?11.9:19.5)-.145*z+.64*Math.sin(z*.74)+offset
  const r=.07+.69*rand()**2
  const q=new T.Quaternion().setFromEuler(new T.Euler(rand()*.24-.12,rand()*2.1,rand()*.26-.13))
  ledge.push(new T.Matrix4().compose(new T.Vector3(x,-.078-.032*offset,z),q,new T.Vector3(r,.074+r*(.20+.18*rand()),r*(.48+.43*rand()))))
  shades.push(new T.Color(0xe6e3d8).multiplyScalar(.68+rand()*.40))
 }
 // Use the porous rock scan instead of beach grains for the larger stones.
 // The lip is salt-bleached but its submerged foot stays dark.
 const fragment=maps.specimens.flake
 const points=fragment.getAttribute('position')
 // Register the same geometry for foam runoff and shade.
 const at=new T.Vector3()
 for(const matrix of ledge)for(let i=0;i<points.count;i++){
  at.fromBufferAttribute(points,i).applyMatrix4(matrix)
  registerLedge(maps.apron,at.x,at.y,at.z)
 }
 maps.apron.needsUpdate=true
 const wet=new T.MeshStandardMaterial({map:maps.capping,normalMap:normal,roughness:.62,vertexColors:true})
 wet.normalScale.setScalar(1.36)
 wet.onBeforeCompile=s=>{
  s.uniforms.ledgeTime=maps.shoreTime
  s.uniforms.karSurf={value:maps.rockSurface}
  s.vertexShader='varying vec3 rockP;\n'+s.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
   rockP=(instanceMatrix*vec4(position,1.)).xyz;
   vMapUv=rockP.xz*1.16+rockP.y*vec2(.42,.67);vNormalMapUv=vMapUv;`)
  s.fragmentShader='varying vec3 rockP;uniform float ledgeTime;uniform sampler2D karSurf;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   float surge=sin(rockP.x*.58+rockP.z*.13+ledgeTime*1.15+.46*sin(rockP.z*.18+rockP.x*.05));
   float wetFilm=1.-smoothstep(.025,.18,rockP.y-.03*surge+.09*diffuseColor.g);
   vec2 seam=vec2(rockP.x-.6*rockP.z,rockP.y*1.54+.48*rockP.z);
   float pores=texture2D(karSurf,seam*1.31).g;
   float wetFace=clamp(wetFilm+.43*(.27-pores),0.,1.);
   diffuseColor.rgb*=mix(vec3(.89,.95,.89),vec3(.23,.37,.26),wetFace)*clamp(.36+2.31*pores,.25,1.43);
   roughnessFactor=mix(.96,.61,wetFace)-.095*pores;`)
  weatherRock(s,'rockP',.55)
 }
 const outcrops=new T.InstancedMesh(fragment,wet,ledge.length)
 ledge.forEach((m,i)=>{outcrops.setMatrixAt(i,m);outcrops.setColorAt(i,shades[i])})
 outcrops.receiveShadow=outcrops.castShadow=true;root.add(outcrops)
 // In 022 the low tongues behind the channel are split into dark
 // slabs. The mapped bank remains the shared bed for water and stones.
 const shoulder:T.Matrix4[]=[],ochre:T.Color[]=[]
 for(let i=0;i<216;i++){
  const x=35.34+rand()*7.57,z=-61.34+rand()*2.42
  const bed=chosen(x,z,0)*2.4-1.6
  if(bed<-.04)continue
  const r=.09+.48*rand()**1.73
  const h=.04+.63*r
  const spin=new T.Quaternion().setFromEuler(new T.Euler(rand()*.37-.26,.18+rand()*.42,rand()*.65-.27,'YXZ'))
  shoulder.push(new T.Matrix4().compose(new T.Vector3(x,bed-.38*h,z),spin,new T.Vector3(r*1.21,h,r*(.51+.42*rand()))))
  ochre.push(new T.Color(0x6d7662).lerp(new T.Color(0xc7c1ab),rand()).multiplyScalar(.49+.4*rand()))
 }
 const ribs=new T.InstancedMesh(maps.specimens.notch,wet,shoulder.length)
 shoulder.forEach((m,i)=>{ribs.setMatrixAt(i,m);ribs.setColorAt(i,ochre[i])})
 ribs.name='Tidal ridge 022'
 ribs.receiveShadow=ribs.castShadow=true;root.add(ribs)
 const chip=new T.IcosahedronGeometry(1,1),p=chip.getAttribute('position')
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),scale=.96+.12*Math.sin(x*13+z*2+y*4)
  p.setXYZ(i,x*scale,Math.max(-.79,y*scale),z*scale)
 }
 chip.computeVertexNormals()
 const stoneMat=new T.MeshStandardMaterial({roughness:.85,map:maps.beachGrains})
 stoneMat.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   diffuseColor.rgb*=2.1;`)
 }
 const pebbles=new T.InstancedMesh(chip,stoneMat,stones.length)
 stones.forEach((m,i)=>{pebbles.setMatrixAt(i,m);pebbles.setColorAt(i,tones[i])})
 pebbles.receiveShadow=true;root.add(pebbles)
 root.add(impactSpray((x,z)=>{
  const bank=chosen(x,z,1)
  const base=getHeight(x,z)
  return bank>.01?Math.max(base,chosen(x,z,0)*2.4-1.6):base
 },maps.shoreTime,maps.shoreDay))
 return root
}

/** Use the positions from the Blender grass islands; replace each paper triangle with a low shrub. */
export async function beachScrub(source:T.BufferGeometry){
 const atlas=await new T.TextureLoader().loadAsync(grassUrl)
 atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=4
 const plant=new T.PlaneGeometry(1,1,2,1);plant.translate(0,.5,0)
 // Two folded wings per root maintain their orientation as the eye walks
 // around each stand. The old camera-facing plane rotated with the viewer.
 const points=plant.getAttribute('position')
 for(let j=0;j<points.count;j++)points.setZ(j,.41*Math.abs(points.getX(j))-.09*points.getY(j))
 const material=new T.MeshBasicMaterial({map:atlas,alphaTest:.35,side:T.DoubleSide,color:0xc3c3a8})
 const pos=source.getAttribute('position'),sites=new Map<string,T.Vector3>()
 const angle=T.MathUtils.degToRad(38),cs=Math.cos(angle),sn=Math.sin(angle)
 for(let i=0;i<pos.count;i+=21){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
  if(y<.64||y>2.48||Math.abs(z)>150)continue
  if(x< -22&&x> -85&&z> -17&&z<14)continue // service road and car park
  // Old Blender grass included the former berm, now beneath the surf.
  // Register each root against the same dry ground as the walking mesh.
  const floor=groundHeight(x*cs-z*sn+9,x*sn+z*cs+6)
  if(floor<.73||Math.abs(y-floor)>.72)continue
  sites.set(Math.floor(x/1.35)+','+Math.floor(z/1.35),new T.Vector3(x,floor-.064,z))
 }
 const mesh=new T.InstancedMesh(plant,material,sites.size*2)
 let i=0
 sites.forEach(p=>{
  const h=.38+.27*Math.abs(Math.sin(p.x*52+p.z*13)),s=.70+.36*Math.cos(p.z*17)
  const turn=1.63*p.x+2.95*p.z
  for(let j=0;j<2;j++){
   const pose=new T.Matrix4().makeRotationY(turn+j*1.43)
   pose.scale(new T.Vector3(h*(1.2+s),h*(1-.13*j),h))
   mesh.setMatrixAt(i,pose.setPosition(p))
   const tone=.68+.16*Math.cos(turn+.61*j)
   mesh.setColorAt(i++,new T.Color(tone,tone*1.11,tone*.83))
  }
 })
 material.onBeforeCompile=s=>{
  s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
   vMapUv=(uv+vec2(mod(float(gl_InstanceID),2.),0.))*.5;`)
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   diffuseColor.rgb*=.49+1.26*vMapUv.y;`)
 }
 return mesh
}
