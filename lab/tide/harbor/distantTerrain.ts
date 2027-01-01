import * as T from 'three'
import data from './geography.json'
import district from './distant-district.webp'
import compactDistrict from './distant-district-small.webp'

export const districtRaster=()=>matchMedia('(pointer: coarse)').matches||innerWidth<650?compactDistrict:district

// The landward road visible on 085 follows the coastal railway past the
// pedestrian bridge. Width, median, paint and the two ends are inferred.
// Work in the existing survey metres, without changing any visitor datum.
export const avenue={x:-293.25,z:62.23,dx:-.72514,dz:.68860}
// Continue around the two rail curves. Coefficients were fitted to
// the existing survey polyline on either side of the pedestrian bridge.
function boulevardOffset(t:number){
 const south=Math.max(0,-t-286),north=Math.max(0,t-385)
 // The inner bridge supports are 27.77 and 56.56 m from the
 // railway datum. Keep the carriageways under the level deck, clear
 // of the turning landing and the two pedestrian ramps.
 const span=24.06*(1-T.MathUtils.smoothstep(Math.abs(t),90,315))
 // Leave the south corner of the visitor mesh outside the outer tyre.
 const setback=2.7*(1-T.MathUtils.smoothstep(Math.abs(t+345),14,66))
 return 18.1+span+setback-.009*Math.min(t,0)+.00069*south*south+.000755*north*north
}
export function boulevard(t:number,offset:number){
 const {x,z,dx,dz}=avenue
 const d=boulevardOffset(t)+offset
 return [x+dx*t-dz*d,z+dz*t+dx*d]
}
export function inAvenue(x:number,z:number){
 const dx=x-avenue.x,dz=z-avenue.z
 const along=dx*avenue.dx+dz*avenue.dz
 const cross=dz*avenue.dx-dx*avenue.dz
 return along> -912&&along<828&&Math.abs(cross-boulevardOffset(along))<10.8
}

// Include the half-diagonal of a 20 m DEM cell. Otherwise a single
// shoulder vertex can throw an entire lane up the railway embankment.
export function roadCells(x:number,z:number){
 const dx=x-avenue.x,dz=z-avenue.z
 const along=dx*avenue.dx+dz*avenue.dz
 return along> -693&&along<642&&Math.abs(dz*avenue.dx-dx*avenue.dz-boulevardOffset(along))<24
}

// Follow the surveyed grade in 42 m sections rather than copying
// small abrupt changes of the raw DEM onto the dual carriageway.
const section=42
const heights=Array.from({length:46},(_,i)=>{
 const t=(i-23)*section
 let total=0
 for(const sample of [-16,-7,0,7,16]){
  const [x,z]=boulevard(t+sample,0)
  const u=Math.round((x-data.x0)/data.step),v=Math.round((z-data.z0)/data.step)
  total+=data.terrain[u+data.width*v]
 }
 return Math.max(2.1,.02*total)
})
const datum=heights.map((h,i)=>.5*h+.25*((heights[i-1]??h)+(heights[i+1]??h)))
export function roadGrade(x:number,z:number,ground:number){
 // Preserve the walkable patch and its outer support vertices even
 // where the broad railway terrace overlaps its edge in map metres.
 const px=(x-9)*.78801075+(z-6)*.61566148,pz=-(x-9)*.61566148+(z-6)*.78801075
 if(px>=-168&&pz>=-115&&pz<=67)return ground
 const dx=x-avenue.x,dz=z-avenue.z
 const t=dx*avenue.dx+dz*avenue.dz
 if(t< -888||t>803||ground<.95)return ground
 const d=dz*avenue.dx-dx*avenue.dz-boulevardOffset(t)
 if(Math.abs(d)>27)return ground
 // Evaluate the roof-contaminated DEM as a cubic B-spline; do not let
 // sharp changes at sample boundaries bend a bus across its two axles.
 const frame=23+t/section,i=Math.floor(frame),u=frame-i,v=1-u
 const h=(v*v*v*datum[i-1]+(4-6*u*u+3*u*u*u)*datum[i]
   +(4-6*v*v+3*v*v*v)*datum[i+1]+u*u*u*datum[i+2])/6
 // Preserve the rail bench on the seaward side. The far southern turn
 // converges on the track beyond the drivable segment; taper before it.
 // The raised stop platforms occupy a wider shelf at the bridge.
 // The rail alignment is over 30 m away here, leaving both grades room.
 const platforms=1-T.MathUtils.smoothstep(Math.abs(t),164,233)
 const blend=T.MathUtils.smoothstep(t,-710,-663)*(1-T.MathUtils.smoothstep(t,663,753))
   *T.MathUtils.smoothstep(d,-12.55-9*platforms,-9.45-5*platforms)
   *(1-T.MathUtils.smoothstep(d,10.4+4*platforms,27))
 return T.MathUtils.lerp(ground,h+.014*d,blend)
}
export function districtMaterial(mat:T.MeshStandardMaterial,survey:T.Texture){
 // Non-colour raster, red shadows, green hardstanding, blue dry habitat.
 survey.flipY=false;survey.anisotropy=8
 mat.userData.distantDistrict=survey
 const before=mat.onBeforeCompile,base=mat.customProgramCacheKey()
 mat.customProgramCacheKey=()=>base+'/distant-district'
 mat.onBeforeCompile=(shader,renderer)=>{
  before.call(mat,shader,renderer)
  shader.uniforms.distantDistrict={value:survey}
  shader.vertexShader='varying float hillAltitude;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   hillAltitude=position.y;`)
  shader.fragmentShader='varying float hillAltitude;uniform sampler2D distantDistrict;\n'+shader.fragmentShader
   .replace('#include <alphamap_fragment>',`
    vec2 districtUV=(land+vec2(1640.,1170.))/2048.;
    vec2 insideDistrict=min(districtUV,1.-districtUV);
    float distanceBand=smoothstep(107.,212.,length(land));
    float regional=distanceBand*smoothstep(.0,.062,min(insideDistrict.x,insideDistrict.y));
    vec3 survey=texture2D(distantDistrict,districtUV).rgb;
    float dryCover=mix(.47,survey.b,regional);
    float dryRoads=1.-smoothstep(.19,.49,survey.g);
    float settlement=regional*smoothstep(.29,.77,survey.g);
    float sunWall=regional*smoothstep(.07,.86,survey.r);
    // Enter the hills through the dry grass. A finite set of texture
    // rotations alone produces a visible metre grid at long focal lengths.
    // The unwrapped field controls the exposure of whole heaths.
    float coastMask=smoothstep(.13,2.5,hillAltitude);
    float pasture=regional*coastMask;
    float stones=smoothstep(.52,.95,dryCover+.23*groundPatch);
    float wetGully=1.-smoothstep(.07,.59,dryCover+.08*leaves.g);
    float rockFace=smoothstep(.02,.13,1.-abs((normalize(vNormal)*mat3(viewMatrix)).y));
    vec3 dry=vec3(.136,.118,.058);
    vec3 maquis=vec3(.028,.049,.018);
    vec3 olive=mix(dry,maquis,wetGully*.91);
    vec3 pale=mix(vec3(.174,.153,.105),vec3(.238,.212,.159),stones);
    vec3 slopeTint=mix(olive,pale,clamp(stones*.58+rockFace*.67,0.,.86));
    float mottled=clamp(.51+1.52*pebbles.g+.87*shingle.r+.79*grass.g+.64*leaves.g,.53,1.66);
    vec2 erosionUV=vec2(.071*land.x+.093*land.y,.044*land.x-.036*land.y)+vec2(.24*dryCover,.43*shingle.r);
    float rubble=texture(grainSheet,vec3(erosionUV,1.),-1.7).r;
    float dryStone=smoothstep(.52,.86,dryCover+.92*(rubble-.16));
    float debris=texture(grainSheet,vec3(land*.021+vec2(dryCover*.19),0.),-1.6).g;
    float ravine=clamp(1.94*survey.b-.49,0.,1.);
    float salt=clamp(.38+1.33*debris+2.45*rubble+.31*dryCover,.42,1.67);
    float mineralLine=hillAltitude*.29+dryCover*.69+.21*debris+.078*cos(land.y*.15);
    float sheet=abs(fract(mineralLine)-.5);
    float lip=(1.-smoothstep(.03,.24,sheet))*(1.-smoothstep(.18,1.1,fwidth(mineralLine)));
    float exposure=clamp(.071+.89*rockFace+.67*dryStone,0.,1.)*smoothstep(10.,34.,hillAltitude);
    slopeTint*=mottled*mix(.66+.39*ravine,1.11,dryStone)*salt;
    slopeTint=mix(slopeTint,vec3(.080,.092,.046)*salt,.81*(1.-dryRoads));
    slopeTint*=mix(1.,clamp(.33+2.64*rubble+1.71*debris,.49,1.54),exposure);
    slopeTint=mix(slopeTint,vec3(.276,.234,.166)*salt,lip*exposure*.43);
    // Closed evergreen maquis of the western Carmel (011, 087, 119, 138): crowns
    // two to six metres wide with pale limestone showing in the gaps.
    float texel=length(fwidth(land)),fineCrown=1.-smoothstep(.5,2.6,texel);
    float heath=.36*fieldNoise(land*.021+5.)+.34*fieldNoise(land*.083+17.)+.30*mix(.5,fieldNoise(land*.29+41.),fineCrown);
    float growth=smoothstep(.31,.41,heath+.10*(wetGully-.42)-.05*rockFace)*smoothstep(4.,10.,hillAltitude)*dryRoads;
    float dome=fieldNoise(land*.36+3.)-fieldNoise(land*.36+vec2(3.34,2.72));
    vec3 canopy=mix(vec3(.004,.008,.003),vec3(.017,.024,.009),fieldNoise(land*.047+71.))*mix(1.,clamp(1.+1.7*dome,.45,1.7),fineCrown);
    slopeTint=mix(slopeTint*mix(vec3(1.),vec3(.56,.58,.60),smoothstep(5.,18.,hillAltitude)),canopy,.95*growth);
    diffuseColor.rgb=mix(diffuseColor.rgb,slopeTint,pasture*max(.56+.33*hillside,.97*growth));
    vec3 pavement=mix(vec3(.141,.134,.118),vec3(.049,.053,.057),smoothstep(.56,.88,survey.g));
    pavement*=.53+.38*grit+.31*groundPatch+.67*debris;
    diffuseColor.rgb=mix(diffuseColor.rgb,pavement,settlement*.92);
    vec2 deltaRoad=land-vec2(-293.25,62.23);
    float reach=dot(deltaRoad,vec2(-.72514,.68860));
    float south=max(0.,-reach-286.),north=max(0.,reach-385.);
    float spanOffset=24.06*(1.-smoothstep(90.,315.,abs(reach)));
    float setback=2.7*(1.-smoothstep(14.,66.,abs(reach+345.)));
    float bend=spanOffset+setback+.00069*south*south+.000755*north*north;
    float side=dot(deltaRoad,vec2(-.68860,-.72514))-18.1+.009*min(reach,0.)-bend;
    float shoulder=abs(side);
    float aa=clamp(.62*fwidth(side),.04,2.35);
    float access=smoothstep(-917.,-733.,reach)*(1.-smoothstep(678.,832.,reach))*smoothstep(.3,1.4,hillAltitude);
    float planted=access*(1.-smoothstep(10.,17.,shoulder));
    float tarmac=1.-smoothstep(8.35-aa,8.35+aa,shoulder);
    float median=1.-smoothstep(.77-aa,.77+aa,shoulder);
    // Rob Tuytel, Aerial Asphalt 01, Poly Haven (CC0). Two differently
    // rotated surveys of aggregate break up repeats near the lane edges.
    vec2 roadUv=vec2(reach*.033+side*.0013,side*.033+.028*sin(reach*.051)+.48);
    vec2 roadDx=dFdx(roadUv),roadDy=dFdy(roadUv);
    float roadAA=max(.001,fwidth(reach));
    float drive=planted*tarmac*(1.-median),chips=0.,paintCover=0.;
    if(planted>.001){
     float gritRoad=pow(textureGrad(fieldSoils,vec3(roadUv,0.),roadDx,roadDy).a,2.2);
     mat2 turnRoad=mat2(4.35,2.77,-2.77,4.35);
     float pebbleRoad=pow(textureGrad(fieldSoils,vec3(turnRoad*roadUv,0.),turnRoad*roadDx,turnRoad*roadDy).a,2.2);
     chips=clamp(5.7*gritRoad+2.55*pebbleRoad,.33,2.11);
     float aggregate=clamp(.31+.79*chips,.53,1.57);
     float wheelPath=abs(abs(fract((shoulder-.79)/3.76)-.5)-.202);
     float polished=1.-smoothstep(.011,.092+aa*.13,wheelPath);
     vec3 lane=vec3(.034,.041,.047)*aggregate*(.93+.75*debris+.09*groundPatch);
     lane*=1.-.175*polished;
     // Worn white dashes, narrow median edge, faded yellow outer line.
     float line=1.-smoothstep(.054,.054+aa,abs(shoulder-4.55));
     float dash=1.-smoothstep(.136,.16+roadAA*.026,abs(fract(reach*.083)-.5));
     dash=mix(.32,dash,1.-smoothstep(.82,3.21,roadAA));
     float inner=1.-smoothstep(.034,.043+aa,abs(shoulder-.986));
     float outside=1.-smoothstep(.052,.058+aa,abs(shoulder-8.164));
     float pigment=clamp(.35+.5*aggregate+.21*groundPatch,.46,1.)*min(.88,.112/aa);
     paintCover=max(line*dash,inner)*pigment;
     lane=mix(lane,vec3(.354,.358,.344),paintCover);
     lane=mix(lane,vec3(.482,.309,.057),outside*pigment);
     lane*=1.-.23*(1.-smoothstep(.014,.15+aa,abs(shoulder-4.626)));
     lane*=1.-.21*(1.-smoothstep(.12,.8,abs(shoulder-8.32)));
     vec3 vergeBase=mix(vec3(.107,.114,.056),vec3(.172,.150,.112),.65*mottled);
     vergeBase*=.41+.41*aggregate+.55*dryStone+1.19*debris;
     vec3 roadBase=mix(vergeBase,lane,tarmac);
     roadBase=mix(roadBase,vec3(.065,.071,.036)*aggregate*mottled,median);
     float curb=1.-smoothstep(.044,.109+aa,abs(shoulder-8.36));
     roadBase+=vec3(.114,.117,.106)*curb;
     roadBase*=1.-.43*(1.-smoothstep(.041,.39,abs(shoulder-.77)));
     diffuseColor.rgb=mix(diffuseColor.rgb,roadBase,planted);
    }
    // Keep a broken nearshore beach rather than a featureless line where
    // the air-photo coverage stops south of the headland.
    float outerBeach=smoothstep(129.,180.,-local.y)*(1.-smoothstep(368.,497.,-local.y))*
     (1.-smoothstep(1.45,4.38,hillAltitude))*smoothstep(-.32,.17,hillAltitude);
    vec3 beachTone=mix(vec3(.149,.132,.094),vec3(.081,.094,.042),
      smoothstep(.68,1.81,hillAltitude+.39*dryCover));
    diffuseColor.rgb=mix(diffuseColor.rgb,beachTone*salt*mottled,outerBeach*.88);
    #include <alphamap_fragment>`)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    if(drive>.002){
     // fieldRain comes from installFieldGround on the shared land mesh.
     float film=fieldRain*clamp(1.06-.37*chips,.42,.98);
     diffuseColor.rgb*=1.-.29*drive*film;
     roughnessFactor=mix(roughnessFactor,.84+.031*paintCover-.622*film,drive);
    }`)
   .replace('#include <aomap_fragment>',`#include <aomap_fragment>
    // The crossing is outside the sun shadow frustum. Intersect the sun
    // ray with its surveyed horizontal deck and soften the rail edges.
    float shadowRise=max(0.,14.66-hillAltitude);
    vec2 projected=land+vec2(.7721,-.2594)*shadowRise;
    float reachBridge=dot(projected-vec2(-331.55,17.71),vec2(.68448,.72903));
    float sideBridge=dot(projected-vec2(-331.55,17.71),vec2(-.72903,.68448));
    float crossShadow=(1.-smoothstep(1.14,1.72,abs(sideBridge)))*smoothstep(-.56,.23,reachBridge)*(1.-smoothstep(32.7,33.56,reachBridge));
    reflectedLight.directDiffuse*=1.-.95*max(sunWall,crossShadow);
    reflectedLight.indirectDiffuse*=1.-.14*crossShadow;
    reflectedLight.indirectDiffuse*=1.-.13*sunWall;
    reflectedLight.indirectSpecular*=1.-.32*sunWall;`)
 }
}
