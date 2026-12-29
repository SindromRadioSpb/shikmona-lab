import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import roomsUrl from './architecture-rooms.glb?url'
import tidePool from './architecture-print.jpg'
import profile from './landscapeShoreline.json'

/** Closed rooms, drawn in place through real openings. The Blender export
 * stores its diffuse illumination at the vertices. This keeps the counter,
 * wood strips and instrument contacts without additional shadow lights. */
function coastEtching(){
 const canvas=document.createElement('canvas');canvas.width=768;canvas.height=384
 const c=canvas.getContext('2d')!
 c.fillStyle='#ddd0b1';c.fillRect(0,0,768,384)
 // Decorative contours are offsets of the existing coastline only.
 // No labels, depth numbers or implied hydrographic survey.
 const mid=profile.slice(0,240)
 const colors=['#90b7ba','#75a1ac','#537e8e','#436b80','#2a526b','#1f465b']
 for(let j=0;j<6;j++){
  c.beginPath();c.moveTo(0,384)
  for(let i=0;i<mid.length;i++){
   const x=i*768/(mid.length-1),y=127-3*(mid[i]-25)+j*26+j*6*Math.sin(i*.043+j*.13)
   c.lineTo(x,y)
  }
  c.lineTo(768,384);c.closePath()
  c.fillStyle=colors[j];c.fill()
  c.strokeStyle='#e9e1ca';c.lineWidth=1.5;c.stroke()
 }
 c.strokeStyle='rgba(239,243,232,.29)'
 for(let k=0;k<12;k++){
  c.beginPath();c.moveTo(32+64*k,0);c.lineTo(32+64*k,384);c.stroke()
  if(k<6){c.beginPath();c.moveTo(0,32+64*k);c.lineTo(768,32+64*k);c.stroke()}
 }
 c.strokeStyle='#625949';c.lineWidth=2
 c.beginPath();c.arc(658,72,33,0,Math.PI*2);c.stroke()
 for(let i=0;i<4;i++){
  c.save();c.translate(658,72);c.rotate(i*Math.PI/2)
  c.beginPath();c.moveTo(0,-42);c.lineTo(-6,0);c.lineTo(0,5);c.closePath();c.fillStyle='#524838';c.fill()
  c.restore()
 }
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return map
}
export async function architectureRooms(){
 const [asset,print]=await Promise.all([
  new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(roomsUrl),
  new T.TextureLoader().loadAsync(tidePool)
 ])
 const group=asset.scene
 const interior=new T.MeshBasicMaterial({name:'Western rooms · vertex irradiance',vertexColors:true})
 interior.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 roomPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   roomPoint=(modelMatrix*vec4(position,1.)).xyz;`)
  shader.fragmentShader='varying vec3 roomPoint;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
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
   outgoingLight*=1.-worktop*(.62*feet+.47*shelf);
   float corridor=step(-25.05,p.x)*lobby*(1.-smoothstep(.74,.92,apron));
   outgoingLight+=corridor*vec3(.035,.059,.071)*smoothstep(3.21,4.78,p.y);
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
   const soft=.126+.074*Math.cos(f+.71)+.049*(1.-v)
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
