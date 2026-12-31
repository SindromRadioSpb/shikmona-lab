import * as T from 'three'
import {RoadMesh,deckShade,seated,ink,sides,steel,tyre,vehicles,type Point,type RoadWeather} from './roadBody'

/** The dimensions follow the Israeli BYD K9U registration drawing. The
 * electric liveries of Haifa's local Egged fleet are described in ROAD-TRAFFIC. */
const green=0x008d77,teal=0x017462,lime=0xc4ec58,white=0xe8edea
const joint=0x20524b,rubber=0x11171f,dark=0x151f2a
const {axles,radius}=vehicles.Bus

function rounded(nose:number,tail:number,w:number,y:number,r:number){
 const ring:Point[]=[]
 for(const [x,z,start] of [[nose-r,w-r,0],[tail+r,w-r,.5],[tail+r,-w+r,1],[nose-r,-w+r,1.5]]){
  for(let i=0;i<=8;i++){
   const a=(start+.0625*i)*Math.PI
   ring.push([x+Math.cos(a)*r,y,z+Math.sin(a)*r])
  }
 }
 return ring
}

function ends(m:RoadMesh,windows:RoadMesh){
 // Half-round plan corners, with a separate sweep into the windscreen.
 let previous:Point[]=[]
 const skirt=(nose:number,tail:number,w:number,y:number,r:number,tint:number)=>{
  const ring=rounded(nose,tail,w,y,r)
  if(previous.length)for(let j=0;j<ring.length;j++){
   // The middle of each flank is cut to the actual wheel arches.
   if((j===8||j===26)&&y<1.118)continue
   const k=(j+1)%ring.length
   m.panel([previous[j],previous[k],ring[k],ring[j]],tint,.31,1)
  }
  previous=ring
 }
 skirt(6.008,-5.982,1.206,.196,.315,ink)
 skirt(6.084,-6.076,1.27,.241,.315,teal)
 skirt(6.10,-6.10,1.275,.46,.315,green)
 skirt(6.086,-6.096,1.275,.686,.315,green)
 skirt(6.039,-6.07,1.268,1.063,.315,green)
 skirt(6.023,-6.058,1.267,1.112,.315,teal)
 // Wrapped windscreen. Glass is a second surface with its own
 // roughness, not a painted patch hiding the steering wheel and seats.
 const chin=previous,top=rounded(5.956,-6.031,1.258,2.724,.315)
 for(let j=0;j<top.length;j++){
  const k=(j+1)%top.length
  if(j===8||j===26)continue
  const corners:Point[]=[chin[j],chin[k],top[k],top[j]]
  if(j===35)windows.panel(corners,0x365370)
  else if(j===17)windows.panel(corners,0x25384a)
  else m.panel(corners,j===0||j===34||j===16||j===18?white:j<8||j>26?0x162330:ink,.29)
 }
 previous=top
 skirt(5.937,-6.024,1.253,2.846,.311,rubber)
 skirt(5.903,-6.018,1.24,2.994,.305,rubber)
 skirt(5.851,-5.974,1.224,3.082,.285,white)
 skirt(5.785,-5.914,1.168,3.155,.272,white)
 skirt(5.671,-5.81,1.039,3.211,.243,white)
 skirt(5.52,-5.622,.87,3.222,.19,0xe1e3de)
 m.panel(previous,0xdaddda,.45)
 m.box(0,.328,0,11.64,.175,2.032,0x292e33)
 m.box(0,2.769,0,11.24,.084,2.42,0x9b9992)
 // Roof HVAC plenum, heat exchangers, wire covers, fan guards.
 m.box(-.95,3.236,0,7.184,.223,1.64,0x8d9497)
 m.box(-.95,3.33,0,7.061,.069,1.515,0xb4babe)
 for(const x of [-3.778,-2.637,-1.496]){
  m.disc([x,3.366,0],1,.465,0x6c7073,.54,24)
  m.disc([x,3.371,0],1,.416,0x272c30,.72,24)
  m.disc([x,3.383,0],1,.129,0x899192)
  for(let j=-4;j<=4;j++)m.box(x,3.39,j*.086,.846-.024*j*j,.015,.021,0x70777c)
 }
 for(const s of sides){
  m.box(-1.04,3.217,s*.894,7.711,.194,.099,0x252d35)
  m.box(3.67,3.241,s*.47,.875,.096,.537,0xc9ccca)
 }
 for(let i=0;i<10;i++)m.box(-.368+i*.243,3.369,0,.067,.009,1.31,0x777b7a)
}

const portals=[[-5.751,-4.291],[-.471,.832],[4.423,5.724]]
function slidingLeaf(){
 const m=new RoadMesh()
 m.box(0,1.433,0,1,2.406,.027,rubber,.29)
 for(const s of sides){
  const panel=(x:number,w:number,y:number,top:number,z:number,c:number,f=.54)=>{
   m.panel([[x,y,s*z],[x+w,y,s*z],[x+w,top,s*z],[x,top,s*z]],c,f)
  }
  panel(-.445,.89,.302,2.536,.029,0x1b3036,.126)
  panel(-.441,.882,.32,.427,.034,0x484e53)
  panel(-.427,.039,.556,2.317,.036,0x846c22)
  panel(-.416,.832,1.246,1.271,.036,0xa19576)
  panel(-.254,.505,1.349,1.41,.036,0x738385)
 }
 return m.build()
}
function sidewall(m:RoadMesh,windows:RoadMesh,s:number){
 function panel(a:number,b:number,y:number,top:number,z:number,c:number,f=.43,body=0){
  const face=(left:number,right:number)=>m.panel([[left,y,s*z],[right,y,s*z],[right,top,s*z],[left,top,s*z]],c,f,body)
  // Omit the lower wall inside the door apertures.
  if(s>0&&y<1.074)for(const [left,right] of portals){
   if(a>=right||b<=left)continue
   if(a<left)face(a,left)
   a=right
  }
  if(a<b)face(a,b)
 }
 const side=(x:number,y:number,z=1.281):Point=>[x,y,z*s]
 const low=.236
 // The wheel cut-outs clear both the turning front wheels and the
 // double rear tyres. A recessed liner darkens the open arches.
 let left=-5.81
 for(const x of axles){
  const R=.606
  panel(left,x-R,low,1.083,1.275,green,.29,1)
  panel(x-R,x+R,low,1.065,1.019,tyre,.76)
  for(let j=0;j<18;j++){
   const edge=(i:number,r:number):Point=>side(x-Math.cos(Math.PI*i/18)*r,radius+Math.sin(Math.PI*i/18)*r,1.278)
   const a=edge(j,R),b=edge(j+1,R)
   m.panel([a,b,side(b[0],1.117,1.278),side(a[0],1.117,1.278)],green,.31,1)
   m.panel([edge(j,R-.031),edge(j+1,R-.031),b,a],0x08a992,.28,1)
   const outer=edge(j,R-.031),next=edge(j+1,R-.031)
   m.panel([outer,next,[next[0],next[1],1.02*s],[outer[0],outer[1],1.02*s]],ink,.76)
  }
  for(const e of sides)panel(x+e*R-.019,x+e*R+.019,.215,radius,1.283,0x05a28e)
  left=x+R
 }
 panel(left,5.802,low,1.083,1.275,green,.29,1)
 for(const [a,b] of [[-5.82,-3.261],[-2.04,2.642],[3.856,5.802]]){
  panel(a,b,.19,.258,1.277,teal,.42,1)
  panel(a,b,.635,.65,1.279,0x25a490,.38,1)
 }
 const posts=[-5.751,-4.291,-3.087,-1.804,-.471,.832,2.227,3.751,4.423,5.724]
 for(let i=0;i<posts.length-1;i++){
  const a=posts[i],b=posts[i+1]
  const door=s>0&&(i===0||i===4||i===8)
  if(door){
   panel(a,b,2.636,2.761,1.271,rubber)
   m.box(.5*(a+b),.277,1.099,b-a,.095,.405,0x424545)
   m.box(.5*(a+b),.321,1.193,b-a,.019,.094,0xd9b037)
   for(const x of [a,b])m.rod([x,.32,1.226],[x,2.671,1.226],.049,rubber)
   continue
  }
  windows.panel([side(a,1.106,1.267),side(b,1.106,1.267),side(b,2.766,1.258),side(a,2.766,1.258)],0x2d495d)
  panel(a-.021,a+.024,1.089,2.78,1.273,ink,.32)
  panel(a,b,2.683,2.773,1.269,ink,.31)
  panel(a,b,1.072,1.122,1.271,ink,.34)
  // Sliding hopper lights above the fixed panes.
  if(i===3||i===5||i===8){
   panel(a+.068,b-.068,2.105,2.136,1.274,ink)
   panel(a+.068,a+.095,2.135,2.631,1.274,ink)
   panel(b-.095,b-.068,2.135,2.631,1.274,ink)
  }
 }
 // Swept white belt above the windows of the green electric fleet.
 const wave=(x:number)=>.161*(1-T.MathUtils.smoothstep(Math.abs(x+.94),3.09,4.48))
 for(let i=0;i<32;i++){
  const x=-5.723+i*.355,y=x+.355
  m.panel([side(x,2.97-wave(x),1.264),side(y,2.97-wave(y),1.264),side(y,3.094-wave(y),1.253),side(x,3.094-wave(x),1.253)],white,.31)
 }
 // EV charging cable graphics. The line breaks at the entry doors.
 const portion=(x:number)=>s<0?x<2.134&&(x< -3.25||x> -2.04):x<2.115&&x>.844||x<-.485&&x> -2.04
 const cable=(x:number)=>.717+.24*Math.exp(-Math.pow((x+4.794)*1.14,2))
 for(let i=0;i<81;i++){
  const x=-5.70+i*.096,t=x+.097
  if(portion(x))m.panel([side(x,cable(x)-.036,1.286),side(t,cable(t)-.036,1.286),side(t,cable(t)+.036,1.286),side(x,cable(x)+.036,1.286)],lime,.37)
 }
 for(let j=0;j<24;j++){
  const tip=(i:number,r:number)=>side(-2.65+Math.cos(Math.PI*i/24)*r,.483+Math.sin(Math.PI*i/24)*r,1.287)
  m.panel([tip(j,.636),tip(j+1,.636),tip(j+1,.697),tip(j,.697)],lime,.35)
 }
 if(s<0){
  panel(1.77,2.16,.577,.884,1.291,lime)
  for(const y of [.641,.805])panel(2.141,2.271,y,y+.043,1.293,lime)
  for(let j=0;j<5;j++)panel(-5.327,-4.469,.33+.038*j,.351+.038*j,1.288,ink)
 }
 for(const x of [-3.817,-1.469,1.322,2.239,4.146]){
  panel(x,x+.014,.274,.619,1.288,joint)
  panel(x+.066,x+.183,.522,.554,1.289,steel)
 }
 for(const x of [-4.068,-.921,2.182,4.105])panel(x,x+.109,.4,.448,1.29,0xf39d25,-.19)
}

function fascias(m:RoadMesh){
 // Satin black lamp band tapers up at the corners of the moulded nose.
 const p=(x:number,y:number,z:number):Point=>[x,y,z]
 for(const s of sides){
  m.panel([p(6.108,.481,0),p(6.108,.501,.96*s),p(6.111,.646,.96*s),p(6.111,.622,0)],rubber,.19)
  m.panel([p(6.108,.501,.96*s),p(5.908,.526,1.267*s),p(5.901,.726,1.266*s),p(6.111,.646,.96*s)],rubber,.17)
  for(const z of [.748,.883,1.017]){
   const x=z>1?6.099:6.122
   m.disc([x,.563,z*s],0,.059,steel,.26)
   m.disc([x+.009,.563,z*s],0,.041,z>.815&&z<1?0xfaf6e3:0x9eafb1,z>.815&&z<1?-3.2:.23)
  }
  const windshield=(y:number,z:number):Point=>[6.055-(y-1.111)*.043,y,s*z]
  m.rod(windshield(1.154,.721),windshield(1.441,.268),.018,ink)
  m.rod(windshield(1.417,.036),windshield(1.449,.834),.016,ink)
  m.rod(windshield(1.12,.934),windshield(2.447,.934),.026,rubber)
  m.rod([6.111,.484,0],[6.111,.507,.956*s],.012,steel)
  m.rod([6.111,.484,.747*s],[6.062,.98,.872*s],.011,joint)
  m.rod([6.06,1.04,0],[6.054,1.111,.927*s],.022,teal)
  // Overhanging mirrors and arms mounted on the A-pillars.
  m.box(5.864,2.565,1.406*s,.052,.043,.37,ink)
  m.box(5.864,2.421,1.568*s,.047,.322,.036,ink)
  m.oval(5.861,2.104,1.564*s,.091,.239,.116,rubber)
  m.box(5.782,2.106,1.563*s,.02,.363,.147,0x627780,.137)
  m.box(-6.066,.751,1.011*s,.081,.742,.209,ink)
  for(const h of [.488,.646,.88,1.033])m.disc([-6.122,h,1.009*s],0,.067,h>.9?0x793810:0xa4120b,h===.88?-.74:.3)
  m.box(-6.074,2.839,1.037*s,.048,.06,.208,0xc12111,-.51)
 }
 // The charging-cord stripe continues around the driver's front corner.
 m.rod([6.062,.883,.791],[6.095,.772,.401],.025,lime)
 m.box(6.094,.782,.348,.036,.114,.153,lime)
 for(const h of [.75,.818])m.box(6.112,h,.248,.026,.022,.069,lime)
 for(const [y,z] of [[.749,.879],[.818,.998],[.923,1.059]]){
  const x=6.093-.253*(z-.88)
  m.disc([x,y,z],0,.059,0x18699f)
  m.disc([x+.005,y,z],0,.025,steel)
 }
 m.box(6.092,.341,0,.052,.146,.603,ink)
 m.box(-6.112,.403,0,.044,.172,.59,ink)
 m.box(-6.122,.774,0,.042,.042,1.765,0xe3dbb4)
 for(let i=0;i<8;i++)m.box(-6.093,1.199+.096*i,0,.04,.045,1.865,0x35444c)
 m.disc([6.126,.569,0],0,.078,steel,.24)
 m.disc([6.132,.569,0],0,.064,ink,.33)
}

function occupants(m:RoadMesh){
 // A real saloon behind the tinted glass. Wheel housings, headrests
 // and grab rails stay in place as the observer moves across the road.
 for(const s of sides){
  if(s<0)m.box(0,.906,s*.973,11.38,.134,.50,0x404348)
  m.box(.24,2.314,s*.622,10.421,.034,.034,0xcdb943)
  for(const x of [-5.197,-4.231,-3.122,-1.977,-.613,.95,2.17,4.35]){
   m.box(x,1.693,s*.677,.033,1.922,.033,0xc5a631)
   if(s===1&&(x< -4.11||x> -.7&&x<1))continue
   for(const width of [.599,.969]){
    m.box(x,.691,s*width,.076,.591,.085,0x52565c)
    m.box(x+.123,.958,s*width,.376,.121,.336,0x293949)
    m.box(x,1.257,s*width,.103,.561,.332,0x364258)
    m.box(x,1.526,s*width,.085,.109,.302,0x668398)
   }
  }
 }
 seated(m,4.815,1.491,-.735,0x244475,0x282421,true)
 for(const [x,z,shirt,hair] of [[-4.993,-.935,0x737d89,0x43393a],[-2.923,.965,0x8d5947,0x4f4139],
  [-1.781,-.578,0x487983,0x1f1b17],[1.147,.937,0x473f46,0x846a50]]){
  const y=1.369
  seated(m,x,y,z,shirt,hair)
  for(const s of sides){
   const knee=z+s*.085
   m.rod([x,y-.283,knee],[x+.344,y-.281,knee],.084,0x293141)
   m.rod([x+.344,y-.281,knee],[x+.314,.471,knee],.064,0x283040)
   m.box(x+.384,.464,knee,.22,.091,.112,ink)
   m.rod([x+.061,y-.139,z+s*.179],[x+.212,y-.182,knee],.042,0x815c4e)
  }
 }
 m.box(5.478,1.114,-.554,.611,.364,1.181,0x202326)
 const rim=(i:number):Point=>[5.158-.117*Math.sin(i*.392699),1.352+.088*Math.sin(i*.392699),-.735+.186*Math.cos(i*.392699)]
 for(let i=0;i<16;i++)m.rod(rim(i),rim(i+1),.017,rubber)
 m.rod([5.16,1.354,-.736],[5.365,1.12,-.736],.052,ink)
 m.rod(rim(1),rim(9),.032,ink)
 m.box(4.364,1.497,-.733,.062,1.638,1.014,0x262e35)
 m.box(4.541,1.236,-.73,.172,.664,.495,ink)
}

function busGlass(wet:RoadWeather){
 const m=new T.MeshStandardMaterial({name:'Haifa / tinted windows',vertexColors:true,
  roughness:.113,metalness:.143,side:T.DoubleSide,transparent:true,opacity:.55,depthWrite:false})
 m.forceSinglePass=true
 m.onBeforeCompile=shader=>{
  deckShade(shader,wet)
  shader.vertexShader='centroid varying vec3 paneLocal;\n'+shader.vertexShader
   .replace('#include <begin_vertex>','#include <begin_vertex>\npaneLocal=position;')
  shader.fragmentShader='centroid varying vec3 paneLocal;\n'+shader.fragmentShader
   .replace('#include <opaque_fragment>',`
    vec3 eye=normalize(vViewPosition);
    vec3 reflection=reflect(-eye,normal)*mat3(viewMatrix);
    float street=sin(8.*reflection.x+4.*reflection.z+avenuePoint.x*.147+avenuePoint.z*.09);
    float skyline=smoothstep(.04+.11*street,.205+.11*street,reflection.y);
    float bevel=smoothstep(.66,1.13,abs(paneLocal.z));
    float belt=smoothstep(1.12,1.74,paneLocal.y)*(1.-smoothstep(2.02,2.69,paneLocal.y));
    float edge=pow(1.-clamp(dot(normal,eye),0.,1.),3.);
    float high=smoothstep(-.17,.49,reflection.y);
    float tint=smoothstep(1.15,2.69,paneLocal.y);
    outgoingLight*=.48;
    outgoingLight+=vec3(.031,.058,.076)*(.27+.68*edge+.66*high+.52*skyline+.12*street);
    diffuseColor.a=clamp(.76+.114*tint+.127*bevel+.12*edge+.054*roadRain-.12*belt,.58,.956);
    #include <opaque_fragment>`)
 }
 return m
}

function busWheel(){
 const m=new RoadMesh()
 const N=24
 const ring=(j:number,r:number,z:number):Point=>[r*Math.cos(j*2*Math.PI/N),r*Math.sin(j*2*Math.PI/N),z]
 // Wheel face towards local +Z. Rounded sidewall, inner rim and lugs.
 const rows=[[.434,-.149,tyre],[radius,-.108,tyre],[radius,.102,tyre],[.454,.135,tyre],
  [.372,.151,0x262629],[.306,.143,0x17181a],[.281,.147,steel],[.245,.119,0x87888a],[.188,.12,0x77736b],[.124,.159,steel]]
 for(let i=1;i<rows.length;i++){
  const [a,b]=rows[i-1],[r,z,c]=rows[i]
  for(let j=0;j<N;j++)m.panel([ring(j,a,b),ring(j+1,a,b),ring(j+1,r,z),ring(j,r,z)],c,i<6?.76:.345)
 }
 m.disc([0,0,.159],2,.124,0x92908c)
 for(let j=0;j<N;j+=3){
  m.disc(ring(j,.204,.128),2,.037,0x34302b,.47,8)
  m.disc(ring(j,.134,.165),2,.014,0x66635d,.3,6)
 }
 return m.build()
}

// One locally drawn sign sheet, including the two destinations of line 17.
// The licence codes are fictitious. No commercial image or web font is used.
function busMarks(){
 const pos:number[]=[],uv:number[]=[],ix:number[]=[]
 type Quad=[Point,Point,Point,Point]
 const face=(x:number,y:number,w:number,h:number):Quad=>{
  const z=Math.sign(x)*w*.5
  return [[x,y,z],[x,y,-z],[x,y+h,-z],[x,y+h,z]]
 }
 const flank=(z:number,x:number,y:number,w:number,h:number):Quad=>{
  const d=Math.sign(z)*w*.5
  return [[x-d,y,z],[x+d,y,z],[x+d,y+h,z],[x-d,y+h,z]]
 }
 const sheet=document.createElement('canvas');sheet.width=1024;sheet.height=512
 const c=sheet.getContext('2d')!
 c.textAlign='center';c.textBaseline='middle'
 function label(corners:Quad,x:number,y:number,w:number,h:number,ink:string,base:string,text:string,font:string){
  c.fillStyle=base;c.fillRect(x,y,w,h)
  c.fillStyle=ink;c.font=font;c.fillText(text,x+w/2,y+h*.527,w*.95)
  const n=pos.length/3
  pos.push(...corners.flat());ix.push(n,n+1,n+2,n,n+2,n+3)
  const u=x/1024,U=(x+w)/1024,v=1-(y+h)/512,V=1-y/512
  uv.push(u,v,U,v,U,V,u,V)
 }
 // There is room to read the two routes on a telephoto lens. The
 // second half of the table is selected per service in the vertex stage.
 for(const [j,destination] of ['טכניון','חוף הכרמל'].entries()){
  const y=j*94
  c.fillStyle='#101b23';c.fillRect(0,y,622,88)
  c.fillStyle='#ffb348';c.font='bold 71px monospace';c.fillText('17',102,y+46)
  c.font='bold 56px Arial';c.fillText(destination,373,y+46,342)
  c.fillStyle='rgba(0,0,0,.24)'
  for(let p=2;p<87;p+=5)c.fillRect(0,y+p,622,1)
  for(let p=3;p<620;p+=4)c.fillRect(p,y,1,88)
 }
 const route=(q:Quad)=>{
  const n=pos.length/3
  pos.push(...q.flat());ix.push(n,n+1,n+2,n,n+2,n+3)
  uv.push(0,1-88/512,622/1024,1-88/512,622/1024,1,0,1)
 }
 route(face(5.988,2.465,1.905,.31))
 route(flank(1.301,3.408,2.298,1.694,.271))
 label(face(6.018,2.225,.472,.222),646,0,224,89,'#e6e9ec','#182938','אגד','900 79px Arial')
 label(face(-6.076,2.356,.748,.327),646,96,170,86,'#ffab2d','#111820','17','bold 71px monospace')
 label(face(6.087,1.057,1.043,.111),0,193,501,52,'#ffffff','#15303b','אוטובוס חשמלי','bold italic 45px Arial')
 label(flank(-1.291,.6,.843,2.397,.197),0,255,619,62,'#ffffff','transparent','אוטובוס חשמלי','bold 58px Arial')
 label(flank(1.299,1.596,.852,1.286,.169),0,326,409,61,'#ffffff','transparent','אוטובוס חשמלי','bold 48px Arial')
 for(const [i,quad] of [face(6.124,.281,.524,.12),face(-6.139,.34,.529,.123)].entries()){
  const y=408+i*50
  label(quad,0,y,211,48,'#231e1c','#f4bf27','SH-170-2','bold 37px monospace')
  c.fillStyle='#1562a1';c.fillRect(0,y,14,48)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(ix)
 const map=new T.CanvasTexture(sheet)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const material=new T.MeshBasicMaterial({map,alphaTest:.31,side:T.DoubleSide})
 material.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
   if(uv.y>.82 && uv.x<.61 && instanceMatrix[0].z<0.)vMapUv.y-=94./512.;`)
 }
 return {g,material}
}

export function busFleet(root:T.Group,count:number,finish:T.Material,wet:RoadWeather){
 const main=new RoadMesh(),glass=new RoadMesh()
 ends(main,glass)
 for(const s of sides)sidewall(main,glass,s)
 fascias(main);occupants(main)
 const parts:T.InstancedMesh[]=[]
 function batch(g:T.BufferGeometry,material:T.Material,name:string,n=count){
  const mesh=new T.InstancedMesh(g,material,n)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.name='Haifa / '+name
  mesh.boundingSphere=new T.Sphere(new T.Vector3(-280,12,16),940)
  root.add(mesh)
  return mesh
 }
 parts.push(batch(main.build(),finish,'Egged K9U'),batch(glass.build(),busGlass(wet),'saloon glass'))
 if(typeof document!=='undefined'){
  const marks=busMarks()
  parts.push(batch(marks.g,marks.material,'Route 17'))
 }
 const wheels=batch(busWheel(),finish,'bus tyres',count*4)
 const doors=batch(slidingLeaf(),finish,'electric sliding doors',count*6)
 const lights=batch(new T.CircleGeometry(.061,12),new T.MeshBasicMaterial({toneMapped:false}),'stop and turn signals',count*8)
 const brakeLight=new T.Color(0xff3021),flasher=new T.Color(0xffac22)
 const wheel=new T.Matrix4(),rotation=new T.Matrix4(),leaf=new T.Matrix4(),lamp=new T.Matrix4()
 function illuminate(pose:T.Matrix4,c:T.Color,x:number,y:number,z:number,yaw:number){
  lamp.makeRotationY(yaw).setPosition(x,y,z)
  lights.setColorAt(lights.count,c)
  lights.setMatrixAt(lights.count++,lamp.premultiply(pose))
 }
 function set(index:number,pose:T.Matrix4,angle:number,opening:number,braking:boolean,flash:number){
  if(!index)lights.count=0
  if(braking)for(const s of sides){
   illuminate(pose,brakeLight,-6.137,.646,1.009*s,-Math.PI/2)
   illuminate(pose,brakeLight,-6.137,.88,1.009*s,-Math.PI/2)
  }
  if(flash){
   illuminate(pose,flasher,-6.137,1.033,1.009*flash,-Math.PI/2)
   illuminate(pose,flasher,6.12,.563,1.017*flash,Math.PI/2)
   illuminate(pose,flasher,4.13,.44,1.305*flash,flash>0?0:Math.PI)
  }
  for(const part of parts)part.setMatrixAt(index,pose)
  let i=index*6
  for(const [a,b] of portals){
   const w=(b-a)*.5,centre=(a+b)*.5
   const lift=T.MathUtils.smoothstep(opening,0,.24),slide=T.MathUtils.smoothstep(opening,.16,1)
   for(const s of sides){
    if(a<0&&b>0){
     leaf.makeScale(w-.006,1,1).setPosition(centre+s*w*(.5+.942*slide),0,1.289+.076*lift)
    }else{
     // End doors fold into the entrance well rather than extending
     // beyond the vehicle or clipping the driver's side mirror.
     const angle=opening*1.51
     leaf.makeRotationY(-s*angle)
     leaf.elements[0]*=w-.012;leaf.elements[2]*=w-.012
     leaf.setPosition(centre+s*w*(1-.5*Math.cos(angle)),0,1.289-.5*w*Math.sin(angle))
    }
    doors.setMatrixAt(i++,leaf.premultiply(pose))
   }
  }
  let j=index*4
  for(const x of axles)for(const s of sides){
   wheel.makeRotationZ(angle)
   if(s<0)wheel.multiply(rotation.makeRotationY(Math.PI))
   wheel.setPosition(x,radius,s*1.08)
   wheels.setMatrixAt(j++,wheel.premultiply(pose))
  }
 }
 function flush(){
  lights.visible=lights.count>0
  if(lights.instanceColor)lights.instanceColor.needsUpdate=true
  lights.instanceMatrix.needsUpdate=true
  wheels.instanceMatrix.needsUpdate=true;doors.instanceMatrix.needsUpdate=true
  for(const mesh of parts)mesh.instanceMatrix.needsUpdate=true
 }
 return {set,flush}
}
