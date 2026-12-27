import * as T from 'three'

// Lighting in Y-up coordinates. The strip lights and flags are captured once.
// Their roughness-filtered reflections then follow the operator's camera.
export function studio(renderer:T.WebGLRenderer){
 const gen=new T.PMREMGenerator(renderer),room=new T.Scene()
 const sphere=new T.SphereGeometry(10,24,12)
 const light=new T.ShaderMaterial({
  side:T.BackSide,
  vertexShader:`
   varying vec3 direction;
   void main(){
    direction=position;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec3 direction;
   float box(vec2 p,vec2 size,float softness){
    vec2 d=abs(p)-size;
    return 1.-smoothstep(-softness,softness,max(d.x,d.y));
   }
   void main(){
    vec3 d=normalize(direction);
    vec3 n=d/max(max(abs(d.x),abs(d.z)),abs(d.y));
    vec3 warm=vec3(1.,.945,.86),cool=vec3(.83,.925,1.);
    vec3 c=vec3(.035,.042,.051)+.09*max(0.,d.y);
    // Broad ceiling diffusion and two suspended rectangular luminaires.
    if(n.y>.999){
     c+=.63;
     c+=warm*4.8*box(n.xz-vec2(-.42,.12),vec2(.38,.72),.14);
     c+=cool*2.6*box(n.xz-vec2(.66,-.03),vec2(.17,.83),.04);
    }else if(n.y<-.999){
     c+=warm*(.13+.36*max(0.,-n.x));
    }else{
     vec2 p=vec2(atan(d.x,d.z),n.y);
     c+=.19*smoothstep(-.91,.7,n.y);
     c+=.14*(1.-smoothstep(-.9,-.46,n.y));
     // Soft left bank with mullions, black card and a narrow rim strip.
     c+=warm*(1.6+1.4*smoothstep(-.9,.85,p.y))*box(p-vec2(-1.18,.03),vec2(.53,.92),.17);
     c+=5.4*box(p-vec2(-.68,.05),vec2(.065,.87),.025);
     c*=1.-.97*box(p-vec2(-1.47,.08),vec2(.042,1.),.009);
     c*=1.-.96*box(p-vec2(-.28,.02),vec2(.32,.88),.09);
     c+=cool*1.7*box(p-vec2(.54,.27),vec2(.27,.63),.18);
     c+=cool*6.6*box(p-vec2(1.2,.04),vec2(.12,.91),.045);
     c+=3.8*box(p-vec2(1.45,.12),vec2(.037,.86),.021);
     c+=warm*2.75*box(p-vec2(-2.44,.24),vec2(.25,.52),.1);
     c+=cool*3.8*box(p-vec2(2.76,.34),vec2(.32,.53),.16);
    }
    gl_FragColor=vec4(c,1.);
   }`
 })
 room.add(new T.Mesh(sphere,light))
 const env=gen.fromScene(room)
 sphere.dispose();light.dispose();gen.dispose()
 return env
}

// A broad penumbra from the casing and smaller, denser ones under the
// actual feet. Coordinates use the same table datum and footprint as the base.
export function floorContact(straight:boolean){
 const m=new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  vertexShader:`
   varying vec2 pos;
   void main(){
    pos=(modelMatrix*vec4(position,1.)).xz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec2 pos;
   void main(){
    ${straight?`
     vec2 p=pos,foot=vec2(72.,29.),halfSize=vec2(85.,43.);
     float r=8.,s=9.;`:`
     vec2 p=pos-vec2(109.,65.),foot=vec2(200.,135.),halfSize=vec2(210.,166.);
     float r=15.,s=26.;`}
    float leg=max(0.,length(abs(p)-foot)-r);
    float edge=length(max(abs(p)-halfSize,vec2(0.)));
    vec2 shift=(p-vec2(1.2,-.8)*s)/(halfSize+s);
    float shadow=.34*exp(-dot(shift,shift))+.51*exp(-edge/s);
    shadow+=.18*exp(-leg*.3)+.36*exp(-leg*1.6);
    gl_FragColor=vec4(.008,.011,.016,min(.94,shadow));
    #include <colorspace_fragment>
   }`
 })
 return m
}

// Powder coat. The highlights break up a little on the molded housing.
// This texture has no external source and is shared by all painted castings.
export function powder(){
 const size=256,data=new Uint8Array(size*size*4)
 let seed=28
 for(let i=0;i<data.length;i+=4){
  seed=seed*48271%2147483647
  const v=seed/2147483647
  data[i]=data[i+1]=data[i+2]=Math.floor(255*v);data[i+3]=255
 }
 const t=new T.DataTexture(data,size,size)
 t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter
 t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true
 return t
}

export function paintHousing(m:T.MeshStandardMaterial,texture:T.Texture,straight:boolean,carriage:T.Vector3){
 m.bumpMap=texture;m.bumpScale=.055
 m.customProgramCacheKey=()=>'form-enamel-'+straight
 m.onBeforeCompile=shader=>{
  const varying='varying vec3 housing;\n'
  shader.uniforms.carriage={value:carriage}
  shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nhousing=(modelMatrix*vec4(position,1.)).xyz;')
  shader.fragmentShader=varying+'uniform vec3 carriage;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 p=housing;
   ${straight?`
    float foot=abs(p.y-4.5);
    float crossbar=abs(p.y-66.);
    float overhang=max(0.,abs(p.x-carriage.x)-16.);
    float railShadow=.45*exp(-overhang*.34)*step(p.z,-9.)*step(65.,p.y);
    float bezel=length(max(abs(p.xy-vec2(carriage.x,75.))-vec2(13.25,6.7),vec2(0.)));
    float shade=railShadow+.39*exp(-foot*.53)+.17*exp(-crossbar*.3)+.50*exp(-bezel*2.);
    outgoingLight*=1.-min(.81,shade);
   `:`
    if(p.y< -82.){
     float mount=max(0.,length(p.xz)-96.);
     float column=length(max(abs(p.xz-vec2(274.,-51.))-vec2(28.,58.),vec2(0.)));
     float bezel=length(max(abs(p.xz-vec2(214.,127.))-vec2(85.,102.),vec2(0.)));
     float ao=.62*exp(-mount*.064)+.74*exp(-column*.088)+.46*exp(-bezel*.25);
     float ridge=max(0.,abs(p.y+152.));
     outgoingLight*=1.-min(.85,ao+.25*exp(-ridge*.4));
    }else{
     // Shadow of the fixed ferrules on the front of the moving casting.
     vec2 delta=p.xy-vec2(308.,carriage.y+14.);
     float bezel=max(0.,length(vec2(delta.x,abs(delta.y)-31.))-17.8);
     float shade=.78*exp(-bezel*.23)*smoothstep(27.,37.,p.z);
     float post=length(max(abs(p.xz-vec2(274.,-61.))-vec2(27.,46.),vec2(0.)));
     shade+=.58*exp(-post*.14);
     outgoingLight*=1.-min(.82,shade);
    }
   `}
   #include <opaque_fragment>`)
 }
 return m
}

export function pedestal(){
 const m=new T.MeshStandardMaterial({color:0xd3d0cc,metalness:.09,roughness:.45})
 m.onBeforeCompile=shader=>{
  const vary='varying vec3 cone;\n'
  shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\ncone=position;')
  shader.fragmentShader=vary+shader.fragmentShader.replace('#include <opaque_fragment>',`
   float bottom=cone.y+90.+.14*max(0.,cone.z-8.);
   float upper=max(0.,-cone.y-52.);
   float ring=max(0.,length(cone.xz)-69.);
   float shelter=.58*exp(-.09*upper-.04*ring)+.32*exp(-.32*bottom);
   outgoingLight*=1.-min(.87,shelter);
   #include <opaque_fragment>`)
 }
 return m
}
