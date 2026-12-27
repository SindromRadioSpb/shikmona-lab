import * as T from 'three'

type Shot='stand'|'measure'|'contact'
interface Inputs{
 root:HTMLElement
 camera:T.OrthographicCamera
 target:T.Vector3
 machine:T.Object3D
 gauge:T.Object3D
 ball:T.Object3D
 jaw:T.Object3D
 orbitUpdate:()=>void
 redraw:()=>void
}
/** Directors for the instrument views in the embedded position lesson. */
export function positionShots({root,camera,target,machine,gauge,ball,jaw,orbitUpdate,redraw}:Inputs){
 const nav=document.createElement('nav')
 nav.className='position-shots';nav.setAttribute('aria-label','Ракурс измерения')
 nav.innerHTML='<button data-camera="stand">Стенд</button><button data-camera="measure">К измерению</button><button data-camera="contact">Контакт</button>'
 root.append(nav)
 let rig:string|undefined,shot:Shot='stand',applying=false,reset=true
 const point=new T.Vector3(),arm=new T.Vector3(),last=new T.Vector3()
 let expectedZoom=0,lastHeight=0
 function mark(){for(const b of nav.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.camera===shot))}
 function choose(next:Shot){
  shot=next;reset=true;mark()
  if(rig==='cmm'){
   const button=document.getElementById('bridgeView')
   const full=document.body.classList.contains('expandedMachine')
   if(full!==(next==='stand')&&button&&!button.hidden)button.click()
  }
  redraw()
 }
 nav.onclick=e=>{const b=(e.target as HTMLElement).closest('button');if(b)choose(b.dataset.camera as Shot)}
 function update(next:string|undefined){
  if(applying)return
  if(rig!==next){rig=next;shot='stand';reset=true;mark()}
  nav.hidden=rig!=='cmm'&&rig!=='height'
  if(nav.hidden)return
  applying=true
  try{
   const macro=shot==='contact'
   if(rig==='cmm'&&shot==='measure'){reset=true;return}
   if(rig==='cmm'&&!macro)point.set(0,0,62)
   else if(rig==='height'&&shot==='stand')point.set(9,-6,31)
   else (rig==='cmm'?ball:jaw).getWorldPosition(point)
   if(rig==='height'&&shot==='measure')point.x=(point.x+48)*.5
   const span=rig==='cmm'?(macro?15:258):(macro?28:shot==='stand'?142:92)
   const zoom=(camera.top-camera.bottom)/span
   // Preserve the chosen azimuth during measurements. Reframe when the course
   // switches hole or moves the head, while keeping the contact point centred.
   const changedByCourse=(camera.zoom!==expectedZoom&&target.distanceToSquared(last)>1)
   const viewportChanged=lastHeight!==camera.top-camera.bottom
   lastHeight=camera.top-camera.bottom
   if(reset||changedByCourse||viewportChanged){
    arm.set(...(rig==='cmm'?(macro?[.24,-.64,.99]:[-.31,-1,.19]):(macro?[.25,-1,.34]:[-.49,-1,.215])) as [number,number,number])
    let fit=zoom
    if(shot==='stand'){
     const bounds=new T.Box3().setFromObject(rig==='cmm'?machine:gauge)
     const right=new T.Vector3().crossVectors(camera.up,arm).normalize()
     const up=new T.Vector3().crossVectors(arm,right).normalize()
     const half=bounds.getSize(new T.Vector3()).multiplyScalar(.5)
     const extent=(axis:T.Vector3)=>2*(Math.abs(axis.x)*half.x+Math.abs(axis.y)*half.y+Math.abs(axis.z)*half.z)
     fit=Math.min(.84*(camera.right-camera.left)/extent(right),.80*(camera.top-camera.bottom)/extent(up))
     bounds.getCenter(point)
    }
    camera.zoom=fit;camera.position.copy(point).addScaledVector(arm.normalize(),macro?128:rig==='cmm'?465:270)
    target.copy(point);camera.updateProjectionMatrix();reset=false
    orbitUpdate()
   }else if(shot!=='stand'&&point.distanceToSquared(last)>1e-9){
    camera.position.add(arm.copy(point).sub(last));target.add(arm);orbitUpdate()
   }
   expectedZoom=camera.zoom;last.copy(point)
  }finally{applying=false}
 }
 return {update,reframe(){reset=true},get single(){return rig==='cmm'&&shot!=='measure'},dispose(){nav.remove()}}
}
