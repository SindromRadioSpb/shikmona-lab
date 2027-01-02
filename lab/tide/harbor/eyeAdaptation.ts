/** The eye opens under a roof and closes again in the sun. What counts is how
 * much of the near view lies in shade, not only where the visitor stands:
 * looking out of the passage keeps the sea readable. */
export class EyeAdaptation{
 private stops=0
 /** Share of roofed ground here and along the view, zero to one. */
 static shade(roofed:(x:number,z:number)=>boolean,x:number,z:number,yaw:number){
  const fx=Math.sin(yaw),fz=-Math.cos(yaw)
  let sum=0,total=0
  for(const [ahead,weight] of [[0,2],[2,1.5],[5,1.5],[9,1],[14,1]]){total+=weight;if(roofed(x+fx*ahead,z+fz*ahead))sum+=weight}
  return sum/total
 }
 /** Exposure factor after `seconds`. Opening takes longer than closing. */
 follow(shade:number,seconds:number,range=.62,calm=false){
  const want=range*Math.max(0,shade-.12)/.88
  this.stops=calm?want:this.stops+(want-this.stops)*(1-Math.exp(-seconds/(want>this.stops?1.25:.45)))
  return 2**this.stops
 }
 settle(shade:number,range=.62){return this.follow(shade,0,range,true)}
}
