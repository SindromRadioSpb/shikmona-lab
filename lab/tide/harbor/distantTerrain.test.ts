import {describe,it,expect} from 'vitest'
import {avenue,boulevard,inAvenue,roadGrade} from './distantTerrain'
import transit from './yardSurveyTransit.json'
import buildings from './landscapeCity.json'
import {carmelHeight} from './carmelHeight'

describe('Carmel rail verge',()=>{
 it('keeps the median inside the planting exclusion through the bend',()=>{
  for(let t=-781;t<758;t+=17){
   const [x,z]=boulevard(t,0),[a,b]=boulevard(t,15)
   expect(inAvenue(x,z)).toBe(true)
   expect(inAvenue(a,b)).toBe(false)
   expect(Number.isFinite(roadGrade(x,z,5))).toBe(true)
  }
 })
 it('leaves the entire walking envelope off the graded road and dry cuts',()=>{
  const r=38*Math.PI/180,c=Math.cos(r),s=Math.sin(r)
  let delta=0
  for(let i=-165;i<=42;i+=2)for(let j=-100;j<=40;j+=2){
   const x=9+c*i-s*j,z=6+s*i+c*j
   delta=Math.max(delta,Math.abs(roadGrade(x,z,1.9)-1.9),Math.abs(carmelHeight(x,z,1.9)-1.9))
  }
  expect(delta).toBe(0)
 })
 it('does not build a dam across low intertidal ground',()=>{
  for(const t of [-585,-105,0,350,560]){
   const [x,z]=boulevard(t,0)
   for(const y of [-2,0,.34,.93])expect(roadGrade(x,z,y)).toBe(y)
  }
 })
})

function along(x:number,z:number){return (x-avenue.x)*avenue.dx+(z-avenue.z)*avenue.dz}
function across(x:number,z:number){return (z-avenue.z)*avenue.dx-(x-avenue.x)*avenue.dz}

describe('Pedestrian bridge at the coast',()=>{
 it('keeps both full carriageways between the two actual piers and off the ramp',()=>{
  const [a,b]=transit.bridge[1]
  const length=Math.hypot(a[0]-b[0],a[1]-b[1])
  // Same setback and pier section as yardSurveyTransit.ts, projected
  // onto the transverse axis (the columns are aligned to the map).
  const edge=.36*Math.abs(avenue.dz)+1.155*Math.abs(avenue.dx)
  const atPier=(s:number)=>across(a[0]+(b[0]-a[0])*s/length,a[1]+(b[1]-a[1])*s/length)
  const lower=atPier(length-2.1)+edge,upper=atPier(2.1)-edge
  for(const [x,z] of [a,b]){
   const t=along(x,z)
   for(const offset of [-8.35,-.77,.77,8.35]){
    const [X,Z]=boulevard(t,offset)
    expect(across(X,Z)).toBeGreaterThan(lower+4)
    expect(across(X,Z)).toBeLessThan(upper-4)
   }
  }
  for(const [x,z] of transit.bridge[2]){
   const [X,Z]=boulevard(along(x,z),-8.35)
   expect(across(x,z)+1.4).toBeLessThan(across(X,Z))
  }
 })
 it('keeps all four vehicle tracks clear of mapped building polygons',()=>{
  let gap=Infinity
  for(const row of buildings){
   const polygon=row[2] as number[][]
   const ts=polygon.map(([x,z])=>along(x,z))
   const first=Math.max(-660,Math.floor(Math.min(...ts))-9)
   const last=Math.min(610,Math.ceil(Math.max(...ts))+9)
   if(first>last)continue
   for(let t=first;t<=last;t++){
    for(const offset of [-6.1,-2.65,2.65,6.1]){
     const [x,z]=boulevard(t,offset)
     let inside=false
     for(let k=0;k<polygon.length;k++){
      const [x0,z0]=polygon[k],[x1,z1]=polygon[(k+1)%polygon.length]
      if((z0>z)!==(z1>z)&&x<x0+(x1-x0)*(z-z0)/(z1-z0))inside=!inside
      const dx=x1-x0,dz=z1-z0
      const u=Math.max(0,Math.min(1,((x-x0)*dx+(z-z0)*dz)/(dx*dx+dz*dz||1)))
      gap=Math.min(gap,(x-x0-u*dx)**2+(z-z0-u*dz)**2)
     }
     if(inside)throw Error('Vehicle inside building '+row[1]+' at '+t)
    }
   }
  }
  // Half the one-metre step covers <0.6 m along this curved profile.
  // Four metres leave room for a car even between sampled centres.
  expect(Math.sqrt(gap)).toBeGreaterThan(4)
 })
})
