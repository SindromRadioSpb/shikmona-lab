import * as G from '../geometry/model.ts'
import * as F from '../fundamentals/model.ts'
import assert from 'node:assert/strict'
const modeCount={}
let angularErr=0
for(const k of G.ids) {
 let count=0,exact=0
 for(let h=-60;h<=60;h+=5)for(let s=-60;s<=60;s+=5)for(let b=-60;b<=60;b+=5){
  const c={shift:h,slope:s,bow:b},m=G.model(k,c)
  const H=Math.abs(h),S=Math.abs(s),B=Math.abs(b)
  const width=k==='profileSurface'?2*(H+S+B):k==='profileLine'||k==='symmetry'?2*(H+S):S+Math.max(S,B)
  assert.equal(m.width,width);assert.equal(m.pass,width<=60)
  if(width===60)exact++
  for(const row of m.values){
   let d=0
   const [x,y,z]=row.touches[0].point
   if(k==='symmetry') d=500*(x+row.touches[1].point[0])
   else if(k==='perpendicularity') d=1000*(x-20)
   else if(k==='angularity') {
    d=1000*((z-18)*Math.sqrt(3)/2 - x/2)
    const asNumber=n=>Number(G.fmt(n).replace(',','.').replace('−','-'))
    const visible=1000*((asNumber(z)-18)*.866025-asNumber(x)/2)
    angularErr=Math.max(Math.abs(visible-d),angularErr)
    assert.equal(Math.round(visible)-row.d===0,true)
   }
   else d=1000*(Math.hypot(x,z-8)-20)
   assert(Math.abs(d-row.d)<1e-7)
  }
  count++
 }
 modeCount[k]={count,exact}
}
for(const k of F.ids){
 let count=0,exact=0
 const v={...F.choices[k][0]}
 function verify(i) {
  if(i<F.controls[k].length) {
   const [name,,lo,hi,step]=F.controls[k][i]
   for(v[name]=lo;v[name]<=hi;v[name]+=step)verify(i+1)
   return
  }
  const m=F.calculate(k,v),{x,y,d}=v
  let ok=false
  const norm=Math.sqrt(x*x+y*y)
  if(k==='intro')ok=Math.abs(d-10000)<=100&&Math.abs(x+d-10000)<=100&&Math.abs(x)<=50
  if(k==='datums')ok=F.stages.map(t=>6-t.locks.length).join()==='6,3,1,0'
  if(k==='concentricity')ok=norm<=40
  if(k==='shaftMMC')ok=d/2+norm<=5050&&Math.abs(d-9950)<=50
  if(k==='lmc'){
   const right=6000-(x+d/2),left=6000-(-x+d/2)
   assert.equal(m.wall,right)
   ok=Math.min(right,left)>=900&&Math.abs(d-10050)<=50
  }
  if(k==='concentricity'&&norm===40||k==='shaftMMC'&&d/2+norm===5050||k==='lmc'&&d/2+norm===5100||k==='intro'&&Math.abs(x)===50)exact++
  assert.equal(ok,m.ok);count++
 }
 verify(0)
 modeCount[k]={count,exact}
}
console.log(JSON.stringify({modeCount,angularErr,total:Object.values(modeCount).reduce((n,v)=>n+v.count,0)},null,2))
