import * as T from 'three'
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {SimplexNoise} from 'three/addons/math/SimplexNoise.js'

// The GLB provides the footprint of each block and its surveyed setting. Its
// long planar bevels do not survive a close look along the slip. Resample each
// island on a welded geodesic mesh, spending the vertices on exposed surfaces.
function stoneBounds(g:T.BufferGeometry){
 const pos=g.getAttribute('position'),ix=g.index!
 const labels=Int32Array.from({length:pos.count},(_,i)=>i)
 const find=(i:number):number=>labels[i]===i?i:labels[i]=find(labels[i])
 for(let i=0;i<ix.count;i+=3){
  const root=find(ix.getX(i))
  labels[find(ix.getX(i+1))]=root
  labels[find(ix.getX(i+2))]=root
 }
 const bounds=new Map<number,T.Box3>(),p=new T.Vector3()
 for(let i=0;i<pos.count;i++){
  const root=find(i)
  if(!bounds.has(root))bounds.set(root,new T.Box3())
  bounds.get(root)!.expandByPoint(p.fromBufferAttribute(pos,i))
 }
 return bounds.values()
}

export function apronRelief(){
 // 10 cm cells. Red holds the local crest, green is the occlusion field.
 const map=new T.DataTexture(new Uint8Array(1024*640*2),1024,640,T.RGFormat)
 map.magFilter=map.minFilter=T.LinearFilter
 map.needsUpdate=true
 return map
}

// Cache the wet edge once, from actual exposed vertices. The tide samples the
// field continuously, including the flank behind each stone in the reflection.
export function registerLedge(map:T.DataTexture,x:number,y:number,z:number){
 if(y<-.35)return
 const u=(x+72)*10-.5,v=(z+32)*10-.5
 const pixels=map.image.data as Uint8Array
 if(u<6||v<6||u>1017||v>633)return
 const top=Math.min(255,(y+.55)*170),r=y<-.15?2:5
 for(let j=Math.round(v)-r;j<=Math.round(v)+r;j++)for(let i=Math.round(u)-r;i<=Math.round(u)+r;i++){
  const k=(i+1024*j)*2,d2=(i-u)**2+(j-v)**2
  pixels[k]=Math.max(pixels[k],top-12*d2)
  pixels[k+1]=Math.max(pixels[k+1],Math.min(255,(y+.35)*740)*(1.-d2*.04))
 }
}

export function sculptApron(original:T.BufferGeometry,map?:T.DataTexture){
 let state=11855
 const random=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296
 const noise=new SimplexNoise({random})
 const positions:number[]=[],colors:number[]=[],uv:number[]=[],triangles:number[]=[]
 const unit=(detail:number)=>mergeVertices(new T.IcosahedronGeometry(1,detail).deleteAttribute('normal').deleteAttribute('uv'))
 const large=unit(4),medium=unit(3),chip=unit(1)
 const p=new T.Vector3(),size=new T.Vector3(),centre=new T.Vector3()
 function emit(g:T.BufferGeometry,x:number,y:number,z:number,rx:number,ry:number,rz:number,angle:number){
  const first=positions.length/3,coord=g.getAttribute('position'),index=g.index!
  const sin=Math.sin(angle),cos=Math.cos(angle),tilt=random()*.29-.145
  const drift=random()*9.,shade=.73+.40*random(),ochre=random()
  for(let i=0;i<coord.count;i++){
   const {x:a,y:b,z:c}=p.fromBufferAttribute(coord,i)
   const ridge=noise.noise3d(a*1.37+drift,b*2.1,c*1.58)
   const pit=noise.noise3d(a*3.8+drift,b*4.7,c*4.2)
   const cleft=Math.max(0,1-7*Math.abs(a+.27*c+.085*ridge-.26))
   const s=1+.165*ridge+.068*pit-.15*cleft
   // Kurkar breaks along inclined bedding. Keep low flat lips between the
   // shoulders, and a dark undercut seaward of the high-water mark.
   const shoulder=Math.min(b+.26*b*(1-b*b),.84+.10*c)
   const h=shoulder+tilt*a+.15*ridge+.082*pit-.22*cleft
   const Y=y+ry*h
   const cut=.12*Math.max(0,1-6*Math.abs(Y-.09+.054*ridge))
   const dx=a*rx*(s-cut),dz=c*rz*(s-cut)
   const X=x+cos*dx-sin*dz,Z=z+sin*dx+cos*dz
   positions.push(X,Y,Z)
   uv.push((X+.32*Y)*.72,(Z+.77*Y)*.72)
   const light=shade*(1-.31*cleft+.09*pit)*(.45+.55*T.MathUtils.smoothstep(b,-.36,.72))
   colors.push(light*(.94+.06*ochre),light*(.96-.12*ochre),light*(.93-.20*ochre))
   if(map)registerLedge(map,X,Y,Z)
  }
  for(let i=0;i<index.count;i++)triangles.push(first+index.getX(i))
 }
 for(const box of stoneBounds(original)){
  box.getCenter(centre);box.getSize(size).multiplyScalar(.5)
  const {x,y,z}=centre
  emit(size.x+size.z>1.6?large:medium,x,y,z,size.x,size.y,size.z,random()*.53-.26)
  if(box.max.y<.03)continue
  const bearing=6.28*random(),n=3+Math.floor(random()*4)
  for(let j=0;j<n;j++){
   const angle=bearing+1.33*j,r=.09+.49*random()**1.7
   emit(chip,x+Math.cos(angle)*size.x*1.03,-.024+r*.07,z+Math.sin(angle)*size.z*1.04,r,r*.61,r*.69,angle)
  }
 }
 const result=new T.BufferGeometry()
 result.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 result.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 result.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 result.setIndex(triangles);result.computeVertexNormals()
 if(map)map.needsUpdate=true
 return result
}
