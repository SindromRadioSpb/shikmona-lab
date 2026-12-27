import {describe,it,expect} from 'vitest'
import {barrel,fresh,levels,required,value} from './physics'
import {ballCenter,linearBall,mag,movement,radialBall} from './motion'

describe('Контакт щупа с увеличенной поверхностью',()=>{
 it('во всех шести переходах отводит шарик и подводит к новому радиусу без скачка',()=>{
  const s=fresh('cylindricity',false),steps=required(s.id)
  const offsets=Array.from({length:17},(_,i)=>{
   const dy=radialBall*(i-8)/8
   return {dy,dx:Math.sqrt(radialBall**2-dy**2)}
  })
  for(let amp=0;amp<=80;amp+=5)for(let bias=-100;bias<=100;bias+=5){
   s.params={amp,bias,limit:60}
   const r=(y:number)=>25+(barrel(s.params,(y-50)/40)-25000)*mag
   for(const from of steps)for(const to of steps){
    if(from===to)continue
    s.station=from
    for(let i=0;i<=50;i++){
     const t=i/50,pose=movement(from,to,t)
     const {x,y}=ballCenter(s,pose)
     if(t>.22&&t<.78&&x<38-1e-9)throw Error('Высота меняется без полного отвода')
     if(t===0||t===1){
      const h=levels[t===0?from:to]
      if(Math.abs(y-h)>1e-9||Math.abs(x-r(h)-radialBall)>1e-9)throw Error('Скачок при смене пояса')
     }
     for(const {dy,dx} of offsets){
      if(x-dx<r(y+dy)-1e-9)throw Error('Шарик внутри детали')
     }
    }
   }
  }
 })
 it('оставляет место для стержня от шарика до головки',()=>{
  const s=fresh('cylindricity',false)
  for(const amp of [0,45,80])for(const bias of [-100,0,30,100]){
   s.params={amp,bias,limit:60}
   for(const station of required(s.id)){
    s.station=station
    const ball=ballCenter(s)
    // Conservative test for the shaft with a radius of 1.05 mm.
    for(let i=0;i<=100;i++){
     const y=ball.y+47*i/100,x=ball.x+(48-ball.x)*i/100
     const nearest=Math.max(y-1.05,Math.min(50,y+1.05))
     const r=25+(barrel(s.params,(nearest-50)/40)-25000)*mag
     if(x-1.05<r)throw Error('Стержень касается детали')
    }
   }
  }
 })
 for(const id of ['straightness','roundness'] as const){
  it(id+' · шарик касается заданной точки по нормали и не пересекает соседние точки',()=>{
   const s=fresh(id,false),straight=id==='straightness'
   s.aligned=true
   const tip=straight?linearBall:radialBall,max=straight?100:360
   for(let amp=straight?-80:0;amp<=80;amp+=5){
    s.params.amp=amp
    for(s.at=0;s.at<=max;s.at++){
     const ball=ballCenter(s)
     for(const delta of [-2,-.5,-.01,0,.01,.5,2]){
      const at=s.at+delta
      if(straight&&(at<0||at>max))continue
      const d=value(id,s.params,at,1)
      const angle=delta*Math.PI/180,r=25+(d-25000)*mag
      const gap=straight?Math.hypot(ball.x-(at-50),ball.y-27-(d-20000)*mag)-tip:
       Math.hypot(ball.x-r*Math.cos(angle),ball.z-r*Math.sin(angle))-tip
      if(gap< -1e-9)throw Error('Соседняя точка внутри шарика')
      if(!delta&&Math.abs(gap)>1e-9)throw Error('Нет касания')
     }
    }
   }
   s.at=0
   expect(ballCenter(s,movement(1,undefined,1))).toEqual(ballCenter(s))
  })
 }
})
