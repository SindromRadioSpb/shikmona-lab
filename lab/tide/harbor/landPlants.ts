import * as T from 'three'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import modelUrl from './land-plants.glb?url'
import sheetUrl from './land-plants.webp'
import sheetSmall from './land-plants-small.webp'
import {thickets,depthIn,hedgeWall,openView} from './landLayout'
import {agave} from './gardenSprigs'
import type {WalkSurface} from './navigation'

/** Shrubs and small trees of the shore. Every species exists in three levels of
 * detail, all cut from one list of twigs (scripts/land-plants.py), so a plant
 * keeps its silhouette while the visitor walks up to it. */
export const landAssets=async(compact:boolean)=>{
 const [model,sheet]=await Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(modelUrl),new T.TextureLoader().loadAsync(compact?sheetSmall:sheetUrl)])
 // The models address the sheet from its top edge, as glTF does.
 sheet.flipY=false;sheet.colorSpace=T.SRGBColorSpace;sheet.anisotropy=compact?2:6
 const part=(name:string)=>{const mesh=model.scene.getObjectByName(name) as T.Mesh|undefined;if(!mesh?.isMesh)throw new Error('Land plants: missing '+name);return mesh.geometry as T.BufferGeometry}
 return {part,sheet}
}
export type LandAssets=Awaited<ReturnType<typeof landAssets>>
/** Model name, modelled height, crown radius, tint over the sheet. */
const species=[
 {name:'lentisk',h:2.75,r:2.45,hue:[.86,.98,.88]},{name:'buckthorn',h:3.55,r:2.15,hue:[.96,1.10,.84]},
 {name:'saltbush',h:1.8,r:1.7,hue:[.98,1.0,1.0]},{name:'deadwood',h:2.15,r:1.6,hue:[1.05,.98,1.02]},
 {name:'lentisk_low',h:1.6,r:1.65,hue:[.92,1.04,.86]},{name:'burnet',h:.84,r:.84,hue:[1.0,.92,.90]},
 {name:'tamarisk',h:5.7,r:2.75,hue:[.98,1.02,.92]},{name:'wattle',h:5.9,r:3.05,hue:[.90,1.04,.88]},
 {name:'lentisk_low',h:1.6,r:1.65,hue:[1.04,1.13,.76]}
] as const
type Plant={x:number,y:number,z:number,r:number,matrix:T.Matrix4,tint:T.Color,lift:number}
type Habitat=(x:number,z:number)=>{brush:number,path:number,setback:number,blocked:boolean}
type Site={nav:WalkSurface,floor:(x:number,z:number)=>number,habitat:Habitat,track:(x:number,z:number)=>{track:number,turf:number,dry:number},grove:(x:number,z:number)=>number,keep:(x:number,z:number,margin:number)=>boolean,
 shade:{plant(x:number,z:number,w:number,v:number,weight:number):void},trees:readonly (readonly [number,number,number])[],bounds:{minX:number,maxX:number,minZ:number,maxZ:number}}

const wind=`
 attribute vec3 color;uniform float landGust;varying vec3 leafShade;varying vec2 leafFade;uniform vec2 levelRange;uniform float lensScale;
`
function foliage(sheet:T.Texture,gust:{value:number},lens:{value:number},range:T.Vector2){
 const m=new T.MeshLambertMaterial({map:sheet,alphaTest:.42,alphaToCoverage:true,side:T.DoubleSide})
 m.customProgramCacheKey=()=>'land-foliage'
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{landGust:gust,lensScale:lens,levelRange:{value:range}})
  s.vertexShader=wind+s.vertexShader.replace('#include <begin_vertex>',`vec3 transformed=position;
   vec3 rootAt=(modelMatrix*instanceMatrix[3]).xyz;
   // Trunks lean little, outer twigs tremble: the gust field is the one that bends the grass.
   float limber=color.b*6.,wave=sin(.37*rootAt.x-.53*rootAt.z+1.9*landGust)+.4*sin(1.3*rootAt.x+.9*rootAt.z+3.7*landGust);
   float flutter=sin(5.1*position.x+3.7*position.z+5.3*landGust+6.*color.g);
   transformed.xz+=vec2(-.96,-.28)*(.0052*limber*limber*(wave+.6)+.011*min(limber,1.5)*flutter);
   transformed.y+=.007*min(limber,1.5)*flutter;
   leafShade=color;
   float far=distance(rootAt,cameraPosition)*lensScale;
   leafFade=vec2(smoothstep(levelRange.x*.92,levelRange.x*1.08,far),1.-smoothstep(levelRange.y*.92,levelRange.y*1.08,far));`)
  s.fragmentShader='varying vec3 leafShade;varying vec2 leafFade;\n'+s.fragmentShader
   .replace('#include <map_fragment>',`
    float grainy=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    // Two levels share out the pixels while one hands over to the next.
    if(grainy<1.-leafFade.x||grainy>=leafFade.y)discard;
    // Leaves pressed against the lens.
    if(length(vViewPosition)<.55+.9*grainy)discard;
    #include <map_fragment>
    vec2 texels=vMapUv*vec2(textureSize(map,0));
    float blur=max(0.,.5*log2(max(dot(dFdx(texels),dFdx(texels)),dot(dFdy(texels),dFdy(texels)))));
    diffuseColor.a=min(1.,diffuseColor.a*(1.+.24*blur));`)
   .replace('#include <color_fragment>',`#include <color_fragment>
    // Fine leaves cast shade on each other: keep that contrast at every size.
    float leafy=dot(diffuseColor.rgb,vec3(.28,.59,.13));diffuseColor.rgb*=clamp(.42+5.6*leafy,.5,1.35);
    // Salt and dust: coastal evergreens are greyer than garden ones.
    diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.30,.59,.11))),diffuseColor.rgb,.62+.20*leafShade.g);
    // Openness to the sky is baked per twig; the tone varies from twig to twig.
    diffuseColor.rgb*=mix(vec3(.84,.90,.86),vec3(1.20,1.12,1.02),leafShade.g);
    diffuseColor.rgb*=vec3(.84,.85,.90)*mix(leafShade.r,1.,.14);`)
   .replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
   .replace('#include <opaque_fragment>',`
    // Sun through the blades on the far side of a crown.
    #if NUM_DIR_LIGHTS>0
     float through=pow(clamp(dot(-normalize(vViewPosition),directionalLights[0].direction)*.5+.5,0.,1.),3.);
     outgoingLight+=diffuseColor.rgb*directionalLights[0].color*vec3(.06,.066,.03)*(.25+.75*through)*leafShade.r;
    #endif
    #include <opaque_fragment>`)
 }
 return m
}

/** A slim upright prism keeps the visitor out of the woody heart of a bush. */
function post(nav:WalkSurface,x:number,z:number,y:number,r:number,h:number){
 for(let i=0;i<5;i++){
  const a=i*Math.PI*.4,b=(i+1)*Math.PI*.4
  fence(nav,[x+r*Math.cos(a),z+r*Math.sin(a)],[x+r*Math.cos(b),z+r*Math.sin(b)],y-.1,y-.1,h)
 }
}
function fence(nav:WalkSurface,a:[number,number],b:[number,number],ya:number,yb:number,h:number){
 const p={x:a[0],y:ya,z:a[1]},s={x:b[0],y:yb,z:b[1]}
 nav.add(p,s,{...s,y:yb+h});nav.add(p,{...s,y:yb+h},{...p,y:ya+h})
}

export function landPlants(assets:LandAssets,site:Site,gust:{value:number},compact:boolean){
 const {nav,floor,habitat,shade}=site,group=new T.Group();group.name='Shore thickets'
 let state=77231;const rand=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296
 const stands:Plant[][]=species.map(()=>[]),up=new T.Vector3(0,1,0),q=new T.Quaternion(),tilt=new T.Quaternion(),axis=new T.Vector3()
 function add(k:number,x:number,z:number,tall:number,wide=1,tone=1){
  const kind=species[k],y=floor(x,z),s=tall/kind.h,w=s*wide*(.92+.2*rand()),v=(.66+.50*rand())*tone,warm=1+.26*(rand()-.42)
  q.setFromAxisAngle(up,rand()*6.2832).premultiply(tilt.setFromAxisAngle(axis.set(rand()-.5,0,rand()-.5).normalize(),.13*rand()))
  const slope=Math.max(0,y-Math.min(floor(x+.8,z),floor(x-.8,z),floor(x,z+.8),floor(x,z-.8)))
  stands[k].push({x,y:y+tall*.45,z,r:Math.max(kind.r*w,tall*.55),lift:tall,matrix:new T.Matrix4().compose(new T.Vector3(x,y-.05*tall-.8*slope,z),q,new T.Vector3(w,s,w*(.88+.24*rand()))),tint:new T.Color(kind.hue[0]*v*warm,kind.hue[1]*v,kind.hue[2]*v/warm)})
  shade.plant(x,z,kind.r*w*1.02,kind.r*w*.96,k===6||k===7?.55:.84)
 }

 // 1. Closed thickets. Tall growth in the middle, low and salt-clipped edges.
 for(const t of thickets){
  const xs=t.line.map(p=>p[0]),zs=t.line.map(p=>p[1]),step=compact?2.05:1.72
  for(let gx=Math.min(...xs);gx<Math.max(...xs);gx+=step)for(let gz=Math.min(...zs);gz<Math.max(...zs);gz+=step){
   const x=gx+(rand()-.5)*step*.9,z=gz+(rand()-.5)*step*.9,d=depthIn(t,x,z),roll=rand(),patch=site.grove(x*2.1+40,z*2.1)
   if(d<.55||!nav.clear(x,z,floor(x,z),.3))continue
   if(d>2.1&&roll<t.trees){add(rand()<.52?6:7,x,z,(4.3+1.9*rand())*Math.min(1,t.tall+.06));post(nav,x,z,floor(x,z),.3,2.4)}
   if(d<1.5){
    const low=rand();add(low<.52?4:low<.80?2:low<.90?5:3,x,z,(low<.90&&low>=.80?.55+.4*rand():.95+.75*rand())*(.8+.2*t.tall),1.02)
    continue
   }
   // Species gather in patches, as the tones of photographs 015 and 026 do.
   let at=(.55*rand()+.45*patch*1.3)%1,k=0;while(k<3&&at>=t.species[k])at-=t.species[k++]
   const rise=T.MathUtils.smoothstep(d,1,4.5),h=([1.9,2.5,1.5,1.6][k]+[1.25,1.5,.7,1.0][k]*(.35*rand()+.65*patch))*(.68+.38*rise)*t.tall
   add(k,x,z,h,k===1?1.08:1)
  }
  // A continuous wall just inside the leaves, rounded so that nobody snags.
  const wall=hedgeWall(t,.42)
  wall.forEach((a,i)=>{const b=wall[(i+1)%wall.length];fence(nav,a,b,floor(...a)-.6,floor(...b)-.6,3.4)})
 }

 // Agaves stand before the belt at the corner of the yard (026, 191).
 const succulent=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.72,envMapIntensity:.5})
 const rosettes=[[-33.2,-33.1,1.25],[-35.1,-37.2,1.5],[-37.6,-38.6,1.1],[-36.2,-39.0,.8],[-66.2,-39.8,1.4],[-67.1,-36.6,1.0],[-85.8,16.1,1.3],[-88.4,18.9,1.0]].filter(([x,z])=>nav.clear(x,z,floor(x,z),.1)&&habitat(x,z).path<.5)
 ;[151,163].forEach((seed,k)=>{
  const own=rosettes.filter((_,i)=>i%2===k),mesh=new T.InstancedMesh(agave(seed),succulent,Math.max(1,own.length));mesh.count=own.length
  own.forEach(([x,z,s],i)=>{mesh.setMatrixAt(i,new T.Matrix4().compose(new T.Vector3(x,floor(x,z)-.03,z),q.setFromAxisAngle(up,rand()*6.28),new T.Vector3(s*1.3,s*1.5,s*1.3)));shade.plant(x,z,s*.9,s*.9,.7)})
  mesh.castShadow=mesh.receiveShadow=true;mesh.layers.set(3);mesh.name='Agaves '+k;mesh.computeBoundingSphere();group.add(mesh)
 })

 // 2. Single mounds and loose groups on the meadow and the tell.
 const open=(x:number,z:number,margin:number)=>{
  const y=floor(x,z);if(y<1||!site.keep(x,z,margin))return false
  const h=habitat(x,z);if(h.blocked||h.path>.45||h.setback<14||site.track(x,z).track>.1)return false
  return x>-167&&x<41&&z>-149&&z<39?nav.clear(x,z,y,.05)&&!nav.paved(x,z,nav.floorBelow(x,z,y+.3)??y):true
 }
 const {minX,maxX,minZ,maxZ}=site.bounds
 for(let tries=0,n=0;tries<9000&&n<(compact?90:210);tries++){
  const x=minX+8+rand()*(maxX-minX-16),z=minZ+8+rand()*(maxZ-minZ-16),g=site.grove(x,z)
  if(rand()>T.MathUtils.smoothstep(g,.48,.80)+.035||!open(x,z,1.7))continue
  const inland=T.MathUtils.smoothstep(habitat(x,z).setback,22,90),view=openView(x,z),rail=x<-128
  const fresh=rand()<.13,size=(view||rail?.55:1)*(.62+.38*inland),crowns=1+Math.floor(rand()*(view?2:4))+(fresh?3:0)
  for(let m=0;m<crowns;m++){
   const a=rand()*6.28,far=m?1.1+1.5*rand():0,xx=x+far*Math.cos(a),zz=z+far*Math.sin(a);if(m&&!open(xx,zz,1.4))continue
   const roll=rand(),k=fresh?8:m===0?(roll<.58?0:roll<.80?1:2):roll<.5?4:roll<.78?2:roll<.9?5:3
   const tall=size*(k===0?1.5+1.3*rand():k===1?1.7+1.5*rand():k===5||k===8?.5+.45*rand():.85+.75*rand())
   add(k,xx,zz,tall,k===0?1.16:1.05)
   if(tall>1.25)post(nav,xx,zz,floor(xx,zz),.16,tall*.7)
   n++
  }
 }
 // 3. Brown, wind-clipped scrub along the landward shoulder of the shore track (155).
 for(let tries=0,n=0;tries<5200&&n<(compact?110:300);tries++){
  const x=-60+rand()*112,z=-172+rand()*140,h=habitat(x,z)
  if(h.setback<14||h.setback>38||h.path>.3||rand()>.25+.9*site.grove(x*1.7,z*1.7)||!open(x,z,1.25))continue
  const roll=rand();add(roll<.58?5:roll<.80?2:roll<.85?8:4,x,z,(roll<.58?.42+.42*rand():.55+.5*rand())*(openView(x,z)?.8:1),1.2,.92);n++
 }
 // 4. Surveyed solitary trees.
 for(const [x,z,h] of site.trees){
  const y=floor(x,z);if(y<1||depthInAny(x,z)>-1||!site.keep(x,z,2)||openView(x,z))continue
  const tall=T.MathUtils.clamp(h*.86,3.2,5.8);add(rand()<.45?6:7,x,z,tall);post(nav,x,z,y,.34,2.4)
  add(4,x+1.1*(rand()-.5),z+1.1*(rand()-.5),.8+.5*rand())
 }

 // Distances are multiplied by the lens, so a telephoto view from the hill
 // gets the detail that its pixels can show.
 const lens={value:1},limits=compact?[[0,7],[7,30],[30,1e6]]:[[0,15],[15,52],[52,1e6]]
 const materials=limits.map(([a,b])=>foliage(assets.sheet,gust,lens,new T.Vector2(a||1e-3,b)))
 const shadow=new T.MeshBasicMaterial({map:assets.sheet,alphaTest:.4,side:T.DoubleSide,colorWrite:false,depthWrite:false})
 const crowds=stands.map((plants,k)=>{
  const name=species[k].name,levels=materials.map((m,level)=>{
   const mesh=new T.InstancedMesh(assets.part(`${name}_${level}`),m,Math.max(1,plants.length))
   mesh.name='Thicket '+name+' '+level;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.setColorAt(0,new T.Color());mesh.instanceColor!.setUsage(T.DynamicDrawUsage)
   mesh.receiveShadow=true;mesh.frustumCulled=false;mesh.layers.set(3);mesh.count=0;group.add(mesh);return mesh
  })
  // The sun map is static: it alone ever draws this copy.
  const cast=new T.InstancedMesh(assets.part(`${name}_${compact?2:1}`),shadow,Math.max(1,plants.length))
  plants.forEach((p,i)=>cast.setMatrixAt(i,p.matrix));cast.count=0;cast.castShadow=true;cast.frustumCulled=false;cast.layers.set(3);cast.name='Thicket shade '+name
  cast.onBeforeShadow=()=>{cast.count=plants.length};cast.onAfterShadow=()=>{cast.count=0};group.add(cast)
  return {plants,levels}
 })
 const clip=new T.Matrix4(),last=new T.Matrix4().makeScale(0,0,0),frustum=new T.Frustum(),ball=new T.Sphere(),eye=new T.Vector3()
 return {group,counts:stands.map(s=>s.length),
  update(camera:T.PerspectiveCamera){
   clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);if(last.equals(clip))return
   last.copy(clip);frustum.setFromProjectionMatrix(clip);eye.setFromMatrixPosition(camera.matrixWorld)
   lens.value=1.92/camera.projectionMatrix.elements[5]
   for(const {plants,levels} of crowds){
    for(const mesh of levels)mesh.count=0
    for(const p of plants){
     ball.center.set(p.x,p.y,p.z);ball.radius=p.r*1.15
     if(!frustum.intersectsSphere(ball))continue
     // The shader fades by the same root distance; a plant may be in two levels.
     const e=p.matrix.elements,d=Math.hypot(e[12]-eye.x,e[13]-eye.y,e[14]-eye.z)*lens.value
     levels.forEach((mesh,i)=>{if(d>=limits[i][0]*.92&&d<=limits[i][1]*1.08){mesh.setMatrixAt(mesh.count,p.matrix);mesh.setColorAt(mesh.count++,p.tint)}})
    }
    for(const mesh of levels)if(mesh.count){
     for(const a of [mesh.instanceMatrix,mesh.instanceColor!]){a.clearUpdateRanges();a.addUpdateRange(0,mesh.count*a.itemSize);a.needsUpdate=true}
    }
   }
  },
  dispose(){assets.sheet.dispose()}
 }
}
const depthInAny=(x:number,z:number)=>Math.max(...thickets.map(t=>depthIn(t,x,z)))
