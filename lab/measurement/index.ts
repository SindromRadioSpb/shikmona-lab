import type {Mount} from '../core'
import {displayFixed} from '../decimal'
import {T} from './text'
import {cases,guided,ids,unitsCases,units,instrumentCases,instruments,suitable,micrometer,repeatCases,repeated,conformityCases,decide,required,matches,type Id,type Decision} from './model'
import './style.css'

const mm=(n:number,d=3)=>displayFixed(n/1000,d)
const esc=(n:unknown)=>String(n).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const bdi=(txt:string)=>'<bdi dir="ltr">'+esc(txt)+'</bdi>'
const len=(n:number,d=3)=>bdi(mm(n,d))+' '+esc(T.unitMm)
const configs={
 measureUnits:{title:T.unitTitle,lead:T.unitLead,explain:T.unitExplain,question:T.unitPlan,right:T.unitRight,wrong:T.unitWrong,planHint:T.unitHint,formula:T.unitsFormula,scope:T.unitModel},
 readInstrument:{title:T.instTitle,lead:T.instLead,explain:T.instExplain,question:T.instPlan,right:'',wrong:'',planHint:T.instHint,formula:T.instrumentFormula,scope:T.instModel},
 repeatMeasure:{title:T.repeatTitle,lead:T.repeatLead,explain:T.repeatExplain,question:T.repeatPlan,right:T.repeatRight,wrong:T.repeatWrong,planHint:T.repeatHint,formula:T.repeatedFormula,scope:T.repeatModel},
 conformity:{title:T.conTitle,lead:T.conLead,explain:T.conExplain,question:T.conPlan,right:T.conRight,wrong:T.conWrong,planHint:T.conHint,formula:T.conFormula,scope:T.conModel}
}
type Stage='plan'|'measure'|'solve'|'solved'
type Solution={answers:string[],decision:string}
type Expected={label:string,value:number,scale:number}
type Draft={stage:Stage,choice:string,measured:number,answers:string[],decision:string}
type State=Draft&{version:1,caseIndex:number,completed:(Solution|null)[],retries:number,hints:number,drafts?:Record<number,Draft>}
function expected(id:Id,i:number):Expected[]{
 switch(id){
  case 'measureUnits':{const a=units(unitsCases[i]);return [{label:T.lowerLimit,value:a.lo,scale:1000},{label:T.upperLimit,value:a.hi,scale:1000},{label:T.deviation,value:a.delta,scale:1}]}
  case 'readInstrument':{const a=micrometer(instrumentCases[i].actual,instrumentCases[i].base);return [{label:T.sleeve,value:a.sleeve,scale:1000},{label:T.thimble,value:a.divisions,scale:1},{label:T.total,value:a.reading,scale:1000}]}
  case 'repeatMeasure':{const a=repeated(repeatCases[i]);return [{label:T.mean,value:a.mean,scale:1000},{label:T.spread,value:a.spread,scale:1},{label:T.bias,value:a.bias,scale:1},{label:T.corrected,value:a.corrected,scale:1000}]}
  case 'conformity':{const a=decide(conformityCases[i]);return [{label:T.conLow,value:a.low,scale:1000},{label:T.conHigh,value:a.high,scale:1000}]}
 }
}
function decision(id:Id,i:number):Decision|''{
 return id==='measureUnits'?units(unitsCases[i]).decision:id==='conformity'?decide(conformityCases[i]).decision:''
}
function verdictLabel(id:Id,d:string){
 if(id==='conformity')return d==='accept'?T.conAccept:d==='reject'?T.conReject:d==='review'?T.conReview:''
 return d==='accept'?T.accept:d==='reject'?T.reject:''
}
function loggedAnswers(id:Id,i:number,s:Solution){
 return [...expected(id,i).map((x,j)=>x.label+': '+s.answers[j]),verdictLabel(id,s.decision)].filter(Boolean).join(' · ')
}
function loggedReading(id:Id,i:number,count:number){
 if(id==='measureUnits')return T.actual+': '+mm(unitsCases[i].actual)+' '+T.unitMm
 if(id==='repeatMeasure'){
  const c=repeatCases[i]
  return count===1?T.refReading+': '+mm(c.referenceReading)+' '+T.unitMm:T.point+' '+(count-1)+': '+mm(c.readings[count-2])+' '+T.unitMm
 }
 if(id==='readInstrument')return count===1?(instrumentCases[i].base===0?T.refZeroResult:T.refResult+' '+mm(instrumentCases[i].base)+' '+T.unitMm):T.closeJaws
 const c=conformityCases[i]
 return T.conPoint+': '+mm(c.y)+' '+T.unitMm+' · U = '+mm(c.U)+' '+T.unitMm
}
function validSolution(id:Id,i:number,s:Solution){
 const ex=expected(id,i)
 return Array.isArray(s?.answers)&&s.answers.length===ex.length&&s.answers.every((a,n)=>typeof a==='string'&&matches(a,ex[n].value,ex[n].scale))&&s.decision===decision(id,i)
}
function correctChoice(id:Id,i:number,choice:string){
 return id==='readInstrument'?instruments.some(x=>x.id===choice&&suitable(x,instrumentCases[i])):choice==='right'
}
const fresh=(id:Id,i=0,completed:(Solution|null)[]=[],retries=0,hints=0):State=>({version:1,caseIndex:i,stage:'plan',choice:'',measured:0,answers:expected(id,i).map(()=>''),decision:'',completed,retries,hints})
function recover(id:Id,raw:unknown,free:boolean):State{
 if(!raw||typeof raw!=='object')return fresh(id)
 const s=raw as State
 if(s.version!==1||!Number.isInteger(s.caseIndex)||s.caseIndex<0||s.caseIndex>=cases[id]||
 !['plan','measure','solve','solved'].includes(s.stage)||!Array.isArray(s.completed)||
 s.completed.length>cases[id]||!s.completed.every((c,i)=>c===null||validSolution(id,i,c))||
 !Array.isArray(s.answers)||s.answers.length!==expected(id,s.caseIndex).length||!s.answers.every(x=>typeof x==='string'&&x.length<=24)||
 !['','accept','reject','review'].includes(s.decision)||!Number.isInteger(s.retries)||s.retries<0||s.retries>100000||!Number.isInteger(s.hints)||s.hints<0||s.hints>100000||
 !Number.isInteger(s.measured)||s.measured<0||s.measured>required(id,s.caseIndex)||
 typeof s.choice!=='string'||s.choice.length>12)return fresh(id)
 if(free&&s.completed.some(Boolean))return fresh(id)
 if(!free&&s.stage==='solved'&&!s.completed[s.caseIndex])return fresh(id)
 if(s.stage!=='plan'&&!correctChoice(id,s.caseIndex,s.choice))return fresh(id)
 if((s.stage==='solve'||s.stage==='solved')&&s.measured!==required(id,s.caseIndex))return fresh(id)
 if(s.stage==='solved'&&!validSolution(id,s.caseIndex,s))return fresh(id)
 if(s.stage==='plan'&&(s.measured!==0||s.choice!==''))return fresh(id)
 if(s.stage==='measure'&&s.measured>=required(id,s.caseIndex))return fresh(id)
 const drafts:Record<number,Draft>={}
 if(!free&&s.drafts&&typeof s.drafts==='object'&&!Array.isArray(s.drafts)){
  for(const [k,d] of Object.entries(s.drafts)){
   const i=Number(k)
   if(!Number.isInteger(i)||i<0||i>=cases[id]||!d||typeof d!=='object')continue
   const v=recover(id,{...fresh(id,i,s.completed,s.retries,s.hints),stage:d.stage,choice:d.choice,measured:d.measured,answers:d.answers,decision:d.decision,drafts:undefined},false)
   drafts[i]={stage:v.stage,choice:v.choice,measured:v.measured,answers:v.answers,decision:v.decision}
  }
 }
 return {...structuredClone(s),drafts}
}
const field=(title:string,value:string)=>'<div class="ms-fact"><dt>'+esc(title)+'</dt><dd>'+value+'</dd></div>'
const btn=(action:string,label:string,value='',primary=false)=>'<button type="button" class="'+(primary?'ms-primary':'ms-secondary')+'" data-ms="'+esc(action)+'" data-value="'+esc(value)+'">'+esc(label)+'</button>'
const svg=(label:string,contents:string,view='0 0 600 210')=>'<svg class="ms-svg" viewBox="'+view+'" role="img" aria-label="'+esc(label)+'" dir="ltr">'+contents+'</svg>'
function unitGraphic(i:number,show:boolean,solved:boolean){
 const c=unitsCases[i],d=units(c)
 const x=(n:number)=>80+440*(n-(d.lo-20))/(d.hi-d.lo+40)
 const ly=x(d.lo),hy=x(d.hi),nx=x(c.nominal),ax=x(c.actual)
 return svg(T.partChart,
 '<defs><marker id="ms-mark" markerWidth="8" markerHeight="8" refX="4" refY="4" orient="auto-start-reverse"><path d="M0 0L8 4L0 8z" fill="#335d64"/></marker></defs>'+
 '<rect x="80" y="30" width="440" height="44" rx="6" fill="#aabcc1" stroke="#345960" stroke-width="2"/><path d="M80 79V94M520 79V94M84 86H516" stroke="#335d64" stroke-width="2" marker-start="url(#ms-mark)" marker-end="url(#ms-mark)"/>'+
 '<text x="300" y="20" text-anchor="middle" class="ms-svg-label">'+esc(T.sample)+'</text>'+
 '<rect x="'+ly+'" y="127" width="'+(hy-ly)+'" height="25" rx="5" fill="#b5ded3"/><path d="M55 139.5H550" stroke="#284d55" stroke-width="1.5"/>'+
 [d.lo,c.nominal,d.hi].map((n,j)=>'<path d="M'+x(n)+' 120V160" stroke="'+(j===1?'#345960':'#00695f')+'" '+(j===1?'stroke-dasharray="4 3"':'')+'/>'+(solved||j===1?'<text class="ms-svg-num" x="'+x(n)+'" y="'+(j===1?179:111)+'" text-anchor="middle">'+mm(n)+'</text>':'')).join('')+
 (show?'<circle cx="'+ax+'" cy="140" r="7" fill="#b85b26" stroke="white" stroke-width="2"/><text class="ms-svg-num" x="'+ax+'" y="200" text-anchor="middle" fill="#98400f">'+mm(c.actual)+'</text>':'')+
 '<text x="'+nx+'" y="99" text-anchor="middle" class="ms-svg-label">'+esc(T.unitMm)+'</text>')
}
function instrumentGraphic(i:number,show:boolean){
 if(!show)return svg(T.scale,'<rect x="105" y="37" width="390" height="118" rx="44" fill="#d8e1e3" stroke="#45656a" stroke-width="3"/><rect x="120" y="59" width="100" height="75" rx="8" fill="#8ba2aa"/><rect x="375" y="49" width="108" height="95" rx="10" fill="#446a73"/><path d="M220 96H272M328 96H375" stroke="#365860" stroke-width="12"/><rect x="272" y="72" width="56" height="48" rx="5" fill="#c9a77b" stroke="#755633" stroke-width="2"/><text x="300" y="186" text-anchor="middle" class="ms-svg-label">'+esc(T.pending)+'</text>')
 const a=micrometer(instrumentCases[i].actual,instrumentCases[i].base)
 const base=Math.floor(a.sleeve/1000)*1000-2000
 const xx=(value:number)=>25+(value-base)*.12
 const edge=xx(a.sleeve)+11
 const sleeve=svg(T.sleeve,
 '<rect x="12" y="30" width="370" height="105" rx="8" fill="#ecf2f1" stroke="#48686c"/><path d="M18 80H370" stroke="#305760" stroke-width="2"/>'+
 Array.from({length:8},(_,k)=>{const v=base+k*500,x=xx(v);return x<edge?'<path d="M'+x+' 80V'+(k%2===0?47:107)+'" stroke="#305760" stroke-width="1.6"/>'+(k%2===0?'<text x="'+x+'" y="40" text-anchor="middle" class="ms-svg-num">'+v/1000+'</text>':''):''}).join('')+
 '<rect x="'+edge+'" y="21" width="'+(385-edge)+'" height="124" rx="6" fill="#6c8c96" stroke="#294d56" stroke-width="2"/><path d="M'+edge+' 23V143" stroke="#253f45" stroke-width="3"/><text x="196" y="158" text-anchor="middle" class="ms-svg-label">'+esc(T.sleeve)+'</text>','0 0 400 170')
 const thimble=svg(T.thimble,
 '<rect x="24" y="12" width="220" height="190" rx="8" fill="#b8c8cb" stroke="#416267" stroke-width="2"/><path d="M5 107H246" stroke="#af5023" stroke-width="2.5"/><path d="M5 101L18 107L5 113z" fill="#af5023"/>'+
 Array.from({length:11},(_,j)=>{const n=(a.divisions+j-5+50)%50,y=107+(j-5)*16;return '<path d="M32 '+y+'H'+(n%5===0?118:85)+'" stroke="#2b4a51" stroke-width="1.5"/>'+(n%5===0?'<text x="125" y="'+(y+4)+'" class="ms-svg-num">'+n+'</text>':'')}).join('')+
 '<text x="135" y="224" text-anchor="middle" class="ms-svg-label">'+esc(T.thimble)+'</text>','0 0 265 235')
 return '<div class="ms-mic-scales">'+sleeve+thimble+'</div>'
}
function repeatGraphic(i:number,count:number){
 const c=repeatCases[i],vals=c.readings.slice(0,Math.max(0,count-1))
 const base=c.reference-40,top=c.reference+40
 const x=(j:number)=>75+j*113,y=(v:number)=>160-130*(v-base)/(top-base)
 return svg(T.refChart,
 '<rect x="48" y="16" width="511" height="160" rx="8" fill="#e8f0ee"/>'+
 [base,Math.round((base+top)/2),top].map(n=>'<path d="M48 '+y(n)+'H559" stroke="#c0d2ce" stroke-dasharray="4 4"/><text x="43" y="'+(y(n)+4)+'" text-anchor="end" class="ms-svg-small">'+mm(n)+'</text>').join('')+
 Array.from({length:5},(_,j)=>'<text x="'+x(j)+'" y="196" text-anchor="middle" class="ms-svg-num">'+(j+1)+'</text>').join('')+
 (vals.length>1?'<polyline points="'+vals.map((v,j)=>x(j)+','+y(v)).join(' ')+'" stroke="#00695f" stroke-width="2" fill="none"/>':'')+
 vals.map((v,j)=>'<circle cx="'+x(j)+'" cy="'+y(v)+'" r="5.5" fill="#00695f" stroke="white" stroke-width="2"/>').join(''))
}
function conformityGraphic(i:number,plotted:boolean,solved:boolean){
 const c=conformityCases[i],a=decide(c),left=Math.min(c.lo-45,a.low-10),right=Math.max(c.hi+45,a.high+10)
 const x=(n:number)=>40+520*(n-left)/(right-left)
 const l=x(c.lo),r=x(c.hi),p=x(c.y)
 return svg(T.conChart,
 '<rect x="'+l+'" y="45" width="'+(r-l)+'" height="94" rx="7" fill="#b5ded3"/><path d="M40 145H560" stroke="#284d55" stroke-width="2"/>'+
 [c.lo,c.hi].map(n=>'<path d="M'+x(n)+' 37V152" stroke="#00695f" stroke-width="2" stroke-dasharray="4 3"/><text x="'+x(n)+'" y="168" text-anchor="middle" class="ms-svg-num">'+mm(n)+'</text>').join('')+
 '<text x="'+((l+r)/2)+'" y="28" text-anchor="middle" class="ms-svg-label">'+esc(T.conTolerance)+'</text>'+
 (plotted?'<circle cx="'+p+'" cy="100" r="6.5" fill="#a95225" stroke="#fff" stroke-width="2"/><text x="'+p+'" y="85" text-anchor="middle" class="ms-svg-num">'+mm(c.y)+'</text>':'')+
 (solved?'<path d="M'+x(a.low)+' 115H'+x(a.high)+'M'+x(a.low)+' 108V123M'+x(a.high)+' 108V123" stroke="#a95225" stroke-width="3"/><text x="300" y="194" text-anchor="middle" class="ms-svg-num">['+mm(a.low)+'; '+mm(a.high)+']</text>':''))
}
function facts(id:Id,i:number,measured:number){
 if(id==='measureUnits'){
  const c=unitsCases[i]
  return field(T.nominal,len(c.nominal))+field(T.lower,len(c.minus))+field(T.upper,len(c.plus))+(measured?field(T.actual,len(c.actual)):'')
 }
 if(id==='readInstrument'){
  const c=instrumentCases[i]
  return field(T.expected,bdi(mm(c.expectedMin)+' – '+mm(c.expectedMax))+' '+T.unitMm)+field(T.requiredResolution,len(c.requiredResolution))+(measured?field(T.baseSize,len(c.base)):'')
 }
 if(id==='repeatMeasure'){
  const c=repeatCases[i]
  return field(T.refSize,len(c.reference))+(measured?field(T.refReading,len(c.referenceReading)):'')
 }
 const c=conformityCases[i]
 return field(T.conTolerance,bdi(mm(c.lo)+' – '+mm(c.hi))+' '+T.unitMm)+field(T.conPoint,len(c.y))+field(T.conU,len(c.U))
}
function chart(id:Id,s:State){
 const i=s.caseIndex,count=s.measured
 if(id==='measureUnits')return unitGraphic(i,count>0,s.stage==='solved')
 if(id==='readInstrument')return instrumentGraphic(i,count===2)
 if(id==='repeatMeasure')return repeatGraphic(i,count)
 return conformityGraphic(i,count>0,s.stage==='solved')
}
function solutionText(id:Id,i:number){
 if(id==='measureUnits'){
  const c=unitsCases[i],a=units(c)
  return [bdi(mm(c.nominal)+' + ('+mm(c.minus)+') = '+mm(a.lo))+' '+T.unitMm,bdi(mm(c.nominal)+' + '+mm(c.plus)+' = '+mm(a.hi))+' '+T.unitMm,bdi('('+mm(c.actual)+' − '+mm(c.nominal)+') × 1000 = '+a.delta)+' '+T.unitUm,esc(a.decision==='accept'?T.unitsAcceptWhy:T.unitsRejectWhy)]
 }
 if(id==='readInstrument'){
  const a=micrometer(instrumentCases[i].actual,instrumentCases[i].base)
  return [bdi(mm(a.base,2)+' + '+mm(a.sleeve,2)+' + '+a.divisions+' × '+displayFixed(.01,2)+' = '+mm(a.reading,2))+' '+T.unitMm,esc(T.instModel)]
 }
 if(id==='repeatMeasure'){
  const c=repeatCases[i],a=repeated(c)
  return [bdi('('+c.readings.map(v=>mm(v)).join(' + ')+') / '+c.readings.length+' = '+mm(a.mean))+' '+T.unitMm,bdi(mm(Math.max(...c.readings))+' − '+mm(Math.min(...c.readings))+' = '+mm(a.spread))+' '+T.unitMm,bdi(mm(c.referenceReading)+' − '+mm(c.reference)+' = '+mm(a.bias))+' '+T.unitMm,bdi(mm(a.mean)+' − ('+mm(a.bias)+') = '+mm(a.corrected))+' '+T.unitMm,esc(T.repeatHint)]
 }
 const c=conformityCases[i],a=decide(c)
 return [bdi('['+mm(c.y)+' − '+mm(c.U)+'; '+mm(c.y)+' + '+mm(c.U)+'] = ['+mm(a.low)+'; '+mm(a.high)+']')+' '+T.unitMm,esc(a.decision==='accept'?T.conAcceptWhy:a.decision==='reject'?T.conRejectWhy:T.conReviewWhy)]
}

export const mount:Mount=(root,ctx)=>{
 const id=ctx.id as Id
 if(!ids.includes(id))throw Error('Unknown foundation lesson')
 const free=ctx.mode==='explore',conf=configs[id]
 let s=recover(id,ctx.saved,free),message='',ok=false,invalid:number[]=[],decisionInvalid=false,hint=false
 const log=(step:string,detail:string,outcome:'info'|'pass'|'retry'='info')=>{if(!free)ctx.log({step,detail,outcome})}
 function save(){
  ctx.save(structuredClone(s))
  if(free)return
  const completed=s.completed.filter(Boolean).length
  const complete=completed===cases[id]
  const stageFraction={plan:0,measure:.23,solve:.58,solved:0}[s.stage]
  const score=complete?100:Math.floor((completed+(s.completed[s.caseIndex]?0:stageFraction))*100/cases[id])
  ctx.progress(score,complete?T.done:T.caseSolved+' '+completed+'/'+cases[id])
 }
 const stageNames=[T.plan,T.collect,T.solve,T.complete]
 const stageIndex=()=>['plan','measure','solve','solved'].indexOf(s.stage)
 const feedback=(txt:string,good:boolean)=>{message=txt;ok=good}
 const clear=()=>{message='';ok=false;invalid=[];decisionInvalid=false;hint=false}
 function render(){
  if(ctx.signal.aborted)return
  const i=s.caseIndex,ind=i>=guided[id],step=stageIndex()
  const problem=free?T.explore:ind?T.independent:T.guided
  let interaction=''
  if(s.stage==='plan'){
   const options=id==='readInstrument'?instruments.map(a=>'<button type="button" class="ms-instrument" data-ms="plan" data-value="'+a.id+'"><strong>'+esc(T[a.id])+'</strong><span>'+esc(T.range)+' '+bdi(mm(a.min,0)+'–'+mm(a.max,0))+' '+esc(T.unitMm)+'</span><span>'+esc(T.resolution)+' '+len(a.resolution)+'</span></button>').join(''):
    (i%2===0?btn('plan',conf.wrong,'wrong')+btn('plan',conf.right,'right'):btn('plan',conf.right,'right')+btn('plan',conf.wrong,'wrong'))
   interaction='<h2>'+esc(conf.question)+'</h2><div class="ms-options">'+options+'</div>'
  }else if(s.stage==='measure'){
   const title=id==='readInstrument'?s.measured===0?(instrumentCases[i].base===0?T.checkZero:T.checkRef):T.closeJaws:id==='conformity'?T.conPlot:id==='repeatMeasure'?s.measured===0?T.checkRef:s.measured===1?T.measure:T.measureNext:T.measure
   interaction='<h2>'+esc(T.collect)+'</h2>'+btn('measure',title,'',true)
  }else if(s.stage==='solve'){
   const data=expected(id,i),d=decision(id,i)
   const choiceOptions=id==='conformity'?[['accept',T.conAccept],['reject',T.conReject],['review',T.conReview]]:[['accept',T.accept],['reject',T.reject]]
   interaction='<h2>'+esc(T.solve)+'</h2><form class="ms-form">'+data.map((a,j)=>'<label>'+esc(a.label)+'<input name="n'+j+'" dir="ltr" inputmode="decimal" maxlength="24" autocomplete="off" required value="'+esc(s.answers[j])+'" aria-invalid="'+invalid.includes(j)+'">'+(invalid.includes(j)?'<small class="ms-error">'+esc(T.wrongNumber)+'</small>':'')+'</label>').join('')+
    (d?'<label>'+esc(T.verdict)+'<select name="decision" required aria-invalid="'+decisionInvalid+'"><option value="">'+esc(T.choose)+'</option>'+choiceOptions.map(([v,l])=>'<option value="'+v+'" '+(s.decision===v?'selected':'')+'>'+esc(l)+'</option>').join('')+'</select>'+(decisionInvalid?'<small class="ms-error">'+esc(T.wrongDecision)+'</small>':'')+'</label>':'')+
    '<button type="submit" class="ms-primary">'+esc(T.check)+'</button></form>'
  }else{
   const end=i>=cases[id]-1
   interaction='<h2>'+esc(end&&!free&&s.completed.filter(Boolean).length===cases[id]?T.done:T.complete)+'</h2><div class="ms-result">'+solutionText(id,i).map(t=>'<p>'+t+'</p>').join('')+'</div>'+
     (!end||free?btn('next',T.next,'',true):btn('restart',T.restart))
  }
  const caseNav=!free?'<nav class="ms-case-nav" aria-label="'+esc('Варианты задания')+'">'+Array.from({length:cases[id]},(_,j)=>'<button type="button" class="ms-secondary" data-ms="case" data-value="'+j+'" aria-current="'+(j===i?'step':'false')+'">'+(j+1)+(s.completed[j]?' ✓':'')+'</button>').join('')+'</nav>':''
  const skip=s.stage!=='solved'&&!free?btn('skip','Далее без зачёта'):''
  const guidedPanel=!ind||hint?'<p>'+esc(conf.explain)+'</p>'+(s.stage==='solve'?'<p class="ms-formula">'+esc(conf.formula)+'</p>'+(id==='readInstrument'?'<p>'+esc(T.instReadHint)+'</p>':''):''):''
  const helpButton=s.stage!=='solved'&&ind?btn('hint',hint?T.hideHint:T.showHint):''
  const rep=id==='repeatMeasure'&&s.measured>1?'<ol class="ms-readings">'+repeatCases[i].readings.slice(0,s.measured-1).map((v,j)=>'<li><span>'+T.point+' '+(j+1)+'</span><b>'+len(v)+'</b></li>').join('')+'</ol>':''
  const reference=id==='readInstrument'&&s.measured>0?'<p class="ms-reference" role="status">'+(instrumentCases[i].base===0?esc(T.refZeroResult):esc(T.refResult)+' '+len(instrumentCases[i].base))+'</p><p class="ms-caption">'+esc(T.relativeScale)+'</p>':''
  root.innerHTML='<article class="ms"><header class="ms-heading"><div><small>'+esc(problem)+'</small><h1>'+esc(conf.title)+'</h1></div><span class="ms-case">'+esc(T.case)+' <bdi dir="ltr">'+(i+1)+' / '+cases[id]+'</bdi></span></header>'+
   '<ol class="ms-steps" aria-label="'+esc(T.lessonStage)+'">'+stageNames.map((n,j)=>'<li aria-current="'+(j===step?'step':'false')+'" class="'+(j<=step?'ms-active':'')+'"><i>'+String(j+1)+'</i><span>'+esc(n)+'</span></li>').join('')+'</ol>'+
   caseNav+'<div class="ms-grid"><section class="ms-board"><div class="ms-figure">'+chart(id,s)+'</div><dl class="ms-facts">'+facts(id,i,s.measured)+'</dl>'+rep+reference+
   '<p class="ms-caption">'+esc(id==='measureUnits'?T.partChart:id==='conformity'?T.conChart:id==='repeatMeasure'?T.refChart:T.scale)+'</p></section>'+
   '<section class="ms-work"><p class="ms-lead">'+esc(conf.lead)+'</p>'+guidedPanel+(!guidedPanel&&s.stage==='plan'?'<p class="ms-caption">'+esc(T.noHints)+'</p>':'')+
   '<div class="ms-interact">'+interaction+'</div>'+skip+helpButton+(message?'<p class="ms-feedback '+(ok?'ms-pass':'ms-error')+'" role="status">'+esc(message)+'</p>':'')+
   '<details class="ms-scope"><summary>'+esc(T.scope)+'</summary><p>'+esc(conf.scope)+'</p><div class="ms-links"><a href="https://www.npl.co.uk/resources/gpgs/dimensional-metrology-guide" target="_blank" rel="noopener noreferrer">'+esc(T.nplRef)+'</a>'+(id==='conformity'?'<a href="https://www.bipm.org/en/doi/10.59161/JCGM106-2012" target="_blank" rel="noopener noreferrer">'+esc(T.conRef)+'</a>':'')+'</div></details></section></div></article>'
  root.querySelectorAll<HTMLButtonElement>('[data-ms]').forEach(b=>b.onclick=()=>act(b.dataset.ms!,b.dataset.value??''))
  const form=root.querySelector<HTMLFormElement>('.ms-form')
  if(form){
   form.oninput=()=>{
    const data=new FormData(form)
    s.answers=s.answers.map((_,j)=>String(data.get('n'+j)||'').slice(0,24))
    s.decision=String(data.get('decision')||'');save()
   }
   form.onsubmit=e=>{
    e.preventDefault();form.oninput?.(e)
    const ex=expected(id,s.caseIndex)
    invalid=ex.flatMap((v,j)=>matches(s.answers[j],v.value,v.scale)?[]:[j])
    decisionInvalid=s.decision!==decision(id,i)
    if(invalid.length||decisionInvalid){s.retries++;feedback(T.tryAgain,false);log(T.calc,(i+1)+': '+loggedAnswers(id,i,s),'retry')}
    else{
     const solution={answers:[...s.answers],decision:s.decision}
     if(!free)s.completed=Array.from({length:cases[id]},(_,j)=>j===i?solution:s.completed[j]??null)
     s.stage='solved';feedback(T.correct,true)
     log(T.solved,(i+1)+': '+loggedAnswers(id,i,s),'pass')
    }
    save();render()
    const target=invalid.length?root.querySelector<HTMLElement>('[name="n'+invalid[0]+'"]'):decisionInvalid?root.querySelector<HTMLElement>('[name="decision"]'):root.querySelector<HTMLElement>('[data-ms="next"],[data-ms="restart"]')
    target?.focus({preventScroll:true})
   }
  }
 }
 function goCase(target:number){
  const sol=s.completed[target],drafts={...s.drafts}
  if(!free)drafts[s.caseIndex]={stage:s.stage,choice:s.choice,measured:s.measured,answers:[...s.answers],decision:s.decision}
  s={...fresh(id,target,s.completed,s.retries,s.hints),...drafts[target],drafts}
  if(sol){
   s.stage='solved';s.answers=[...sol.answers];s.decision=sol.decision;s.measured=required(id,target)
   s.choice=id==='readInstrument'?instruments.find(x=>suitable(x,instrumentCases[target]))!.id:'right'
  }
 }
 function act(action:string,value:string){
  if(ctx.signal.aborted)return
  const i=s.caseIndex
  if(action==='plan'&&s.stage==='plan'){
   clear()
   if(correctChoice(id,i,value)){
    s.choice=value;s.stage='measure';feedback(T.correctPlan,true);log(id==='readInstrument'?T.chooseInstrument:T.planCorrect,i+1+': '+(id==='readInstrument'?T[value as 'ruler'|'caliper'|'mic25'|'mic50']:conf.right),'pass')
   }else{s.retries++;feedback(conf.planHint,false);log(T.plan,i+1+': '+(id==='readInstrument'?T[value as 'ruler'|'caliper'|'mic25'|'mic50']:conf.wrong),'retry')}
  }else if(action==='measure'&&s.stage==='measure'){
   clear();s.measured++
   if(s.measured===required(id,i))s.stage='solve'
   log(T.collect,(i+1)+': '+loggedReading(id,i,s.measured))
  }else if(action==='hint'&&s.stage!=='solved'){
   hint=!hint
   if(hint){s.hints++;log(T.hintUsed,(i+1)+': '+stageNames[stageIndex()])}
   save();render();root.querySelector<HTMLElement>('[data-ms="hint"]')?.focus({preventScroll:true});return
  }else if(action==='skip'&&!free&&s.stage!=='solved'){
   log('Переход без зачёта',(i+1)+': '+loggedAnswers(id,i,s),'info')
   clear();goCase((i+1)%cases[id])
  }else if(action==='case'&&!free&&/^\d+$/.test(value)&&Number(value)<cases[id]){
   if(Number(value)===i)return
   clear();goCase(Number(value))
  }else if(action==='next'&&s.stage==='solved'){
   clear();goCase((i+1)%cases[id])
  }else if(action==='restart'&&s.stage==='solved'){
   clear();s=fresh(id)
  }else return
  save();render()
  const target=s.stage==='plan'?root.querySelector<HTMLElement>('[data-ms="plan"]'):s.stage==='measure'?root.querySelector<HTMLElement>('[data-ms="measure"]'):s.stage==='solve'?root.querySelector<HTMLElement>('[name="n0"]'):root.querySelector<HTMLElement>('[data-ms="next"],[data-ms="restart"]')
  target?.focus({preventScroll:true})
 }
 render();save()
 return ()=>root.replaceChildren()
}
