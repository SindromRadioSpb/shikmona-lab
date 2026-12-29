import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {installWorkshop,lessonRoom} from '../tide/workshop'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { read,preload } from '../runout/physics'
import glb from './bench.glb?url'
import hdri from './studio_small_08_1k.hdr?url'

type Mode = 'whole' | 'dial' | 'contact'
type Settings = { eccentricity: number, rise: number }

// Use local metric texture coordinates. The finish stays attached to its
// moving component in all three views, including while the spindle turns.
function finish(m:T.MeshStandardMaterial,contact:T.Vector3,fixture:T.Vector3) {
 const name=m.name
 const cast=name==='Iron grey'||name==='Enamel'||name==='Slate blue'||name==='Black enamel'
 const isShaft=name==='Test surface'
 const bead=name==='Polished carbide'
 const chrome=name==='Hard chrome'
 const turned=name==='Turned nickel'
 if (!cast&&!isShaft&&!bead&&!chrome&&!turned&&name!=='Ground tool steel'&&name!=='Satin aluminium') return
 m.customProgramCacheKey=()=>cast?'stand-enamel':isShaft?'shaft':bead?'carbide':chrome?'chrome':turned?'turned':'stand-brushed'
 const strength=name==='Iron grey' ? .242 : name==='Enamel' ? .103 : isShaft||chrome ? .033 : turned ? .137 : .045
 m.onBeforeCompile=shader=>{
  shader.uniforms.grainStrength={value:strength}
  shader.uniforms.contactWorld={value:contact}
  shader.uniforms.fixture={value:fixture}
  shader.vertexShader='varying vec3 finishP,studioP;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    finishP=position;
    studioP=(modelMatrix*vec4(transformed,1.)).xyz;
  `)
  shader.fragmentShader=`
    varying vec3 finishP,studioP;
    uniform vec3 contactWorld,fixture;
    uniform float grainStrength;
    float grainHash(vec3 p){
      vec3 a=fract(p*vec3(.1191,.1635,.1577));
      a+=dot(a,a.yzx+33.37);
      return fract((a.x+a.y)*a.z);
    }
    float finishNoise(vec3 p){
      vec3 a=floor(p);
      vec3 w=fract(p);
      w=w*w*(3.-2.*w);
      vec3 b=a+vec3(0.,0.,1.);
      vec3 i=vec3(1.,0.,0.),j=i.yxz;
      return mix(
        mix(mix(grainHash(a),grainHash(a+i),w.x),mix(grainHash(a+j),grainHash(a+i+j),w.x),w.y),
        mix(mix(grainHash(b),grainHash(b+i),w.x),mix(grainHash(b+j),grainHash(b+i+j),w.x),w.y),
        w.z)-.5;
    }
    // Narrow light banks and negative fill, reflected in the same world
    // directions by the ball, mandrel and chrome stem. Filter in ray space.
    float softBand(float d,float flatWidth,float edge){
      return 1.-smoothstep(flatWidth,flatWidth+edge,abs(d));
    }
    vec3 horizontalBanks(vec3 ray,float blur) {
      float y=ray.y+.037*ray.x;
      float front=smoothstep(-.15,.4,ray.z);
      return front*(
        vec3(1.17,1.08,.97)*softBand(y-.52,.027,blur+.098)+
        vec3(.91,.93,1.)*softBand(y-.335,.008,blur+.029)+
        vec3(.32,.39,.46)*softBand(y+.41,.010,blur+.094)
      )+vec3(.24,.31,.38)*(1.-front)*softBand(y-.72,.05,blur+.174);
    }
    vec3 verticalBanks(vec3 ray,float blur) {
      float x=ray.x-.045*ray.y;
      return smoothstep(.0,.3,ray.z)*(
        vec3(.72,.87,1.08)*softBand(x-.52,.066,blur+.107)+
        vec3(.67,.73,.79)*softBand(x-.72,.006,blur+.038)+
        vec3(.93,.85,.73)*softBand(x+.54,.14,blur+.12)
      );
    }
    // Sub-texel occlusion at the seats and split collars. fixture.xy is the
    // moving clamp centre, fixture.z is the surface height below the tip.
    float seating(vec3 p) {
      vec3 u=p-vec3(fixture.xy,44.);
      vec2 post=u.xz+vec2(55.,88.);
      float shade=1.;
      if(p.y<122.) {
        vec2 pedestal=abs(vec2(abs(p.x)-175.,p.z-44.));
        if(p.y<3.&&p.y> -8.){
          float d=min(length(max(pedestal-vec2(62.,42.),vec2(0.))),
                      length(max(abs(post)-vec2(48.,27.5),vec2(0.))));
          shade*=1.-.72*exp(-d*.17)-.17*exp(-d*.045);
        }
        if(p.y>0.&&max(pedestal.x,pedestal.y)<65.){
          shade*=1.-.48*exp(-abs(p.y-119.)*.157)-.34*exp(-abs(p.y-21.)*.31);
          shade*=1.-.51*exp(-abs(length(vec2(pedestal.x,p.y-48.))-11.)*.43);
        }
        shade*=1.-.52*exp(-abs(p.y-33.)*.21)*(1.-smoothstep(14.,24.,length(post)));
      } else {
        float column=length(post);
        if(column<24.)shade*=1.-.68*exp(-abs(abs(u.y)-19.9)*.203);
        if(abs(u.x)<66.&&abs(u.y)<22.&&abs(u.z)<28.){
          float jaw=length(u.xz);
          shade*=1.-.63*exp(-abs(abs(u.y)-6.9)*.71)*(1.-smoothstep(4.,10.,jaw));
          float knob=length(u.xy+vec2(15.,0.));
          shade*=1.-.72*exp(-abs(u.z-6.)*.43)*exp(-max(knob-7.,0.)*.61);
          shade*=1.-.42*exp(-abs(jaw-9.)*.74)*(1.-smoothstep(4.,9.,abs(u.y)));
        }
        if(abs(p.x)>100.) {
          shade*=1.-.54*exp(-abs(length(vec2(abs(abs(p.x)-175.)-32.,p.y-138.))-5.)*.7)
                           *exp(-abs(p.z-84.)*.65);
        }
      }
      return shade;
    }
  `+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 posTex=${cast?'finishP*vec3(2.05)':isShaft?'finishP*vec3(19.,.18,.18)':chrome?'finishP*vec3(.74,13.,.74)':
        turned?'vec3(26.*length(finishP.xy),finishP.xy*.65)':'finishP*vec3(11.,1.6,1.6)'};
    float footprint=max(.01,length(fwidth(posTex)));
    float fine=finishNoise(posTex)*min(1.,1.23/footprint);
    float coarse=finishNoise(posTex*.31)*min(1.,4./footprint);
    float materialGrain=fine+.58*coarse;
    diffuseColor.rgb*=1.+materialGrain*grainStrength;
   `).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=clamp(roughnessFactor+materialGrain*grainStrength,.072,.75);
   `)
  if(cast){
   shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    // Orange peel on the painted castings, filtered out at a distance.
    normal=normalize(normal+mat3(viewMatrix)*vec3(fine,coarse,fine-coarse)*grainStrength*.84);
   `)
  }
  if(!isShaft&&!bead){
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    ${cast?'':`
      vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float spread=max(.035,roughness-.136);
      outgoingLight-=.995*reflectedLight.directSpecular;
      outgoingLight=outgoingLight*(1.+materialGrain*.13)+
                    ${chrome?'verticalBanks(ray,spread)*.54':
                      turned?'verticalBanks(ray,spread)*.24':'(verticalBanks(ray,spread)+horizontalBanks(ray,spread))*.14'};
      ${chrome?`
        outgoingLight*=1.-.54*softBand(ray.x+.21,.06,spread+.13)*smoothstep(.05,.55,ray.z);
        float height=studioP.y-contactWorld.y;
        if(height<22.&&abs(studioP.x-contactWorld.x)<3.) {
          outgoingLight*=1.-.62*exp(-abs(height-8.06)*1.6)-.43*exp(-abs(height-4.19)*2.);
        }
      `:''}
      ${turned?`
        if(length(finishP.xy)<2.2) {
          vec2 radial=normalize(finishP.xy+vec2(.0001));
          float lobe=dot(radial,normalize(ray.xy+vec2(.34,-.51)));
          outgoingLight*=.235+.44*pow(lobe*lobe,2.)+.12*radial.y;
        }
      `:''}
    `}
    outgoingLight*=seating(studioP);
    #include <opaque_fragment>
   `)
  }
  if(bead){
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
    vec3 delta=studioP-contactWorld;
    outgoingLight=reflectedLight.indirectSpecular*.74+verticalBanks(ray,.035)+horizontalBanks(ray,.025);
    // Recess above the sphere and a lower hemisphere facing the mandrel.
    float dy=studioP.y-fixture.z;
    outgoingLight*=1.-.88*smoothstep(.58,.94,ray.y);
    float hit=delta.z+max(.0,dy)*ray.z/max(.018,-ray.y);
    float cylinder=smoothstep(.025,.33,-ray.y)*(1.-smoothstep(6.,10.,abs(hit)));
    vec3 bounce=vec3(.036,.041,.049)+vec3(.45,.47,.49)*softBand(hit-2.25,.13,.61);
    outgoingLight=mix(outgoingLight,bounce,cylinder);
    outgoingLight*=1.-.89*exp(-max(.0,dy)*5.7)-.47*exp(-abs(delta.y-2.)*4.1);
    #include <opaque_fragment>
   `)
  }
  if(isShaft){
   shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    normal=normalize(normal+mat3(viewMatrix)*vec3(.017*materialGrain,0.,0.));
   `)
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 contactDelta=studioP-contactWorld;
    vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
    float blur=.046+.014*materialGrain;
    outgoingLight-=.988*reflectedLight.directSpecular;
    outgoingLight+=horizontalBanks(ray,blur);
    outgoingLight*=1.+materialGrain*.115;
    outgoingLight*=1.-.64*softBand(ray.y+.27+.04*ray.x,.05,blur+.113)*smoothstep(.0,.5,ray.z);
    outgoingLight*=1.-.4*exp(-abs(abs(finishP.x)-96.)*4.);
    float along=-dot(contactDelta.xz,ray.xz)/max(.0001,dot(ray.xz,ray.xz));
    vec3 nearest=contactDelta+max(0.,along)*ray;
    float height=nearest.y;
    float spread=.25+.075*max(0.,along);
    float radius=mix(1.56,2.39,smoothstep(2.,4.3,height));
    float reflectedStem=softBand(length(nearest.xz),radius-spread,2.*spread)
                        *smoothstep(1.15,2.8,height)*(1.-smoothstep(9.,21.,height));
    vec2 sn=nearest.xz-normalize(ray.xz+vec2(.00001))*sqrt(max(0.,radius*radius-dot(nearest.xz,nearest.xz)));
    vec3 returnRay=reflect(ray,normalize(vec3(sn.x,.11,sn.y)));
    outgoingLight=mix(outgoingLight,vec3(.061,.066,.073)+.29*verticalBanks(returnRay,.21),reflectedStem*.83);
    #ifdef USE_ENVMAP
     // Intersect the reflected ray with the Ø3 mm ball. Re-use the
     // filtered studio map for this bounce only where the ball is visible.
     vec3 toBall=vec3(0.,1.5,0.)-contactDelta;
     float t=dot(ray,toBall);
     float discriminant=2.25-dot(toBall,toBall)+t*t;
     if(t>0. && t<12. && discriminant>-.38){
      vec3 ballNormal=normalize(ray*(t-sqrt(max(0.,discriminant)))-toBall);
      vec3 bounce=getIBLRadiance(mat3(viewMatrix)*(-ray),mat3(viewMatrix)*ballNormal,.32);
      vec3 reflected=reflect(ray,ballNormal);
      bounce+=verticalBanks(reflected,.15)+horizontalBanks(reflected,.14);
      outgoingLight=mix(outgoingLight,bounce*.32,.93*smoothstep(-.28,.55,discriminant));
     }
    #endif
    float distSquared=dot(contactDelta,contactDelta);
    outgoingLight *= 1.-.69*exp(-distSquared*1.7)-.28*exp(-distSquared*.085);
    #include <opaque_fragment>
   `)
  }
 }
}

// Shade the stepped face in millimetres. Its penumbra is finer than a
// shadow-map texel in the wide shot. Share the actual hand orientation.
function makeFace(source:T.MeshStandardMaterial,center:T.Vector2,direction:T.Vector2,counter:T.Vector2){
 const face=source.clone()
 face.onBeforeCompile=shader=>{
  shader.uniforms.dialCenter={value:center}
  shader.uniforms.handDir={value:direction}
  shader.uniforms.counterDir={value:counter}
  shader.vertexShader='varying vec2 dialP; uniform vec2 dialCenter;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   dialP=(modelMatrix*vec4(transformed,1.)).xy-dialCenter;
  `)
  shader.fragmentShader='varying vec2 dialP; uniform vec2 handDir,counterDir;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   float radius=length(dialP);
   float above=dot(dialP,vec2(-.023,.033));
   float rim=(.45+.14*above)*smoothstep(21.9-1.74*above,25.25,radius)
             +.34*smoothstep(24.18-.22*above,25.1,radius);
   float stepShade=(.31+.24*above)*exp(-abs(radius-15.84)*3.42);
   vec2 p=dialP-vec2(.39,-.61);
   float h=clamp(dot(p,handDir),0.,24.);
   float blur=.37+.54*fwidth(radius);
   float halfWidth=mix(.94,.17,clamp(h/21.,0.,1.));
   float d=min(length(p)-2.48,length(p-h*handDir)-halfWidth);
   float handShade=1.-smoothstep(-blur,blur*1.63,d);
   vec2 q=dialP+vec2(3.34,9.87);
   float smallH=clamp(dot(q,counterDir),0.,5.);
   float smallD=min(length(q)-.93,length(q-smallH*counterDir)-(.41-smallH*.063));
   float smallShade=1.-smoothstep(-blur*.52,blur*.69,smallD);
   float tooth=fract(52.982*fract(dot(floor(dialP*11.3),vec2(.06711056,.00583715))))-.5;
   float enamel=1.+tooth*.057*min(1.,.08/max(.001,length(fwidth(dialP))));
   outgoingLight*=1.46*enamel*(1.-rim)*(1.-stepShade)*(1.-.54*handShade)*(1.-.4*smallShade);
   #include <opaque_fragment>
  `)
 }
 return face
}

function makeLens(){
 // A thin flat crystal in front of the moving hands. Project the reflected
 // ray onto two banks of diffusers outside the instrument. A faint second
 // reflection from the back of the crystal is displaced toward the rim.
 return new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  vertexShader:`
    varying vec3 eyeV,glassNormal;
    varying vec2 glassP;
    void main(){
      vec4 mv=modelViewMatrix*vec4(position,1.);
      eyeV=-mv.xyz;
      glassNormal=normalMatrix*normal;
      glassP=position.xy/25.29;
      gl_Position=projectionMatrix*mv;
    }
  `,
  fragmentShader:`
    varying vec3 eyeV,glassNormal;
    varying vec2 glassP;
    float edge(float x,float width,float blur){
      return 1.-smoothstep(width,width+blur,abs(x));
    }
    void main(){
      vec3 eye=normalize(eyeV),n=normalize(glassNormal);
      float incidence=clamp(dot(n,eye),0.,1.);
      float fresnel=.0375+.9625*pow(1.-incidence,5.);
      vec3 ray=reflect(-eye,n)*mat3(viewMatrix);
      vec2 hit=glassP+ray.xy*2.72/max(.5,ray.z);
      vec2 uv=mat2(.978,.208,-.208,.978)*hit;
      float x=uv.x+1.35;
      float aa=min(.16,.012+.8*fwidth(x));
      float radius=length(glassP);
      float envelope=edge(uv.y-.235,.64,.32)*smoothstep(.32,.8,radius)*smoothstep(.28,.86,ray.z);
      float broad=edge(x,.078,.126);
      float strip=edge(x+.205,.011,aa+.013);
      float ghost=edge(x+.175,.004,aa+.013);
      float shine=(.33*broad+.55*strip+.13*ghost+.083*edge(x-.045,.08,.45))*envelope;
      float fill=edge(uv.x-.63,.057,.27)*smoothstep(.59,.95,radius)*smoothstep(.2,.84,ray.z);
      float seal=smoothstep(.969,1.,radius);
      float alpha=clamp(fresnel*1.35+.125*seal+shine+.09*fill,0.,.81);
      vec3 tint=vec3(.067,.089,.104)+.28*fill+vec3(3.25,3.89,4.4)*shine;
      #ifndef TONE_MAPPING
        // HDR compositing happens before tone mapping on the macro path.
        // Keep the strip under the white dial so the ink remains legible.
        tint=vec3(.079,.091,.104)+.135*fill+vec3(.91,1.13,1.36)*shine;
        alpha*=.85;
      #endif
      tint+=vec3(.29,.47,.56)*pow(1.-incidence,3.);
      gl_FragColor=vec4(tint,alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
 })
}

function makeFloorShadow(){
 const floor=new T.ShadowMaterial({opacity:.078})
 floor.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec2 ground;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n ground=position.xy;')
  shader.fragmentShader='varying vec2 ground;\n'+shader.fragmentShader.replace('#include <tonemapping_fragment>',`
   // Contact shadows below the two feet and a broader penumbra under the bed.
   vec2 q=abs(ground);
   float foot=length(max(vec2(abs(q.x-328.)-20.,q.y-89.),vec2(0.)));
   float base=length(max(q-vec2(334.,77.),vec2(0.)));
   gl_FragColor.a+=.42*exp(-.125*foot)+.24*exp(-.028*base);
   #include <tonemapping_fragment>
  `)
 }
 return floor
}

// The rear post is 88 mm behind the stem. A small optical blur separates
// the two on close-ups. Sample in linear light, retaining the page behind
// the transparent canvas. Never pull foreground print into blurred metal.
function macroOptics(renderer:T.WebGLRenderer,camera:T.PerspectiveCamera){
 if(renderer.capabilities.maxSamples<4||!renderer.extensions.has('EXT_color_buffer_float'))return
 const gl=renderer.getContext()
 if(!('getInternalformatParameter' in gl)||!gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES)?.includes(4))return
 const buffer=new T.WebGLRenderTarget(1,1,{
  type:T.HalfFloatType,samples:4,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),
 })
 const quadScene=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const focus={value:120},sensor={value:new T.Vector2()}
 const shader=new T.ShaderMaterial({
  depthWrite:false,depthTest:false,blending:T.NoBlending,
  uniforms:{frame:{value:buffer.texture},depth:{value:buffer.depthTexture},focus,sensor,
   range:{value:new T.Vector2(camera.near,camera.far)}},
  vertexShader:`
    varying vec2 coord;
    void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}
  `,
  fragmentShader:`
    uniform sampler2D frame,depth;
    uniform vec2 sensor,range;
    uniform float focus;
    varying vec2 coord;
    float blur(vec2 p){
      float inv=mix(1./range.x,1./range.y,texture2D(depth,p).x);
      return clamp(.92-focus*inv,0.,.43);
    }
    void main(){
      vec4 light=texture2D(frame,coord);
      float coc=blur(coord);
      if(coc*sensor.y>.45){
        // A golden-angle disc. Reject foreground samples across the outline.
        float count=1.;
        vec2 delta=vec2(.37,.93);
        for(int i=0;i<12;i++){
          vec2 uv=coord+delta*sensor*coc*sqrt((float(i)+.7)/12.)/vec2(textureSize(frame,0));
          float weight=smoothstep(.0,.14,blur(uv));
          light+=texture2D(frame,uv)*weight;
          count+=weight;
          delta=mat2(-.73737,.67549,-.67549,-.73737)*delta;
        }
        light/=count;
      }
      gl_FragColor=vec4(light.rgb/max(light.a,.0001),light.a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb*=gl_FragColor.a;
    }
  `,
 })
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),shader)
 quadScene.add(quad)
 const canvas=renderer.domElement
 function draw(scene:T.Scene,distance:number){
  const {width,height}=canvas
  if(distance>=410||width*height>4000000)return false
  const aperture=Math.min(15,height*1.19/distance)*T.MathUtils.smoothstep(410-distance,0,180)
  // Below three pixels of background blur, favour native MSAA for the tiny
  // tick marks and avoid allocating an extra HDR buffer on small canvases.
  if(aperture*.43<3)return false
  buffer.setSize(width,height)
  shader.uniforms.range.value.set(camera.near,camera.far)
  focus.value=distance
  sensor.value.setScalar(aperture)
  renderer.setRenderTarget(buffer)
  renderer.render(scene,camera)
  renderer.setRenderTarget(null)
  renderer.render(quadScene,ortho)
  return true
 }
 function dispose(){quad.geometry.dispose();shader.dispose();buffer.dispose()}
 return {draw,dispose}
}

export type StationCamera={world:number[],projection:number[],aspect:number}
export type BenchStation={environment:string,pose:(mode:Mode)=>StationCamera}
export async function createBench(root: HTMLElement,station?:BenchStation) {
 const [bundle, map] = await Promise.all([
  new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(glb), new HDRLoader().loadAsync(station?.environment??hdri),
 ])
 const scene = new T.Scene()
 const rig = bundle.scene
 scene.add(rig)
 map.mapping = T.EquirectangularReflectionMapping
 scene.environment = map
 scene.environmentIntensity = station?1.05:.68
 scene.environmentRotation.y = station?0:.62
 const node = (n: string) => {
  const o = rig.getObjectByName(n)
  if (!o) throw new Error('В сцене нет узла «' + n + '».')
  return o
 }
 const carrier = node('Carrier'), shaft = node('Shaft'), needle = node('Needle')
 const small = node('SmallHand'), probe = node('Plunger')
 const indicator = node('Indicator')
 const mount = node('IndicatorMount')
 const renderer = new T.WebGLRenderer({ alpha:true, antialias:true })
 renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
 renderer.toneMapping = T.ACESFilmicToneMapping
 renderer.toneMappingExposure = .90
 renderer.shadowMap.enabled = true
 renderer.shadowMap.type = T.PCFShadowMap
 // At 930/2048 mm per texel this light resolves the carriage, but not the
 // run-out. Refresh when that assembly moves. The hands and contact have
 // their own continuously updated shadows in material space.
 renderer.shadowMap.autoUpdate=false
 renderer.shadowMap.needsUpdate=true
 const view = renderer.domElement
 view.tabIndex = 0
 view.setAttribute('aria-label','Стенд. Вращайте стрелками, меняйте масштаб клавишами плюс и минус.')
 view.style.display='block'
 root.append(view)
 const camera = new T.PerspectiveCamera(28, 1, 1.5, 8000)
 camera.position.set(310,445,1190)
 const controls = new OrbitControls(camera, view)
 controls.enablePan=false; controls.minDistance=67; controls.maxDistance=4800; controls.maxPolarAngle=1.66
 const geometries = new Set<T.BufferGeometry>()
 const materials = new Set<T.Material>()
 const contactWorld=new T.Vector3(0,160,44)
 const fixture=new T.Vector3(0,187,160)
 const dialCenter=new T.Vector2(carrier.position.x,indicator.position.y)
 const handDir=new T.Vector2(-Math.sin(needle.rotation.z),Math.cos(needle.rotation.z))
 const counterDir=new T.Vector2(-Math.sin(small.rotation.z),Math.cos(small.rotation.z))
 let dialFace:T.MeshStandardMaterial|undefined
 const depth=new T.MeshBasicMaterial({colorWrite:false,depthWrite:true,side:T.DoubleSide})
 materials.add(depth)
 const lens=makeLens()
 materials.add(lens)
 const positions: Array<{pos:T.BufferAttribute, initial:Float32Array}> = []
 rig.traverse(o => {
  if (!(o instanceof T.Mesh)) return
  const m = o.material as T.MeshStandardMaterial
  geometries.add(o.geometry); materials.add(m)
  o.castShadow=!needle.getObjectById(o.id)&&!small.getObjectById(o.id)
  o.receiveShadow=true
  if(m.name==='Watch glass'){
   o.material=lens
   o.castShadow=o.receiveShadow=false
   o.renderOrder=2
  }else if(m.name==='Dial ink'||m.name==='Ivory dial'){
   m.roughness=.65
   o.castShadow=false
   if(m.name==='Ivory dial'&&indicator.getObjectById(o.id)){
    dialFace??=makeFace(m,dialCenter,handDir,counterDir)
    materials.add(dialFace)
    o.material=dialFace
   }
  }else finish(m,contactWorld,fixture)
  if(station&&![needle,small,probe,shaft].some(parent=>parent.getObjectById(o.id))){
   if(m.name==='Watch glass'){o.visible=false;return}
   o.material=depth;o.renderOrder=-1
  }
 })
 shaft.traverse(o => {
  if(o instanceof T.Mesh) {
   const pos=o.geometry.attributes.position as T.BufferAttribute
   positions.push({pos, initial:new Float32Array(pos.array)})
  }
 })
 const sun = new T.DirectionalLight(0xfff8ee,1.61)
 sun.position.set(-280,650,365);sun.castShadow=true
 sun.shadow.mapSize.set(2048,2048)
 sun.shadow.bias=-.000025;sun.shadow.normalBias=.07;sun.shadow.radius=9
 Object.assign(sun.shadow.camera,{left:-465,right:465,top:440,bottom:-430,near:1,far:1700})
 sun.shadow.camera.updateProjectionMatrix()
 scene.add(sun)
 const rim = new T.DirectionalLight(0xdcecff,.78)
 rim.position.set(1,.65,-1);scene.add(rim)
 const floor = new T.Mesh(new T.PlaneGeometry(4500,3200),makeFloorShadow())
 floor.rotation.x=-Math.PI/2;floor.position.y=-89.52;floor.receiveShadow=true
 scene.add(floor);floor.visible=!station
 let viewMode:Mode='whole',x=0,last='',raf=0,disposed=false
 const optics=station?undefined:macroOptics(renderer,camera)
 if(station){controls.enabled=false;view.tabIndex=-1;view.setAttribute('aria-label','Движущиеся детали стенда в мастерской')}
 function render(){
  if(!disposed&&!optics?.draw(scene,camera.position.distanceTo(controls.target)))renderer.render(scene,camera)
 }
 controls.addEventListener('change',render)
 controls.addEventListener('start',()=>cancelAnimationFrame(raf))
 function preset(mode:Mode){
  // Keep the upper-right sector clear of the reading card on small screens.
  const compact=root.clientWidth<510
  const presets: Record<Mode,[number[],number[],number,number]>={
   whole:[[0,87,0],[287,315,1190],824,490],
   dial:[compact?[x+11,225,54]:[x-4,218,54],[65,20,460],89,87],
   contact:[[x,163.6,44],[50,32,150],53,38],
  }
  const [aim,offset,w,h]=presets[mode]
  const dist=Math.max(w/camera.aspect,h)/.499
  return {target:new T.Vector3(...aim),dir:new T.Vector3(...offset).normalize(),dist}
 }
 type Frame=ReturnType<typeof preset>
 function interpolate(start:Frame,end:Frame,t:number){
  const s=t*t*t*(10+t*(-15+6*t))
  controls.target.copy(start.target).lerp(end.target,s)
  camera.position.copy(start.dir).lerp(end.dir,s).normalize()
   .multiplyScalar(start.dist*Math.pow(end.dist/start.dist,s)).add(controls.target)
  if(!controls.update())render()
 }
 function shot(from:Mode,to:Mode,fraction:number){
  if(disposed)return
  cancelAnimationFrame(raf)
  const t=T.MathUtils.clamp(fraction,0,1)
  viewMode=t<.5?from:to
  interpolate(preset(from),preset(to),t)
 }
 function focus(mode:Mode=viewMode,instant=false){
  if(disposed)return
  cancelAnimationFrame(raf)
  viewMode=mode
  if(station){
   const pose=station.pose(mode)
   camera.matrix.fromArray(pose.world).decompose(camera.position,camera.quaternion,camera.scale)
   camera.updateMatrixWorld(true)
   camera.projectionMatrix.fromArray(pose.projection)
   camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();render();return
  }
  const offset=camera.position.clone().sub(controls.target)
  const initial={target:controls.target.clone(),dist:Math.max(1,offset.length()),dir:offset.normalize()}
  const end=preset(mode)
  const start=performance.now()
  const duration=instant||matchMedia('(prefers-reduced-motion: reduce)').matches?0:880
  function move(now:number){
   if(disposed)return
   const t=duration===0?1:Math.min(1,Math.max(0,(now-start)/duration))
   interpolate(initial,end,t)
   if(t<1)raf=requestAnimationFrame(move)
  }
  move(start)
 }
 function resize(){
  if(disposed)return
  const w=root.clientWidth,h=root.clientHeight
  if(!w||!h)return
  camera.aspect=w/h
  camera.updateProjectionMatrix()
  renderer.setSize(w,h)
  focus(viewMode,true)
 }
 const releaseRoom=station?()=>{}:installWorkshop(scene,root,{renderer,subject:()=>controls.target,zUp:false,table:-89.6,cameras:[camera],draw:render})
 const observer = new ResizeObserver(resize)
 observer.observe(root)
 resize()
 const originalY=indicator.position.y
 const mountY=mount.position.y
 function update(doc:Settings,station:number,deg:number,lift=0){
  if(disposed)return
  const prior=x
  x=station;carrier.position.x=x
  const signature=doc.rise+':'+doc.eccentricity
  if(last!==signature){
   renderer.shadowMap.needsUpdate=true
   for(const {pos,initial} of positions){
    for(let i=0;i<pos.count;i++){
     const along=initial[3*i]
     const weight=Math.min(1,Math.max(0,(99-Math.abs(along))/12))
     const scale=1+doc.rise*Math.max(-80,Math.min(80,along))/160/10000*weight
     pos.setXYZ(i,along,initial[3*i+1]*scale+doc.eccentricity*.001*weight,initial[3*i+2]*scale)
    }
    pos.needsUpdate=true
   }
   last=signature
  }
  const value = read(doc,x,deg)
  const travel = 2*Math.max(0,Math.min(1,lift))
  if(x!==prior||mount.position.y!==mountY+travel)renderer.shadowMap.needsUpdate=true
  const indicated = Math.max(0,value-1000*travel)
  shaft.rotation.x=deg*Math.PI/180
  indicator.position.y=originalY+travel
  mount.position.y=mountY+travel
  probe.position.y=indicated/1000
  needle.rotation.z=-indicated*Math.PI/500
  handDir.set(-Math.sin(needle.rotation.z),Math.cos(needle.rotation.z))
  dialCenter.set(x,indicator.position.y)
  small.rotation.z=indicated*Math.PI/5000
  counterDir.set(-Math.sin(small.rotation.z),Math.cos(small.rotation.z))
  contactWorld.set(x,160+(indicated-preload)/1000+travel,44)
  fixture.set(x,187+travel,160+(value-preload)/1000)
  if(x!==prior&&viewMode!=='whole'){
   cancelAnimationFrame(raf)
   camera.position.x+=x-prior
   controls.target.x+=x-prior
   if(controls.update())return
  }
  render()
 }
 view.onkeydown=e=>{
  if(station)return
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-','='].includes(e.key))return
  e.preventDefault();cancelAnimationFrame(raf)
  const dir=camera.position.clone().sub(controls.target)
  if(e.key.startsWith('Arrow')){
   const horizontal=e.key==='ArrowLeft'||e.key==='ArrowRight'
   dir.applyAxisAngle(horizontal?new T.Vector3(0,1,0):new T.Vector3(1,0,0).applyQuaternion(camera.quaternion),['ArrowLeft','ArrowUp'].includes(e.key)?-.10:.10)
  }else dir.multiplyScalar(e.key==='-'?1.11:.9)
  camera.position.copy(dir.add(controls.target));controls.update()
 }
 function dispose(){
  if(disposed)return
  releaseRoom();disposed=true
  cancelAnimationFrame(raf)
  observer.disconnect();controls.dispose();view.onkeydown=null
  controls.removeEventListener('change',render)
  for(const m of materials)m.dispose()
  for(const g of geometries)g.dispose()
  floor.material.dispose();floor.geometry.dispose();sun.shadow.dispose()
  optics?.dispose()
  map.dispose();scene.clear();renderer.dispose();renderer.forceContextLoss();view.remove()
 }
 return {focus,update,shot,redraw:render,dispose}
}
