import * as T from 'three'
import {inLanePlanting} from './serviceLane'

export const EYE_HEIGHT=1.68
export const WALK_RADIUS=.24
export type Pose={x:number,y:number,z:number,yaw:number,pitch:number}
export type Surface=(x:number,z:number)=>number
const CELL=2,STEP_UP=.32,STEP_DOWN=.38
const key=(x:number,z:number)=>`${Math.floor(x/CELL)},${Math.floor(z/CELL)}`
type Vertex={x:number,y:number,z:number}
type Face={a:Vertex,b:Vertex,c:Vertex,support:boolean,minY:number,maxY:number}
const cross=(ax:number,az:number,bx:number,bz:number)=>ax*bz-az*bx
function heightAt(f:Face,x:number,z:number){
 const {a,b,c}=f,den=cross(b.x-a.x,b.z-a.z,c.x-a.x,c.z-a.z)
 if(Math.abs(den)<1e-8)return undefined
 const u=cross(x-a.x,z-a.z,c.x-a.x,c.z-a.z)/den,v=cross(b.x-a.x,b.z-a.z,x-a.x,z-a.z)/den
 if(u<-.00001||v<-.00001||u+v>1.00001)return undefined
 return a.y+u*(b.y-a.y)+v*(c.y-a.y)
}
function edgeNear(a:Vertex,b:Vertex,x:number,z:number,r:number){
 const dx=b.x-a.x,dz=b.z-a.z,l=dx*dx+dz*dz
 const t=l>1e-9?T.MathUtils.clamp(((x-a.x)*dx+(z-a.z)*dz)/l,0,1):0
 return Math.hypot(x-a.x-t*dx,z-a.z-t*dz)<=r
}
// Compact static index: query only triangles around the visitor, never raycast the whole world each frame.
export class WalkSurface{
 private cells=new Map<string,Face[]>()
 /** Horizontal tangent of the last face that stopped the body, for sliding. */
 private contact:{x:number,z:number}|undefined
 constructor(private ground:Surface,private bounds={minX:-168,maxX:42,minZ:-150,maxZ:40}){}
 add(a:Vertex,b:Vertex,c:Vertex){
  const minY=Math.min(a.y,b.y,c.y),maxY=Math.max(a.y,b.y,c.y)
  if(maxY<-.5||minY>11)return
  const x0=Math.max(this.bounds.minX,Math.min(a.x,b.x,c.x)),x1=Math.min(this.bounds.maxX,Math.max(a.x,b.x,c.x))
  const z0=Math.max(this.bounds.minZ,Math.min(a.z,b.z,c.z)),z1=Math.min(this.bounds.maxZ,Math.max(a.z,b.z,c.z))
  if(x1<x0||z1<z0)return
  const ab=new T.Vector3(b.x-a.x,b.y-a.y,b.z-a.z),ac=new T.Vector3(c.x-a.x,c.y-a.y,c.z-a.z)
  const n=ab.cross(ac);if(n.lengthSq()<1e-12)return
  const f={a,b,c,support:Math.abs(n.y)/n.length()>.72,minY,maxY}
  for(let i=Math.floor(x0/CELL);i<=Math.floor(x1/CELL);i++)for(let j=Math.floor(z0/CELL);j<=Math.floor(z1/CELL);j++){
   const k=`${i},${j}`,list=this.cells.get(k);if(list)list.push(f);else this.cells.set(k,[f])
  }
 }
 addObject(root:T.Object3D){
  root.traverseVisible(o=>{
   if(!(o instanceof T.Mesh)||o instanceof T.InstancedMesh||o.userData.interiorOnly)return
   // The unbroken face encloses the material behind the chips. Do not
   // register individual reinforcing ribs or furniture behind closed glass.
   if(o.userData.walkPlane){
    const [a,b,c,d]=(o.userData.walkPlane as T.Vector3[]).map(p=>p.clone().applyMatrix4(o.matrixWorld))
    this.add(a,b,c);this.add(a,c,d);return
   }
   const pos=o.geometry.getAttribute('position'),ix=o.geometry.index
   if(!pos)return
   const verts=Array.from({length:pos.count},(_,i)=>new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld))
   for(let i=0,n=ix?.count??pos.count;i+2<n;i+=3)this.add(verts[ix?ix.getX(i):i],verts[ix?ix.getX(i+1):i+1],verts[ix?ix.getX(i+2):i+2])
  })
 }
 private near(x:number,z:number,r=0){
  if(!r)return this.cells.get(key(x,z))??[]
  const found=new Set<Face>()
  for(let i=Math.floor((x-r)/CELL);i<=Math.floor((x+r)/CELL);i++)for(let j=Math.floor((z-r)/CELL);j<=Math.floor((z+r)/CELL);j++)for(const f of this.cells.get(`${i},${j}`)??[])found.add(f)
  return found
 }
 private inside(x:number,z:number){return x>=this.bounds.minX&&x<=this.bounds.maxX&&z>=this.bounds.minZ&&z<=this.bounds.maxZ}
 private support(x:number,z:number,from:number,up=STEP_UP,down=STEP_DOWN){
  if(!this.inside(x,z))return undefined
  const low=from-down,high=from+up,ground=this.ground(x,z)
  let floor=ground>=.16&&ground>=low&&ground<=high?ground:-Infinity
  for(const f of this.near(x,z)){
   if(!f.support||f.maxY<low||f.minY>high)continue
   const h=heightAt(f,x,z)
   if(h!==undefined&&h>=.16&&h>=low&&h<=high)floor=Math.max(floor,h)
  }
  return Number.isFinite(floor)?floor:undefined
 }
 private touch(f:Face){
  const ux=f.b.x-f.a.x,uy=f.b.y-f.a.y,uz=f.b.z-f.a.z,vx=f.c.x-f.a.x,vy=f.c.y-f.a.y,vz=f.c.z-f.a.z
  const nx=uy*vz-uz*vy,nz=ux*vy-uy*vx,l=Math.hypot(nx,nz)
  this.contact=l>1e-9?{x:-nz/l,z:nx/l}:undefined
  return false
 }
 private clearance(x:number,z:number,y:number,knee=.34){
  this.contact=undefined
  if(inLanePlanting(x,z))return false
  // Planter crowns overhang the kerb. Use the bed footprint, not individual
  // leaves, so the camera stays clear of the foliage on both sides.
  if(x> -53.19&&x< -34.93&&z>1.66&&z<5.6)return false
  if(x> -41.84&&x< -24.94&&z> -11.31&&z< -9.79)return false
  if(x> -58.15&&x< -44.47&&z> -7.01&&z< -5.68)return false
  // Feet may occupy a step/ramp; protect torso and head, including low ceilings.
  const lo=y+knee,hi=y+EYE_HEIGHT+.10
  for(const f of this.near(x,z,WALK_RADIUS)){
   if(f.maxY<lo||f.minY>hi)continue
   const h=heightAt(f,x,z)
   if(f.support){if(h!==undefined&&h>=lo&&h<=hi)return false;continue}
   if(h!==undefined&&h>=lo&&h<=hi)return this.touch(f)
   if(edgeNear(f.a,f.b,x,z,WALK_RADIUS)||edgeNear(f.b,f.c,x,z,WALK_RADIUS)||edgeNear(f.c,f.a,x,z,WALK_RADIUS))return this.touch(f)
  }
  return true
 }
 position(x:number,z:number,from:number){
  const floor=this.support(x,z,from)
  if(floor===undefined||!this.clearance(x,z,floor))return undefined
  for(const [dx,dz] of [[.13,0],[-.13,0],[0,.13],[0,-.13]])if(this.support(x+dx,z+dz,floor)===undefined)return undefined
  return new T.Vector3(x,floor+EYE_HEIGHT,z)
 }
 /** Highest surface under the feet, however far below. Undefined over deep
  * water and outside the park, so a jump can never end there. */
 floorBelow(x:number,z:number,foot:number,reach=6){
  return this.support(x,z,foot,.06,reach)
 }
 /** Body clearance for a visitor in the air, from the soles upwards. */
 clear(x:number,z:number,foot:number,knee=.05){return this.inside(x,z)&&this.clearance(x,z,foot,knee)}
 /** A top edge that can be climbed from here: its height, or undefined. */
 ledge(x:number,z:number,foot:number,low=STEP_UP,high=1.25){
  if(!this.inside(x,z))return undefined
  let top:number|undefined
  for(const f of this.near(x,z)){
   if(!f.support||f.maxY<foot+low||f.minY>foot+high)continue
   const h=heightAt(f,x,z)
   if(h!==undefined&&h>foot+low&&h<=foot+high&&(top===undefined||h>top))top=h
  }
  const ground=this.ground(x,z)
  if(ground>foot+low&&ground<=foot+high&&(top===undefined||ground>top))top=ground
  return top!==undefined&&this.clearance(x,z,top)?top:undefined
 }
 /** Is there a slab or a canopy within nine metres overhead? */
 roofed(x:number,z:number,head:number){
  for(const f of this.near(x,z)){
   if(f.maxY<head||f.minY>head+9)continue
   const h=heightAt(f,x,z)
   if(h!==undefined&&h>head)return true
  }
  return false
 }
 /** True on a built surface, false on the open ground. */
 paved(x:number,z:number,foot:number){return foot>this.ground(x,z)+.012}
 slide(dx:number,dz:number){
  const t=this.contact
  if(!t)return undefined
  const along=dx*t.x+dz*t.z
  return {x:t.x*along,z:t.z*along}
 }
 spawn(x:number,z:number,foot:number,range=4){
  for(let r=0;r<=range;r+=.25){
   const count=r===0?1:Math.ceil(2*Math.PI*r/.28)
   for(let i=0;i<count;i++){
    const a=i/count*Math.PI*2,px=x+r*Math.cos(a),pz=z+r*Math.sin(a),g=this.ground(px,pz)
    const p=this.position(px,pz,foot)??(g>=.16?this.position(px,pz,g):undefined)
    if(p)return p
   }
  }
 }
 move(from:T.Vector3,dx:number,dz:number){
  const result=from.clone(),steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.12))
  for(let i=0;i<steps;i++){
   const x=dx/steps,z=dz/steps,foot=result.y-EYE_HEIGHT
   let next=this.position(result.x+x,result.z+z,foot)
   if(!next){
    // Follow the wall that was touched. Axis steps remain for open edges.
    const s=this.slide(x,z)
    if(s&&Math.hypot(s.x,s.z)>.0004)next=this.position(result.x+s.x,result.z+s.z,foot)
   }
   next??=this.position(result.x+x,result.z,foot)??this.position(result.x,result.z+z,foot)
   if(next)result.copy(next);else break
  }
  return result
 }
}
export function lookDirection(yaw:number,pitch:number){return new T.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch))}
export function orientation(eye:T.Vector3,target:T.Vector3){const d=target.clone().sub(eye).normalize();return {yaw:Math.atan2(d.x,-d.z),pitch:Math.asin(T.MathUtils.clamp(d.y,-1,1))}}
export function turn(yaw:number,pitch:number,dx:number,dy:number){return {yaw:yaw-dx*.0035,pitch:T.MathUtils.clamp(pitch+dy*.0035,-1.48,1.48)}}
export function validSavedPose(v:unknown):v is Pose{
 if(!v||typeof v!=='object')return false
 const p=v as Pose;return [p.x,p.y,p.z,p.yaw,p.pitch].every(Number.isFinite)&&Math.abs(p.pitch)<=1.48&&Math.abs(p.yaw)<=Math.PI*2
}

// A telephoto observation should not jump several frame widths on the
// same small gesture used for looking around the walking camera.
export function visitorFov(aspect:number,observation?:number){
 if(observation===undefined)return T.MathUtils.lerp(66,55,T.MathUtils.smoothstep(aspect,1,1.42))
 if(aspect>=1.5)return observation
 return Math.min(100,T.MathUtils.radToDeg(2*Math.atan(Math.tan(T.MathUtils.degToRad(observation)/2)*1.5/aspect)))
}
export const lookScale=(fov:number)=>T.MathUtils.clamp(Math.tan(T.MathUtils.degToRad(fov)/2)/.52,.014,1.13)
