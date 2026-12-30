import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import gullUrl from './gull.glb?url'

// Plausible flight lines over the seaward shelf. No flight comes inland
// over the walking surface or through the observation cameras.
type Point=[number,number,number]
export const flightLines:Point[][]=[
 [[76,5.4,-78],[105,6.1,-54],[96,8,-7],[65,9.4,16],[40,8.5,-5],[33,5.3,-33],[45,3.8,-82],[59,4.9,-87]],
 [[32,6.8,-50],[28,7.7,-20],[51,11,24],[84,10.2,39],[106,8.4,4],[107,4.8,-45],[84,6.9,-63],[56,7.3,-49]],
 [[43,6.2,9],[51,10,-26],[100,12,-52],[152,9.3,-34],[162,12,25],[138,10,60],[75,9.7,73],[46,10,49]]
]
export function flightPath(points:Point[]){
 const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),true)
 path.arcLengthDivisions=768
 return path
}
export async function coastalFlight(){
 const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(gullUrl)
 const model=scene.getObjectByName('Gull') as T.Mesh
 const group=new T.Group()
 group.name='Offshore gliders'
 const flock=flightLines.map((line,index)=>{
  const bird=model.clone()
  const weights=bird.morphTargetInfluences!,keys=bird.morphTargetDictionary!
  const path=flightPath(line),length=path.getLength()
  const speed=[10.7,9.46,11.18][index]
  bird.scale.setScalar([1,.86,1.06][index]);group.add(bird)
  const ahead=new T.Vector3(),behind=new T.Vector3(),dir=new T.Vector3(),bend=new T.Vector3()
  return (time:number)=>{
   const u=(time*speed/length)%1
   path.getPointAt(u,bird.position)
   path.getPointAt((u+2.6/length)%1,ahead)
   path.getPointAt((1+u-2.6/length)%1,behind)
   dir.subVectors(ahead,behind).normalize()
   bend.addVectors(ahead,behind).addScaledVector(bird.position,-2)
   const lateral=(dir.z*bend.x-dir.x*bend.z)*speed*speed/(2.6*2.6)
   const bank=T.MathUtils.clamp(-Math.atan2(lateral,9.81),-.69,.69)
   const local=time+index*4.23,beat=local*(2.94+.13*index)*Math.PI*2
   // A few strokes on climbing legs, with a folded wrist on recovery.
   const effort=T.MathUtils.smoothstep(Math.sin(local*1.19+.41*Math.sin(local*.67))+.83*dir.y,.16,1)
   const lift=Math.sin(beat)
   weights[keys.Lift]=effort*Math.max(0,lift)
   weights[keys.Push]=effort*Math.max(0,-lift)
   weights[keys.Fold]=effort*Math.max(0,Math.cos(beat))*(1-Math.abs(lift))
   bird.position.y-=.022*lift*effort
   bird.rotation.set(-Math.asin(dir.y)+.019*effort*Math.cos(beat),Math.atan2(dir.x,dir.z),bank,'YXZ')
  }
 })
 function update(seconds:number){for(const fly of flock)fly(seconds)}
 update(0)
 return {group,update}
}
