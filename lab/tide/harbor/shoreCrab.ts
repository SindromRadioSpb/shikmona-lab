import * as T from 'three'
import {crabSite,crabbing} from './crabMotion'
import {crabGeometry,parts} from './crabShell'
import {poseTexture,tidalGrain,crabPaint} from './crabPaint'
import {tinyReef,rockLip,encrustingLife} from './crabLedge'
import type {WalkSurface} from './navigation'

export function crabPose(x:number,y:number,z:number){
 const p=new T.Vector3(x*.001,y*.001,z*.001).applyAxisAngle(new T.Vector3(0,1,0),crabSite.yaw)
 return [p.x+crabSite.x,p.y+crabSite.level,p.z+crabSite.z] as [number,number,number]
}

// Occlusion in the minute recesses below the carapace and articulated feet.
// One dynamic monochrome footprint on the actual rock, only near the lens.
function footprint(){
 const canvas=document.createElement('canvas')
 canvas.width=456;canvas.height=306
 const g=canvas.getContext('2d')!
 const map=new T.CanvasTexture(canvas)
 map.flipY=false;map.generateMipmaps=false;map.minFilter=T.LinearFilter
 const p=new T.Vector3(),q=new T.Vector3(),frame=new T.Matrix4()
 function update(matrices:Float32Array,day:boolean,sunset:boolean){
  g.setTransform(1.5,0,0,1.5,168,153)
  g.fillStyle='black';g.fillRect(-112,-102,304,204);g.lineCap='round'
  const c=Math.cos(crabSite.yaw),s=Math.sin(crabSite.yaw)
  const sx=sunset?3.31:day?35/78:0,sz=sunset?-2.61:day?-53/78:0
  const x=-(sx*c-sz*s),z=-(sx*s+sz*c)
  const factor=day?1:.64
  function point(p:T.Vector3,k:number,bias:number){
   const lift=Math.max(0,p.y+.046*p.x+.104*p.z)
   if(!k)g.moveTo(p.x+x*lift*bias,p.z+z*lift*bias)
   else g.lineTo(p.x+x*lift*bias,p.z+z*lift*bias)
  }
  for(let pass=0;pass<3;pass++){
   const bias=pass===0?0:pass===1?.73:1
   const strength=pass===0?.25:pass===1?.21:.52*factor
   g.fillStyle=g.strokeStyle='rgba(255,255,255,'+strength+')'
   for(let i=0;i<parts.count;i++){
    frame.fromArray(matrices,i*16)
    p.setFromMatrixPosition(frame)
    if(!i){
     g.beginPath()
     g.ellipse(p.x+x*p.y*bias,p.z+z*p.y*bias,pass?21:24,pass?17:20,.1,0,Math.PI*2);g.fill()
     continue
    }
    if(i<3)continue
    const leg=i<parts.hands
    q.set(leg?0:((i-parts.hands)%4===2?13:4),leg?1:0,0).applyMatrix4(frame)
    g.lineWidth=(leg?[5.4,4.2,2.9,1.65][(i-3)%4]:5.8)+(pass===0?1.5:0)
    g.beginPath();point(p,0,bias);point(q,1,bias);g.stroke()
   }
  }
  map.needsUpdate=true
 }
 return {map,update}
}

export function shoreCrab(rock:T.Texture,pores:T.Texture,time:{value:number},rain:{value:number},compact:boolean){
 const group=new T.Group()
 group.name='Shikmona / crab ledge'
 group.position.set(crabSite.x,crabSite.level,crabSite.z)
 group.rotation.y=crabSite.yaw
 group.scale.setScalar(.001)
 const grain=tidalGrain(),shade=footprint()
 const surface=tinyReef(rock,pores,grain,shade.map,time,rain)
 const coarse=rockLip(2)
 const detail=rockLip(compact?6:9)
 const base=new T.Mesh(detail,surface),roof=new T.Mesh(rockLip(compact?3:5,true),surface)
 base.receiveShadow=roof.receiveShadow=true
 const sessile=encrustingLife(compact,grain,detail)
 const rig=crabbing(),palette=poseTexture(rig.matrices)
 const crab=new T.Mesh(crabGeometry(compact),crabPaint(palette,grain,rain,time))
 crab.name='Pachygrapsus marmoratus'
 crab.receiveShadow=true
 group.add(base,roof,crab,sessile)
 group.updateMatrixWorld(true)
 let previous=-1,clear=false,late=false,showing=false
 function index(nav:WalkSurface){
  const hull=new T.Mesh(rockLip(2),surface)
  hull.matrixWorld.copy(group.matrixWorld)
  nav.addObject(hull)
  hull.geometry.dispose()
 }
 function update(clock:number,day:boolean,sunset:boolean,camera:T.PerspectiveCamera,visitor:boolean){
  const range=camera.position.distanceTo(group.position)
  const size=range*Math.tan(camera.fov*Math.PI/360)
  group.visible=size<47
  if(!group.visible){showing=false;return}
  base.geometry=size<2.7?detail:coarse
  const close=size<1.84
  sessile.visible=close
  crab.visible=size<3.72
  if(!crab.visible){showing=false;return}
  if(clock===previous&&day===clear&&late===sunset&&showing)return
  previous=clock;clear=day;late=sunset;showing=true
  const near=visitor&&Math.hypot(camera.position.x-crabSite.x,camera.position.z-crabSite.z)<1.72
  rig.update(clock,near);palette.needsUpdate=true
  shade.update(rig.matrices,day,sunset)
 }
 function dispose(){coarse.dispose();detail.dispose()}
 return {group,update,index,dispose,reset(){rig.reset();showing=false}}
}
