import {describe,it,expect} from 'vitest'
import {thickets,thicketDepth,hedgeWall,raiseHedge,openView} from './landLayout'
import {viewpoints} from './viewpoints'
import {WalkSurface} from './navigation'

describe('Thickets of the shore',()=>{
 it('keep the walking wall inside the leaves all the way round',()=>{
  // The smallest edge plant roots .55 m inside and is .78 m in radius.
  for(const t of thickets)for(const [x,z] of hedgeWall(t,.65))expect(thicketDepth(x,z)).toBeGreaterThan(-.23)
 })
 it('leave every observation point and its foreground open',()=>{
  for(const {eye} of Object.values(viewpoints))expect(thicketDepth(eye[0],eye[2])).toBeLessThan(-.8)
  expect(openView(-5,-34)).toBe(true);expect(openView(-60,-80)).toBe(false)
 })
 it('let a running visitor slide along and never hold or swallow him',()=>{
  const nav=new WalkSurface(()=>3);for(const t of thickets)raiseHedge(nav,t,()=>3)
  for(const t of thickets){
   const cx=t.line.reduce((a,p)=>a+p[0],0)/t.line.length,cz=t.line.reduce((a,p)=>a+p[1],0)/t.line.length
   for(let i=0;i<48;i++){
    const a=i*Math.PI/24,x=cx+34*Math.cos(a),z=cz+34*Math.sin(a)
    if(thicketDepth(x,z)>-1)continue
    let p=nav.spawn(x,z,3)
    if(!p)continue
    // Head for the middle of the mass at a running pace, a little askew.
    for(let k=0;k<260;k++){const dx=cx-p.x,dz=cz-p.z,l=Math.hypot(dx,dz)||1;p=nav.move(p,.13*(dx/l+.25*dz/l),.13*(dz/l-.25*dx/l))}
    expect(thicketDepth(p.x,p.z)).toBeLessThan(.75)
    // Then turn round: the way back is open.
    const q=p.clone();for(let k=0;k<40;k++){const dx=p.x-cx,dz=p.z-cz,l=Math.hypot(dx,dz)||1;p=nav.move(p,.13*dx/l,.13*dz/l)}
    expect(p.distanceTo(q)).toBeGreaterThan(1.5)
   }
  }
 })
})
