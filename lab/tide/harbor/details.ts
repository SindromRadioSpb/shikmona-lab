import * as T from 'three'
import {installCampusContact} from './campusContact'
export {registerSeawardWing,surveyedPoint} from './campusSurvey'
export {cutRegisteredAtrium} from './campusCourt'
import {facadeFittings} from './facadeStudy'
import {campusArchitecture} from './campusArchitecture'
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)

/** Coastal fittings reconstructed to the dimensions of the existing shell (metres). */
export async function facadeDetails(base?:T.Object3D){
 const group=new T.Group(),bars:T.Matrix4[]=[],light:T.Matrix4[]=[],rivets:T.Matrix4[]=[]
 function box(x:number,y:number,z:number,w:number,h:number,d:number,pool=bars){
  pool.push(new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z))
 }
 // A thin frame, a drip sill and isolated opening handles on each bank of glass.
 for(const [cx,cy,w,d,y,h] of [[7.8,.2,25.6,13.5,4.15,1.6],[8.6,-.3,32.1,19.1,7.39,1.45],[8.2,-.17,30.55,18.4,10.78,1.78],[8.7,-.15,32.6,19.5,14.48,1.17]]){
  for(const axis of [0,1])for(const sign of [-1,1]){
   const span=axis?w:d,length=axis?d:w,n=Math.round(length/1.45)
   const put=(u:number,up:number,offset:number,a:number,b:number,c:number,pool=bars)=>box(cx+(axis?sign*(span/2+offset):u),y+up,-cy-(axis?u:sign*(span/2+offset)),axis?c:a,b,axis?a:c,pool)
   put(0,.045,.075,length+.05,.042,.14,light)
   for(let i=0;i<=n;i++){
    const u=length*(i/n-.5)
    put(u,h*.51,.033,.041,h-.06,.042)
    if(i%4===1){put(u+.14,h*.47,.05,.105,.021,.055,light);put(u+.178,h*.43,.064,.016,.09,.023)}
   }
  }
 }
 // Recessed ventilation units, service covers, a roof ladder and drainage.
 for(let i=0;i<7;i++){
  const x=-5.4+(i%4)*2.75,z=-(3.5+Math.floor(i/4)*3.3)
  if(x< -5.25&&z< -4.0&&z> -10.38)continue
  box(x,18.045,z,1.57,.05,1.16,light)
  for(let j=0;j<11;j++)box(x-.6+j*.12,18.078,z,.034,.024,.75)
 }
 for(const x of [-5.37,-4.77])box(x,18.0,1.99,.039,2.07,.045,light)
 for(let i=0;i<7;i++)box(-5.07,17.18+i*.26,2.01,.62,.029,.04,light)
 for(const x of [-9.6,-9.37]){
  box(x,9.25,7.82,.084,14.28,.089,light)
  for(let y=2.7;y<16;y+=2.3)box(x,y,7.82,.119,.052,.125)
 }
 for(let i=0;i<17;i++){
  const x=-7+i*1.91
  box(x,16.86,10.067,.027,.12,.029)
  for(const y of [9.2,10.41,15.84,16.73])box(x,y,10.04,.036,.036,.041,rivets)
 }
 // Radome panels meet on eight meridians. Keep the original faceted silhouette.
 const ribs:T.Matrix4[]=[]
 function rod(a:T.Vector3,b:T.Vector3,r:number,pool=ribs){
  const axis=b.clone().sub(a),q=new T.Quaternion().setFromUnitVectors(v(0,1,0),axis.clone().normalize())
  pool.push(new T.Matrix4().compose(a.clone().lerp(b,.5),q,v(r,axis.length(),r)))
 }
 const rings=[[21.56,1.25],[22.65,2.56],[24.55,2.56],[25.8,1.54],[26.05,.82]]
 for(let j=0;j<8;j++){
  const a=Math.PI/8+j*Math.PI/4
  const corner=(r:number,y:number,ang=a)=>v(4+(r+.012)*Math.cos(ang),y,-1-(r+.012)*Math.sin(ang))
  for(let i=0;i<rings.length-1;i++){
   const [y,r]=rings[i],[yy,rr]=rings[i+1]
   rod(corner(r,y),corner(rr,yy),.018)
   rod(corner(r,y),corner(r,y,a+Math.PI/4),.015)
  }
 }
 // Drainage at the landward roof and service conduits with elbow returns.
 for(const x of [-12.58,-6.10]){
  rod(v(x,17.07,-5.1),v(x,17.07,-6.97),.055)
  rod(v(x,17.07,-6.97),v(x,16.82,-7.10),.055)
  rod(v(x,16.82,-7.10),v(x,11.2,-7.10),.055)
 }
 const posts=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,10),new T.MeshStandardMaterial({color:0x777b77,metalness:.56,roughness:.44}),ribs.length)
 ribs.forEach((a,i)=>posts.setMatrixAt(i,a));posts.castShadow=true;group.add(posts)
 const apply=(pool:T.Matrix4[],m:T.Material)=>{
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),m,pool.length)
  pool.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));mesh.castShadow=mesh.receiveShadow=true
  group.add(mesh)
 }
 apply(bars,new T.MeshStandardMaterial({color:0x3c494d,roughness:.50,metalness:.62}))
 apply(light,new T.MeshStandardMaterial({color:0xa4a6a0,roughness:.38,metalness:.72}))
 apply(rivets,new T.MeshStandardMaterial({color:0x677075,roughness:.35,metalness:.66}))
 group.add(await campusArchitecture(),facadeFittings())
 await installCampusContact(group,base)
 return group
}

/** Animated water film and drops in the actual oblique plane of the glazing. */
export function wetPanes(){
 const group=new T.Group(),mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{t:{value:0}},
 vertexShader:'varying vec2 at;varying vec3 wp;void main(){at=uv;wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec2 at;varying vec3 wp;uniform float t;
 float rand(vec2 p){return fract(sin(dot(p,vec2(73.17,31.91)))*4583.64);}
 void main(){
 vec2 grid=vec2(at.x*21.,at.y*14.);vec2 id=floor(grid);float seed=rand(id);
 vec2 p=fract(grid)-.5; p.x-=(rand(id+2.)-.5)*.70;
 float drift=seed>.84?fract(t*(.07+.06*seed)+seed)-.5:seed-.5;
 p.y-=drift*.76; p.x+=.016*sin(drift*13.+seed*7.);
 vec2 q=p/vec2(.032+.038*seed,.046+.055*seed);
 float r=length(q);float edge=1.-smoothstep(.75,1.10,r);
 float shine=exp(-7.*dot(q-vec2(-.28,.4),q-vec2(-.28,.4)));
 float track=(1.-smoothstep(.006,.025,abs(p.x)))*smoothstep(.04,.24,p.y)*step(.84,seed);
 vec3 eye=normalize(cameraPosition-wp);float rim=pow(1.-abs(dot(eye,vec3(.36,0.,.93))),3.);
 gl_FragColor=vec4(mix(vec3(.25,.39,.45),vec3(1.),shine),edge*(.18+.55*shine)+track*.075+.014+rim*.03);
 #include <colorspace_fragment>
 }`})
 for(const [a,b] of [[-2.6,-1.65],[-1.65,-.43],[-.43,.84],[.84,2.12],[2.12,3]]){
  const points=[[a,.69],[b,.69],[b,2.25+.18*(b+2.6)],[a,2.25+.18*(a+2.6)]]
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points.flatMap(([x,z])=>[x+.06,z-1.1175,-(1.75+.39*x+1.09)]),3))
  g.setAttribute('uv',new T.Float32BufferAttribute([0,0,b-a,0,b-a,1,0,1],2));g.setIndex([0,1,2,0,2,3]);group.add(new T.Mesh(g,mat))
 }
 return {group,material:mat}
}
