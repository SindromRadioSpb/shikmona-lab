import {displayFixed} from '../lab/decimal'
import data from '../lesson/plate.json'
export const {drawing:g,assumed:plate,examplesUm:examples,chapters}=data
export const points=[0,1,2,3].map(i=>[g.far-(i%2?0:g.pitch),g.far-(i<2?g.pitch:0)])
export const fmt=(n:number,p=3)=>displayFixed(n,p)
export function measure(x:number,y:number,T=g.T,scale=1) {
 const q=4*(x*x+y*y),limit=(Math.round(T*1000)*scale)**2
 const e=Math.sqrt(q)/(scale*1000)
 const state=q>limit?2:q===limit?1:0
 return {e,state,label:['Внутри зоны','На границе','Вне зоны'][state],
 display:fmt(e,state!==1&&fmt(e,4)===fmt(T,4)?7:4)}
}
export function axis(a:number[],s:number){
 const [x,y,u=x,v=y]=a
 // Integer numerator over the plate thickness in micrometres, including the boundary.
 const h=plate.depth*1000,z=Math.round(s*1000)
 const X=x*h+(u-x)*z,Y=y*h+(v-y)*z
 const entry=measure(x,y),exit=measure(u,v)
 const worst=x*x+y*y>=u*u+v*v?0:plate.depth
 return {dx:X/h,dy:Y/h,cut:measure(X,Y,g.T,h),entry,exit,worst,max:worst===0?entry:exit}
}

// Split the straight axis where it crosses the cylindrical boundary.
// A tangent still touches the boundary, even if its midpoint lies on it.
export function segments(a:number[]){
 const [x,y,u=x,v=y]=a,dx=u-x,dy=v-y
 const A=dx*dx+dy*dy,B=x*dx+y*dy,C=x*x+y*y-(g.T*500)**2
 const disc=B*B-A*C
 const roots=A&&disc===0?[-B/A]:A&&disc>0?[(-B-Math.sqrt(disc))/A,(-B+Math.sqrt(disc))/A]:[]
 const t=[0,...roots.filter(n=>n>0&&n<1),1]
 return t.slice(1).map((end,i)=>{
 const start=t[i],mid=(start+end)/2
 return {start,end,outside:(x+mid*dx)**2+(y+mid*dy)**2>(g.T*500)**2}
 })

}
export function contacts(i:number,x:number,y:number,d:number){
 const [X,Y]=points[i],cx=X+x/1000,cy=Y+y/1000
 return [cx-d/2,cx+d/2,cy-d/2,cy+d/2]
}
export function solve(c:number[],i:number){
 const [l,r,b,t]=c, [X,Y]=points[i]
 const x=(l+r)/2,y=(b+t)/2
 return {x,y,...measure(Math.round((x-X)*2000)/2,Math.round((y-Y)*2000)/2)}
}
export function sizeOk(d:number){return Math.abs(Math.round(d*1000)-g.diameter*1000)<=g.sizeTolerance*1000}
export const clamp=(n:number)=>Math.min(1,Math.max(0,n))
export function smooth(n:number){
 const a=clamp(n)
 return a*a*(3-2*a)
}
