import {barrel,forceScale,height,levels,radius,value,type State,type Step} from './physics'

// Only the illustration uses the exaggerated surface and these ball radii, in mm.
export const mag=forceScale/1000
export const linearBall=1.38,radialBall=1.75
export type Travel={setup:number,lift:number,y:number}
const ease=(t:number)=>{
 const v=Math.max(0,Math.min(1,t))
 return v*v*(3-2*v)
}

export function movement(origin:Step,target:Step|undefined,t:number):Travel{
 const y=levels[origin]
 if(target===undefined)return {setup:1-ease(t/.60),lift:1-ease((t-.60)/.40),y}
 // Retract completely, change height, then approach at the destination radius.
 const k=ease((t-.22)/.56)
 return {setup:0,lift:ease(t/.22)*ease((1-t)/.22),y:y+(levels[target]-y)*k}
}

export function ballCenter(s:State,travel?:Travel){
 const {id,params:p,at,station}=s
 const lift=travel?.lift??(s.aligned?0:1)
 const bias=(travel?.setup??(s.aligned?0:1))*p.bias*mag
 const y=travel?.y??levels[station]
 if(id==='straightness'){
  const tilt=Math.asin(bias/100)
  const slope=-2*(at-50)*p.amp*mag/2500
  const normal=linearBall/Math.hypot(1,slope)
  const u=at-50-slope*normal
  const v=height/1000+(value(id,p,at,station)-height)*mag+normal
  return {x:u*Math.cos(tilt)-v*Math.sin(tilt),y:7+u*Math.sin(tilt)+v*Math.cos(tilt)+lift*3.2,z:0,tilt,bias}
 }
 const reading=id==='cylindricity'?barrel(p,(y-50)/40):value(id,p,at,station)
 const r=radius/1000+(reading-radius)*mag
 // At the measured azimuth the outward normal in the table plane is (r, -dr/dθ).
 // The barrel's three contact belts have zero slope. Between them the ball is lifted.
 const derivative=id==='roundness'?-2*p.amp*mag*Math.sin(at*Math.PI/90):0
 const normal=radialBall/Math.hypot(r,derivative)
 const x=r+r*normal
 return {x:x+(38-x)*lift,y,z:-derivative*normal*(1-lift),tilt:0,bias}
}
