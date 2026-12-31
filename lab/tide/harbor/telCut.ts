import * as T from 'three'

// An inferred patch of preserved foundations on the raised plateau.
// Coordinates are deliberately local: not a measured excavation plan.
const angle=.19,cs=Math.cos(angle),sn=Math.sin(angle)
export const tell={x:-4.4,z:-136.1,angle,w:11.75,h:13.25}
export function telPoint(a:number,b:number){
 return {x:tell.x+cs*a-sn*b,z:tell.z+sn*a+cs*b}
}
export function insideFence(x:number,z:number,margin=0){
 const a=x-tell.x,b=z-tell.z
 return Math.abs(a*cs+b*sn)<tell.w+margin&&Math.abs(b*cs-a*sn)<tell.h+margin
}

/** Two sectors with different trench levels, a central baulk and a
 * slumped corner. Blend the rim into the procedural hill, including
 * where it comes close to the new path. */
export function trench(x:number,z:number,old:number){
 if(!insideFence(x,z,1))return old
 const dx=x-tell.x,dz=z-tell.z
 const a=dx*cs+dz*sn,b=dz*cs-dx*sn
 const lip=Math.max(Math.abs(a)-tell.w,Math.abs(b)-tell.h)
 const smooth=T.MathUtils.smoothstep
 const fault=.12*Math.sin(1.39*a+b)+.216*Math.sin(b*2.15-.13*a)+.12*Math.sin(3.1*a-1.13*b)
 const extent=(u:number,v:number,w:number,h:number)=>Math.max(Math.abs(a-u)-w,Math.abs(b-v)-h)
 const pitA=extent(1.35,5.86,8.3,5.04)
 const pitB=extent(.32,-5.64,9.36,4.92)
 const sector=Math.min(pitA,pitB,extent(-6,.23,3.2,5.4))
 const cut=1-smooth(sector+fault,-.97,1.35)
 const shallow=1-smooth(pitA+fault,-1.8,.12)
 const base=6.24+.42*shallow+.058*surfaceRipple(a,b)+.087*fault
 const rim=7.48+.095*surfaceRipple(a,b)+.22*fault+.29*Math.sin(.65*a+.35*b)
 const target=T.MathUtils.lerp(rim,base,cut)
 return T.MathUtils.lerp(target,old,smooth(lip,-1.43,.6))
}
function surfaceRipple(x:number,z:number){
 return Math.sin(x*1.72+.21*z)*Math.cos(z*2.16)+.55*Math.cos(x*.91-z*.63)
}
