import {SimplexNoise} from 'three/addons/math/SimplexNoise.js'
import {MathUtils} from 'three'
import data from './geography.json'

let seed=180584
const field=new SimplexNoise({random:()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296})
const fade=MathUtils.smoothstep
const contour=(a:number,b:number,c:number,d:number,u:number)=>{
 // Bounded Hermite tangents remove the 20 m DEM kinks, without creating
 // new hilltops between monotonically ascending survey samples.
 const rise=c-b
 if(!rise)return b
 const p=Math.min(2,Math.max(0,(c-a)*.5/rise))
 const q=Math.min(2,Math.max(0,(d-b)*.5/rise))
 return b+rise*u*(p+u*(3-2*p-q+u*(p+q-2)))
}
const {x0,z0,step,width,depth,terrain:t}=data
const row=(k:number,u:number)=>contour(t[k-1],t[k],t[k+1],t[k+2],u)

/** Interpolation and a sub-grid interpretation of the incised west slope.
 * Do not move the shore, campus, railway terrace or any walkable area. */
export function carmelHeight(x:number,z:number,ground:number){
 if(x>=-180||x< -1590||ground<6||z< -1580||z>751)return ground
 const u=(x-x0)/step,v=(z-z0)/step,i=Math.floor(u),j=Math.floor(v)
 if(i<1||j<1||i+2>=width||j+2>=depth)return ground
 const k=i+j*width,fx=u-i,fz=v-j
 const h=.1*contour(row(k-width,fx),row(k,fx),row(k+width,fx),row(k+2*width,fx),fz)
 const g=.1*Math.hypot(t[k-1]-t[k+1],t[k-width]-t[k+width])/(2*step)
 const weight=fade(-x,180,275)*(1-fade(-x,1280,1590))*fade(ground,6,22)*fade(z,-1580,-1210)*(1-fade(z,570,751))
 const slope=fade(g,.035,.37)
 // The relief picks up lateral drainage on the exposed hillsides in
 // photographs 087/138. Keep it below the measured, broad folded profile.
 const elbow=field.noise(x*.008,z*.009)
 const channel=field.noise(x*.0046+elbow*.24,z*.013+elbow*.31)
 const ledge=field.noise(x*.037,z*.026+elbow*.17)
 const gulley=1-fade(Math.abs(channel),.018,.357)
 const rock=.39*field.noise(x*.056,z*.068)+.79*ledge
 const bed=h*.82+.18*elbow+.33*channel
 const bench=.43*Math.sin(bed)+.16*Math.sin(2.1*bed+ledge)
 const incision=(.22+.78*slope)*(1.32*elbow-3.83*gulley+rock+.84)+slope*bench
 return ground+weight*(MathUtils.clamp(h-ground,-1.9,1.9)+incision)
}
