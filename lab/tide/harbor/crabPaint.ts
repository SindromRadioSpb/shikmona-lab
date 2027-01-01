import * as T from 'three'
import {gardenRandom} from './gardenSprigs'
import {parts} from './crabShell'
import {waterLens} from './rockMoisture'

/** A repeatable four-octave patch of stippling. Linear magnification
 * preserves vein edges, mipmaps avoid distant dots flickering. */
export function tidalGrain(){
 const n=256,random=gardenRandom(306743)
 const pixels=new Uint8Array(n*n*4)
 for(let band=0;band<4;band++){
  const size=[8,24,64,256][band],lattice=Float32Array.from({length:size*size},random)
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
   const q=i*size/n,r=j*size/n,a=Math.floor(q),b=Math.floor(r)
   const u=T.MathUtils.smoothstep(q-a,0,1),v=T.MathUtils.smoothstep(r-b,0,1)
   const k=(a+1)%size,m=(b+1)%size
   const upper=T.MathUtils.lerp(lattice[a*size+b],lattice[a*size+m],v)
   const lower=T.MathUtils.lerp(lattice[k*size+b],lattice[k*size+m],v)
   pixels[(j+n*i)*4+band]=Math.round(255*T.MathUtils.lerp(upper,lower,u))
  }
 }
 const map=new T.DataTexture(pixels,n,n,T.RGBAFormat)
 map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
 map.wrapS=map.wrapT=T.RepeatWrapping;map.needsUpdate=true
 return map
}

export function crabPaint(palette:T.DataTexture,grain:T.Texture,wet:{value:number},time:{value:number}){
 const mat=new T.MeshStandardMaterial({side:T.DoubleSide,metalness:.023,roughness:.33,envMapIntensity:.77})
 mat.name='Pachygrapsus / chitin'
 mat.userData.crabPalette=palette;mat.userData.cuticle=grain
 mat.onBeforeCompile=shader=>{
  shader.uniforms.crabRig={value:palette};shader.uniforms.scute={value:grain};shader.uniforms.wetCrab=wet;shader.uniforms.ebbTick=time
  const link='varying vec4 crabCode;varying vec3 scuteP;varying float low;\n'
  shader.vertexShader=link+`
   attribute vec4 region;
   uniform highp sampler2D crabRig;
   mat4 rigid(int b){
    return mat4(texelFetch(crabRig,ivec2(0,b),0),texelFetch(crabRig,ivec2(1,b),0),
      texelFetch(crabRig,ivec2(2,b),0),texelFetch(crabRig,ivec2(3,b),0));
   }\n`+shader.vertexShader
   .replace('#include <beginnormal_vertex>',`
    mat4 mShell=rigid(int(region.x));
    vec3 objectNormal=transpose(inverse(mat3(mShell)))*normal;
    crabCode=region;
    scuteP=position;
    if(region.x>=3.&&region.x<35.)scuteP.y*=13.;
   `)
   .replace('#include <begin_vertex>',`
    vec3 transformed=(mShell*vec4(position,1.)).xyz;
    low=transformed.y;
   `)
  shader.fragmentShader=link+waterLens+'uniform sampler2D scute;uniform float wetCrab,ebbTick;\n'+shader.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>
    // Markings follow each local limb, including the moving finger.
    float piece=crabCode.y,t=crabCode.z;
    vec3 p=scuteP;
    float leg=step(2.5,crabCode.x)*(1.-step(35.,crabCode.x));
    vec2 chart=mix(vec2(p.x+.43*p.y,p.z+.29*p.y),vec2(p.x+.43*p.z,p.y+.53*p.z),leg);
    chart+=vec2(8.74,10.57)*crabCode.x;
    vec4 broad=texture2D(scute,chart*.022);
    vec4 patchwork=texture2D(scute,chart*.061+.0048*broad.yz);
    vec4 freckles=texture2D(scute,chart*.133+.0029*patchwork.xy);
    float worn=.34*broad.g+.24*patchwork.g+.28*patchwork.b+.14*freckles.a;
    float eyes=1.-step(.4,abs(piece-5.));
    float marble=smoothstep(.47,.612,worn+.16*(freckles.b-.5));
    float fleck=smoothstep(.62,.77,patchwork.g*.61+freckles.b*.39);
    float furrow=0.;
    vec3 coat=vec3(.044,.023,.016);
    float rough=.4;
    if(piece<.5){
     float u=abs(p.x);
     float arch=p.z+.0095*p.x*p.x+.105*abs(p.x)+.27*sin(p.z*.23)*sin(p.x*.43);
     arch+=.24*patchwork.r+.28*broad.b+.091*freckles.g;
     float phase=arch*7.63+.62*sin(p.x*1.79+p.z*.241);
     float ridge=sin(phase);
     float seam=smoothstep(.074,.47,ridge)*(.43+.57*smoothstep(.3,.66,worn));
     furrow=cos(phase)*.1;
     // Olive-brown carapace, broken ochre striae and three pale lateral spots.
     float median=1.-smoothstep(.1,.39,u);
     float shoulder=exp(-abs(u-12.5)*.73)*smoothstep(-7.,3.1,p.z);
     float rim=smoothstep(.914,.99,cos(t*1.569));
     vec3 shell=mix(vec3(.012,.008,.006),vec3(.062,.048,.021),broad.g);
     vec3 honey=mix(vec3(.156,.096,.026),vec3(.5,.302,.094),marble);
     coat=mix(shell,honey,clamp(seam*.91+.38*marble+.46*fleck+.33*shoulder+.18*median,0.,1.));
     float umber=exp(-abs(p.z+.3)*.32)*smoothstep(5.,17.,u);
     coat=mix(coat,vec3(.044,.023,.018),umber*.52);
     coat*=.88+.42*rim;
     float wornEdge=smoothstep(.59,.87,.49*broad.g+.32*patchwork.r+.19*freckles.g);
     coat=mix(coat,vec3(.075,.025,.01),.49*wornEdge);
     rough=.25+.19*freckles.g;
    }else if(piece<1.5){
     coat=mix(vec3(.031,.019,.014),vec3(.379,.404,.234),marble);
     coat*=.43+.51*crabCode.w;
    }else if(piece<2.5){
     float joints=1.-smoothstep(.013,.18,min(t,1.-t));
     float band=smoothstep(.37,.73,.56+.33*sin(t*9.73+.19*crabCode.x)+.37*(broad.r-.5));
     float chestnut=smoothstep(.92,1.,t)*step(2.8,crabCode.w);
     coat=mix(vec3(.028,.011,.005),vec3(.413,.247,.099),marble*.82+band*.18);
     coat=mix(coat,vec3(.71,.58,.34),fleck*.61+joints*.11);
     coat*=1.-.56*chestnut-.25*joints;
     rough=.29+.11*patchwork.r;
    }else if(piece<3.5||piece>6.5){
     float edge=smoothstep(.53,.91,t);
     float claw=step(.5,crabCode.w);
     float palm=smoothstep(-1.6,2.45,p.z)*claw;
     coat=mix(vec3(.024,.008,.006),vec3(.354,.061,.012),.19*marble+.59*palm);
     coat=mix(coat,vec3(.74,.46,.176),smoothstep(.56,.87,worn)*.34);
     coat=mix(coat,vec3(.873,.664,.413),edge*claw*(.86+.13*freckles.r));
     rough=.258+.124*freckles.r;
    }else if(piece<4.5){
     coat=mix(vec3(.319,.172,.062),vec3(.871,.678,.456),worn);
    }else if(piece<5.5){
     coat=vec3(.0044,.0036,.0026)+vec3(.016,.007,.003)*broad.g;
     rough=.135;
    }else{
     coat=vec3(.53,.368,.169);
    }
    float under=smoothstep(.11,9.2,low);
    float grainMask=1.-eyes;
    coat*=.62+.38*under;
    coat*=1.+(.31*freckles.a+.35*freckles.g-.332)*grainMask;
    vec2 shellUV=p.xz+vec2(.06,-.22)*p.y;
    float span=length(fwidth(shellUV));
    vec4 rainBead=vec4(0.);
    if(wetCrab>.01&&piece<.5&&span<.29){
     rainBead=pinnedDrop(shellUV,3.65,ebbTick,span);
     rainBead+=pinnedDrop(shellUV+17.,1.47,ebbTick,span)*(1.-rainBead.z);
    }
    coat*=1.-.27*rainBead.z+rainBead.w;
    diffuseColor.rgb*=coat*(1.-.166*wetCrab);
   `)
   .replace('#include <roughnessmap_fragment>',`float roughnessFactor=mix(max(.115,rough-.096*wetCrab),.087,rainBead.z);`)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    vec3 bump=vec3((freckles.b-.5)*.14,(freckles.a-.5)*.11,furrow);
    normal=normalize(normal+(bump-normal*dot(normal,bump))*grainMask);
    if(wetCrab>.01)normal=wetNormal(normal,-vViewPosition,shellUV,rainBead.xy);`)
 }
 return mat
}

export function poseTexture(matrices:Float32Array){
 const tex=new T.DataTexture(matrices,4,parts.count,T.RGBAFormat,T.FloatType)
 tex.needsUpdate=true
 return tex
}
