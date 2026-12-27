// Only the laboratory's copy of the position course imports this adapter.
// Bind by material identity so decals, labels and other fixtures are untouched.
export default {
 name:'position-instrument-finish',
 apply:'build',
 enforce:'pre',
 transform(code,id){
  const file=id.replaceAll('\\','/')
  const check=anchor=>{
   if(code.split(anchor).length!==2)this.error('Position finish needs review at '+anchor)
  }
  const insert=(anchor,text)=>{
   check(anchor)
   code=code.replace(anchor,()=>anchor+'\n'+text)
  }
  if(file.endsWith('/app/instruments.ts')){
   const ball='part(g,sphere,red,0,0,0).scale.setScalar(.72)'
   check(ball);code=code.replace(ball,"const rubyBall=part(g,sphere,red,0,0,0);rubyBall.scale.setScalar(.72);rubyBall.name='position-contact-ball'")
   check('box(root,granite,x,y,z-h/2,w,d,h,1.1)')
   // Pass direct mesh references. The plug, its face and the arm change
   // size and position as the operator inserts the pin and turns the part.
   insert('const granite=stone()','export {granite,red,inox,alloy,blue,night,enamel,black,brass}')
   const wheel="shaft(slide,inox,12,1,5,4,6,'x')"
   check(wheel)
   code=code.replace(wheel,'const wheel='+wheel)
   const buttons="for(const [i,m] of [green,enamel,enamel,orange].entries())"
   const key="shaft(slide,m,i*5-7.5,-9.5,-3,1.22,.85,'y')"
   check(buttons+key)
   code=code.replace(buttons+key,'const keys:T.Mesh[]=[]\n '+buttons+'keys.push('+key+')')
   const pose='return {root,place(body:T.Mesh,state:GaugePose){'
   check(pose)
   code=code.replace(pose,'return {root,finishParts:{plug,plugFace,beam,tip,slide,wheel,keys},place(body:T.Mesh,state:GaugePose){')
   return code
  }
  if(file.endsWith('/app/course.ts')){
   check('let fullMachine=false,realGauge=')
   return code.replace('let fullMachine=false,realGauge=','let fullMachine=true,realGauge=')
  }
  if(!file.endsWith('/app/view.ts'))return
  // machinedSteel extends the plate shader's part coordinates and occlusion.
  // Lower the establishing views to bring the window into the upper third
  // of the frame. Keep the probe view steep enough to see inside the bore.
  code=code.replace('overview.position.set(225,-418,218)','overview.position.set(80,-465,139)')
   .replace('look(.47,1.22,.257','look(.16,1.39,.257')
   .replace('look(.34,1.31,.53,new V(9,-6,31))','shots.reframe()')
  check('vec3 p=vLocal;')
  check('float occlusion=1.-inner*(1.-n.z)')
  check('const bevel=sharp?0:.19')
  check('const group=fixture?.kind===\'cmm\'')
  insert(' let framing=false',' const finish=instrumentFinish(scene,renderer,body,cmm.root,gauge.root,gauge.finishParts,{granite,red,inox,alloy,blue:gaugeBlue,night,enamel,black,brass})')
  insert(' let framing=false'," const leaveMarine=installWorkshop(scene,root,{renderer,subject:c=>c===overview?new V(0,0,53):controls.target,zUp:true,table:()=>floor.position.z-.1,cameras:[camera,overview],draw});window.addEventListener('pagehide',leaveMarine,{once:true})")
  insert(' let framing=false'," const shots=positionShots({root,camera,target:controls.target,machine:cmm.root,gauge:gauge.root,ball:cmm.root.getObjectByName('position-contact-ball')!,jaw:gauge.finishParts.tip,orbitUpdate:()=>{controls.minZoom=.12;controls.maxZoom=20;controls.update()},redraw:draw});window.addEventListener('pagehide',()=>shots.dispose(),{once:true})")
  check("if(rig==='cmm'&&!wide){")
  code=code.replace("if(rig==='cmm'&&!wide){","if(rig==='cmm'&&!wide&&!shots.single){")
  insert(' if(framing||!w||!h)return',' framing=true;try{shots.update(rig)}finally{framing=false};finish(rig)')
  return `import {positionShots} from '../lab/position/shots'
import '../lab/position/shots.css'
import {installWorkshop} from '../lab/tide/workshop'
import {instrumentFinish} from '../lab/position/finishScene'
import {granite,red,inox,alloy,blue as gaugeBlue,night,enamel,black,brass} from './instruments'
`+code
 }
}
