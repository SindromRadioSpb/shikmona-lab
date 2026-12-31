import * as T from 'three'
import {coastalOutput} from '../roomSound'
import railUrl from '../assets/rolling-train.mp3?url'

type Sink=NonNullable<ReturnType<typeof coastalOutput>>

// One stereo image for a whole consist. Each car contributes energy,
// so passing a coupling never flips the pan to the following carriage.
export function trainImage(cars:readonly T.Object3D[],frame:T.Matrix4,eye:T.Vector3,right:T.Vector3){
 const delta=new T.Vector3()
 let energy=0,pan=0,range=Infinity
 for(const car of cars){
  if(!car.visible)continue
  delta.copy(car.position).applyMatrix4(frame).sub(eye)
  const d=delta.length(),weight=1/(1+(d/21)**2)
  range=Math.min(d,range)
  energy+=weight
  pan+=weight*delta.dot(right)/Math.max(1,d)
 }
 return {range,pan:energy?pan/energy:0,level:Math.min(1,Math.sqrt(.48*energy))*(1-T.MathUtils.smoothstep(range,64,194))}
}

function source({context,output}:Sink,buffer:AudioBuffer,at:number,low:number){
 const voice=context.createBufferSource(),filter=context.createBiquadFilter()
 const gain=context.createGain(),pan=context.createStereoPanner()
 voice.buffer=buffer;voice.loop=true
 filter.type='lowpass';filter.frequency.value=low;filter.Q.value=.45
 gain.gain.value=0
 voice.connect(filter);filter.connect(gain);gain.connect(pan);pan.connect(output)
 voice.start(0,at%buffer.duration)
 return {
  follow(level:number,heading:number,hz:number,rate:number){
   const now=context.currentTime
   gain.gain.setTargetAtTime(level,now,.086)
   pan.pan.setTargetAtTime(T.MathUtils.clamp(heading,-.94,.94),now,.115)
   filter.frequency.setTargetAtTime(hz,now,.095)
   voice.playbackRate.setTargetAtTime(rate,now,.103)
  },
  stop(){
   const now=context.currentTime
   gain.gain.cancelScheduledValues(now);gain.gain.setTargetAtTime(0,now,.013)
   voice.onended=()=>{voice.disconnect();filter.disconnect();gain.disconnect();pan.disconnect()}
   voice.stop(now+.082)
  }
 }
}

// Diffuse tyre noise. An aperiodic sum of three bands, no engine tones
// or unrelated city voices. Speed and passing distance control the filters.
function tireBuffer(context:AudioContext){
 const buffer=context.createBuffer(1,6*24000,24000),data=buffer.getChannelData(0)
 let seed=727,low=0,mid=0,rumble=0
 for(let i=0;i<data.length;i++){
  seed=Math.imul(seed,1664525)+1013904223|0
  const air=seed/2147483648
  mid+=.22*(air-mid);low+=.038*(air-low);rumble+=.009*(low-rumble)
  data[i]=.21*mid+.54*low-.75*rumble+.057*air
 }
 return buffer
}

async function rolling(context:AudioContext,signal:AbortSignal){
 const result=await fetch(railUrl,{signal})
 if(!result.ok)throw new Error('Train ambience unavailable')
 const original=await context.decodeAudioData(await result.arrayBuffer())
 const input=original.getChannelData(0),fade=Math.round(1.9*original.sampleRate)
 const out=context.createBuffer(1,input.length-fade,original.sampleRate)
 const data=out.getChannelData(0)
 data.set(input.subarray(0,data.length))
 for(let i=0;i<fade;i++){
  const theta=i*Math.PI/(2*fade)
  data[i]=Math.cos(theta)*input[data.length+i]+Math.sin(theta)*data[i]
 }
 return out
}

export function transportSound(terrain:T.Group){
 const trains=['Coast / northbound','Coast / southbound'].map(k=>terrain.getObjectByName(k)!.children)
 const buses=terrain.getObjectByName('Haifa / Egged K9U') as T.InstancedMesh|undefined
 // The contact batch keeps a transform for *every* moving vehicle, even
 // when its regular shell is swapped for a detailed model.
 const contacts=terrain.getObjectByName('Avenue / contact') as T.InstancedMesh|undefined
 const position=new T.Vector3(),right=new T.Vector3(),m=new T.Matrix4()
 const lastBus=Array.from({length:buses?.count??0},()=>new T.Vector3())
 const abort=new AbortController()
 let train:AudioBuffer|undefined,tires:AudioBuffer|undefined,pending=false
 let wheels:ReturnType<typeof source>|undefined,street:ReturnType<typeof source>|undefined
 let last=-1,previous=Infinity
 function stop(){
  wheels?.stop();street?.stop();wheels=street=undefined;last=-1;previous=Infinity
 }
 function update(t:number,camera:T.Camera,active:boolean,wet:boolean){
  if(!active){if(last>=0)stop();return}
  if(last>=0&&t>=last&&t-last<.048)return
  const bus=coastalOutput(stop)
  if(!bus){if(last>=0)stop();return}
  const dt=t-last
  const eye=camera.position
  right.setFromMatrixColumn(camera.matrixWorld,0)
  const a=trainImage(trains[0],terrain.matrixWorld,eye,right),b=trainImage(trains[1],terrain.matrixWorld,eye,right)
  const row=a.level>b.level?a:b
  if(row.level>.012){
   if(!train&&!pending){
    pending=true
    rolling(bus.context,abort.signal).then(data=>{if(!abort.signal.aborted)train=data})
     .catch(()=>{/* The surf and all other audio remain available. */})
   }
   if(train){
    wheels??=source(bus,train,t,1400)
    const closing=dt>.001&&dt<.19&&Number.isFinite(previous)?T.MathUtils.clamp((previous-row.range)/dt,-25,25):0
    wheels.follow(.62*row.level,.93*row.pan,860+3380*row.level,343/(343-closing))
   }
  }else if(wheels){wheels.stop();wheels=undefined}
  previous=row.range
  let roadLevel=0,roadPan=0
  function roadImage(mesh:T.InstancedMesh,large:boolean){
   for(let i=0;i<mesh.count;i++){
    if(!large&&mesh.geometry.getAttribute('carSize')?.getX(i)>4)continue
    mesh.getMatrixAt(i,m)
    position.setFromMatrixPosition(m).applyMatrix4(terrain.matrixWorld)
    let power=1
    if(large){
     const old=lastBus[i]
     power=dt>.001&&dt<.18?.08+.92*T.MathUtils.smoothstep(old.distanceTo(position)/dt,0,10):.3
     old.copy(position)
    }
    position.sub(eye)
    const r=position.length()
    if(r>95)continue
    const z=(large?1.25:.37)*power*(1-T.MathUtils.smoothstep(r,45,95))/(1+(r/(large?11:8))**2)
    roadLevel+=z
    roadPan+=z*position.dot(right)/Math.max(1,r)
   }
  }
  if(contacts)roadImage(contacts,false)
  if(buses)roadImage(buses,true)
  if(roadLevel>.006){
   tires??=tireBuffer(bus.context)
   street??=source(bus,tires,t,1700)
   const value=Math.min(1,Math.sqrt(roadLevel)*.83)
   street.follow((wet?.74:.53)*value,.88*roadPan/roadLevel,760+value*(wet?3800:2400),.81+value*.29)
  }else if(street){street.stop();street=undefined}
  last=t
 }
 return {update,stop,dispose(){stop();coastalOutput();abort.abort();train=tires=undefined}}
}
