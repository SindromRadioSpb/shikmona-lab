import * as T from 'three'

/** Survey-scale reconstruction for the Haifa coastal line. Dimensions in metres.
 * See docs/TRAIN-MODEL.md for the rolling stock and photographic references. */
export type RailVehicle={mesh:T.Object3D,length:number,bogie:number}
type Point=[number,number,number]
const black=0x1a1c20,iron=0x383b40,alloy=0x989893,steel=0xb8b9b6,white=0xd8d8d2
const red=0xc92936,skirt=0x90313a,blue=0x168bc7,rubber=0x121a20
const sides=[-1,1]

// The UV channel carries finish and lamp intensity. Glass and painted panels
// stay in one opaque draw, including the cab and underframe.
function trainPaint(){
 const material=new T.MeshStandardMaterial({name:'ISR / enamel and tinted glass',vertexColors:true,
  metalness:.19,roughness:1,side:T.DoubleSide})
 material.onBeforeCompile=shader=>{
  const attributes='varying vec2 finishISR; varying vec3 posISR;\n'
  shader.vertexShader=attributes+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nfinishISR=uv;posISR=position;')
  shader.fragmentShader=attributes+shader.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>
    // Road dust below the beltline and faint vertical rain streaks. Fade
    // the narrow marks early on the long views from the Carmel hills.
    float isrWear=1.-smoothstep(.18,1.9,posISR.y);
    float isrPhase=posISR.x+posISR.z*.25;
    float isrMarks=sin(isrPhase*4.3+sin(isrPhase*11.))*sin(isrPhase*19.6);
    float isrNear=1.-smoothstep(.02,.21,fwidth(isrPhase));
    diffuseColor.rgb*=1.-.38*isrWear+.038*isrNear*isrMarks;
    diffuseColor.rgb+=vec3(.016,.011,.006)*isrWear;
    // A shallow view into the saloon below the reflected horizon. Offset
    // the dark seat backs and blinds behind the glazing as the eye moves.
    vec3 isrEye=normalize(vViewPosition);
    vec3 isrView=mat3(viewMatrix[0].xyz,viewMatrix[1].xyz,viewMatrix[2].xyz)*vec3(0.,1.,0.);
    float isrTilt=dot(isrView,isrEye);
    float isrShift=isrEye.x;
    float isrGlass=1.-step(.215,finishISR.x);
    float isrX=posISR.x+.23*isrShift;
    float isrRow=mix(1.23,3.336,smoothstep(3.16,3.33,posISR.y));
    float isrY=posISR.y-isrRow-.21*isrTilt;
    float seat=1.-smoothstep(.22,.25,abs(fract(isrX/.885+.5)-.5));
    seat*=1.-smoothstep(.22,.31,isrY);
    float curtain=smoothstep(.655,.68,isrY+sin(floor(posISR.x/1.785+.5)*3.54)*.12);
    float cabin=1.-smoothstep(.19,.32,abs(posISR.y-2.776-.18*isrTilt));
    float saloon=1.-smoothstep(7.79,8.07,abs(posISR.x));
    float glare=sin(2.3*isrX+9.*isrShift+posISR.y*.92);
    diffuseColor.rgb*=1.-isrGlass*isrNear*(saloon*(seat*.68+curtain*.37)+(1.-saloon)*cabin*.56);
    diffuseColor.rgb+=isrGlass*vec3(.034,.055,.068)*(.52+.41*glare+.28*isrTilt);
   `)
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=finishISR.x;')
   .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*finishISR.y;')
 }
 return material
}

function carriage(engine:boolean,control:boolean,paint:T.Material,contact:T.Material):RailVehicle{
 const length=engine?21:control?27.27:26.8,bogie=engine?6.35:10
 const extent=length/2,body=extent-(engine?.7:.42)
 const pos:number[]=[],rgb:number[]=[],uv:number[]=[],indices:number[]=[]
 const color=new T.Color()
 function panel(points:Point[],tint:number,finish=.52,emission=0,top?:number){
  const start=pos.length/3
  for(let i=0;i<points.length;i++){
   const [x,y,z]=points[i]
   pos.push(x,y,z)
   color.setHex(top!==undefined&&i>1?top:tint)
   rgb.push(color.r,color.g,color.b)
   uv.push(finish,emission)
   if(i>=2)indices.push(start,start+i-1,start+i)
  }
 }
 function box(x:number,y:number,z:number,l:number,h:number,w:number,c:number,finish=.58){
  const a=x-l/2,b=x+l/2,u=y-h/2,v=y+h/2,p=z-w/2,q=z+w/2
  for(const s of [p,q])panel([[a,u,s],[b,u,s],[b,v,s],[a,v,s]],c,finish)
  for(const r of [a,b])panel([[r,u,p],[r,u,q],[r,v,q],[r,v,p]],c,finish)
  for(const t of [u,v])panel([[a,t,p],[b,t,p],[b,t,q],[a,t,q]],c,finish)
 }
 function disc(center:Point,axis:0|1|2,r:number,c:number,glow=0){
  const circle:Point[]=[]
  for(let i=0;i<12;i++){
   const p:Point=[...center],theta=i*Math.PI/6
   p[(axis+1)%3]+=r*Math.sin(theta);p[(axis+2)%3]+=r*Math.cos(theta)
   circle.push(p)
  }
  panel(circle,c,.32,glow)
 }
 // A horizontal slice defined by its height, half width and end stations.
 // Chamfer the corners in plan and taper the cabs with their windscreens.
 function ring(y:number,w:number,a:number,b:number):Point[]{
  const r=engine?.26:.12
  return [[a+r,y,-w],[b-r,y,-w],[b,y,-w+r],[b,y,w-r],[b-r,y,w],[a+r,y,w],[a,y,w-r],[a,y,-w+r]]
 }
 let lower:Point[]|undefined
 function band(y:number,w:number,c:number,a=-body,b=body){
  const upper=ring(y,w,a,b)
  if(lower){
   for(let i=0;i<8;i++){
    const j=(i+1)%8
    const side=i===0||i===4
    const tint=engine&&y>=3.55&&!side?blue:c
    if(engine&&side&&y>=3.55){
     const left=lower[i][0]<0?i:j,right=left===i?j:i
     const bottom=(x:number):Point=>[x,lower![i][1],lower![i][2]]
     const top=(x:number):Point=>[x,upper[i][1],upper[i][2]]
     panel([lower[left],bottom(-7.23),top(-7.23),upper[left]],blue)
     panel([bottom(-7.23),bottom(7.23),top(7.23),top(-7.23)],c)
     panel([bottom(7.23),lower[right],upper[right],top(7.23)],blue)
    }else panel([lower[i],lower[j],upper[j],upper[i]],tint)
   }
  }else panel(upper,black)
  lower=upper
 }
 // Painted fleet markings are cut from the same mesh as the bodywork.
 function badge(map:(x:number,y:number)=>Point,c:number){
  for(const sign of sides){
   for(const stripe of [0,1]){
    const u=stripe*.21,v=stripe*.22
    panel([[.52-u,.066+v],[-.038-u,.066+v],[.088-u,-.099+v],[.645-u,-.099+v]]
     .map(([x,y])=>map(x*sign,y*sign)),c)
   }
  }
 }
 function stencil(map:(x:number,y:number)=>Point,number:string,c:number){
  const lines=[[0,1,.62,1],[.62,1,.62,.5],[.62,.5,.62,0],[0,0,.62,0],[0,.5,0,0],[0,1,0,.5],[0,.5,.62,.5]]
  const digits=['012345','12','01643','01623','','','','012','','015623']
  for(const [i,n] of [...number].entries()){
   for(const k of digits[+n]){
    const [x,y,a,b]=lines[+k],u=i*.898-1.658
    const x0=u+Math.min(x,a)-.083,x1=u+Math.max(x,a)+.083
    const y0=Math.min(y,b)-.08,y1=Math.max(y,b)+.08
    panel([map(x0,y0),map(x1,y0),map(x1,y1),map(x0,y1)],c)
   }
  }
 }
 function lens(end:number,x:number,y:number,z:number,r:number,on:boolean){
  // Dark gasket, bevelled metal bezel and convex reflector.
  const lip=(k:number,q:number,d:number):Point=>[end*(x+d),y+Math.sin(k*Math.PI/6)*r*q,z+Math.cos(k*Math.PI/6)*r*q]
  for(let k=0;k<12;k++){
   panel([lip(k,1,0),lip(k+1,1,0),lip(k+1,.95,.065),lip(k,.95,.065)],iron,.31)
   panel([lip(k,.95,.065),lip(k+1,.95,.065),lip(k+1,.73,.08),lip(k,.73,.08)],steel,.26)
   panel([lip(k,.73,.08),lip(k+1,.73,.08),[end*(x+.115),y,z]],on?0xffdaa1:0x657278,.25,on?1.65:0)
  }
  if(on)disc([end*(x+.118),y,z],0,r*.41,0xfff5dd,6)
 }
 function sidePanel(s:number,x:number,width:number,y:number,h:number,w:number,c:number,
                    slope=0,finish=.48,top?:number){
  const a=x-width/2,b=x+width/2,z=w*s,t=(w-slope)*s
  panel([[a,y,z],[b,y,z],[b,y+h,t],[a,y+h,t]],c,finish,0,top)
 }
 function louvre(s:number,x:number,y:number,w:number,h:number,z:number,count:number){
  sidePanel(s,x,w,y,h,z,iron)
  for(let i=0;i<count;i++)sidePanel(s,x,w-.06,y+(i+.2)*h/count,.035,z+.012,0x737474)
 }
 // Recessed steel frames, wheel treads and bearing boxes.
 for(const end of sides){
  const centre=bogie*end
  box(centre,.69,0,3.92,.48,2.04,black)
  for(const s of sides){
   for(const axle of sides){
    const x=centre+axle*(engine?1.27:1.19),r=engine?.515:.46
    // A shallow tread straddles the rail head. The darker solid axle is
    // hidden behind the bogie frame except low down beside the line.
    const rim=(k:number,z:number):Point=>[x+r*Math.sin(k*Math.PI/6),r+r*Math.cos(k*Math.PI/6),s*z]
    for(let j=0;j<12;j++)panel([rim(j,.68),rim(j,.82),rim(j+1,.82),rim(j+1,.68)],0x414141,.36)
    disc([x,r,.82*s],2,r,0x575556)
    disc([x,r,.838*s],2,r-.043,0x262627)
    box(x,.46,1.058*s,.38,.31,.19,iron)
   }
   box(centre,.69,1.075*s,3.44,.18,.13,0x323234)
  }
  box(end*(extent-.46),1,0,.92,.24,.31,iron)
  for(const s of sides)box(end*(extent-.31),1,.87*s,.56,.29,.4,0x28282a)
  if(!engine&&(!control||end===1)){
   box(end*(extent-.25),2.48,0,.48,2.78,2,0x282629)
   box(end*(extent-.14),2.49,0,.1,2.79,2.06,iron)
  }
 }
 if(engine){
  box(0,.78,0,7.73,.9,2.19,0x343437)
  for(const s of sides){
   for(const x of [-2.75,-.25,2.25])box(x,.84,1.11*s,2.38,.52,.16,0x565658)
   box(s*9.73,.55,0,.2,.62,2.56,0x26292b)
  }
  band(1.05,1.32,black)
  band(1.23,1.45,iron)
  band(1.52,1.45,skirt)
  band(2.04,1.45,red)
  band(2.37,1.45,steel)
  band(3.55,1.45,steel,-9.32,9.32)
  band(3.7,1.45,blue,-9.23,9.23)
  band(4.09,1.11,0x404956,-8.96,8.96)
  band(4.21,.84,0x535960,-8.81,8.81)
  panel(lower!,0x404245)
  for(const s of sides){
   sidePanel(s,0,14.72,1.49,.575,1.458,steel)
   sidePanel(s,0,14.69,1.39,.04,1.459,red)
   for(let i=0;i<11;i++)sidePanel(s,-1.58,8.97,1.71+i*.165,.026,1.463,0x939697)
   badge((x,y)=>[.4+1.61*x*s,2.537+1.5*y,1.48*s],0x2088b8)
   stencil((x,y)=>[4.78+x*s*.281,2.052+.28*y,1.485*s],'1309',0x44474a)
   for(const x of [-2.96,-2.62,3.22,5.89]){
    sidePanel(s,x,.023,1.64,1.842,1.472,0x808080)
    sidePanel(s,x+.027,.019,1.64,1.842,1.475,white)
   }
   louvre(s,-4.92,1.63,2.85,1.8,1.47,14)
   for(const end of sides){
    sidePanel(s,8.29*end,1.16,2.64,.82,1.478,rubber)
    sidePanel(s,8.29*end,1.045,2.69,.71,1.486,0x293338,0,.15,0x56788a)
    sidePanel(s,6.95*end,.71,1.34,2.12,1.471,0x85898c)
    sidePanel(s,6.95*end,.65,1.38,2.04,1.48,alloy)
    for(const dx of [-.39,.39])box(6.95*end+dx,2.13,s*1.5,.044,1.58,.04,white)
    sidePanel(s,end*5.11,2.5,3.72,.34,1.448,0x222831,.29)
    panel([[7.24*end,1.49,s*1.478],[7.97*end,1.49,s*1.478],
     [7.97*end,2.05,s*1.478],[7.61*end,2.05,s*1.478]],red)
   }
  }
  for(const e of sides){
   const face=(y:number,h:number,w:number,c:number,offset:number,upper?:number)=>{
    const x=(body-(y-2.37)*.407+offset)*e,t=x-h*.407*e
    panel([[x,y,-w],[x,y,w],[t,y+h,w-.05],[t,y+h,-w+.05]],c,upper===undefined?.45:.2,0,upper)
   }
   face(2.37,1.32,1.19,blue,.012)
   face(2.68,.94,1.024,rubber,.035)
   face(2.744,.805,.949,0x233640,.051,0x6b8493)
   // Windshield wipers, the grab rail and auxiliary marker lenses.
   const glassPoint=(y:number,z:number):Point=>[(body-(y-2.37)*.407+.08)*e,y,z]
   panel([glassPoint(2.602,-.03),glassPoint(2.602,.024),glassPoint(3.268,.577),glassPoint(3.268,.533)],black)
   panel([glassPoint(2.878,.576),glassPoint(2.878,.608),glassPoint(3.486,.563),glassPoint(3.486,.53)],black)
   box(e*9.789,2.585,0,.037,.036,1.88,steel)
   box(e*9.866,1.225,0,.149,.093,2.713,black)
   badge((x,y)=>[9.831*e,1.663+y*.338,-e*x*.37],white)
   stencil((x,y)=>[9.839*e,1.791+y*.141,-e*(.886+x*.141)],'1309',white)
   box(e*9.83,2.19,0,.085,.167,1.35,iron)
   box(e*9.16,3.886,0,.11,.309,.68,black)
   for(const s of sides){
    disc([e*9.839,2.19,s*.96],0,.106,0x461916)
    disc([e*9.842,1.59,s*.733],0,.061,0x631c24)
    lens(e,9.797,1.59,s*.975,.17,e>0)
    lens(e,9.205,3.89,s*.143,.117,e>0)
    box(8.73*e,2.99,1.545*s,.22,.412,.08,black)
    box(8.73*e,3.178,1.49*s,.054,.046,.157,iron)
    box(10.08*e,.806,.35*s,.088,.574,.087,black)
   }
  }
  box(.7,4.265,0,5.36,.125,1.56,0x4f5250)
  for(const x of [-5.5,-3.84,-2.17]){
   disc([x,4.35,0],1,.79,iron)
   disc([x,4.373,0],1,.704,black)
   disc([x,4.398,0],1,.218,0x666969)
   for(let k=-3;k<=3;k++)box(x,4.395,k*.168,1.36-.041*k*k,.028,.028,0x696a6b)
  }
  for(const x of [-7.26,6.74])box(x,4.27,0,1.32,.24,1.74,alloy)
 }else{
  // The lower saloon hangs between the bogies. At either end the floor
  // rises to the vestibule and the passenger doors are above the trucks.
  const cab=(inset:number)=>control?-body+inset:-body
  box(control?2.77:0,.684,0,control?10.36:15.9,.92,2.52,0x787677)
  box(control?2.77:0,.676,0,control?10.36:15.9,.48,2.74,alloy)
  band(.924,1.31,iron)
  band(1.115,1.387,alloy)
  band(2.385,1.387,red,cab(.165))
  band(2.707,1.387,white,cab(.306))
  band(3.285,1.387,red,cab(.563))
  band(4.222,1.129,red,cab(.982))
  band(4.45,.972,0x9fa2a1,cab(1.09))
  band(4.571,.732,alloy,cab(1.19))
  band(4.633,.44,0x9a9a9a,cab(1.3))
  panel(lower!,0x939492)
  for(const s of sides){
   const count=control?5:9
   for(let i=0;i<count;i++){
    const x=7.14-1.785*i
    const glass=[0x455667,0x415260,0x384e5c,0x45525a][(i+(s>0?1:0))%4]
    sidePanel(s,x,1.45,1.174,.96,1.404,0x392e33)
    sidePanel(s,x,1.331,1.23,.832,1.418,0x1e2a33,0,.18,glass)
    sidePanel(s,x,1.45,3.29,.92,1.408,0x3a3134,.254)
    sidePanel(s,x,1.335,3.336,.81,1.411,glass,.224,.16,0x647b89)
    sidePanel(s,x,1.382,1.15,.027,1.408,0xd1625d)
    sidePanel(s,x,1.38,3.264,.026,1.41,0xcb5155)
    if(i%3===1){
     sidePanel(s,x,1.33,1.837,.046,1.431,rubber)
     sidePanel(s,x,1.33,3.939,.047,1.258,rubber,.012)
    }
   }
   for(const end of sides){
    if(control&&end===-1)continue
    const x=9.146*end
    sidePanel(s,x,1.88,.961,2.34,1.413,skirt)
    sidePanel(s,x,1.798,1.004,2.217,1.421,white)
    sidePanel(s,x,.043,1.004,2.217,1.44,iron)
    for(const dx of [-.366,.366]){
     sidePanel(s,x+dx,.408,1.82,1.169,1.436,black)
     sidePanel(s,x+dx,.306,1.88,1.055,1.448,0x1f3140,0,.2,0x516374)
    }
    box(x,.922,1.347*s,1.87,.111,.27,iron)
    sidePanel(s,x+1.88*end,1.204,2.091,1,1.413,black)
    sidePanel(s,x+1.88*end,1.103,2.15,.877,1.422,0x2b3d47,0,.18,0x586570)
   }
   badge((x,y)=>[11.13+x*s*.767,1.573+y*.72,1.429*s],white)
   if(!control)badge((x,y)=>[-11.13+x*s*.767,1.573+y*.72,1.429*s],white)
   sidePanel(s,3.4,1.25,2.431,.218,1.405,iron)
   sidePanel(s,3.4,.92,2.508,.046,1.42,0xcd8d54)
   if(control){
    for(const x of [-7.36,-4.77])louvre(s,x,1.18,1.53,1.98,1.418,17)
    sidePanel(s,-10.65,.8,1.136,2.27,1.409,skirt)
    sidePanel(s,-10.65,.7,1.193,2.17,1.432,red)
    sidePanel(s,-10.65,.524,2.519,.717,1.45,0x253747)
    for(const dx of [-.43,.43])box(-10.65+dx,1.975,s*1.466,.038,1.56,.04,steel)
    sidePanel(s,-11.85,.718,2.408,.832,1.418,0x344652)
   }
  }
  if(control){
   const mask=(y:number,h:number,w:number,c:number,offset:number,upper?:number)=>{
    const x=-body+.165+.446*(y-2.385)-offset
    panel([[x,y,-w],[x,y,w],[x+h*.446,y+h,w-.055],[x+h*.446,y+h,-w+.055]],c,upper===undefined?.45:.2,0,upper)
   }
   stencil((x,y)=>[-body-.02,1.198+y*.158,x*.156],'2007',0xffcb64)
   badge((x,y)=>[-body-.017,1.577+y*.265,x*.32],white)
   mask(1.77,2.43,1.123,alloy,.031)
   mask(1.919,1.84,1.024,rubber,.042)
   mask(2.32,.922,.924,0x1c2b34,.057,0x526b7d)
   mask(3.472,.066,.547,0xee933d,.059)
   mask(3.314,.028,.926,alloy,.054)
   mask(2.342,.036,.85,black,.075)
   box(-body+.823,3.947,0,.185,.24,.374,iron)
   disc([-body+.723,3.947,0],0,.084,steel)
   for(const s of sides){
    disc([-body-.087,2.097,.744*s],0,.119,0xf51d0e,3)
    disc([-body-.025,2.097,.489*s],0,.098,alloy)
   }
  }
  // Twin climate modules, their inlet shadows and roof joint strips.
  for(const x of control?[-7.8,-4.47,10.48]:[-10.48,10.48]){
   box(x,4.591,0,2.92,.195,1.71,0x797a78)
   box(x,4.713,0,2.81,.112,1.62,0xa8a9a6)
   for(const d of [-.65,.65]){
    disc([x+d,4.784,0],1,.563,0x474b4d)
    disc([x+d,4.795,0],1,.167,0x838283)
   }
   for(const s of sides)sidePanel(s,x,2.425,4.24,.187,1.143,0x494949,.129)
  }
  for(const x of [-8,0,8])box(x,4.621,0,.058,.04,1.16,0x737778)
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geometry.setIndex(indices);geometry.computeVertexNormals()
 const mesh=new T.Mesh(geometry,paint)
 mesh.name=engine?'ISR / EURO 3200':control?'ISR / driving and generator trailer':'ISR / double-deck coach'
 const shade=new T.Mesh(new T.PlaneGeometry(length,4.32).rotateX(-Math.PI/2),contact)
 shade.position.y=-.062;shade.name='ISR / contact'
 mesh.add(shade)
 return {mesh,length,bogie}
}

/** +X faces the locomotive's leading cab, y=0 is the running rail.
 * Length includes the coupler gap. Bogie is half the truck centre distance. */
export function israelTrain():RailVehicle[]{
 const paint=trainPaint()
 const contact=new T.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:`
  varying vec2 railUV;
  void main(){
   railUV=uv*2.-1.;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`,fragmentShader:`
  varying vec2 railUV;
  void main(){
   vec2 p=abs(railUV);
   float shade=(1.-smoothstep(.31,1.,p.y))*(1.-smoothstep(.92,1.,p.x));
   gl_FragColor=vec4(.014,.016,.019,.69*shade);
  }`})
 const coach=carriage(false,false,paint,contact)
 return [
  carriage(true,false,paint,contact),
  ...Array.from({length:7},(_,i)=>i===0?coach:{...coach,mesh:coach.mesh.clone()}),
  carriage(false,true,paint,contact)
 ]
}
