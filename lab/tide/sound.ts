/** Ambience stays at the listener's workstation when the camera moves to the dial.
 * Overlap the tail into the beginning so that looping has no abrupt boundary. */
function seamless(context:AudioContext,input:AudioBuffer){
 const overlap=Math.min(Math.round(input.sampleRate*1.6),Math.floor(input.length/8))
 const n=input.length-overlap
 const out=context.createBuffer(input.numberOfChannels,n,input.sampleRate)
 for(let ch=0;ch<input.numberOfChannels;ch++){
  const src=input.getChannelData(ch),dst=out.getChannelData(ch)
  dst.set(src.subarray(0,n))
  for(let i=0;i<overlap;i++){
   const phase=(Math.PI/2)*i/Math.max(1,overlap-1)
   dst[i]=src[n+i]*Math.cos(phase)+src[i]*Math.sin(phase)
  }
 }
 return out
}
export class RoomSound{
 private context?:AudioContext
 private volume?:GainNode
 private tone?:BiquadFilterNode
 private voice?:AudioBufferSourceNode
 private pan?:StereoPannerNode
 private near?:GainNode
 private passageReflections?:GainNode
 private returns:StereoPannerNode[]=[]
 private windowPan?:StereoPannerNode
 private windowGain?:GainNode
 private windowVoice?:AudioBufferSourceNode
 private drops?:AudioBuffer
 private cue?:AudioBuffer
 private cueVoice?:AudioBufferSourceNode
 private version=0
 private request?:AbortController
 private last?:{url:string,buffer:AudioBuffer}
 constructor(private onStateChange:()=>void=()=>{}){}
 resume(){
  // Open the output inside the actual user gesture, before hash navigation
  // and the asynchronous scene loader consume the activation.
  try{
   const ctx=this.context??=new AudioContext()
   if(ctx.state!=='running')void ctx.resume().catch(this.onStateChange)
  }catch{this.onStateChange()}
 }
 get playing(){return !!this.voice&&this.context?.state==='running'}
 async play(url:string,dropsUrl:string,level:number,view:string){
  this.stop()
  const token=this.version
  const ctx=this.context??=new AudioContext()
  if(!this.volume){
   ctx.onstatechange=this.onStateChange
   this.volume=ctx.createGain();this.volume.gain.value=0
   this.tone=ctx.createBiquadFilter();this.tone.type='lowpass';this.tone.Q.value=.65
   this.pan=ctx.createStereoPanner()
   this.tone.connect(this.pan);this.pan.connect(this.volume);this.volume.connect(ctx.destination)
   this.passageReflections=ctx.createGain();this.passageReflections.gain.value=0
   this.passageReflections.connect(this.volume)
   for(const [seconds,amount,side] of [[.014,.18,-.58],[.043,.085,.37]]){
    const delay=ctx.createDelay(.10),gain=ctx.createGain(),panner=ctx.createStereoPanner()
    delay.delayTime.value=seconds;gain.gain.value=amount;panner.pan.value=side
    this.tone.connect(delay);delay.connect(gain);gain.connect(panner);panner.connect(this.passageReflections)
    this.returns.push(panner)
   }
   this.near=ctx.createGain();this.near.connect(ctx.destination)
   this.windowGain=ctx.createGain();const windowPan=this.windowPan=ctx.createStereoPanner();windowPan.pan.value=.30
   this.windowGain.connect(windowPan);windowPan.connect(ctx.destination)
  }
  if(ctx.state!=='running')await ctx.resume()
  if(token!==this.version)return
  this.request=new AbortController()
  let decoded=this.last?.url===url?this.last.buffer:undefined
  if(!decoded){
   const response=await fetch(url,{signal:this.request.signal})
   if(!response.ok)throw Error('Missing ambience '+response.status)
   const raw=await ctx.decodeAudioData(await response.arrayBuffer())
   if(token!==this.version)return
   decoded=seamless(ctx,raw)
   this.last={url,buffer:decoded}
  }
  if(token!==this.version)return
  const voice=ctx.createBufferSource();voice.buffer=decoded;voice.loop=true;voice.connect(this.tone!)
  this.voice=voice
  this.volume.gain.cancelScheduledValues(ctx.currentTime)
  this.volume.gain.setValueAtTime(0,ctx.currentTime)
  this.set(level,view)
  voice.start()
  // The surf is already audible. A missing window track must not
  // invalidate it or leave the sound switch in the wrong state.
  void this.playDrops(dropsUrl,ctx,token).catch(()=>{})
 }
 private async playDrops(dropsUrl:string,ctx:AudioContext,token:number){
  if(!this.drops){
   const result=await fetch(dropsUrl,{signal:this.request?.signal})
   if(!result.ok)return
   const sample=await ctx.decodeAudioData(await result.arrayBuffer())
   if(token!==this.version)return
   this.drops=seamless(ctx,sample)
  }
  if(token!==this.version)return
  const close=ctx.createBufferSource();close.buffer=this.drops;close.loop=true
  close.connect(this.windowGain!);this.windowVoice=close;close.start(0,.31)
 }
 set(level:number,view:string,pan=0,dropsPan=.30,distance=2){
  if(!this.context||!this.volume||!this.tone)return
  const now=this.context.currentTime
  const covered=view==='seaward-passage'
  this.passageReflections?.gain.setTargetAtTime(covered?1:0,now,.15)
  if(covered)this.returns.forEach((node,i)=>node.pan.setTargetAtTime((i?.37:-.58)-pan*.23,now,.23))
  const nearWindow=view==='detail',atBench=view==='measurement'
  this.volume.gain.setTargetAtTime(level*(view==='seaward-passage'?1.12:view==='sunshore'?.94:view==='shore'?1.48:nearWindow?1.25:atBench?.69:1.03),now,.22)
  this.tone.frequency.setTargetAtTime(view==='seaward-passage'?3500:view==='sunshore'?5700:nearWindow?15500:atBench?4400:9200,now,.34)
  this.pan?.pan.setTargetAtTime(Math.max(-.9,Math.min(.9,pan+(atBench?.17:nearWindow?0:.075))),now,.35)
  this.near?.gain.setTargetAtTime(level*.77,now,.06)
  this.windowPan?.pan.setTargetAtTime(dropsPan,now,.25)
  const reach=Math.min(1.22,Math.max(.51,2.3/Math.max(1,distance)))
  this.windowGain?.gain.setTargetAtTime(level*(view==='seaward-passage'?.07:view==='sunshore'?0:view==='shore'?.03:nearWindow?.8:atBench?.32:.52)*reach,now,.32)
 }
 async adjust(url:string){
  const ctx=this.context,token=this.version
  if(!ctx||!this.voice||!this.near||!url)return
  try{
   if(!this.cue){
    const res=await fetch(url)
    if(!res.ok)return
    const clip=await ctx.decodeAudioData(await res.arrayBuffer())
    if(token!==this.version)return
    this.cue=clip
   }
   if(token!==this.version||!this.voice)return
   this.cueVoice?.stop()
   const src=ctx.createBufferSource(),pan=ctx.createStereoPanner()
   src.buffer=this.cue;src.connect(pan);pan.pan.value=-.14;pan.connect(this.near)
   this.cueVoice=src
   src.onended=()=>{src.disconnect();pan.disconnect();if(this.cueVoice===src)this.cueVoice=undefined}
   src.start()
  }catch{/* The measurement remains usable without the optional mechanical cue. */}
 }
 stop(){
  if(this.windowVoice){this.windowVoice.stop();this.windowVoice.disconnect();this.windowVoice=undefined}
  this.cueVoice?.stop();this.cueVoice=undefined
  this.version++;this.request?.abort();this.request=undefined
  const voice=this.voice
  if(voice&&this.context){
   const now=this.context.currentTime
   this.volume!.gain.cancelScheduledValues(now);this.volume!.gain.setTargetAtTime(0,now,.014)
   voice.onended=()=>voice.disconnect();voice.stop(now+.075)
  }
  this.voice=undefined
 }
 close(){this.stop();this.last=undefined;this.drops=undefined;this.cue=undefined;void this.context?.close()}
}
