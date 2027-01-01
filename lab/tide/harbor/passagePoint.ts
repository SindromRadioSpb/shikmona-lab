import * as T from 'three'

/** Plan correction of the old drawing of the passage, kept for the parts still placed by it. */
const start=4.6,end=25.2
const shellOffset=(x:number,z:number)=>{
 const u=Math.max(0,(x-start)/(end-start)),v=T.MathUtils.clamp((z+11.95)/21.95,-.10,1.10)
 return [u*(-9.2-2.7*v),u*(-5.05-3.95*v)]
}
const ringY=[[-.8,7],[1.4,7],[1.52,6.82],[3.8,6.82],[3.8,7.12],[4.23,7.12]]
export function surveyedPoint(p:T.Vector3){
 const {x,y,z}=p
 if(x<=start||z< -30||z>23)return p
 // Keep the single radome and its slender support at the surveyed point.
 if(y>=16.96&&y<27.8&&x<6.8&&Math.abs(z+1)<2.85)return p
 // The cylindrical base retains a circular section; its new centre lies beneath the shortened deck.
 if(y<4.24&&ringY.some(([height,radius])=>Math.abs(y-height)<.008&&Math.abs(Math.hypot(x-14,z-2)-radius)<.012)){
  const [dx,dz]=shellOffset(14,2)
  return p.set(14+dx+(x-14)*.85,y,2+dz+(z-2)*.85)
 }
 // Preserve the full thickness of each narrow concrete pile and translate it vertically as a unit.
 if(y<5.86&&Math.abs(x-22)<.66){
  for(const zz of [-6,7.7]){
   const stem=Math.abs(Math.abs(x-22)-.55)<.009&&Math.abs(Math.abs(z-zz)-.66)<.009&&(Math.abs(y-.10)<.009||Math.abs(y-5.82)<.009)
   const foot=Math.abs(Math.abs(x-22)-.62)<.009&&Math.abs(Math.abs(z-zz)-.73)<.009&&(Math.abs(y+.27)<.009||Math.abs(y-1.12)<.009)
   if(stem||foot){const [dx,dz]=shellOffset(22,zz);return p.set(x+dx,y,z+dz)}
  }
 }
 const [dx,dz]=shellOffset(x,z)
 return p.set(x+dx,y,z+dz)
}
