import * as T from 'three'

// Sparse surfaces, not a solid model. Sample successively wider cones on the
// exposed side of each surface. Unlike a screen-space pass this also works
// for off-camera walls and in the planar reflection.
export function shelter(campus:T.Object3D,yard:T.Object3D,terrain:T.Object3D,palms:T.Object3D){
 const w=256,h=80,d=192,grid=new Uint8Array(w*h*d)
 const matrix=new T.Matrix4().makeScale(2.5,2.5,2.5).setPosition(180,5,110)
 const a=new T.Vector3(),b=a.clone(),c=a.clone(),left=a.clone(),right=a.clone(),p=a.clone()
 function deposit(mesh:T.Mesh){
  const pos=mesh.geometry.getAttribute('position'),ix=mesh.geometry.index
  const transform=new T.Matrix4().multiplyMatrices(matrix,mesh.matrixWorld)
  const read=(v:T.Vector3,i:number)=>v.fromBufferAttribute(pos,ix?ix.getX(i):i).applyMatrix4(transform)
  for(let i=0,n=ix?.count??pos.count;i+2<n;i+=3){
   read(a,i);read(b,i+1);read(c,i+2)
   if(Math.min(a.x,b.x,c.x)>=w||Math.max(a.x,b.x,c.x)<0||
      Math.min(a.z,b.z,c.z)>=d||Math.max(a.z,b.z,c.z)<0||
      Math.min(a.y,b.y,c.y)>=h||Math.max(a.y,b.y,c.y)<0)continue
   const count=Math.ceil(1.45*Math.max(a.distanceTo(b),a.distanceTo(c)))
   if(!count||count>510)continue
   for(let j=0;j<=count;j++){
    left.lerpVectors(a,b,j/count);right.lerpVectors(a,c,j/count)
    const span=Math.max(1,Math.ceil(left.distanceTo(right)*1.45))
    for(let k=0;k<=span;k++){
     p.lerpVectors(left,right,k/span)
     if(p.x>=0&&p.x<w&&p.y>=0&&p.y<h&&p.z>=0&&p.z<d)
      grid[Math.floor(p.x)+w*(Math.floor(p.y)+h*Math.floor(p.z))]=255
    }
   }
  }
 }
 const volume=new T.Data3DTexture(grid,w,h,d)
 volume.format=T.RedFormat;volume.generateMipmaps=true
 volume.minFilter=T.LinearMipMapLinearFilter;volume.magFilter=T.LinearFilter
 const rain={value:0},seen=new Set<T.Material>()
 function bind(mat:T.MeshStandardMaterial){
  if(seen.has(mat))return
  seen.add(mat)
  const prev=mat.onBeforeCompile,key=mat.customProgramCacheKey()
  mat.userData.shelter=volume
  mat.customProgramCacheKey=()=>key+'/diffuse-shelter'
  mat.onBeforeCompile=function(shader,renderer){
   prev.call(this,shader,renderer)
   shader.uniforms.builtVolume={value:volume}
   shader.uniforms.rainFilm=rain
   shader.fragmentShader=`uniform highp sampler3D builtVolume;
    uniform float rainFilm;
    float coverage(vec3 p,float level){
     return textureLod(builtVolume,(p*2.5+vec3(180.,5.,110.))/vec3(256.,80.,192.),level).r;
    }
    `+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
     vec3 siteP=cameraPosition-vViewPosition*mat3(viewMatrix);
     vec3 siteN=normalize(cross(dFdx(siteP),dFdy(siteP)));
     float shelterWetness=rainFilm*smoothstep(.38,.98,siteN.y)*smoothstep(.4,.86,roughnessFactor);
     roughnessFactor=mix(roughnessFactor,.42,shelterWetness*.79);
     diffuseColor.rgb*=1.-.23*shelterWetness;
    `).replace('#include <aomap_fragment>',`#include <aomap_fragment>
     vec3 insideGrid=vec3(51.2,16.,38.4)-abs(siteP-vec3(-20.8,14.,-5.6));
     float region=smoothstep(1.,5.,min(insideGrid.x,insideGrid.z))*smoothstep(0.,2.,insideGrid.y);
     if(region>0.${mat.userData.ownSky?'&&false':''}){
      float nearWall=coverage(siteP+siteN*.66,1.1);
      float adjacent=coverage(siteP+siteN*1.42,2.2);
      float skyCover=coverage(siteP+siteN*1.8+vec3(0.,2.7,0.),3.25);
      float occ=region*min(.57,nearWall*.46+adjacent*.56+skyCover*.72);
      reflectedLight.indirectDiffuse*=1.-occ*vec3(.96,1.,1.);
      reflectedLight.indirectSpecular*=1.-occ*.73;
      reflectedLight.directDiffuse*=1.-occ*.16;
     }
    `)
  }
 }
 for(const root of [campus,yard,palms])root.traverseVisible(mesh=>{
  if(!(mesh instanceof T.Mesh)||mesh instanceof T.InstancedMesh)return
  const mats:T.Material[]=Array.isArray(mesh.material)?mesh.material:[mesh.material]
  if(!mesh.geometry.hasAttribute('flex')&&mats.some(m=>m.visible&&!m.transparent&&!/rock|leaf|glass|stone/i.test(m.name)))deposit(mesh)
  for(const m of mats)if(m instanceof T.MeshStandardMaterial&&!m.transparent)bind(m)
 })
 terrain.traverseVisible(mesh=>{
  if(mesh instanceof T.Mesh&&mesh.geometry.hasAttribute('bank'))bind(mesh.material)
 })
 volume.needsUpdate=true
 return rain
}
