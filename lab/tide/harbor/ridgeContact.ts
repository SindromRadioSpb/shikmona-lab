import * as T from 'three'

/** Root cover and local contact occlusion, rasterised in map metres. It is
 * evaluated on the terrain itself, including steep banks and the tiny cells
 * at the shore. There are no decals, floating shadow cards or extra draws. */
export class RidgeContact {
 private readonly grid=new Uint8Array(2048*1024)
 private draw(x:number,y:number,sx:number,sy:number,weight:number,offset:number){
  const start=Math.max(offset,Math.ceil(x-sx)),end=Math.min(offset+1023,Math.floor(x+sx))
  const top=Math.max(0,Math.ceil(y-sy)),bottom=Math.min(1023,Math.floor(y+sy))
  for(let j=top;j<=bottom;j++){
   const ay=(j-y)/sy
   for(let i=start;i<=end;i++){
    const ax=(i-x)/sx
    const radial=1-ax*ax-ay*ay
    if(radial<=0)continue
    const k=i+j*2048
    this.grid[k]+=Math.round((255-this.grid[k])*radial*radial*weight)
   }
  }
 }
 plant(x:number,z:number,w:number,v:number,weight:number){
  if(x>-252&&x<121&&z>-256&&z<130){
   const scale=1024/410
   this.draw((x+262)*scale-.5,(z+270)*scale-.5,Math.max(w*scale,1.14),Math.max(v*scale,1.14),weight,0)
  }
  if(x<313&&x>-1660&&z>-1560&&z<898)
   this.draw(1024+(x+1733)*.4-.5,(z+1582)*.4-.5,Math.max(w*.4,1.1),Math.max(v*.4,1.1),weight,1024)
 }
 attach(ground:T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>){
  const map=new T.DataTexture(this.grid,2048,1024,T.RedFormat)
  map.generateMipmaps=true;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.needsUpdate=true
  const m=ground.material,prev=m.onBeforeCompile,cache=m.customProgramCacheKey()
  m.userData.rootContact=map
  m.customProgramCacheKey=()=>cache+'/ridge-contact'
  m.onBeforeCompile=function(s,r){
   prev.call(this,s,r)
   s.uniforms.rootContact={value:map}
   s.fragmentShader='uniform sampler2D rootContact;\n'+s.fragmentShader.replace('#include <aomap_fragment>',`#include <aomap_fragment>
    vec2 uRoots=(land+vec2(262.,270.))/410.;
    vec2 uRidge=(land+vec2(1733.,1582.))/2560.;
    vec2 rootFade=min(uRoots,1.-uRoots),ridgeFade=min(uRidge,1.-uRidge);
    float zone=smoothstep(.012,.11,min(rootFade.x,rootFade.y));
    float limitRoots=smoothstep(.01,.04,min(ridgeFade.x,ridgeFade.y));
    float nearRoots=texture2D(rootContact,clamp(uRoots,.001,.999)*vec2(.5,1.)).r;
    float farRoots=texture2D(rootContact,vec2(.5,0.)+clamp(uRidge,.001,.999)*vec2(.5,1.)).r;
    float coverRoots=mix(farRoots*limitRoots,nearRoots,zone);
    reflectedLight.indirectDiffuse*=1.-coverRoots*vec3(.77,.72,.81);
    reflectedLight.directDiffuse*=1.-coverRoots*vec3(.68,.60,.75);
    reflectedLight.indirectSpecular*=1.-coverRoots*.73;`)
  }
 }
}
