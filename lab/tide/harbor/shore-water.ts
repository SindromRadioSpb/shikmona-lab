import * as T from 'three'
import {contactCoordinates} from './beachSwash'
import {refineBreakers,contactGLSL,southernRow} from './marineMesh'
import {channelGLSL} from './marineSeaChannel'
import {outerGLSL,marineFog} from './marineSeaOuter'
import {rainOptics} from './marineSeaRain'
import {Water} from 'three/addons/objects/Water.js'
import normalsUrl from './marine-wind.png'
import coastTrace from './landscapeShoreline.json'
import northTrace from './yardSurveyShore.json'
import {groundHeight} from './landscape'
import laceUrl from './shore-lace.webp'
import spindriftUrl from './shore-spindrift.png'
import {projectPool,shelfCoordinates,shelfMaps} from './shore-shelf'

/** Current DEM/contact surface in the local frame. Changes to the actual
 * coastline automatically move the suspension, wetting and breaking zones. */
function groundAtWater(){
 const n=512,values=new Uint8Array(n*n*4),angle=T.MathUtils.degToRad(38),cs=Math.cos(angle),sn=Math.sin(angle)
 // Refraction bends a wave train around a headland, not around each
 // individual rock. Smooth only the phase field, never the depth mask.
 const start=326
 const trace=Array.from({length:2*(start+46+northTrace.length)},(_,i)=>{
  const z=i*.5-start,k=T.MathUtils.clamp(z-46,0,northTrace.length-1.001),j=Math.floor(k)
  // Continue the 143 swash into the lower-resolution coast behind the
  // headland. Follow the local terrain instead of extrapolating the trace.
  if(z< -132){
   let a=0,b=145
   for(let j=0;j<10;j++){
    const x=(a+b)*.5
    if(groundHeight(x*cs-z*sn+9,x*sn+z*cs+6)>.0)a=x
    else b=x
   }
   return (a+b)*.5
  }
  const north=T.MathUtils.lerp(northTrace[j],northTrace[j+1],k-j)
  return T.MathUtils.lerp(coastTrace[Math.min((z+132)*2,coastTrace.length-1)],north,T.MathUtils.smoothstep(z,60,86))
 })
 const wavefront=trace.map((_,i)=>{
  let sum=0,weight=0
  for(let d=-9;d<=9;d++){
   const w=Math.exp(-d*d/18)
   sum+=w*trace[T.MathUtils.clamp(i+d,0,trace.length-1)];weight+=w
  }
  return sum/weight
 })
 const phaseX=(z:number)=>{
  const k=T.MathUtils.clamp((z+start)*2,0,wavefront.length-1.001),k0=Math.floor(k)
  return T.MathUtils.lerp(wavefront[k0],wavefront[k0+1],k-k0)
 }
 // Keep the original near coast and northern crescent samples intact.
 // Redistribute the last 30 m of atlas space over the exposed southern
 // bank. B and A carry two finer, independent triangle elevations.
 for(let j=0;j<n;j++){
  const v=-150+300*(j+.5)/n,z=v+3*Math.max(0,v-60)+3.5*Math.min(0,v+120),shoreX=phaseX(z)
  const projection=1/Math.hypot(1,(phaseX(z+1.5)-phaseX(z-1.5))/3)
  for(let i=0;i<n;i++){
   const u=-80+300*(i+.5)/n,x=u+3*Math.min(0,u+5)
   const y=groundHeight(x*cs-z*sn+9,x*sn+z*cs+6)
   const distance=(x-shoreX)*projection
   values[(j*n+i)*4]=Math.round(T.MathUtils.clamp((y+3.5)/5,0,1)*255)
   values[(j*n+i)*4+1]=Math.round(T.MathUtils.clamp((distance+10)/40,0,1)*255)
  }
 }
 const map=new T.DataTexture(values,n,n,T.RGBAFormat)
 map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true
 // The same smoothed wavefront every two metres, for an exact distance in
 // the shader. The byte texture above would print its steps on a crisp crest.
 const line=new Float32Array(Math.ceil((trace.length/4+2)/4)*4)
 for(let i=0;i<line.length;i++)line[i]=phaseX(i*2-start)
 return {map,phaseX,line,start}
}

/** Use local wave shelter over rock pools and the same measured-in-scene elevations as their rim. */
export async function surf(){
 const loader=new T.TextureLoader()
 const [nm,lace,spindrift,maps]=await Promise.all([loader.loadAsync(normalsUrl),loader.loadAsync(laceUrl),loader.loadAsync(spindriftUrl),shelfMaps()])
 const observation=maps.observation,bed=maps.gravelBed
 observation.anisotropy=8
 for(const texture of [lace,spindrift]){texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.anisotropy=8}
 bed.wrapS=bed.wrapT=nm.wrapS=nm.wrapT=T.RepeatWrapping;bed.colorSpace=T.SRGBColorSpace;bed.anisotropy=8
 nm.anisotropy=4
 const g=new T.PlaneGeometry(2,2,420,304)
 const pos=g.getAttribute('position')
 for(let i=0;i<pos.count;i++)for(const [axis,k] of [[0,pos.getX(i)],[1,pos.getY(i)]] as const){
  // Keep the same topology. Put more of the existing vertices into the
  // shore break and the channels instead of the nearly flat outer swell.
  const a=Math.abs(k),q=198*k
  const low=axis===0?-22:-35,high=axis===0?69:130
  const lo=axis===0?5:-14,hi=axis===0?53:111
  // Cover the entire 6.5 km view frustum from the elevated Carmel
  // lookout as well. Otherwise the corner of the square grid cuts
  // an angular notch into the horizon in portrait orientation.
  const v=a>=.88?Math.sign(k)*(198*a+((a-.88)/.12)**4*9800):
   q<low?T.MathUtils.mapLinear(q,-174.24,low,-174.24,lo):
   q>high?T.MathUtils.mapLinear(q,high,174.24,hi,174.24):
   T.MathUtils.mapLinear(q,low,high,lo,hi)
  if(axis===0)pos.setX(i,v);else pos.setY(i,v>132?southernRow(q):v)
 }
 const compact=matchMedia('(pointer: coarse)').matches||innerWidth<650
 const {map:terrainDepth,phaseX,line,start}=groundAtWater()
 refineBreakers(g,compact,phaseX)
 g.computeBoundingSphere()
 const water=new Water(g,{textureWidth:compact?512:960,textureHeight:compact?320:544,waterNormals:nm,sunDirection:new T.Vector3(-.58,.58,.58).normalize(),sunColor:0xfff2dc,waterColor:0x326370,distortionScale:.95,fog:true})
 water.rotation.x=-Math.PI/2
 water.receiveShadow=true
 const mat=water.material
 // Keep the solid render order and depth writes so the mirror and spray
 // remain valid. Only the thinning contact film reveals the ground below.
 mat.blending=T.CustomBlending
 mat.blendSrc=T.SrcAlphaFactor;mat.blendDst=T.OneMinusSrcAlphaFactor
 mat.blendSrcAlpha=T.OneFactor;mat.blendDstAlpha=T.OneMinusSrcAlphaFactor
 mat.uniforms.size.value=1.4
 mat.uniforms.time=maps.shoreTime
 mat.uniforms.selectedBank={value:maps.rockBank};mat.uniforms.fieldRipple={value:maps.fieldRipple}
 mat.uniforms.clearDay=maps.shoreDay
 mat.uniforms.warmLight={value:0}
 Object.assign(mat.uniforms,{reefMask:{value:maps.relief},poolShape:{value:maps.poolShape},poolColor:{value:maps.pool},seabed:{value:bed},foamAtlas:{value:maps.foam},lace:{value:lace},spindrift:{value:spindrift},observation:{value:observation}})
 mat.uniforms.terrainDepth={value:terrainDepth};mat.uniforms.shoreLine={value:line}
 mat.uniforms.poolVisible={value:0};mat.uniforms.poolLife={value:null};mat.uniforms.poolClip={value:new T.Matrix4()}
 mat.uniforms.apronMask={value:maps.apron}
 Object.assign(mat.userData,maps,{lace,spindrift,observation,terrainDepth})
 const reflectedMap=mat.uniforms.mirrorSampler.value as T.Texture
 reflectedMap.generateMipmaps=true;reflectedMap.minFilter=T.LinearMipmapLinearFilter
 const waves=`
 varying vec3 breaker;
 varying vec3 runupWave;
 uniform float clearDay,warmLight;
 uniform sampler2D terrainDepth;
 vec2 seaDepthUV(vec2 p){
  vec2 cell=p-.75*vec2(min(0.,p.x+5.),max(0.,p.y-60.));
  cell.y-=(3.5/4.5)*min(0.,p.y+120.);
  return (cell-vec2(-80.,-150.))/300.;
 }
 uniform vec4 shoreLine[${line.length/4}];
 float shoreStation(int i){i=clamp(i,0,${line.length-1});return shoreLine[i>>2][i&3];}
 float openDistance(vec2 p){
  float k=clamp((p.y+${start}.)*.5,1.,${line.length-3}.);int i=int(k);float f=k-float(i);
  float a=shoreStation(i-1),b=shoreStation(i),c=shoreStation(i+1),d=shoreStation(i+2);
  // Cubic B-spline: position and direction of the crest are both continuous.
  float g=1.-f,f2=f*f,f3=f2*f;
  float x=(g*g*g*a+(3.*f3-6.*f2+4.)*b+(-3.*f3+3.*f2+3.*f+1.)*c+f3*d)/6.;
  float along=(-g*g*a+(3.*f2-4.*f)*b+(-3.*f2+2.*f+1.)*c+f2*d)*.25;
  // Where the shore turns, the slope of one station must not reach out to sea.
  float off=p.x-x;
  return off*mix(inversesqrt(1.+along*along),1.,smoothstep(5.,40.,off));
 }
 float beachDistance(vec2 p){
  vec2 uv=seaDepthUV(p);
  vec2 m=min(uv,1.-uv);
  float margin=mix(.04,.022,smoothstep(120.,142.,-p.y));
  return mix(30.,clamp(openDistance(p),-10.,30.),smoothstep(.0,margin,min(m.x,m.y)));
 }
 ${contactCoordinates}
 ${contactGLSL}
 // Long incoming wave groups are visible beyond the local reef. Direction changes
 // gradually along a group rather than repeating the same white line across the frame.
 // One short beach breaker: height, metres seaward of its crest, share
 // that has broken. It shoals over ten metres, leans forward, collapses
 // two to four metres from the sand and runs up as a thin sheet.
 vec3 shoreWave(vec2 p,float t,float d){
  float beach=smoothstep(20.,29.,-p.y);
  float phase=swashPhase(p,t,d),s=fract((phase-1.5707963)/6.2831853+.5)-.5,x=s*5.66;
  float pack=swashPack(p,t)*(.70+.20*sin(p.y*.53+1.3*sin(p.y*.23+t*.11)-t*.33)+.10*sin(p.y*1.37-1.7*sin(p.y*.41)+t*.21));
  float point=3.0+.9*sin(p.y*.37+t*.09)+.5*sin(p.y*.91-t*.17);
  float steep=1.-smoothstep(point-.4,point+5.,d);
  float amp=beach*pack*(1.-smoothstep(point+.6,point+9.,d))*smoothstep(-.3,2.2,d)*mix(.34,.26,clearDay);
  float r=x<0.?x/mix(1.05,.24,steep):x/mix(1.3,.80,steep);
  float form=x<0.?exp(-r*r):1./(1.+r*r+.3*r*r*r*r);
  form*=1.-smoothstep(1.9,2.82,abs(x));
  float sheet=(1.-smoothstep(1.2,4.2,d))*mix(1.,.72,beach);
  float level=(mix(.13,.23,smoothstep(-.8,.55,d+1.3)*(1.-smoothstep(4.,10.,d)))*shorePulse(phase)-.043)*swashPack(p,t);
  float calm=(1.-smoothstep(7.,20.,d))*smoothstep(-5.,-.7,d);
  float height=calm*level*mix(1.,sheet,beach)+amp*(form-.16);
  // What the crest has done by now, also for the water it left behind.
  // The crest ends on the sand. The foam it left further out drains on.
  float landed=max(smoothstep(-1.5,-.1,d-max(0.,x)),smoothstep(.15,.7,x))*(1.-smoothstep(1.9,2.8,x));
  float broken=beach*smoothstep(.30,.56,pack)*(1.-smoothstep(point-.35,point+.55,d-max(0.,x)))*landed;
  return vec3(height,x,broken);
 }
 float swellPhase(vec2 p,float t){
  return p.x*.219-p.y*.081+t*.77+.72*sin(p.y*.047+p.x*.018)+.25*sin(p.y*.13-t*.19);
 }
 float wave(vec2 p,float t,out vec2 slope){
  float a=sin(incomingPhase(p,t));
  // Swell packets cross at different angles. Two perturbed phase fields
  // and a broad envelope prevent persistent parallel highlights at eye level.
  float phaseB=p.x*.41-p.y*.30+t*1.03+1.72*sin(p.y*.151+p.x*.083-t*.31);
  float phaseC=p.x*.82+p.y*.49+t*1.67+1.39*sin(p.x*.219-p.y*.34+t*.24);
  float b=sin(phaseB),c=sin(phaseC);
  float mass=.78+.22*sin(p.x*.064+p.y*.116+t*.27);
  float returnPhase=p.x*.47-p.y*.65+t*1.31+1.6*cos(p.x*.082+p.y*.13-t*.46);
  float shore=beachDistance(p);
  float edge=(1.-smoothstep(7.,20.,shore))*smoothstep(-5.,-.7,shore);
  float seaState=mix(1.07,.71,clearDay);
  float openWave=(mass*(.14*a+.12*b)+.061*c+.057*sin(returnPhase)+.021*a*a*a)*seaState;
  float envelope=.56+.44*pow(.5+.5*sin(p.x*.057+p.y*.032+t*.28),2.);
  float offshore=smoothstep(3.,19.,shore);
  float swell=sin(swellPhase(p,t));
  // Analytic dominant slopes. Evaluate once per grid vertex, carrying the
  // height and normal together through perspective interpolation.
  slope=-(vec2(.58,.13)*.14*mass*cos(p.x*.58+p.y*.13+t*1.15+.46*sin(p.y*.18+p.x*.05))
      +vec2(.41,-.30)*.12*mass*cos(phaseB)
      +vec2(.82,.49)*.061*cos(phaseC)
      +vec2(.47,-.65)*.057*cos(returnPhase))*seaState*(1.-.52*edge)
    -vec2(.219,-.081)*cos(swellPhase(p,t))*offshore*envelope*(1.+.32*swell)*mix(.30,.14,clearDay);
  // A packet of 4 m waves steepens on the landward face. Fade out before
  // the outer grid spacing exceeds its sampling limit.
  float group=(1.-smoothstep(49.,70.,p.x))*smoothstep(-5.,5.,shore);
  float shortPhase=1.49*p.x-.43*p.y+2.67*t+1.13*b+.54*a;
  float packet=group*seaState*(.032+.024*c);
  float ride=sin(shortPhase);
  slope-=vec2(1.49,-.43)*packet*cos(shortPhase)*(1.+.61*ride);
  float surfHeight=0.;
  if(shore<21.&&shore>-5.){
   surfHeight=shoreWave(p,t,shore).x;
   // The fragment stage evaluates the same profile for the beach itself.
   if(p.y>-29.)slope-=vec2(shoreWave(p+vec2(.05,0.),t,beachDistance(p+vec2(.05,0.))).x-surfHeight,
     shoreWave(p+vec2(0.,.05),t,beachDistance(p+vec2(0.,.05))).x-surfHeight)*20.*smoothstep(-29.,-26.,p.y);
  }
  return openWave*(1.-.52*edge)+surfHeight+packet*(ride+.305*ride*ride)+
    offshore*envelope*(swell+.16*swell*swell)*mix(.30,.14,clearDay);
 }
 uniform sampler2D reefMask,poolShape,selectedBank;
 `+shelfCoordinates+channelGLSL
 mat.vertexShader='uniform float time;'+waves+'\n'+mat.vertexShader
  .replace('mirrorCoord = modelMatrix * vec4( position, 1.0 );',`vec3 displaced=position;
   vec2 seaP=vec2(position.x,-position.y);float shelter=readShelf(seaP).b*(1.-wingOcclusion(seaP));
   vec2 slope;
   // Outside the dense grid the vertex spacing grows cubically. Stop
   // displacing there before metre-scale waves become giant triangles.
   float density=1.-smoothstep(117.,174.,max(abs(seaP.x),abs(seaP.y)));
   float southern=smoothstep(111.,128.,-seaP.y)*(1.-smoothstep(207.,234.,-seaP.y))*
    smoothstep(26.,38.,seaP.x)*(1.-smoothstep(75.,89.,seaP.x));
   density=max(density,southern);
   float crest=wave(seaP,time,slope)*density;
   runupWave=vec3(0.);
   if(seaP.x>0.&&seaP.x<18.&&seaP.y> -20.&&seaP.y<15.){
    // The protected cove cannot sustain the full offshore wave height.
    vec2 inlet=mat2(.145,-.98943,-.98943,-.145)*(seaP-vec2(11.9,2.65));
    float shelterBay=smoothstep(-8.6,-4.8,inlet.x)*(1.-smoothstep(2.,4.6,inlet.x))*
      smoothstep(1.2,4.4,inlet.y)*(1.-smoothstep(7.5,10.,inlet.y));
    crest=mix(crest,.36*crest+.021*sin(.94*inlet.x+time*1.93),shelterBay);
    slope*=1.-.55*shelterBay;
    runupWave=impactAt(seaP,time);
    crest+=runupWave.x*mix(1.08,.87,clearDay);
    // Spray can overshoot the path but the free surface cannot
    // flood across the tread on which the visitor is standing.
    float exposed=dot(seaP-vec2(11.9,2.65),vec2(.98943,.145))+.313;
    float safeHeight=mix(.142,.248,smoothstep(-15.,-11.,seaP.y));
    crest=mix(min(crest,safeHeight),crest,smoothstep(.17,.51,exposed));
   }
   breaker=vec3(slope*density,crest);
   displaced.z=crest*(1.-.965*shelter);
   mirrorCoord=modelMatrix*vec4(displaced,1.);`)
  .replace('modelViewMatrix * vec4( position, 1.0 )','modelViewMatrix * vec4(displaced,1.)')
 mat.fragmentShader=waves+projectPool+outerGLSL+rainOptics+'\nuniform sampler2D poolLife;uniform mat4 poolClip;uniform float poolVisible;\nuniform sampler2D seabed,foamAtlas,poolColor,lace,spindrift,observation,fieldRipple,apronMask;\n'+mat.fragmentShader.replace('vec4 noise = getNoise( worldPosition.xz * size );','').replace(
  'vec3 surfaceNormal = normalize( noise.xzy * vec3( 1.5, 1.0, 1.5 ) );',`vec2 p=worldPosition.xz;
  float wing=wingOcclusion(p);
  vec3 shelf=mix(readShelf(p),vec3(.03,0.,0.),wing);
  float damp=1.-.965*shelf.b;
  float t=time,crest=breaker.z,dz=worldPosition.y;
  vec2 blockUV=(p+vec2(72.,32.))/vec2(102.4,64.);
  vec2 block=texture2D(apronMask,blockUV).rg*validUV(blockUV);
  float blockDepth=dz-(block.r*1.5-.55);
  vec2 quay=mat2(.145,-.98943,-.98943,-.145)*(p-vec2(11.9,2.65));
  float northBed=block.g*smoothstep(-6.7,-6.1,quay.x)*(1.-smoothstep(3.13,3.33,quay.x))
   *smoothstep(1.28,1.82,quay.y)*(1.-smoothstep(7.63,7.84,quay.y));
  float closeRock=block.g*(1.-smoothstep(.04,.56,blockDepth))*(1.-.85*northBed);
  vec2 depthUV=seaDepthUV(p);
  float reachSouth=southernWash(p);
  float validity=max(tidalConfidence(depthUV),reachSouth*smoothstep(.002,.022,depthUV.y));
  float terrain=texture2D(terrainDepth,depthUV).r*5.*validity-3.5;
  vec2 washUV=beachUV(p),southernUV=southUV(p);
  vec2 wetEdge=min(washUV,1.-washUV),farEdge=min(southernUV,1.-southernUV);
  float nearMask=smoothstep(.0,.035,min(wetEdge.x,wetEdge.y));
  float southMask=smoothstep(.0,.035,min(farEdge.x,farEdge.y));
  float detailed=texture2D(terrainDepth,washUV).b;
  if(southMask>.0)detailed=mix(detailed,textureLod(terrainDepth,southernUV,0.).a,
    southMask*smoothstep(123.,129.,-p.y));
  // The fine channels encode elevations near the surface. Keep the
  // submerged band on the coarse field so deep water stays deep.
  float surveyed=max(nearMask,southMask);
  float shoreInside=surveyed*(1.-smoothstep(.37,.92,abs(terrain)));
  terrain=mix(terrain,detailed*1.8-.6,shoreInside);
  // Keep the exposed beach swash independent of the bank below the
  // building. The protected shoal has its own thin-film response.
  float landDepth=dz-terrain;
  // The photographed southern reef apron continues seaward beyond the land DEM.
  // Use its optical extent to grade sky reflection into the observed shallow bed.
  float offshoreReach=max(0.,p.x-(13.-.49*p.y));
  float apron=(1.-smoothstep(7.,40.,offshoreReach))*smoothstep(16.,40.,-p.y)*(1.-smoothstep(130.,161.,-p.y));
  vec2 seaward=reefBasis(p);
  float lowRidge=ridgeBand(seaward);
  float atBeach=max(1.-smoothstep(.20,2.25,landDepth),.35*apron);
  vec2 tiny=texture2D(normalSampler,p*.18+vec2(t*.103,-t*.013)).rg*2.-1.;
  vec2 tip=texture2D(normalSampler,p.yx*.31+vec2(-t*.054,t*.061)).gr*2.-1.;
  float shortScale=1.-smoothstep(20.,165.,length(p-cameraPosition.xz));
  vec2 micro=shortScale*(tiny*.19+tip*.13)*(1.-shelf.b*.70);
  vec2 wobble=texture2D(normalSampler,p.yx*.19+tiny*.023+vec2(t*.014,t*.063)).rg*2.-1.;
  micro+=shortScale*(.08+.15*atBeach)*wobble;
  // Two advecting slope samples from the near-surface detail of photograph 143.
  // Their projected screen footprint also reduces micro-contrast towards the horizon.
  vec2 advance=vec2(dot(p,vec2(.87,-.49)),dot(p,vec2(.49,.87)));
  vec3 ripA=texture2D(fieldRipple,advance/vec2(4.3,1.46)+vec2(t*.016,-t*.043)+tiny*.041).rgb;
  vec3 ripB=texture2D(fieldRipple,advance.yx/vec2(2.7,1.13)+vec2(-t*.025,t*.032)+wobble*.024).rgb;
  float resolved=1.-smoothstep(.08,.58,length(fwidth(advance)));
  micro+=((ripA.rg-.5)*.62+(ripB.gr-.5)*.29)*resolved*(1.-.82*shelf.b);
  float channelCalm=1.-smoothstep(.44,1.25,length((p-vec2(39.4,-65.4))/vec2(4.9,5.3)));
  micro*=1.-.88*channelCalm;
  // Long wind ripples bridge the oblique middle distance where the
  // high-frequency field has vanished. The two UV frames drift independently.
  // Refract short wave trains around larger moving swells. This keeps
  // crests from reading as parallel stripes when seen from below the wing.
  vec3 longWind=texture2D(normalSampler,p*.009+vec2(.019*t,-.004*t)).rgb-.5;
  vec2 driftWave=longWind.rg;
  // In the distance derive shading from a second continuous spectrum.
  // Bend its coordinates on the scale of entire wind fields. Separate
  // this from the geometric height used by the rock contact tests.
  vec2 fetch=p+vec2(11.*sin(.022*p.y+.011*p.x),8.*sin(.019*p.x-.012*p.y));
  vec3 gust=texture2D(normalSampler,mat2(.78,.626,-.626,.78)*fetch/390.+vec2(t*.014,.003*t)).rgb-.5;
  float distantWeight=smoothstep(27.,107.,length(p-cameraPosition.xz));
  float remoteCrest=(.44*gust.b+.36*longWind.b)*mix(1.,.78,clearDay);
  crest=mix(crest,remoteCrest,distantWeight);
  vec2 bent=mat2(.66,.75,-.75,.66)*p+driftWave*.35+vec2(.44*crest,.24*sin(advance.x*.81+t*.67));
  // RG are the horizontal normal in the wind basis. B records orbital
  // compression. Phase speed per octave scales as sqrt(wavelength).
  vec3 chopA=texture2D(normalSampler,bent/16.2+vec2(t*.066,t*.003)).rgb;
  vec3 chopB=texture2D(normalSampler,(mat2(.94,-.34,.34,.94)*p+driftWave*.16)/7.3+vec2(t*.098,-t*.009)).rgb;
  vec2 windA=mat2(.66,-.75,.75,.66)*(chopA.rg*2.-1.);
  vec2 windB=mat2(.94,.34,-.34,.94)*(chopB.rg*2.-1.);
  float distanceToSea=length(p-cameraPosition.xz);
  float farField=smoothstep(12.,85.,distanceToSea);
  vec2 chopUV=mat2(.93,.37,-.37,.93)*(p+gust.xy*2.)/40.;
  vec2 crossWind=mat2(.93,-.37,.37,.93)*(texture2D(normalSampler,chopUV+vec2(.042*t,-.0017*t)).rg*2.-1.);
  float horizonFade=1.-smoothstep(92.,310.,distanceToSea);
  vec2 slope=damp*(breaker.xy*(1.-.71*farField)*horizonFade+(windA*.41+windB*.31+crossWind*(.22+.13*farField))*mix(1.,.88,clearDay));
  slope+=micro*(1.-.69*shelf.b)*.67+distantWeight*damp*(.28*gust.xy+.19*driftWave);
  float rippleLife=1.-smoothstep(.11,1.1,length(fwidth(p)));
  float waveRun=clamp(1.51*windA.y-1.75*windB.y+driftWave.x,-1.,1.);
  slope+=vec2(.84,-.31)*waveRun*rippleLife*damp*mix(.052,.037,clearDay);
  float compression=.67*chopA.b+.33*chopB.b;
  // Within the protected basin long waves dissipate, but short capillary
  // waves still vary the refracted image and the sky at its boundary.
  slope+=shelf.b*(windA*.089+windB*.052)*rippleLife*(1.-.63*channelCalm);
  slope*=1.-.38*closeRock;
  float exchangePulse=0.;
  if(poolVisible>.001&&distance(p,vec2(78.55,-113.71))<3.25){
   // The same incident pulse that disperses the shoal enters through
   // two surveyed notches. Ringlets cross the shallow basin at about
   // 2 m/s before decaying. Only their short slopes remain visible.
   vec2 A=p-vec2(78.94,-110.8),B=p-vec2(77.05,-111.05);
   float ra=length(A),rb=length(B);
   float arrival=incomingPhase(vec2(78.94,-110.8),t)-.575*ra;
   exchangePulse=pow(.5+.5*sin(arrival),4.);
   float pocket=poolVisible*shelf.b*(1.-smoothstep(2.71,3.2,distance(p,vec2(78.55,-113.71))));
   float va=sin(17.1*ra-6.22*t+2.8*windA.x)*exp(-ra*.98);
   float vb=sin(24.5*rb-7.28*t+2.3*windB.y)*exp(-rb*1.28);
   slope+=pocket*(.018+.084*exchangePulse)*(A*va/max(.07,ra)+B*vb/max(.07,rb));
  }
  vec2 footprintX=dFdx(p),footprintY=dFdy(p);
  float pixelWidth=max(length(footprintX),length(footprintY));
  if(clearDay<.5)slope+=rainSurface(p,quay,t,pixelWidth);
  float shoreD=beachDistance(p);
  vec3 surf=vec3(0.,9.,0.);
  float beachSide=0.;
  if(p.y<-20.&&shoreD<14.&&shoreD>-4.5){
   surf=shoreWave(p,t,shoreD);
   float e=max(.03,pixelWidth*.7);
   vec2 rise=vec2(shoreWave(p+vec2(e,0.),t,beachDistance(p+vec2(e,0.))).x-surf.x,shoreWave(p+vec2(0.,e),t,beachDistance(p+vec2(0.,e))).x-surf.x)/e;
   beachSide=smoothstep(20.,29.,-p.y)*(1.-smoothstep(9.,14.,shoreD));
   slope=slope*mix(1.,.55,beachSide*(1.-smoothstep(1.,5.,shoreD)))-rise*beachSide*min(1.,.35/max(.001,pixelWidth));
  }
  vec3 surfaceNormal=normalize(vec3(slope.x,1.,slope.y));
  vec3 faceNormal=normalize(cross(dFdx(worldPosition.xyz),dFdy(worldPosition.xyz)));
  surfaceNormal=normalize(mix(surfaceNormal,faceNormal,.58*smoothstep(.006,.116,runupWave.x)));`)
 mat.fragmentShader=mat.fragmentShader.replace('vec3 outgoingLight = albedo;',`
  vec2 local=poolUV(p);
  vec3 basin=texture2D(poolShape,local).rgb*validUV(local);
  float localConfidence=basin.g;
  vec2 sliceUV=shoulderUV(p);
  vec2 inset=min(sliceUV,1.-sliceUV);
  float channel=smoothstep(0.,.084,min(inset.x,inset.y));
  float zbed=mix(shelf.r*2.4-1.6,-.58,channel);
  float depth=max(0.,dz-zbed);
  float shallow=shelf.g*(1.-smoothstep(.12,1.22,depth));
  float column=max(.04,min(depth,min(landDepth,mix(6.,.24+.052*offshoreReach,apron))));
  column=mix(column,max(.08,blockDepth),closeRock);
  // Refract the viewing ray through water before sampling the bed. The
  // depth used here is local and approximate, not a bathymetric survey.
  vec3 underRay=refract(-eyeDirection,surfaceNormal,1./1.333);
  vec2 underTravel=underRay.xz/max(.49,-underRay.y);
  vec2 bedAt=p+underTravel*column+wobble*.013;
  vec2 bedCoord=bedAt*.47+vec2(.31,.12);
  vec3 stones=texture2D(seabed,bedCoord).rgb;
  vec2 roll=vec2(dot(p,vec2(.91,-.41)),dot(p,vec2(.41,.91)));
  // Depth seaward of the surveyed strip follows the gentle shelf of the bay.
  float seaReach=max(shoreD,min(openDistance(p),400.)*step(29.5,shoreD));
  float shelfDepth=.10+.17*max(0.,seaReach)-.0011*min(60.,max(0.,seaReach))*min(60.,max(0.,seaReach))+.034*max(0.,seaReach-60.);
  float outerReach=max(smoothstep(48.,120.,p.y),smoothstep(126.,153.,-p.y));
  float patches=texture2D(normalSampler,fetch*.0137+vec2(.13,.61)).b*.55+texture2D(normalSampler,fetch.yx*.043+.27).b*.45;
  float windBands=sin(.018*fetch.x+.012*fetch.y+t*.14+1.78*gust.y);
  vec3 shoalLight=mix(vec3(.080,.115,.110),vec3(.072,.140,.126),clearDay);
  vec3 blueWater=mix(vec3(.040,.066,.078),vec3(.0120,.061,.080),clearDay);
  vec3 deep=mix(blueWater,shoalLight,exp(-.27*shelfDepth));
  deep*=1.+.05*windBands+.10*longWind.b;
  // Bed of the bay out to some 120 m: sand in the channels, weed on the
  // ledges. Its tone fades with depth, so the patches belong to the bottom.
  float ledges=texture2D(normalSampler,fetch/92.+vec2(.41,.17)).b*.62+texture2D(normalSampler,fetch.yx/31.+.27).b*.38;
  float weedy=.86*smoothstep(.37,.67,ledges+.10*(longWind.b-.5));
  float showBed=exp(-.10*shelfDepth)*smoothstep(1.,7.,shoreD);
  deep=mix(deep,mix(shoalLight*vec3(1.05,1.06,.99),vec3(.016,.046,.044),weedy),showBed*mix(.45,.95,clearDay));
  vec3 base=mix(deep,vec3(.050,.12,.124)+stones*vec3(.28,.31,.20),shallow);
  // Remove the reference camera's own refracted displacement from
  // the rectified pool sample, keeping the traced rim in its survey frame.
  vec3 sourceRay=refract(normalize(vec3(p.x-81.,-2.,p.y+119.)),vec3(0.,1.,0.),1./1.333);
  vec2 fromSource=bedAt-sourceRay.xz*(column/max(.49,-sourceRay.y));
  // Leave a guard strip at the edge of the photographed bed. Coarse
  // mip levels there would otherwise leak sunlit stone into the water.
  vec2 poolDelta=fromSource-vec2(78.55,-113.71);
  fromSource-=poolDelta*.094*smoothstep(1.24,2.38,length(poolDelta));
  vec2 sourceUV=poolPhotoUV(vec3(fromSource.x,.22,fromSource.y));
  localConfidence*=smoothstep(.0,.03,min(min(sourceUV.x,sourceUV.y),min(1.-sourceUV.x,1.-sourceUV.y)));
  vec3 captured=texture2D(poolColor,sourceUV).rgb;
  vec3 observed=texture2D(observation,reliefUV(p+surfaceNormal.xz*.32)).rgb;
  observed.b*=tidalConfidence(reliefUV(p))*(1.-wing);
  vec3 drowned=mix(deep,vec3(.030,.048,.044)+stones*.040,observed.g*.8);
  base=mix(base,drowned,observed.b*.91);
  float sight=max(.55,-underRay.y);
  column=min(column,mix(6.,shelfDepth+.35,1.-localConfidence));
  float beds=max(atBeach*(1.-smoothstep(0.,1.,outerReach)*.5),1.-smoothstep(1.,24.,shoreD));
  beds*=smoothstep(-6.,-1.,shoreD)*(1.-localConfidence);
  // Two-way path: sunlight down, then the refracted line of sight back up.
  vec3 throughput=exp(-column*vec3(.46,.115,.135)*(1.15+1./sight));
  vec3 turbid=exp(-column*vec3(.62,.50,.47)*(1./sight));
  // Scoured pale gravel near the beach, weed and low ledges further out (162).
  float weed=smoothstep(.49,.60,patches+.10*(stones.g-.16)+.05*gust.g)*smoothstep(1.4,6.,shoreD)*.86;
  vec3 pale=mix(vec3(.172,.160,.118),stones,.62)*vec3(1.62,1.60,1.56)*mix(.62,1.,clearDay);
  vec3 bottom=mix(pale,vec3(.050,.056,.026)*(.5+3.*stones.g),weed);
  // Focused light needs a bed close under the surface. Below two metres
  // the pattern has blurred away.
  vec2 causticUv=(bedAt+sunDirection.xz*column*.66)/1.9;
  float focusA=texture2D(foamAtlas,causticUv+.012*windB+vec2(.040*t,.029*t)).a;
  float focusB=texture2D(foamAtlas,mat2(.92,.73,-.73,.92)*causticUv*.83
    +vec2(.061*t,-.022*t)+.016*crossWind).a;
  float lens=.65*focusA+.35*focusB-.338;
  float nearBed=1.-smoothstep(9.,26.,distanceToSea);
  float sunlight=shadowMask*clearDay*smoothstep(.05,.30,column)*(1.-smoothstep(.55,1.5,column))*nearBed;
  float shaded=1.-shadowMask;
  // A shadow darkens the lit bed. Scattered light in the water column
  // comes from all around and hardly changes.
  bottom*=(1.+1.35*lens*sunlight)*(1.-.58*shaded*clearDay);
  vec3 coastalLight=shoalLight*(1.-.16*shaded);
  vec3 transparentBed=bottom*throughput+coastalLight*(1.-turbid);
  float inlet=1.-smoothstep(8.,32.,length((p-vec2(8.,-1.))*vec2(.85,1.)));
  deep*=1.-.14*shaded;
  base=mix(base,deep,1.-.85*max(shallow,observed.b));
  float band=beds;
  base=mix(base,transparentBed,band);
  vec3 registeredBed=captured*mix(vec3(.46,.62,.66),vec3(.64,.83,.76),clearDay);
  float rimShade=(.54+.46*smoothstep(.02,.53,depth))*(1.-.24*smoothstep(1.88,2.72,length(poolDelta)));
  // Away from the survey eye the original near lip can project across
  // submerged gravel. Hand the occluded edge back to the wet substrate.
  float parallax=smoothstep(.08,.48,length(underTravel-sourceRay.xz/max(.49,-sourceRay.y)));
  float lostRim=smoothstep(1.56,2.48,length(poolDelta))*parallax;
  registeredBed=mix(registeredBed,transparentBed,mix(.21,.94,lostRim))*rimShade;
  base=mix(base,registeredBed,localConfidence*(.76+.24*shallow));
  base*=1.+sunlight*localConfidence*lens*1.88;
  base=mix(base,stones*vec3(.26,.32,.25),closeRock*.59);
  float exposedShelf=smoothstep(.0,.63,lowRidge*(1.-.85*dz));
  base=mix(base,stones*vec3(.115,.119,.098),exposedShelf*.79);
  // The mesh pass already refracts every vertex through a level film.
  // Sample the residual slope and moving height here, in the same world
  // frame as the pool floor. Keep Fresnel reflection and foam above it.
  vec2 poolDx=dFdx(bedAt),poolDy=dFdy(bedAt);
  if(poolVisible>.001&&basin.g>.01&&depth>.07){
   vec3 planeRay=refract(-eyeDirection,vec3(0.,1.,0.),1./1.333);
   vec2 deviation=underTravel-planeRay.xz/max(.5,-planeRay.y);
   vec2 tap=p+deviation*.213+underTravel*dz;
   vec4 ndc=poolClip*vec4(tap.x,0.,tap.y,1.);
   vec2 st=.5+.455*ndc.xy/max(.001,ndc.w);
   vec4 shoal=textureLod(poolLife,vec2(st.x,st.y*.5),0.);
   float shelter=smoothstep(.14,.97,basin.g)*smoothstep(.07,.26,depth)*poolVisible;
   vec2 bedTap=p+deviation*column+underTravel*dz;
   vec4 receiver=poolClip*vec4(bedTap.x,0.,bedTap.y,1.);
   vec2 atBed=.5+.455*receiver.xy/max(.001,receiver.w);
   vec4 shadows=textureLod(poolLife,vec2(atBed.x,.5+.5*atBed.y),0.);
   float closePool=shelter*(1.-smoothstep(2.5,6.,length(cameraPosition-worldPosition.xyz)));
   // Keep the colour registration of the original observation, then
   // bring out small shell fragments as the observer leans in.
   vec3 chips=textureGrad(seabed,bedAt*1.67,poolDx*1.67,poolDy*1.67).rgb;
   mat2 turn=mat2(.6,.8,-.8,.6);
   vec3 sand=textureGrad(seabed,turn*bedAt*3.72,turn*poolDx*3.72,turn*poolDy*3.72).rgb;
   // A film of silt evens the sheltered floor, so the shoal reads against it.
   vec3 silt=textureLod(seabed,bedAt,7.).rgb;
   vec3 stoneColour=mix(silt,.81*chips+.19*sand,.50);
   vec3 gravel=stoneColour*vec3(.65,1.,1.24)*throughput+coastalLight*(1.-throughput);
   gravel*=1.+sunlight*2.16*lens;
   base=mix(base,gravel,.80*closePool);
   float bedBlend=mix(.48,1.,1.-smoothstep(2.,6.1,length(cameraPosition-worldPosition.xyz)));
   base=mix(base,base*(1.-shadows.a)+shadows.rgb,shelter*validUV(atBed)*bedBlend);
   base=mix(base,base*(1.-shoal.a)+shoal.rgb,shelter*validUV(st));
  }
  // Limit near-eye displacement at glancing angles along the passage.
  vec2 planar=mirrorCoord.xy/mirrorCoord.w;
  vec2 guardBand=min(planar,1.-planar);
  float edgeValidity=smoothstep(.0,.067,min(guardBand.x,guardBand.y));
  vec2 sampleAt=planar+distortion*edgeValidity/(1.+6.*invDistance)*1.15;
  vec2 smear=vec2(.001,.0025)*(.7+abs(crest));
  float lee=1.-smoothstep(.44,1.27,length((p-vec2(39.4,-65.4))/vec2(4.9,5.3)));
  float slopeSpread=clamp(length(fwidth(surfaceNormal.xz)),0.,.48);
  float blur=mix(mix(2.3,1.21,clearDay)*(1.-localConfidence*.56)+band*.47,.72,lee)
    +farField*1.5+1.58*slopeSpread;
  // A pixel of rippled sea mirrors a cone of directions: wide to the sides
  // from above, far up into the sky at a distance. Without it the wall of
  // the institute ends on the water in a ruled vertical line.
  float openMirror=(1.-localConfidence)*(1.-lee)*max((1.-.4*band)*smoothstep(.06,.34,eyeDirection.y),.95*smoothstep(12.,52.,distanceToSea));
  float lift=(.15*smoothstep(12.,60.,distanceToSea)+.17*smoothstep(50.,120.,distanceToSea))*(1.-smoothstep(.10,.40,eyeDirection.y));
  sampleAt+=openMirror*edgeValidity*vec2(.085*slope.x-.05*slope.y,.05*slope.y);
  vec3 reflected=.50*textureLod(mirrorSampler,sampleAt,blur).rgb
   +.25*(textureLod(mirrorSampler,sampleAt+smear,blur).rgb+textureLod(mirrorSampler,sampleAt-smear,blur).rgb);
  if(openMirror>.01){
   vec3 cone=vec3(0.);
   for(int k=-3;k<=3;k++){
    float rise=fract(float(k+3)*.618);
    cone+=textureLod(mirrorSampler,clamp(sampleAt+vec2(float(k)*.030,(rise-.35)*.06+rise*lift),.01,.99),4.4).rgb;
   }
   reflected=mix(reflected,cone/7.,.92*openMirror);
  }
  float reflection=mix(.054+reflectance*.59,.024+reflectance*.72,clearDay);
  reflection*=1.-band*.38;
  reflection=mix(reflection,.065+.86*reflectance,lee*.97);
  // Strongly blue sky reflections flatten the depth cue on open water.
  float openWater=(1.-max(band,localConfidence))*(1.-lee);
  // At grazing incidence a facet can see a neighbouring dark wave
  // instead of the bright sky. Do not brighten back-facing normals.
  float reflectedElevation=reflect(-eyeDirection,surfaceNormal).y;
  float visibleSky=smoothstep(-.12-.77*slopeSpread,.10+.49*slopeSpread,reflectedElevation);
  reflection*=mix(1.,.04+.96*visibleSky,(1.-lee)*horizonFade);
  float skyLuma=dot(reflected,vec3(.2126,.7152,.0722));
  vec3 seaReflection=mix(reflected,vec3(skyLuma)*vec3(.76,.92,1.03),.23*openWater);
  // A grazing ray subtends many wave faces. The sky contribution converges
  // to a wide lobe there rather than a high-contrast copy of each cloud.
  float distant=farField*openWater;
  vec3 reducedSky=mix(seaReflection,vec3(.11,.19,.31),distant*mix(.22,.49,clearDay));
  vec3 waterTone=mix(base,reducedSky*vec3(.67,.81,.96),reflection*(1.-.11*openWater-.39*distant));
  // Looking down through the swell (047 and 085) reveals runnels of
  // suspended material near the shoals. Recover colour and wind contrast
  // before the same aerial perspective as the rocks and hulls is applied.
  float clearViewAbove=clearDay*smoothstep(21.,100.,cameraPosition.y);
  float openReach=clearViewAbove*smoothstep(39.,104.,distanceToSea)*(.55+.45*openWater);
  // Expose only an occasional sun-facing facet of the larger wave trains.
  float fragmentSpan=length(fwidth(fetch));
  float windFacet=smoothstep(.66,.81,.37*gust.g+.68*longWind.b+.54*chopA.b);
  float onSwell=windFacet*openReach*(1.-smoothstep(2.4,6.3,fragmentSpan));
  waterTone+=vec3(.38,.44,.49)*onSwell*shadowMask;
  // Attenuate troughs and transmit green light at the thin crest.
  float tipLight=smoothstep(.38,.91,compression+.83*crest)*damp*horizonFade;
  float swellLight=smoothstep(-.18,.08,crest+.28*(compression-.5));
  waterTone*=.90+.10*swellLight;
  waterTone*=mix(vec3(1.),vec3(.51,.61,.69),exposedShelf);
  waterTone+=tipLight*vec3(.002,.008,.007)*shadowMask*(.47+.53*clearDay);
  float fineGlint=smoothstep(.09,.44,micro.x-micro.y*.65+tiny.y*.11)*shadowMask;
  waterTone+=band*(1.-lee*.89)*vec3(.022,.024,.022)*fineGlint*(.38+.62*clearDay);
  float pinch=dot(normalize(sunDirection+eyeDirection),surfaceNormal);
  // Finite solar disc with an unresolved roughness lobe. The peak
  // narrows towards the camera, conserving average reflected power.
  float variance=mix(.018,.0018,resolved)+.16*slopeSpread*slopeSpread;
  float highlight=variance/max(.000001,pow(1.-pinch*pinch*(1.-variance),2.));
  waterTone+=vec3(1.,.957,.88)*highlight*.016*shadowMask*clearDay*(1.-warmLight);
  float flecks=smoothstep(.64,.94,compression+.34*gust.x+.27*longWind.b);
  float beam=pow(max(0.,pinch),24.);
  waterTone+=distantWeight*shadowMask*clearDay*flecks*beam*vec3(1.16,1.17,1.20)*(1.-warmLight);
  if(warmLight>.5){
   // Near grazing incidence the brightest streak is formed by small
   // facets inclined to bisect the incoming and outgoing rays. Resolve
   // it on the same animated normal as the reflection of the sky.
   float alignment=dot(normalize(-eyeDirection.xz),normalize(sunDirection.xz));
   float scatter=exp(-max(0.,1.-alignment)*33.);
   float lane=exp(-max(0.,1.-alignment)*315.);
   float glint=pow(max(0.,pinch),82.);
   float brokenPath=lane*pow(clamp(flecks*.61+.35+.39*clamp(2.5*surfaceNormal.x,-1.,1.),0.,1.),2.);
   float duskClear=shadowMask*(1.-.69*lee);
   float grazing=1.-smoothstep(.005,.62,eyeDirection.y);
   waterTone*=vec3(.44,.35,.34);
   waterTone+=min(seaReflection,vec3(2.5,1.08,.57))*mix(.06,.24,grazing);
   waterTone+=vec3(.44,.15,.043)*scatter*(.15+.85*grazing)*(.56+.44*flecks)*duskClear;
   waterTone+=vec3(1.,.42,.106)*(min(13.,highlight*.024)+glint*1.7+brokenPath*1.96)*duskClear;
  }
  vec2 drift=vec2(time*.15,-time*.049);
  vec2 warp=texture2D(foamAtlas,p*.057+drift*.035).gb-.5;
  vec2 ebb=warp*.12+vec2(.061*waveRun,.029*crest)*rippleLife;
  vec3 froth=texture2D(foamAtlas,p*.34+ebb+drift*.11).rgb;
  vec3 sprayFilm=texture2D(foamAtlas,p.yx*1.31+warp*.052+drift*.15).rgb;
  froth.r*=.46+.54*sprayFilm.g;
  vec3 spray=texture2D(spindrift,roll/vec2(8.,4.)+warp*.18-drift*.043).rgb;
  float wavelet=texture2D(spindrift,roll/vec2(5.4,1.9)+micro*.13-drift*.063).b;
  float scattered=texture2D(spindrift,roll.yx/vec2(3.8,1.3)-tiny*.09+drift*.037).b;
  float silver=smoothstep(.57,.87,.70*wavelet+.30*scattered);
  float striation=dot(slope,vec2(.82,-.37));
  waterTone*=1.+(1.-lee*.70)*(wavelet-.5)*(.02+.05*band);
  waterTone*=1.+clamp(striation,-.34,.34)*(.62+.28*clearDay)*rippleLife;
  waterTone+=band*(1.-lee*.84)*vec3(.020,.024,.022)*silver*(.57+.43*clearDay);
  float broken=smoothstep(-.12,.27,crest+warp.y*.19);
  float wash=1.-smoothstep(.04,.57,abs(zbed-dz+.09+.12*warp.x));
  float shoalWave=shelf.g*(1.-shelf.b)*smoothstep(-.04,.30,crest+warp.x*.16);
  float cresting=smoothstep(.24,.39,crest)*(.10+.27*froth.g);
  float plume=(wash*(.14+.78*broken)+shoalWave*.58)*(1.-.87*localConfidence);
  plume*=.66+.55*spray.g;
  vec2 gaps=distanceToPiles(p);
  float contact=min(gaps.x,gaps.y);
  float boil=1.86*runupWave.y+1.16*runupWave.z;
  float nearPile=exp(-contact*1.78);
  waterTone*=1.-.32*nearPile;
  float shoalBreak=smoothstep(.27,.92,shelf.g)*pow(1.-shelf.b,2.)*(.22+.78*broken);
  float foam=clamp((plume+cresting)*(.18*froth.g+.53*froth.r+.68*spray.r)+plume*plume*.10+shoalBreak*(.02+.77*spray.g),0.,.93);
  // Preserve the *extent* of the aerial breakers while the rising front
  // crosses their shallow shelf. Filter against the real pixel footprint,
  // not the derivatives of the turbulent coordinates.
  float arrival=.483*fetch.x-.142*fetch.y+t*1.31+1.28*sin(.39*roll.y+.093*roll.x+t*.37);
  float comb=sin(arrival+.73*warp.x+.67*gust.b);
  float surgeHead=smoothstep(.44,.979,comb);
  float aerated=smoothstep(.1,.86,sin(arrival-1.34+.65*warp.y));
  float resolvedFront=1.-smoothstep(1.1,4.8,pixelWidth);
  vec2 displaced=p+vec2(.85,-.24)*sin(.85*t+p.y*.041)+warp*1.23+driftWave*.96;
  float measured=textureGrad(observation,reliefUV(displaced),footprintX/300.,footprintY/300.).r;
  float smallSpray=texture2D(spindrift,roll/vec2(1.9,.98)-drift*.16+warp*.062).r;
  float collapseMask=.44*spray.g+.29*smallSpray+.27*froth.r;
  float tornEdge=smoothstep(.21,.71,collapseMask+.19*longWind.b+.24*warp.y);
  float wake=mix(.34,.065+.81*surgeHead+.29*aerated,resolvedFront);
  float observedFoam=smoothstep(.021,.73,measured)*(.066+.79*tornEdge)*wake;
  observedFoam+=measured*(.041+.19*spray.r)*(.52+.48*broken);
  float overhead=smoothstep(18.,116.,cameraPosition.y);
  foam=mix(foam,clamp(observedFoam+foam*.16,0.,.94),observed.b*(1.-localConfidence)*mix(.27,.98,overhead));
  vec2 reefLine=(p-vec2(71.,-103.))/vec2(21.,7.);
  foam*=1.-clearDay*.51*exp(-dot(reefLine,reefLine));
  float reefSurge=smoothstep(.31,.84,lowRidge+.31*warp.x+.15*windA.x);
  float lipBreak=smoothstep(.21,.74,.51*spray.g+.44*froth.r+.38*smallSpray);
  foam=clamp(foam+reefSurge*lipBreak*(.22+.57*broken),0.,.95);
  float pulse=crest+.115*warp.x+.17*(spray.g-.35);
  float swash=1.-smoothstep(.025,.20,abs(landDepth-.09-pulse*.61-.14*warp.y));
  float veil=exp(-max(0.,landDepth)*1.62)*(.43+.57*spray.g)*(1.-localConfidence);
  waterTone=mix(waterTone,vec3(.20,.23,.21),veil*.33*(1.-beachSide));
  foam=clamp(foam+swash*(1.-localConfidence)*(.028+.45*spray.r+.19*froth.r)*(.57+.43*broken)*(1.-beachSide),0.,.93);
  vec2 bankUV=(p-vec2(25.,-79.))/vec2(30.,29.);
  vec3 chosenBank=texture2D(selectedBank,bankUV).rgb;
  float chosen=chosenBank.g*validUV(bankUV)*(1.-channel);
  float bankHeight=chosenBank.r*2.4-1.6;
  float shoalThickness=max(0.,dz-bankHeight);
  float farFromCrown=1.-smoothstep(.019,.125,abs(dz-bankHeight));
  float rewet=farFromCrown*chosen*(.07+.69*smallSpray)*(.22+.78*broken)*(1.-lee*.93);
  waterTone*=1.-chosen*exp(-shoalThickness*7.8)*.19;
  if(lee>.015){
   // Resolve contact shadows and reflected occupancy inside the rock notch from
   // the same relief as the mesh. Their paths change with the sun, normal and eye.
   vec3 reflectRay=reflect(-eyeDirection,surfaceNormal);
   float shadow=0.,covered=0.;
   for(int probe=1;probe<=7;probe++){
    float d=.064*float(probe*probe)+.035;
    float litHeight=rockHeight(p+sunDirection.xz*d);
    float reflectionHeight=rockHeight(p+reflectRay.xz*d);
    shadow=max(shadow,smoothstep(.01,.12,litHeight-(dz+sunDirection.y*d)));
    covered=max(covered,smoothstep(.008,.10,reflectionHeight-(dz+max(.02,reflectRay.y)*d)));
   }
   float occlusion=clamp((textureLod(selectedBank,bankUV,0.).a-.28)/.72,0.,1.);
   vec3 dampBed=stones*vec3(.31,.39,.33)*(.87+.18*ripB.b);
   vec3 pocket=mix(dampBed,vec3(.021,.061,.069),smoothstep(.14,.93,column));
   pocket*=1.-.31*occlusion-.22*shadow*clearDay;
   float reflectedLuma=dot(reflected,vec3(.24,.62,.14));
   vec3 softened=mix(reflected,vec3(reflectedLuma),.36);
   // A reflected ray blocked by the actual shoulder cannot see bright
   // sky from behind the planar reflection's near clipping plane.
   vec3 mirrored=mix(softened*.82,min(softened,vec3(.16,.14,.11))*vec3(.52,.54,.50),covered);
   float fres=.055+.87*reflectance;
   waterTone=mix(waterTone,mix(pocket,mirrored,max(fres,.51*covered)),lee);
  }
  float offshore=smoothstep(4.,20.,shoreD)*(1.-localConfidence)*(1.-shelf.b);
  float advancing=smoothstep(.74,.985,sin(swellPhase(fetch,t)+.43*warp.y+.24*windA.x+1.65*gust.r));
  float gustBand=.5+.5*sin(p.x*.059+p.y*.036+t*.27);
  float capPatch=smoothstep(.34,.78,.53*smallSpray+.41*spray.g+.20*ripA.b);
  // A whitecap only tips where the long swell and short crests coincide.
  // The mapped offshore breakers already provide the broader white patches.
  float tipping=smoothstep(.035,.24,crest+.105*warp.x+.036*waveRun);
  float torn=smoothstep(.58,.88,compression+.24*(spray.g-.30));
  float cap=advancing*smoothstep(.39,.88,gustBand)*capPatch*tipping*mix(.66,.21,clearDay)*(.32+1.24*torn);
  // Sparse white caps on the open reach. Wide distant pixels see the
  // area-averaged coverage instead of stretched one-pixel white stripes.
  float sporadic=smoothstep(.26,.47,.47*longWind.b+.57*gust.b+.18*warp.x+.25*(compression-.53));
  cap+=distantWeight*sporadic*(.36+.64*tornEdge)*(.25+.75*surgeHead)*mix(.84,.39,clearDay);
  foam=clamp(foam+offshore*cap*resolvedFront,0.,.94);
  // Foam is a coverage that opens along the walls of a lace, from white
  // through a net to threads. Far pixels keep the plain average.
  vec2 drag=vec2(.05*sin(t*.31+p.y*.2),.021*t)+warp*.20;
  vec2 laceAt=(p+drag)/4.1;
  vec3 laceA=texture2D(lace,laceAt).rgb,laceB=texture2D(lace,mat2(.83,.56,-.56,.83)*laceAt*2.63+.37).rgb;
  float netFar=smoothstep(.05,.30,pixelWidth);
  float net=.60*laceA.r+.26*laceB.r+.14*laceB.g;
  foam=max(0.,foam-.10)*mix(.95,.80,clearDay)*(1.-.9*beachSide*(1.-smoothstep(3.5,8.,shoreD)));
  foam=mix(smoothstep(1.-foam,1.24-foam,net+.05),foam*.8,netFar);
  float phase=swashPhase(p,t,shoreD),rising=.5+.5*cos(phase),rolling=shorePulse(phase)*(.30+.70*spray.g);
  float behind=surf.y,spilled=surf.z;
  vec3 ragged=texture2D(lace,vec2(p.y*.083+t*.013,.31+p.x*.03)).rgb;
  float tear=.34*(ragged.r-.5)+.20*(laceB.g-.5)+.22*warp.x+.16*(laceA.r-.5);
  // The roller: a ragged white front on the steep landward face, thin
  // where the crest has only just tipped, wide where it has collapsed.
  float girth=spilled*(.35+.65*ragged.g);
  float roller=smoothstep(.10,.42,spilled)*smoothstep(-.16-.34*girth,-.02-.24*girth,behind+.5*tear)*(1.-smoothstep(.02,.20+.42*girth,behind+1.5*tear));
  // Aerated water left behind drains into a net within two seconds.
  float wakeLace=spilled*smoothstep(-.05,.20,behind+tear)*exp(-max(0.,behind-.1)*.50);
  float oldLace=beachSide*(1.-smoothstep(1.6,5.2,shoreD+2.*warp.x))*smoothstep(-.1,.16,landDepth)*(.13+.20*longWind.b+.16*rising);
  // Edge of the sheet on the sand: a thread while it climbs, broken threads as it drains.
  float sheetZone=beachSide*(1.-smoothstep(.10,.34,landDepth))*(1.-localConfidence);
  float climbing=smoothstep(-.2,.6,cos(phase-.35));
  float lipLine=sheetZone*(1.-smoothstep(.010,.050+.03*laceB.g,abs(landDepth-.030-.03*laceA.r)))*mix(.30,.92,climbing);
  float cover=clamp(max(max(wakeLace*.80,oldLace),lipLine*.85),0.,.97);
  float beachFoam=smoothstep(1.-cover,1.22-cover,mix(net,.55*laceA.b+.30*laceB.r+.15*laceB.g,sheetZone));
  beachFoam=mix(beachFoam,cover*.72,netFar)*(.70+.30*laceB.g);
  float white=roller*(.42+.58*smoothstep(.18,.62,.6*laceB.g+.45*laceA.r+.25*roller));
  beachFoam=max(beachFoam,white);
  // Before it breaks the thin crest transmits light; the face below is darker and clear.
  float unbroken=beachSide*(1.-spilled)*smoothstep(.05,.16,surf.x);
  waterTone+=unbroken*vec3(.018,.075,.058)*(1.-smoothstep(.0,.55,abs(behind+.10)))*(.35+.65*clearDay)*(1.-.45*shaded);
  waterTone*=1.-.26*beachSide*smoothstep(.04,.14,surf.x+.05)*smoothstep(-.75,-.25,behind)*(1.-smoothstep(-.25,-.02,behind));
  float lifting=beachSide*roller;
  float collapse=smoothstep(.2,.7,net);
  float curlLip=1.-smoothstep(.018,.158,abs(landDepth-.073+.13*warp.x+.09*froth.g));
  foam=clamp(max(foam*(1.-lee*.95)+rewet,beachFoam*(1.-lee)),0.,.97);
  // Flood, then drain through the actual gaps. Red is the local crown,
  // green the wider envelope of the broken ledge and the slip boulders.
  float breaking=sin(incomingPhase(p,t));
  float flood=smoothstep(-.45,.93,breaking+.46*warp.x);
  float swirl=smoothstep(.32,.82,.48*smallSpray+.31*froth.r+.30*spray.g);
  float pocket=block.g*(1.-smoothstep(.18,.60,blockDepth-.18*warp.x));
  float aeration=swirl*(.58*pocket+.49*closeRock)*(.12+.88*flood);
  waterTone*=1.-closeRock*vec3(.43,.37,.40);
  foam=clamp(foam*(1.-.30*block.g)+aeration,0.,.92);
  // Swash thins out onto the damp gravel. The edge is broken up at the
  // scale of individual stones instead of exposing the underlying grid.
  float edgeNoise=(sprayFilm.g-.51)*.033+warp.x*.016+.012*(wavelet-.5);
  float strandFilm=(1.-smoothstep(.015,.15,landDepth-edgeNoise))*(1.-localConfidence);
  float bubbles=smoothstep(.13,.72,.31*sprayFilm.r+.25*sprayFilm.g+.23*froth.r+.19*wavelet);
  // Away from the beach the old thin contact line of the reef and yard stays.
  float reefSide=1.-beachSide;
  float laceEdge=smoothstep(.31,.62,.33*sprayFilm.r+.27*spray.r+.41*smallSpray+.33*froth.r);
  float reefFilm=reefSide*strandFilm,streak=clamp(.31*smallSpray+.55*bubbles+.16*froth.g-.05,0.,1.);
  foam=mix(foam,.018+.28*streak*(.21+.79*rising),reefFilm);
  foam=clamp(foam+reefSide*shoreInside*curlLip*streak*(.11+.5*rising),0.,.97);
  // Whitewater gathers in pockets below the footing and tears into
  // long threads as the pressure releases. Allow dark water between.
  vec2 sheetX=dFdx(p),sheetY=dFdy(p);
  if(contact<2.6){
   vec2 sheet=p+vec2(.21*runupWave.z-.11*runupWave.y,.08*windB.x)+.033*windA;
   vec3 cells=textureGrad(foamAtlas,sheet*2.2+drift*.27,sheetX*2.2,sheetY*2.2).rgb;
   float spume=clamp(.27*froth.g+.43*smallSpray+.27*froth.r+.19*sprayFilm.r+.18*cells.r,0.,1.);
   float bubblesAtFoot=smoothstep(.39,.74,spume+.15*runupWave.y+.09*warp.x);
   float tongue=nearPile*(.14+.39*broken)+boil*(.25+.67*nearPile);
   float voids=smoothstep(.42,.84,cells.g+.17*sprayFilm.r);
   float cover=smoothstep(.05,1.78,tongue);
   foam=clamp(foam+tongue*(.061+.73*bubblesAtFoot),0.,.94);
   foam*=1.-cover*(.32*voids+.08*abs(cells.b-.5));
  }
  // Open water breaks over the seaward ledges. The sheltered interior
  // only retains fine bubbles against the dark lip of the pool.
  float quiet=smoothstep(.38,.96,basin.b);
  float fringe=(1.-smoothstep(.012,.10,abs(zbed-dz)))*laceEdge*(.023+.074*broken);
  foam=mix(foam,foam*.029+fringe,quiet);
  // Light is absorbed near vertical cuts in the tidal pool. Probe
  // around the incoming ray on the same height tile as the rock mesh.
  if(basin.b>.01&&distance(p,vec2(78.55,-113.71))<3.15){
   vec2 outward=normalize(p-vec2(78.56,-113.72)+vec2(.0001));
   float nearLip=textureLod(poolShape,local+outward*(.115/24.),0.).r*2.4-1.6;
   float backWall=textureLod(poolShape,local+outward*(.31/24.),0.).r*2.4-1.6;
   float ring=smoothstep(-.31,.13,nearLip+.047*warp.x);
   float ledgeShade=smoothstep(-.37,.20,backWall+.064*warp.y);
   float shadedWall=basin.b*(.24*ledgeShade+.33*ring);
   waterTone*=1.-shadedWall*vec3(.83,.71,.68);
   float inletTrace=smoothstep(.27,.71,.31*sprayFilm.r+.39*froth.r+.32*smallSpray);
   float exchange=smoothstep(.01,.16,sillDepth(p));
   foam=clamp(foam+basin.b*inletTrace*(.016*ring+.21*exchange*exchangePulse),.0,.94);
  }
  waterTone=mix(waterTone,stones*vec3(.57,.57,.49),reefFilm*(.71-.48*shoreInside));
  // Expose real grain through the last centimetres of water. Whitewater
  // remains visible longer on the advancing front than in the backwash.
  float optical=(landDepth+edgeNoise*smoothstep(.0,.04,landDepth))/max(.74,eyeDirection.y);
  float film=mix(.295,.157,rising);
  float thin=smoothstep(.003,film,optical);
  thin+=foam*.57*(1.-thin)*smoothstep(.0,.057,optical);
  float coverage=mix(1.,thin,shoreInside*(1.-localConfidence));
  // Thin film may reveal the sand immediately underneath, never a rock
  // metres behind it. At a low grazing angle the unrefracted ray can
  // miss the beach entirely. Probe the next few centimetres of bed and
  // attenuate that long path before it exposes a submerged ledge.
  if(shoreInside>.01&&eyeDirection.y<.55&&coverage<.999&&(reachSouth>.0||validUV(bankUV)>.0)){
   vec2 probe=p-.19*eyeDirection.xz;
   float depthHere=p.y< -126.?textureLod(terrainDepth,southUV(probe),0.).a:
    textureLod(terrainDepth,beachUV(probe),0.).b;
   float gap=dz-.19*eyeDirection.y-(1.8*depthHere-.6);
   float miss=smoothstep(-.016,.024,gap)*(1.-smoothstep(.34,.55,eyeDirection.y));
   coverage=mix(coverage,1.,miss*shoreInside);
  }
  float submerged=smoothstep(.002,.48,max(.0,blockDepth+edgeNoise)/max(.61,eyeDirection.y));
  float bedLip=(1.-smoothstep(.018,.123,abs(blockDepth-.044+edgeNoise)))*(.28+.72*broken);
  foam=mix(foam,foam*.17+.49*bedLip*laceEdge+.16*runupWave.y,northBed);
  vec3 bayFilm=mix(vec3(.016,.049,.061),reflected*.42,.115+.74*reflection);
  waterTone=mix(waterTone,bayFilm*(1.-.32*nearPile),northBed);
  float skylight=clamp(.085+.76*reflection+.91*foam,.0,1.);
  coverage=mix(coverage,mix(skylight,1.,submerged),northBed);
  // Light the bubbles as a rough diffuse layer at the actual wave
  // normal. A shadow across the inlet also cuts the solar contribution.
  float diffuseFoam=max(.0,dot(surfaceNormal,sunDirection));
  float sunOnFoam=(.44+.92*diffuseFoam+.30*lifting)*clearDay*shadowMask;
  vec3 whitening=(vec3(.49,.57,.63)*(1.-shaded*.41)+vec3(.57,.55,.49)*sunOnFoam)
    *(.77+.26*bubbles+.12*compression);
  // Contact occlusion in the sheltered slit also attenuates the sky seam
  // where the planar mirror clips the base of a rock.
  waterTone*=1.-.61*lee*chosen*exp(-shoalThickness*6.);
  whitening*=mix(vec3(1.),vec3(.67,.49,.405),warmLight);
  vec3 spec=specularLight*shadowMask*mix(.025,.067,clearDay);
  vec3 outgoingLight=mix(waterTone+spec*mix(vec3(1.),vec3(.94,.41,.14),warmLight),whitening,foam);
 `)
 mat.fragmentShader=mat.fragmentShader.replace('gl_FragColor = vec4( outgoingLight, alpha );',
  'gl_FragColor=vec4(outgoingLight,coverage);')
 // Match the distant sea to the subdued lower band of the photographed sky.
 mat.fragmentShader=mat.fragmentShader.replace('#include <fog_fragment>',marineFog)
 return {water,nm,shallows:maps.relief,bed,maps:{...maps,terrainDepth},day(value:boolean){mat.uniforms.clearDay.value=value?1:0}}
}
