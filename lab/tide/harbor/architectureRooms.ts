import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import roomsUrl from './architecture-rooms.glb?url'
import tidePool from './architecture-print.jpg'
import {glazingState,probeUniforms,steelLobe} from './glazing'
import {coastEtching} from './architectureChart'

/** Closed rooms, drawn in place through real openings. The Blender export
 * stores its diffuse illumination at the vertices. This keeps the counter,
 * wood strips and instrument contacts without additional shadow lights. */
export async function architectureRooms(grainMap:Promise<T.Texture>){
 const [asset,print,grain]=await Promise.all([
  new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(roomsUrl),
  new T.TextureLoader().loadAsync(tidePool),grainMap
 ])
 const group=asset.scene
 const interior=new T.MeshBasicMaterial({name:'Western rooms · vertex irradiance',vertexColors:true})
 const exterior=glazingState(interior)
 interior.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,exterior)
  shader.vertexShader='varying vec3 roomPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   roomPoint=(modelMatrix*vec4(position,1.)).xyz;`)
  shader.uniforms.roomGrain={value:grain}
  shader.fragmentShader=probeUniforms+steelLobe+'uniform sampler2D roomGrain;varying vec3 roomPoint;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   // Warm indirect pools at the timber returns. Fixtures have their own
   // reserved vertex colour distinct from the painted enclosures.
   float luminaire=smoothstep(.88,.99,diffuseColor.r);
   vec3 p=roomPoint;
   float lobby=step(-10.09,p.z)*step(p.z,-6.86);
   float apron=abs(p.z+8.46);
   vec2 wash=(p.xy-vec2(-26.825,4.539))*vec2(2.05,1.22);
   float lightPool=exp(-dot(wash,wash))*lobby*smoothstep(.86,1.47,apron);
   float nearDoor=1.-smoothstep(.02,2.21,p.x+(lobby>.5?28.145:26.48));
   float under=1.-smoothstep(0.,.39,p.y-(lobby>.5?2.66:2.094));
   float sky=.22+.19*nearDoor-.105*under;
   sky*=mix(1.,.87+.052*under,windowRain);
   vec3 indirect=vec3(sky)*mix(vec3(.97,1.,1.06),vec3(1.,.94,.84),lobby);
   float underCounter=1.-smoothstep(2.15,2.83,p.y);
   float alongShelf=1.-smoothstep(.13,.76,abs(p.x+25.79));
   float workLight=.28+.72*pow(.5+.5*cos(2.82*(p.z+11.34)),2.);
   float task=alongShelf*(1.-lobby)*workLight*step(p.z,-10.1);
   float cabinet=1.-smoothstep(0.,.13,abs(p.y-2.94));
   float trim=1.-smoothstep(.02,.19,min(abs(p.z+10.05),abs(p.z+6.87)));
   float floorMask=1.-smoothstep(2.67,2.701,p.y);
   float benchShadow=smoothstep(1.016,1.435,apron)*floorMask*lobby;
   indirect+=vec3(.105,.116,.122)*task;
   indirect*=1.-.37*underCounter*(1.-lobby)-.11*cabinet-.32*trim-.32*benchShadow;
   outgoingLight*=indirect+vec3(.29,.209,.148)*lightPool;
   vec3 eye=normalize(p-cameraPosition);
   vec3 normalRoom=normalize(cross(dFdx(p),dFdy(p)));
   vec2 samplePlane=abs(normalRoom.y)>.67?p.xz:vec2(abs(normalRoom.x)>.62?p.z:p.x,p.y);
   float timber=lobby*smoothstep(1.39,1.50,apron);
   float grain=texture2D(roomGrain,samplePlane*mix(vec2(.91),vec2(4.32,.47),timber)).g;
   outgoingLight*=1.+(.115+.46*timber)*(grain-.27);
   // The nearest strip lamp and sky catch the rim of the enamelled
   // bench and polished equipment without a second camera or light.
   vec3 reflected=reflect(eye,normalRoom);
   vec3 toLamp=normalize(vec3(-26.66,4.13,p.z-.45)-p);
   float glint=pow(max(.0,dot(toLamp,reflected)),27.);
   float rim=pow(1.-clamp(abs(dot(normalRoom,eye)),.0,1.),3.);
   float varnish=smoothstep(2.98,3.04,p.y)*(1.-smoothstep(3.63,3.72,p.y))*(1.-lobby);
   outgoingLight+=(glint*.117+rim*.041)*(.19+.91*varnish)*vec3(.89,.94,.96);
   float wetStone=smoothstep(.29,.76,1.-abs(eye.y))*floorMask*lobby;
   float falloff=1.-smoothstep(.049,.46,abs(apron-.735));
   outgoingLight+=vec3(.019,.018,.016)*wetStone*falloff;
   // Soft contacts on the counter top. Ray-baked vertex shading alone
   // cannot resolve the feet on the interior of its two broad triangles.
   float worktop=1.-smoothstep(.006,.038,abs(p.y-2.992));
   float scope=min(abs(p.z+13.213),abs(p.z+14.098));
   float feet=1.-smoothstep(.035,.217,length(vec2(scope,p.x+25.87)));
   vec2 rack=max(abs(p.xz+vec2(25.768,11.649))-vec2(.085,.286),vec2(0.));
   float shelf=1.-smoothstep(0.,.119,length(rack));
   float tool=1.-smoothstep(.006,.122,length(p.xz+vec2(25.857,13.787)));
   float vials=1.-smoothstep(.015,.068,abs(p.x+25.989));
   vials*=1.-smoothstep(.159,.232,abs(p.z+12.65));
   outgoingLight*=1.-worktop*(.62*feet+.47*shelf+.45*tool+.24*vials);
   float corridor=step(-25.05,p.x)*lobby*(1.-smoothstep(.74,.92,apron));
   outgoingLight+=corridor*vec3(.035,.059,.071)*smoothstep(3.21,4.78,p.y);
   // Satin cabinets and glass sample vessels pick up the opposing
   // window. A thin highlight near the neck separates each shoulder.
   float lowerShelf=smoothstep(2.979,3.022,p.y)*(1.-smoothstep(3.48,3.66,p.y));
   float samples=step(p.z,-10.3)*step(-26.10,p.x)*step(p.x,-25.534)*lowerShelf;
   float returnPane=lobby*step(-25.,p.x)*(1.-smoothstep(.832,.976,apron))*smoothstep(2.88,3.18,p.y);
   float inspect=1.-smoothstep(4.1,8.6,length(p-cameraPosition));
   if((samples+returnPane)*inspect>.001){
    vec3 environment=reflectedSteel(p,reflected,.34);
    float enamel=samples*(.071+.24*rim+.042*abs(normalRoom.y));
    outgoingLight+=(enamel+returnPane*.111)*environment*inspect;
    float neck=pow(max(0.,dot(reflected,normalize(vec3(-.61,.81,.18)))),11.);
    outgoingLight+=vec3(.31,.31,.28)*neck*samples*inspect;
   }
   outgoingLight=mix(outgoingLight,vec3(2.18,1.88,1.54),luminaire);
   #include <opaque_fragment>`)
 }
 group.traverse(mesh=>{
  if(!(mesh instanceof T.Mesh))return
  for(const m of ([] as T.Material[]).concat(mesh.material))m.dispose()
  mesh.material=interior
  mesh.userData.interiorOnly=true
 })
 print.colorSpace=T.SRGBColorSpace
 print.anisotropy=4
 const frame=new T.Mesh(new T.PlaneGeometry(1.233,.6165),new T.MeshBasicMaterial({color:0xbab3a7,map:print}))
 frame.name='Or Bialik · tide pool print'
 frame.position.set(-26.825,4.315,-9.833)
 frame.userData.interiorOnly=true
 const chart=new T.Mesh(frame.geometry,new T.MeshBasicMaterial({color:0xada799,map:coastEtching()}))
 chart.name='Coastal contour study'
 chart.rotateY(Math.PI)
 chart.position.set(-26.825,4.315,-7.087)
 chart.userData.interiorOnly=true
 group.add(frame,chart)
 // Folded fabric occupies its own depth behind the beads, separate
 // from the outer glass. Vary the fold spacing and the weighted hem.
 const curtains:T.BufferGeometry[]=[]
 function drape(x:number,z:number,width:number,y:number,drop:number,folds:number,phase:number){
  const g=new T.PlaneGeometry(width,drop,folds*5,5)
  const attr=g.getAttribute('position'),shade=[]
  for(let i=0;i<attr.count;i++){
   const u=attr.getX(i)/width+.5,v=.5-attr.getY(i)/drop
   const f=(u*folds+.045*Math.cos(u*15.6+phase)+.047*v*v)*Math.PI*2
   const pleat=Math.sin(f)+.18*Math.sin(2*f+.51)+.23*Math.sin(11*u+phase+v*.68)
   const soft=(.129+.071*Math.cos(f+.71)+.049*(1.-v))*(.89+.11*Math.sin(29*u-1.5*v+phase))
   attr.setXYZ(i,x+.036*pleat+.026*v*v,y-v*drop+.012*Math.sin(9*u+phase)*v,z+u*width+.029*Math.sin(v*3.4+phase)*v)
   shade.push(soft,soft*.973,soft*.855)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(shade,3));g.computeVertexNormals()
  curtains.push(g)
 }
 drape(-26.28,-14.535,.457,4.36,1.97,5,1.16)
 drape(-26.28,-12.48,.226,4.36,2.14,3,2.27)
 drape(-26.28,-10.82,.672,4.36,2.14,7,.76)
 const linen=new T.MeshBasicMaterial({name:'Linen screens',vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false,opacity:.57})
 linen.forceSinglePass=true
 const curtain=new T.Mesh(mergeGeometries(curtains),linen)
 curtain.name=linen.name;curtain.userData.interiorOnly=true;curtain.renderOrder=-2
 group.add(curtain);curtains.forEach(g=>g.dispose())
 return group
}
