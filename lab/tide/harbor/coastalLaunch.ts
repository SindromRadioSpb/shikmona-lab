import * as T from 'three'
import {marineFog} from './marineSeaOuter'

type Point=[number,number,number]
const speed=8.5*1852/3600,leg=318,radius=68,half=leg+Math.PI*radius
const angle=Math.atan2(591,464),cs=Math.cos(angle),sn=Math.sin(angle)

// Parallel survey lines, connected by tangential half turns. The near
// line passes 145 m in front of the low sea camera, beyond the reef.
// Output is world X,Z and the heading of the vessel's local +X axis.
function station(distance:number,out:T.Vector3){
 const d=T.MathUtils.euclideanModulo(distance,2*half)
 const u=d%half,sign=d<half?1:-1
 const a=Math.max(0,u-leg)/radius
 const along=sign*(Math.min(u,leg)-leg/2+radius*Math.sin(a))
 const offshore=145+radius*(1-sign*Math.cos(a))
 return out.set(54+cs*along+sn*offshore,-63+sn*along-cs*offshore,angle-a-(d>=half?Math.PI:0))
}

// An original coastal survey boat after the profile of the Israeli
// Mediterranean Explorer. Metres, level keel, origin on the waterline.
function surveyVessel(day:{value:number}){
 const position:number[]=[],colour:number[]=[],finish:number[]=[]
 const tint=new T.Color(),up=new T.Vector3(0,1,0)
 const blue=0x1775b6,alloy=0xbdbbb1,white=0xedece2,glass=0x1d303c,seal=0x283039
 const steel=0x788285,amber=0xe86424,cable=0x373a39
 // Bake the different finishes into one opaque batch. No per-fitting nodes.
 function add(paint:number,g:T.BufferGeometry,rough=.62,lit=0){
  const p=g.getAttribute('position'),index=g.index
  tint.setHex(paint)
  for(let i=0;i<(index?.count??p.count);i++){
   const k=index?index.getX(i):i
   position.push(p.getX(k),p.getY(k),p.getZ(k))
   colour.push(tint.r,tint.g,tint.b);finish.push(paint===glass?.16:rough,lit)
  }
  g.dispose()
 }
 function panel(paint:number,a:Point,b:Point,c:Point,d:Point,rough=.63){
  tint.setHex(paint)
  for(const v of [a,b,c,a,c,d]){
   position.push(...v);colour.push(tint.r,tint.g,tint.b);finish.push(rough,0)
  }
 }
 function box(paint:number,x:number,y:number,z:number,l:number,h:number,w:number,lit=0){
  add(paint,new T.BoxGeometry(l,h,w).translate(x,y,z),.54,lit)
 }
 function tube(paint:number,p:Point,q:Point,r:number,tip=r){
  const a=new T.Vector3(...p),b=new T.Vector3(...q),v=b.clone().sub(a)
  const g=new T.CylinderGeometry(tip,r,v.length(),r>.15?12:6)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,v.normalize()))
  add(paint,g.translate(...a.lerp(b,.5).toArray()),.39)
 }
 // Longitudinal stations. A high, flared bow falls to a low work deck.
 // Each strake changes flare independently, including the waterline boot.
 const sections=[
  [-10.31,2.28,1.4],[-9.72,2.85,1.4],[-8.6,3.02,1.4],[-5.2,3.04,1.4],
  [-4.7,3.04,1.91],[-.1,3.04,1.93],[.64,3.04,2.36],[3.8,2.97,2.47],
  [5.6,2.72,2.56],[7.1,2.23,2.65],[8.43,1.55,2.74],[9.58,.69,2.82],[10.31,.06,2.87]
 ]
 const levels=[[0,-1.66,.47,0x5c3d36],[0,-.23,.86,0x41535c],[0,.11,.89,0x918e80],
  [.26,0,.96,alloy],[1,-.16,1,0xd0cec2],[1,-.085,1.014,0x626364],[1,0,1,0x8d9290]]
 function hull(i:number,j:number,s:number):Point{
  const [x,b,h]=sections[i],[f,dy,k]=levels[j],y=f*h+dy
  return [x-Math.max(0,x-6)*.092*(h-y),y,b*k*s]
 }
 for(let i=1;i<sections.length;i++){
  const top=levels.length-1
  panel(0x96998f,hull(i-1,top,-1),hull(i-1,top,1),hull(i,top,1),hull(i,top,-1))
  for(let j=1;j<=top;j++){
   for(const side of [-1,1])
    panel(levels[j-1][3],hull(i-1,j-1,side),hull(i,j-1,side),hull(i,j,side),hull(i-1,j,side))
   if(i===1||i===sections.length-1){
    const n=i===1?0:i
    panel(levels[j-1][3],hull(n,j-1,1),hull(n,j-1,-1),hull(n,j,-1),hull(n,j,1))
   }
  }
 }
 // Raised deckhouse, access bulkheads, doors and bridge brow.
 box(white,.15,2.87,0,9.54,2.8,4.39)
 box(white,3.52,3.06,0,5.26,1.23,4.67)
 box(steel,-2.61,4.28,0,4.42,.11,4.55)
 box(blue,-2.76,4.37,0,4.13,.11,4.61)
 box(white,2.45,4.12,0,5.5,1.26,4.48)
 box(seal,3.55,4.9,0,6.59,.16,5.24)
 box(blue,3.58,5.04,0,6.77,.16,5.32)
 box(blue,.08,4.69,0,.62,.65,4.7)
 for(const s of [-1,1]){
  // Paint lies on the actual bends in the hull, clear of the fenders.
  for(const x of [-4.14,-3.04]){
   const mark=(y:number,z:number,w:number):Point=>[x+.46*y+w,y,z*s]
   const breaks=[[-.17,2.66],[.11,2.733],[.50,2.95],[1.75,3.069]]
   for(let j=1;j<breaks.length;j++){
    const [a,b]=breaks[j-1],[c,d]=breaks[j]
    panel(blue,mark(a,b,0),mark(a,b,.42),mark(c,d,.42),mark(c,d,0))
   }
  }
  // Chafe strip, drains and paired mooring bitts below the fore rail.
  box(steel,-2.4,1.96,s*3.065,4.48,.075,.09)
  for(const x of [1.1,2.3,3.5])box(seal,x,2.16,s*(3.07-x*.018),.27,.079,.044)
  for(const x of [6.59,6.99]){
   tube(steel,[x,2.6,s*1.95],[x,2.95,s*1.95],.092)
   box(steel,x,2.98,s*1.95,.23,.059,.23)
  }
  // Inverted windscreen and a shaded bridge side divided by mullions.
  const pane=(u:number,f:number):Point=>[.48+u*(5.55+.48*f),3.66+1.16*f,s*(2.34+.11*f)]
  panel(glass,pane(0,0),pane(1,0),pane(1,1),pane(0,1),.16)
  for(let i=0;i<=5;i++)tube(seal,pane(i/5,0),pane(i/5,1),.063)
  tube(white,pane(0,0),pane(1,0),.056)
  for(let i=0;i<3;i++){
   const x=-3.83+i*1.29
   box(0xabb1ab,x,2.97,2.22*s,1.02,2.07,.063)
   box(white,x,2.97,2.261*s,.91,1.93,.04)
   box(glass,x,3.39,2.3*s,.64,.55,.05)
   box(steel,x+.32,2.92,2.3*s,.18,.055,.05)
  }
  // Raised guardrails and stanchions follow the sheer of the gunwale.
  for(let i=0;i<sections.length;i++){
   const post=(k:number,h:number):Point=>[T.MathUtils.clamp(sections[k][0],-10.26,10.26),sections[k][2]+h,sections[k][1]*.965*s]
   tube(steel,post(i,0),post(i,.76),.034)
   if(i)for(const h of [.36,.76])tube(steel,post(i-1,h),post(i,h),h>.5?.04:.024)
  }
  // Retracted crane hydraulics, aft winch, lifebuoys and fairleads.
  const ring=new T.TorusGeometry(.36,.091,6,24)
  add(amber,ring.translate(4.59,3.02,s*2.45))
  for(const x of [4.23,4.95])box(white,x,3.02,s*2.45,.18,.13,.2)
  box(steel,-9.6,1.86,2.12*s,.31,.99,.27)
  tube(steel,[-9.6,2.22,2.12*s],[-9.33,3.74,1.73*s],.128)
  tube(steel,[-8.65,1.51,2.12*s],[-9.45,2.91,1.92*s],.066)
  // The inboard and aft shields hide the opposite navigation light.
  box(seal,1.75,5.24,2.2*s,.62,.28,.06)
  box(seal,1.48,5.24,2.38*s,.06,.28,.33)
  box(s>0?0x24be77:0xff3121,1.75,5.21,2.34*s,.29,.19,.21,3)
 }
 panel(glass,[6.03,3.66,-2.34],[6.03,3.66,2.34],[6.51,4.82,2.45],[6.51,4.82,-2.45],.16)
 for(let i=-2;i<=2;i++)tube(seal,[6.045,3.66,1.17*i],[6.52,4.82,1.225*i],.055)
 // Wipers, fairleads and foredeck safety lines catch the light at grazing angles.
 for(const z of [-1.72,-.58,.58,1.72]){
  tube(seal,[6.12,3.73,z],[6.46,4.5,z+.27],.021)
  tube(seal,[6.34,4.2,z-.11],[6.49,4.59,z+.41],.029)
 }
 for(const side of [-1,1]){
  for(const x of [-8.4,-5.87,-.75]){
   tube(cable,[x-.26,2.53,side*2.98],[x,1.42,side*3.13],.024)
   tube(seal,[x,1.4,side*3.14],[x,.71,side*3.14],.136)
   tube(steel,[x,1.31,side*3.14],[x,1.34,side*3.14],.14)
  }
  for(let i=0;i<4;i++)box(seal,7.9+i*.113,1.64+.08*i,side*(2.02-i*.065),.16,.036,.19)
 }
 // Rear service hatch, ventilator slats and ladder to the raft deck.
 box(0xa9afaa,-4.65,2.7,.14,.12,2.22,1.15)
 box(white,-4.72,2.7,.14,.07,2.11,1.04)
 box(glass,-4.77,3.13,.14,.045,.51,.62)
 for(let i=0;i<7;i++)box(steel,-4.66,3.21+i*.08,-1.52,.12,.044,.89)
 for(const z of [1.23,1.83])tube(steel,[-4.93,1.41,z],[-4.93,4.32,z],.042)
 for(let j=0;j<9;j++)tube(steel,[-4.93,1.67+.32*j,1.23],[-4.93,1.67+.32*j,1.83],.036)
 // Radar shelf, aerials, masthead light and life raft canisters.
 tube(white,[2.8,5.1,0],[2.15,7.55,0],.44,.19)
 tube(steel,[2.15,7.44,0],[2.15,9.41,0],.085,.052)
 box(steel,2.41,6.73,0,.84,.14,2.34)
 box(white,2.4,6.96,0,.51,.37,.51)
 box(white,2.4,7.23,0,.19,.15,1.89)
 box(0xffedbd,2.24,8.42,0,.24,.23,.24,5)
 for(const s of [-1,1]){
  tube(steel,[.64,5.12,s*1.9],[.01,9.37,s*1.9],.039,.018)
  tube(white,[-2.48,4.72,1.37*s],[-.99,4.72,1.37*s],.355)
  for(const x of [-2.18,-1.28])box(steel,x,4.61,s*1.37,.088,.41,.74)
 }
 // Waiting deployment gear. Folding boom stowed inboard on the port side.
 box(steel,-5.92,1.65,-1.68,1.18,.52,1.18)
 tube(white,[-5.92,1.89,-1.68],[-5.92,5.91,-1.68],.27,.17)
 tube(white,[-5.92,5.87,-1.68],[-6.72,7.51,-1.68],.19,.11)
 tube(cable,[-6.17,4.95,-1.68],[-6.56,7.22,-1.68],.074)
 tube(cable,[-6.72,7.51,-1.68],[-6.76,4.74,-1.68],.032)
 tube(steel,[-9.33,3.74,-1.73],[-9.33,3.74,1.73],.123)
 tube(cable,[-9.33,3.74,0],[-7.1,2.16,0],.029)
 tube(0x40454a,[-7.1,1.96,-.58],[-7.1,1.96,.58],.48)
 for(const s of [-1,1])tube(amber,[-7.1,1.96,.58*s],[-7.1,1.96,.68*s],.56)
 box(0xb6c1b5,-5.66,1.88,1.31,1.68,.92,1.25)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(position,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colour,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(finish,2))
 g.computeVertexNormals()
 const material=new T.MeshStandardMaterial({vertexColors:true,metalness:.16,side:T.DoubleSide})
 material.onBeforeCompile=shader=>{
  shader.uniforms.launchDay=day
  shader.vertexShader='varying vec2 finish; varying vec3 localP;\n'+shader.vertexShader
   .replace('#include <begin_vertex>','#include <begin_vertex>\nfinish=uv;localP=position;')
  shader.fragmentShader='varying vec2 finish; varying vec3 localP; uniform float launchDay;\n'+shader.fragmentShader
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=finish.x;')
   .replace('#include <emissivemap_fragment>',`
    totalEmissiveRadiance+=diffuseColor.rgb*finish.y*mix(1.,.085,launchDay);
    float patina=.5+.5*sin(localP.x*12.+.8*sin(2.*localP.y)+sin(localP.x*34.));
    float wet=1.-smoothstep(.08,.67,localP.y+.11*patina);
    diffuseColor.rgb*=1.-.24*wet-.085*patina*(1.-smoothstep(.7,2.6,localP.y));
    float windowFilm=1.-step(.19,finish.x);
    float reflected=clamp(.5+.43*sin(2.7*localP.x+1.9*localP.z+normalize(vViewPosition).x*7.3),0.,1.);
    diffuseColor.rgb+=windowFilm*vec3(.019,.043,.062)*(.38+reflected)*smoothstep(3.16,4.64,localP.y);
    float overhang=smoothstep(3.26,4.15,localP.y)*(1.-smoothstep(4.18,4.4,localP.y));
    float rub=exp(-14.*abs(localP.y-1.86))*(1.-smoothstep(-.7,1.7,localP.x));
    diffuseColor.rgb*=1.-.36*overhang*(1.-windowFilm)-.32*rub;
    float rivulet=sin(73.*localP.x+sin(localP.x*7.6)+localP.y*.45);
    float salt=smoothstep(.09,.33,localP.y)*(1.-smoothstep(.34,1.7,localP.y));
    diffuseColor.rgb+=salt*vec3(.017,.026,.031)*(.55+.35*rivulet);
    diffuseColor.rgb*=1.-salt*.21*patina;
    float reflectedSea=.57+.30*sin(3.5*localP.x+3.*localP.y+localP.z)+.13*rivulet;
    totalEmissiveRadiance+=diffuseColor.rgb*vec3(.08,.22,.29)*salt*reflectedSea*launchDay;
    roughnessFactor*=1.-.51*wet;`)
   .replace('#include <fog_fragment>',marineFog)
 }
 const hullMesh=new T.Mesh(g,material)
 hullMesh.name='Survey launch / aluminium hull and deployment gear'
 return hullMesh
}

// The wake is a narrow dynamic strip laid down along previous stations,
// not a triangle rotating with the transom. Metre coordinates keep the
// prop wash and diverging fronts independent of the segment spacing.
function wakeStrip(day:{value:number}){
 const rows=50,cols=16,count=(rows+1)*(cols+1)
 const g=new T.BufferGeometry(),index:number[]=[],chart:number[]=[]
 const p=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
 const bow=new Float32Array(count),stern=new Float32Array(count)
 for(let i=0;i<=rows;i++){
  const aft=i<24?i:24+2.4*(i-24)
  const shoulder=Math.min(2.91,.66*aft+.31)
  const line=T.MathUtils.lerp(shoulder,.354*aft+.86,T.MathUtils.smoothstep(aft,4,9))
  for(let j=0;j<=cols;j++){
   const k=i*(cols+1)+j,w=(j*2/cols-1)*(4+aft*.38)
   chart.push(aft,w)
   bow[k]=(1-T.MathUtils.smoothstep(aft,5,20))*Math.exp(-Math.abs(Math.abs(w)-line))
   stern[k]=.057+.13*Math.exp(-Math.abs(aft-22)*.2-Math.abs(Math.abs(w)-1.25))
   if(i&&j){
    index.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1)
   }
  }
 }
 g.setAttribute('position',p);g.setAttribute('uv',new T.Float32BufferAttribute(chart,2))
 g.setIndex(index)
 const time={value:0},m=new T.MeshBasicMaterial({transparent:true,depthWrite:false,side:T.DoubleSide})
 m.forceSinglePass=true
 m.onBeforeCompile=shader=>{
  shader.uniforms.launchDay=day;shader.uniforms.launchTime=time
  shader.vertexShader='varying vec2 wash;\n'+shader.vertexShader
   .replace('#include <begin_vertex>','#include <begin_vertex>\nwash=uv;')
  shader.fragmentShader=`
   varying vec2 wash;
   uniform float launchDay,launchTime;
   float fleck(vec2 p){
    vec3 p3=fract(p.xyx*.1031);
    p3+=dot(p3,p3.yzx+33.33);
    return fract((p3.x+p3.y)*p3.z);
   }
   float churn(vec2 p){
    vec2 a=floor(p),u=fract(p); u=u*u*(3.-2.*u);
    return mix(mix(fleck(a),fleck(a+vec2(1,0)),u.x),
     mix(fleck(a+vec2(0,1)),fleck(a+vec2(1,1)),u.x),u.y);
   }\n`+shader.fragmentShader
   .replace('#include <color_fragment>',`
    float d=wash.x,b=abs(wash.y),age=max(0.,d-20.);
    vec2 q=wash-vec2(launchTime*4.37,0.);
    float n=churn(q*vec2(.83,1.22));
    float detail=churn(3.*q+vec2(.38*launchTime,n));
    float ripple=.36*(n-.5)+.17*(detail-.5);
    float shoulder=min(2.91,.66*d+.31);
    float line=mix(shoulder,.354*d+.86,smoothstep(4.,9.,d));
    float edge=b-line+ripple;
    float bow=exp(-1.08*abs(edge))*(1.-smoothstep(8.,33.,d));
    bow+=.44*exp(-abs(b-3.05))*smoothstep(2.,5.,d)*(1.-smoothstep(9.,23.,d));
    float fan=exp(-abs(edge)/(.29+.022*d))*(1.-smoothstep(17.,76.,d));
    // Two propeller streams break into larger patches as the foam ages.
    float plume=abs(b-1.27-.046*age+ripple*3.)/(.96+.056*age);
    float washout=exp(-plume*plume)*smoothstep(18.,21.,d)*(1.-smoothstep(22.,85.,d));
    float bands=.5+.5*cos(.545*d+.073*b*b+ripple*4.);
    float spread=exp(-.23*abs(edge+2.7))*bands*bands*(1.-smoothstep(21.,71.,d));
    float shadow=(1.-smoothstep(2.35,4.65,b))*smoothstep(0.,9.,d)*(1.-smoothstep(19.,23.,d));
    float lace=smoothstep(.19,.84,.57*n+.43*detail);
    float foam=clamp((.95*bow+.66*fan+.96*washout+.28*spread)*(.27+.88*lace),0.,.94);
    float margin=1.-smoothstep(1.9+.38*d,4.+.38*d,b);
    float coverage=foam+.57*shadow*(1.-foam);
    diffuseColor=vec4(mix(vec3(.009,.026,.038),mix(vec3(.49,.56,.61),vec3(.96,1.,1.03),launchDay),
      foam/max(.001,coverage)),coverage*margin*smoothstep(.1,2.5,d));
   `).replace('#include <fog_fragment>',marineFog)
 }
 const mesh=new T.Mesh(g,m)
 mesh.layers.set(3);mesh.name='Survey launch / bow wave and twin propeller wash'
 const frame=new T.Vector3()
 // At most 76.4 m along track and 36.84 m off it, even during a turn.
 g.boundingSphere=new T.Sphere(new T.Vector3(),114)
 function update(distance:number,seconds:number,origin:T.Vector3){
  time.value=seconds
  for(let i=0;i<=rows;i++){
   const aft=chart[i*(cols+1)*2]
   station(distance+10-aft,frame)
   const dx=frame.x-origin.x,dz=frame.y-origin.z,s=Math.sin(frame.z),c=Math.cos(frame.z)
   const crest=.47+.11*Math.sin(3.68*seconds-1.22*aft)
   for(let j=0;j<=cols;j++){
    const k=i*(cols+1)+j,w=chart[2*k+1]
    const y=crest*bow[k]+stern[k]
    p.setXYZ(k,dx-s*w,y,dz+c*w)
   }
  }
  p.needsUpdate=true
 }
 return {mesh,update}
}

export function coastalLaunch(){
 const day={value:1},group=new T.Group()
 const vessel=surveyVessel(day),wake=wakeStrip(day),pose=new T.Vector3()
 group.name='Shikmona / coastal survey'
 group.add(vessel,wake.mesh)
 function update(seconds:number,clear:boolean){
  day.value=clear?1:0
  const distance=leg/2+speed*(seconds-8)
  station(distance,pose)
  const x=pose.x,z=pose.y
  group.position.set(x,0,z)
  // Use the dominant offshore swell phase from shore-water. Average the
  // long hull's response over its ends. Smaller chop contributes to roll.
  const swell=.219*x-.081*z+seconds*.77+.72*Math.sin(z*.047+x*.018)+.25*Math.sin(z*.13-seconds*.19)
  const seaState=clear?.14:.3
  const packet=.56+.44*(.5+.5*Math.sin(x*.057+z*.032+seconds*.28))**2
  const advance=9*(.219*Math.cos(pose.z)-.081*Math.sin(pose.z))
  const slope=packet*seaState*Math.cos(swell)
  const roll=.76*slope*(.219*Math.sin(pose.z)+.081*Math.cos(pose.z))+.044*seaState*Math.sin(1.55*seconds)
  const pitch=.007+slope*Math.sin(advance)/9
  vessel.position.y=packet*seaState*Math.sin(swell)*(.56+.44*Math.cos(advance))
  vessel.rotation.set(roll,-pose.z,pitch,'YZX')
  wake.update(distance,seconds,group.position)
 }
 update(0,true)
 return {group,update}
}
