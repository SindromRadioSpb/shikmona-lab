import * as T from 'three'

// Y is up in the form lessons. Work in local millimetres so the grain,
// engraved lines and highlights remain stable during rotation and tilt.
type Surface='profile'|'cylinder'|'table'
export function machined(kind:Surface,map:T.Texture,tip:T.Vector3,piece:T.Vector3,baseRadius?:T.Vector2){
 const table=kind==='table',flat=kind==='profile'
 const material=new T.MeshStandardMaterial({map,color:table?0xd3d2cf:0xf1f0ed,
  metalness:table?.88:.92,roughness:table?.28:.205})
 material.customProgramCacheKey=()=>`form-metal-${kind}`
 material.onBeforeCompile=program=>{
  program.uniforms.ballCentre={value:tip}
  program.uniforms.mount={value:piece}
  if(baseRadius)program.uniforms.baseRadius={value:baseRadius}
  const varying='varying vec3 work,worldPoint,workNormal;\n'+(flat?'':'varying vec2 axisOffset;\n')
  program.vertexShader=varying+program.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   work=position;
   worldPoint=(modelMatrix*vec4(position,1.)).xyz;
   ${flat?'':'axisOffset=worldPoint.xz-modelMatrix[3].xz;'}
   workNormal=normal;`)
  program.fragmentShader=varying+'uniform vec3 ballCentre,mount; uniform vec2 baseRadius;\n'+program.fragmentShader
   .replace('#include <map_fragment>',`
    ${flat?`
     vec2 grain=vec2(abs(workNormal.x)>.5?work.z:work.x,abs(workNormal.y)>.5?work.z:work.y);
    `:`
     float radius=length(work.xz);
     bool endFace=abs(workNormal.y)>.5;
     vec2 grain=endFace?vec2(work.x,radius):vec2(vMapUv.x*166.,work.y);
    `}
    vec3 brushed=texture2D(map,grain/vec2(83.,29.)).rgb;
    float gloss=brushed.g-.67;
    diffuseColor.rgb*=brushed*1.12;
   `)
   .replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=clamp(roughnessFactor-.23*gloss,.13,.49);
   `)
   .replace('#include <opaque_fragment>',`
    vec3 eye=normalize(cameraPosition-worldPoint);
    ${flat?`
     // Broad strip light reflected across the flat face.
     float pane=(worldPoint.x-36.*eye.x+28.)/13.;
     outgoingLight*=.75+.66*exp(-pane*pane);
    `:`
     if(endFace){
      // Directional glint from the lay of the turning tool on the end face.
      vec2 radial=normalize(vec2(dot(eye.xz,axisOffset),eye.x*axisOffset.y-eye.z*axisOffset.x)+.00001);
      outgoingLight*=.52+.45*pow(abs(radial.x),8.)+.22*pow(abs(radial.y),14.);
     }
    `}
    ${table?`
     if(endFace && work.y>-.02){
      // Radius at this table azimuth, including the initial offset and
      // double-angle lobes. On the barrel the lower radius is constant.
      vec2 base=work.xz-mount.xz;
      float harmonic=(base.x*base.x-base.y*base.y)/max(.01,dot(base,base));
      float support=baseRadius.x+baseRadius.y*harmonic;
      float gap=max(0.,length(base)-support+.65);
      outgoingLight*=1.-.57*exp(-gap*.36)-.33*exp(-gap*.075);
      // Blurred reflection of the lower edge and side of the part.
      vec2 ray=-normalize(eye.xz+vec2(.0001));
      vec2 point=worldPoint.xz-mount.xz;
      float t=max(0.,-dot(point,ray));
      float d=length(point+t*ray);
      float penumbra=2.+.135*t;
      float ref=(1.-smoothstep(support-penumbra,support+penumbra,d))*exp(-.022*t);
      outgoingLight*=1.-.62*ref;
      // Recessed centring circles and 5° graduations. Filter in screen
      // space, without dozens of raised meshes and their shadow passes.
      float ring=min(abs(mod(radius+5.,10.)-5.),abs(radius-73.));
      float aa=max(.05,fwidth(radius)*.52);
      float line=1.-smoothstep(.17-aa,.17+aa,ring);
      line*=min(1.,.57/aa)*step(29.,radius)*(1.-step(59.,radius)+step(72.,radius));
      float angle=atan(work.z,work.x+.00001);
      float a=angle*11.459156;
      float major=1.-step(.5,abs(a-round(a/6.)*6.));
      float mark=abs(a-round(a))*6.14;
      float w=.16+major*.11;
      float tick=(1.-smoothstep(w-aa,w+aa,mark))*min(1.,2.*w/aa);
      tick*=1.-smoothstep(1.+major*.92-aa,1.+major*.92+aa,abs(radius-70.+major*.92));
      outgoingLight*=1.-.76*line;
      outgoingLight=mix(outgoingLight,abs(a)<.5?vec3(.85,.21,.018):vec3(.018),tick);
     }
    `:`
     // Small cast shadow and a blurred reflection of the ruby in steel.
     vec3 delta=worldPoint-ballCentre;
     vec3 incident=reflect(-eye,transformNormalByInverseViewMatrix(normal,viewMatrix));
     float dist2=dot(delta,delta);
     vec3 miss=delta+incident*max(0.,-dot(delta,incident));
     float red=exp(-.54*dot(miss,miss)-.055*dist2);
     // Closest approach of the reflected ray to the moving shank. Increasing
     // the blur with the reflected path keeps this local to the contact.
     vec3 shaft=${flat?'vec3(0.,1.,0.)':'normalize(vec3(48.-ballCentre.x,47.,-ballCentre.z))'};
     float angle=dot(shaft,incident);
     float along=clamp((dot(delta,shaft)-angle*dot(delta,incident))/max(.001,1.-angle*angle),1.4,${flat?'11.':'49.'});
     vec3 dp=delta-along*shaft;
     float t=max(0.,-dot(incident,dp));
     float spread=.74+t*.15;
     float dist=length(dp+t*incident);
     outgoingLight*=1.-.63*exp(-dist*dist/(spread*spread)-t*.11);
     outgoingLight=mix(outgoingLight,vec3(.58,.003,.046),red);
     outgoingLight*=1.-.59*exp(-.13*dist2)-.22*exp(-.008*dist2);
     ${flat?`
      // The head shades the surface as it travels along the lane.
      outgoingLight*=1.-.13*exp(-dot(delta.xz,delta.xz)*.005);
      outgoingLight*=1.-.38*exp(-abs(10.+work.y)*.9);
     `:`
      outgoingLight*=1.-.66*exp(-max(0.,work.y+50.)*.42);
      if(work.y>43. && radius<5.){
       outgoingLight*=mix(.05,1.,smoothstep(47.5,49.98,work.y));
      }
     `}
    `}
    #include <opaque_fragment>`)
 }
 return material
}

export function graniteBed(map:T.Texture){
 const m=new T.MeshStandardMaterial({map,metalness:.09,roughness:.42})
 m.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 bed;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nbed=position;')
  shader.fragmentShader='varying vec3 bed;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec2 p=vec2(abs(bed.x),bed.z);
   float plate=length(max(abs(p)-vec2(48.,14.),vec2(0.)));
   float post=length(max(abs(p-vec2(79.,-28.))-vec2(12.,15.5),vec2(0.)));
   float stand=max(0.,length(p-vec2(45.,0.))-7.);
   float ao=.55*exp(-plate*.13)+.72*exp(-post*.29)+.36*exp(-stand*.46);
   outgoingLight*=1.-min(.9,ao)*smoothstep(.4,2.42,bed.y);
   #include <opaque_fragment>`)
 }
 return m
}

// One texture per linear rule instead of individual raised graduation marks.
export function rule(length:number,width:number,offset:number,step:number,vertical=false,reverse=false){
 const canvas=document.createElement('canvas')
 canvas.width=vertical?160:2048;canvas.height=vertical?2048:192
 const g=canvas.getContext('2d')!
 const w=canvas.width,h=canvas.height
 g.fillStyle='#17191e';g.fillRect(0,0,w,h)
 const x=(v:number)=>(reverse?offset-v:v-offset)*w/length
 const y=(v:number)=>h-(v-offset)*h/length
 const flat=step===1
 const lo=vertical?0:flat?0:-25,hi=vertical?280:flat?100:140
 // The moving X scale is read against a fixed cursor, so its numbers
 // decrease towards the right. Z is read at the top of the carriage.
 const every=flat?10:vertical?50:25
 g.textAlign=vertical?'right':'center';g.textBaseline='middle'
 for(let mm=lo;mm<=hi;mm++){
  const major=mm%every===0||mm===lo||mm===hi
  const len=major?.28:mm%5===0?.18:.10
  const stroke=major?3.5:mm%5===0?2.7:1.45
  g.fillStyle=mm%5===0?'#ed7623':'#bbc3c5'
  if(vertical){
   g.fillRect(w*(.64-len),y(mm)-stroke*.5,w*len,stroke)
  }else{
   g.fillRect(x(mm)-stroke*.5,h*(.56-len),stroke,h*len)
  }
  if(major){
   g.fillStyle='#e9ece9';g.font=(vertical?'23px':flat?'bold 38px':'bold 36px')+' Consolas'
   if(vertical)g.fillText(String(mm),w*.34,y(mm))
   else if(x(mm)>40)g.fillText(String(mm),x(mm),h*.775)
  }
 }
 if(!flat){
  // Secondary scale in tenths of an inch.
  for(let j=Math.ceil(lo/2.54);j*2.54<=hi;j++){
   const inch=j*2.54,len=j%10===0?.15:.075
   g.fillStyle='#4088bd'
   if(vertical)g.fillRect(w*.68,y(inch)-.82,w*len,1.64)
   else g.fillRect(x(inch)-1,h*.21,2,-h*len)
   if(j%10===0){
    g.fillStyle='#b0c9db';g.font=(vertical?'17px':'20px')+' Consolas'
    if(vertical)g.fillText(String(j/10),w*.993,y(inch))
    else g.fillText(String(j/10),x(inch),h*.085)
   }
  }
 }
 const texture=new T.CanvasTexture(canvas)
 texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4
 return texture
}

// Flutes run along the grip. The side wall shares a single draw call with
// the end faces, and the small bevelled cap covers the flat outer face.
export function grip(radius:number,length:number){
 const segments=120
 const g=new T.CylinderGeometry(radius,radius,length,segments)
 const p=g.getAttribute('position')
 for(let i=0;i<p.count;i++){
  const angle=Math.atan2(p.getX(i),p.getZ(i))
  if(Math.round(angle*segments/(2*Math.PI))%2) p.setXYZ(i,p.getX(i)*.977,p.getY(i),p.getZ(i)*.977)
 }
 g.computeVertexNormals()
 return g
}
