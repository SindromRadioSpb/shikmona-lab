import * as T from 'three'
import {israelTrain} from './israelTrain'
import {rails} from './railProfile'

/** Left-hand running. The two services share geometry, never their poses.
 * Both clear their track completely before wrapping beyond the distant bend.
 * Like road traffic these are illustrative headways, not a live timetable. */
export function coastalRail(terrain:T.Group){
 const train=israelTrain(),length=train.reduce((sum,v)=>sum+v.length,0)
 const forward=new T.Vector3(),lateral=new T.Vector3(),up=new T.Vector3(0,1,0)
 const a=new T.Vector3(),b=new T.Vector3(),frame=new T.Matrix4()
 const bed=terrain.getObjectByName('Rail ballast') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>|undefined
 const spans:T.Vector4|undefined=bed?.material.userData.railSpans
 const services=rails.map(({sample,start,end},line)=>{
  const dir=line?1:-1,entry=line?start:end
  const cars=line?train.map(v=>({...v,mesh:v.mesh.clone()})):train
  const group=new T.Group();group.name=line?'Coast / northbound':'Coast / southbound'
  group.add(...cars.map(v=>v.mesh));terrain.add(group)
  const period=end-start+length+80
  const offset=line?-1540:-149
  return (seconds:number)=>{
   let d=entry+dir*(T.MathUtils.euclideanModulo((offset-entry)*dir+seconds*25+40,period)-40)
   if(spans){
    const rear=d-dir*length
    spans.setComponent(line*2,Math.min(d,rear)+.5)
    spans.setComponent(line*2+1,Math.max(d,rear)+2.9)
   }
   for(const {mesh,length,bogie} of cars){
    const center=d-dir*length/2
    d-=dir*length
    mesh.visible=center>start-length/2&&center<end+length/2
    if(!mesh.visible)continue
    sample(center-dir*bogie,a);sample(center+dir*bogie,b)
    mesh.position.lerpVectors(a,b,.5)
    forward.subVectors(b,a).normalize()
    lateral.crossVectors(forward,up).normalize()
    frame.makeBasis(forward,a.crossVectors(lateral,forward),lateral)
    mesh.quaternion.setFromRotationMatrix(frame)
   }
  }
 })
 function update(seconds:number){for(const move of services)move(seconds)}
 update(0)
 return update
}
