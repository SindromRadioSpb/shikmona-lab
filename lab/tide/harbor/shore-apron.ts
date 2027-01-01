import * as T from 'three'
import {groundHeight} from './landscape'
import {apronStones,StoneField,type StoneModels} from './shoreStones'

// The GLB provides the footprint and height of each block and its registered
// setting. Its smooth shape is not used: see blockApron.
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

/** Raise the scanned stones of shoreStones.ts on the registered boxes and
 * stamp their crowns into the contact map of the water. */
export function blockApron(original:T.BufferGeometry,models:StoneModels,grain:T.Texture,clear:{value:number},map:T.DataTexture){
 const cs=Math.cos(38*Math.PI/180),sn=Math.sin(38*Math.PI/180)
 const stones=apronStones(models,stoneBounds(original),(x,z)=>groundHeight(9+x*cs-z*sn,6+x*sn+z*cs)),p=new T.Vector3()
 for(const s of stones){
  if(s.radius<.16)continue
  const g=models.shapes[s.shape][s.radius>.45?1:2].getAttribute('position')
  for(let i=0;i<g.count;i++){p.fromBufferAttribute(g,i).applyMatrix4(s.matrix);registerLedge(map,p.x,p.y,p.z)}
 }
 map.needsUpdate=true
 return new StoneField(stones,models,grain,clear)
}
