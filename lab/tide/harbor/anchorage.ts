import * as T from 'three'
import {Shipyard,coaster,feeder,beamAt} from './anchorageModel'
import {freighterPaint,roadsteadWater,type ClockValue} from './anchoragePaint'

// Keep the bearings and apparent lengths of study 028. The angular
// gap from the neighbouring coasters leaves room to inspect a full-size
// 134.4 m feeder in binoculars, 3.37 km out from the tower.
const sources=[
 [-.72,1450,19,.2],[-.39,1290,31,-.25],[-.33,1360,21,.45],[-.14,1000,44,.07],
 [-.05,1500,25,-.35],[.11,1380,36,.15],[.18,3320,134.4,-.704],[.34,1550,19,.35],[.53,1290,33,-.25],[.81,1330,26,.23]
]

export function anchorage(time:ClockValue={value:0},day:ClockValue={value:1},wind?:T.Texture){
 const root=new T.Group(),outer=new Shipyard(),inner=new Shipyard()
 root.name='Anchorage / Haifa roadstead'
 const contact:number[]=[],chart:number[]=[],hulls:number[]=[],tint:number[]=[]
 const bearing=T.MathUtils.degToRad(38),cs=Math.cos(bearing),sn=Math.sin(bearing)
 // Far water is a thin strip in the telescope. At this grazing angle
 // the broad sea grid filters out even metre-scale ripples. Supplement
 // it only in the feeder's sector, leaving the shoreline untouched.
 if(wind){
  const dx=2984.115-7,dz=-1573.081+6,k=Math.hypot(dx,dz)
  for(const [s,d] of [[-1,530],[1,530],[1,6650],[-1,530],[1,6650],[-1,6650]]){
   const u=s*d*.094
   contact.push(7+(d*dx-u*dz)/k,.041,-6+(d*dz+u*dx)/k)
   chart.push(u,d);hulls.push(0,0,1);tint.push(1,1,1,1)
  }
 }
 for(const [i,[span,range,length,turn]] of sources.entries()){
  const x=range*(cs+sn*span),z=range*(cs*span-sn)
  const yaw=bearing-Math.PI/2+turn
  const tug=length<27,deep=length>100
  if(deep){outer.place(x,z,yaw);feeder(outer)}
  else{inner.place(x,z,yaw,length/100);coaster(inner,i,tug)}
  const beam=deep?11.25:length*(tug?.144:.0876),half=length*.5
  const cosine=Math.cos(yaw),sine=Math.sin(yaw)
  for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){
   const a=u*half*1.19,b=v*beam*3.8
   contact.push(x+a*cosine+b*sine,.059,z-a*sine+b*cosine)
   chart.push(a,b);hulls.push(beam,half,0);tint.push(.013,.042,.05,1)
  }
  if(deep&&wind){
   // The ship sits still. A shallow three-dimensional collar follows
   // the actual flare on both sides and breaks against the metal.
   const sample=(j:number,v:number,s:number)=>{
    const a=-66.42+j*.5,b=s*(beamAt(a,.23)+.14+v*2.88)
    contact.push(x+a*cosine+b*sine,.073,z-a*sine+b*cosine)
    chart.push(a,v);hulls.push(beam,half,2);tint.push(.64,.73,.79,1)
   }
   for(const s of [-1,1])for(let j=0;j<256;j++)for(let k=0;k<2;k++){
    sample(j,k*.5,s);sample(j+1,k*.5,s);sample(j+1,(k+1)*.5,s)
    sample(j,k*.5,s);sample(j+1,(k+1)*.5,s);sample(j,(k+1)*.5,s)
   }
  }
 }
 const paint=freighterPaint(day)
 const ships=new T.Mesh(inner.build(),paint)
 ships.name='Anchorage / coasters and service craft'
 const freighter=new T.Mesh(outer.build(),paint)
 freighter.name='Anchorage / Carmel Bay'
 const footprint=new T.BufferGeometry()
 footprint.setAttribute('position',new T.Float32BufferAttribute(contact,3))
 footprint.setAttribute('color',new T.Float32BufferAttribute(tint,4))
 footprint.setAttribute('hullSize',new T.Float32BufferAttribute(hulls,3))
 footprint.setAttribute('uv',new T.Float32BufferAttribute(chart,2))
 const shade=new T.Mesh(footprint,roadsteadWater(time,day,wind))
 shade.layers.set(3)
 shade.name='Anchorage / waterline'
 root.add(ships,shade,freighter)
 return root
}
