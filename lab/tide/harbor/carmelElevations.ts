import {HouseDetails,Panel} from './carmelDetails'
import type {HouseSurface} from './carmelLightmap'
import {gardenRandom} from './gardenSprigs'
import {accessClear,gardenEdge,stoop,type occupiedFrontage} from './carmelFrontage'
import type {RidgePlants} from './ridgePlants'

export const Family={flats:0,walkup:1,tower:2,terrace:3,civic:4}
export type Elevation={
 x:number,z:number,tx:number,tz:number,nx:number,nz:number,length:number,
 top:number,bottom:number,height:number,distance:number,floor:number,bays:number,
 family:number,seed:number,unit:number,plaster:number,compact:boolean
}
const trim=[0xe1dacb,0xdedbce,0xc9c7c0,0xecdfcd,0xd1cabe,0xd3c2ac]
const blind=[0xe2e3de,0xcac9bf,0xd8d2c1,0xf4eedf,0xbfb099,0x99a5a2]
const glass=[0x384754,0x445867,0x536a73,0x465559,0x5f717d,0x3d423e]
const awning=[0xb57f64,0x58848b,0xc1a578,0x959384,0x6e8b8c,0xc69d76]
const linen=[0xf2f1e9,0x7399ae,0xc5b6ac,0xba7974,0xe8e0c6,0x73838a]

export function fitElevation(parts:HouseDetails,shade:HouseSurface,ground:(x:number,z:number)=>number,e:Elevation,occupied:ReturnType<typeof occupiedFrontage>,beds?:RidgePlants){
 const {x,z,tx,tz,nx,nz,length,top,bottom,height,distance,floor,bays,family,seed,unit,plaster,compact}=e
 const near=distance<(compact?399:444),mid=distance<(compact?503:635)
 const walkup=family===Family.walkup,tower=family===Family.tower,publicWing=family===Family.civic
 const angle=Math.atan2(tz,tx),width=length/bays
 const random=gardenRandom(unit*711+216)
 const ledge=trim[seed%trim.length],metal=seed%2?0x847e73:0x676e73
 const place=(u:number,y:number,v:number,w:number,h:number,d:number,color:number,style:number=0,pitch=0)=>{
  parts.box(x+tx*u+nx*v,y,z+tz*u+nz*v,w,h,d,angle,color,style,pitch)
 }
 const cast=(u:number,y:number,w:number,h:number,d:number)=>shade?.wall(u,top-y,w,h,d,tx,tz,nx,nz)
 if(distance<1000&&length>(mid?1.85:4.2)){
  const rise=near?.54:.38
  place(length*.5,top+rise*.5,0,length+.08,rise,.18,ledge,Panel.cornice)
  shade?.roof(x+.5*length*tx,z+.5*length*tz,length,.22,angle,rise)
  if(near){
   place(length*.5,top+rise+.035,0,length+.14,.074,.275,0xeee6d5,Panel.cornice)
  }
 }
 if(length<5||height<5||distance>1170)return
 const floors=Math.max(1,Math.round(height/floor))
 const atGround=(u:number,v=0)=>ground(x+tx*u+nx*v,z+tz*u+nz*v)
 // A row of exposed or glazed stair landings interrupts a long facade.
 // Its lower end rests below the local grade even where the street climbs.
 const potential=Math.min(bays-2,Math.max(1,Math.floor(bays*.47+(unit%3-1))))
 const spine=bays>=5&&length>14&&height>7&&(walkup||unit%4!==2)&&!publicWing&&
  accessClear(e,occupied,(potential+.5)*width,3.65,mid?2.45:1.23)
 const core=spine?potential:-10
 if(beds&&near&&length>9&&!publicWing)gardenEdge(parts,e,ground,occupied,beds,(core+.5)*width)
 if(spine){
  const u=(core+.5)*width,w=Math.min(width*.96,3.25),lift=.55+.24*(seed%4)
  const low=Math.min(bottom,atGround(u,1)-.5),y=(low+top+lift)*.5,h=top+lift-low
  const depth=walkup?.69:1.09
  place(u,y,depth*.5,w,h,depth+.04,walkup?0xbeb4a3:plaster,Panel.box)
  place(u,top+lift+.061,depth*.5,w+.31,.13,depth+.39,ledge,Panel.cornice)
  cast(u,y,w,h,depth)
  if(mid){
   const landing=near?stoop(parts,e,ground,occupied,u,depth):undefined
   const foot=landing??atGround(u,depth+.16)
   place(u,(foot+top+lift)*.5,depth+.042,w*.456,top+lift-foot,.071,0x45505a,Panel.glass)
   for(let row=0;row<floors;row++){
    const base=top-(row+.15)*floor
    if(base<foot+2.5)break
    place(u,base,depth+.097,w*.51,.39,.08,ledge)
   }
   place(u,foot+1.13,depth+.15,1.46,2.33,.21,0x343d3f,Panel.entrance)
   place(u,foot+2.34,depth+.55,2.41,.137,1.24,ledge,Panel.cornice)
   if(near)for(const side of [-.97,.97]){
    const y0=atGround(u+side,depth+.98)
    if(y0>=foot+2.18)continue
    place(u+side,(y0+foot+2.27)*.5,depth+.98,.12,foot+2.31-y0,.12,metal,Panel.steel)
   }
  }
 }
 if(publicWing&&near){
  const w=Math.min(8.2,length*.7)
  for(let j=1;j<=floors;j++)place(length*.5,top-j*floor+.11,.096,length,.22,.29,0xe7e5db)
  if(nx<-.33&&length>12&&accessClear(e,occupied,length*.48,w+.35,2.83)){
   const y=top-floor*1.01
   place(length*.48,y,1.29,w,.11,2.69,0x367fac,Panel.canopy,-.09*(tx*nz-tz*nx))
   cast(length*.48,y,w,.13,2.53)
   for(const u of [length*.48-w*.43,length*.48+w*.43]){
    const lo=atGround(u,2.42)
    if(lo<y-.35)place(u,(y+lo)*.5-.13,2.42,.093,y-lo-.13,.093,0x59798e,Panel.steel)
   }
  }
  return
 }
 if(height<6||length<8.6)return
 const balcony=length>10.5&&(mid||unit%5===1)&&(!tower||unit%3!==1)
 const period=walkup?3:family===Family.terrace?2:4
 const start=unit%period
 for(let bay=0;bay<bays;bay++){
  if(bay===core)continue
  const u=(bay+.5)*width
  const groundHere=atGround(u,.31)
  if(near&&walkup&&length>21&&bay%3===1){
   const pipe=u+width*.48,foot=atGround(pipe,.09)
   const px=x+tx*pipe+nx*.092,pz=z+tz*pipe+nz*.092
   const color=(unit+bay)%2?0x837767:0xb2a188
   if(foot<top){
    place(pipe,(top+foot)*.5,.092,.097,top-foot+.14,.099,color,Panel.steel)
    parts.beam(px,top+.07,pz,px-.33*nx,top+.073,pz-.33*nz,.095,color)
    cast(pipe,(top+foot)*.5,.081,top-foot,.086)
   }
  }
  const balconyStack=balcony&&bay%period===start
  const duct=mid&&!balconyStack&&bay%5===seed%5
  if(duct){
   const v=u+.425*width,base=Math.min(atGround(v,.13),top-1)
   place(v,(top+base)*.5,.11,.068,top-base+.08,.07,0x957e6e,Panel.steel)
  }
  const rows=Math.min(10,floors,Math.max(0,Math.floor((top-groundHere+.35)/floor)))
  if(!rows)continue
  for(let f=0;f<rows;f++){
   const deck=top-(f+1)*floor+.06
   const opening=deck+1.59
   if(balconyStack&&deck>atGround(u,1.33)+.97&&
    (deck>groundHere+3||accessClear(e,occupied,u,width+.17,1.91))){
    const enclosed=walkup||random()<(tower?.14:.42)
    const w=Math.min(4.26,width*.98),d=walkup?1.01:tower?1.57:1.32
    place(u,deck,d*.48,w,.19,d+.14,ledge,Panel.cornice)
    cast(u,deck,w,.19,d)
    if(f===0){
     place(u,deck+floor-.09,d*.5,w+.14,.19,d+.28,ledge,Panel.cornice)
     cast(u,deck+floor-.09,w+.14,.19,d+.24)
    }
    if(!mid){
     place(u,deck+.53,d-.047,w,.91,.13,ledge)
     continue
    }
    const pane=glass[Math.floor(random()*glass.length)]
    const blindColor=blind[Math.floor(random()*blind.length)]
    if(enclosed){
     place(u,deck+.491,d-.027,w,.839,.16,ledge)
     place(u,deck+1.882,d-.10,w-.135,1.917,.094,pane,Panel.glass)
     const fill=random()
     if(fill>.37){
      const h=.45+1.44*(fill-.37)/.63
      place(u,deck+2.82-h*.5,d-.032,w-.168,h,.058,blindColor,Panel.shutters)
     }
     if(near)place(u,deck+.932,d-.008,w,.075,.245,0xf0e7d9,Panel.cornice)
     if(near&&walkup&&(bay+f+unit)%4===0){
      place(u,deck+1.18,d+.156,w*.93,.059,.069,0x656768,Panel.steel)
      for(const side of [-.43,.43])place(u+w*side,deck+1.18,d+.062,.069,.055,.25,0x686764,Panel.steel)
     }
    }else{
     // Recess the back wall and use glazing under an aluminium handrail.
     place(u,deck+1.36,.084,w*.83,2.43,.11,pane,Panel.glass)
     place(u,deck+.559,d-.025,w-.083,.94,.083,tower?0x789098:ledge,tower?Panel.rail:Panel.box)
     place(u,deck+1.094,d-.024,w+.074,.068,.127,metal,Panel.steel)
     if(near&&random()>.55){
      const tone=awning[Math.floor(random()*awning.length)]
      place(u,deck+2.61,d*.53,w*.94,.075,d+.12,tone,Panel.canopy,-.19*(tx*nz-tz*nx))
      place(u,deck+2.402,d+.067,w*.94,.19,.047,tone,Panel.canopy)
     }
     if(near&&random()>.46){
      const center=u+.21*w*(random()>.5?1:-1)
      place(center,deck+1.05,d-.21,.85,.267,.31,0xab6849,Panel.box)
      for(let j=0;j<3;j++){
       place(center+.27*(j-1),deck+1.21,d-.22,.34,.18+.36*random(),.31,j===1?0x536648:0x64743e,Panel.planter)
      }
     }
    }
    const side=(bay%2?1:-1)*w*.476
    place(u+side,deck+floor*.49,d*.47,.14,floor-.06,d+.07,plaster)
    if(near||enclosed)place(u-side,deck+floor*.49,d*.47,.13,floor-.06,d+.06,enclosed?plaster:ledge)
    if(near&&(unit+bay+7*f)%6===2){
     // Towels over the rail, clear of the parapet even at peak gust.
     // A separate phase per position keeps the folds out of sync.
     const y=deck+(enclosed?.981:1.15)
     for(let j=0;j<2;j++){
      const offset=u+(j-.5)*w*.24
      const tone=linen[(unit+f+3*j)%linen.length]
      parts.cloth(x+tx*offset+nx*(d+.19),y,z+tz*offset+nz*(d+.19),w*.218,j?.79:.62,angle,tone)
     }
     place(u,y-.028,d+.054,w*.49,.059,.295,0xe5ded3,Panel.steel)
    }
   }else if(duct&&random()>.23){
    const v=u+.32*width
    place(v,deck+.62,.24,.91,.594,.47,0xe0ded4,Panel.box)
    if(near)place(v-.058,deck+.62,.493,.71,.50,.043,0xcccac3,Panel.fan)
    cast(v,deck+.62,.91,.60,.49)
    if(near)place(v,deck+.30,.25,.88,.065,.53,metal,Panel.steel)
   }else if(near&&random()>.78){
    const w=width*(walkup?.83:.67)
    place(u,opening+.93,.36,w,.086,.71,awning[seed%6],Panel.canopy,-.17*(tx*nz-tz*nx))
    cast(u,opening+.93,w,.08,.67)
   }
  }
 }
}
