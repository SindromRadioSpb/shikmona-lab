import type {Mount} from '../core'
import {lessonText} from '../language'
import {displayFixed} from '../decimal'
import {diagram} from './diagram'
import {lessons,isId,fresh,restore,allMask,result,accepts,overall,type Decision,type State,type Step,type Variant} from './model'
import ui from './ui.json'
import './style.css'

const t=lessonText
const e=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const txt=(s:string)=>e(t(s))
const u=(k:keyof typeof ui)=>txt(ui[k])
const val=(n:number,units:Step['units'])=>units==='mm'?displayFixed(n/1000,3):String(n)
const num=(n:number,units:Step['units'])=>'<bdi dir="ltr">'+val(n,units)+'</bdi>'
const unit=(s:Step)=>s.units==='mm'?u('mm'):''
const labelDecision=(d:Decision)=>u(d)
const btn=(id:string,label:string,classes='',disabled=false)=>'<button type="button" data-as="'+id+'" class="'+classes+'"'+(disabled?' disabled':'')+'>'+label+'</button>'
const decisions:Decision[]=['pass','fail','review']
const choice=(name:string,id:string,value:Decision,checked:boolean,disabled=false)=>'<label class="as-radio"><input type="radio" name="'+name+'" value="'+value+'" id="'+id+'"'+(checked?' checked':'')+(disabled?' disabled':'')+'><span>'+labelDecision(value)+'</span></label>'
function threshold(step:Step,v:Variant){
 const interval=v.lower!==undefined&&v.upper!==undefined
 const show=(n:number)=>num(n,step.units)
 const boundary=step.rule==='uInterval'?'':step.rule==='min'||step.rule==='materialHole'?'≥ '+show(v.limit):step.rule==='materialPin'?'≤ '+show(v.limit):'≤ '+show(v.limit)
 const range=interval?show(v.lower!)+'…'+show(v.upper!)+' '+unit(step):''
 return (boundary?'<li>'+txt(step.requirement)+': '+boundary+' '+unit(step)+'</li>':'')+
 (step.rule==='uInterval'?'<li>'+txt(step.requirement)+': '+range+'</li>':interval?'<li>'+u('size')+': '+range+'</li>':'')+
 (step.rule==='materialHole'?'<li><bdi dir="ltr">D + 2|ΔX| ≤ '+val(2*v.values[0]-2*v.limit,'mm')+'</bdi> '+unit(step)+'</li>':'')+
 (v.uncertainty!==undefined?'<li>'+u('uncertainty')+': <bdi dir="ltr">U = '+val(v.uncertainty,'mm')+'</bdi> '+unit(step)+'</li><li class="as-rule">'+u('uRule')+'</li>':'')
}
function calculation(step:Step,v:Variant){
 const fmt=(x:number)=>val(x,step.units),a=v.values,r=result(step,v)
 let expression:string
 switch(step.operation){
 case 'sizeDeviation':expression='max |x − 10| = '+fmt(r.value);break
 case 'locks':expression=a.map((n,i)=>(i?' − ':'')+n).join('')+' = '+fmt(r.value);break
 case 'range':expression=fmt(Math.max(...a))+' − ('+fmt(Math.min(...a))+') = '+fmt(r.value);break
 case 'profileWidth':expression='2 × '+fmt(Math.max(...a.map(Math.abs)))+' = '+fmt(r.value);break
 case 'centre':expression='2 × √(('+fmt(a[0])+')² + ('+fmt(a[1])+')²) = '+fmt(r.value);break
 case 'axis':expression='2 × max(√(('+fmt(a[0])+')² + ('+fmt(a[1])+')²), √(('+fmt(a[2])+')² + ('+fmt(a[3])+')²)) = '+fmt(r.value);break
 case 'symmetry':expression='max('+a.filter((_,i)=>!(i%2)).map((n,i)=>'|'+fmt(n)+' + ('+fmt(a[2*i+1])+')|').join(', ')+') = '+fmt(r.value);break
 case 'envelope':expression=fmt(a[0])+' + 2 × √(('+fmt(a[1])+')² + ('+fmt(a[2])+')²) = '+fmt(r.value);break
 case 'wall':expression=fmt(a[0])+' − ('+fmt(a[1])+') − '+fmt(a[2])+' / 2 = '+fmt(r.value);break
 case 'mean':expression='('+a.map(fmt).join(' + ')+') / '+a.length+' = '+fmt(r.value);break
 }
 return '<div class="as-equation"><bdi dir="ltr">'+e(expression)+'</bdi> '+unit(step)+'</div>'+
 (v.uncertainty!==undefined?'<div class="as-equation"><bdi dir="ltr">['+fmt(r.value-v.uncertainty)+'; '+fmt(r.value+v.uncertainty)+']</bdi> '+unit(step)+'</div>':'')+
 (step.rule==='materialHole'?'<div class="as-equation"><bdi dir="ltr">D + 2|ΔX| = '+fmt(v.values[2]+2*Math.abs(v.values[1]))+'</bdi> '+unit(step)+'</div>':'')
}
export const mount:Mount=(root,ctx)=>{
 if(!isId(ctx.id))throw new Error('Unknown assessment ID')
 const id=ctx.id,lesson=lessons[id],explore=ctx.mode==='explore'
 let s:State=restore(id,ctx.saved),message='',status='info',disposed=false,pendingFinal:Decision|''
 let focus=''
 function feedback(text:string,k='info'){
  message=text;status=k
 }
 const current=()=>lesson.steps[s.step]
 function save(){
  if(disposed||ctx.signal.aborted)return
  ctx.save(s)
  if(explore)return
  const completed=s.entries.filter(x=>x.passed).length
  const pct=s.verdict?100:Math.floor(completed*90/lesson.steps.length)
  ctx.progress(pct,s.verdict?t(ui.completed)+' · '+t(ui[s.verdict]):t(ui.step)+' '+Math.min(s.step+1,lesson.steps.length)+' / '+lesson.steps.length)
 }
 function event(step:string,detail:string,outcome:'pass'|'retry'|'info'){
  if(!explore)ctx.log({step,detail,outcome})
 }
 function render(){
  if(disposed||ctx.signal.aborted)return
  const report=s.step===lesson.steps.length,st=report?undefined:current(),en=report?undefined:s.entries[s.step],v=st?.variants[s.variant]
  const done=s.entries.filter(x=>x.passed).length
  const header='<header class="as-header"><div><small>'+u(id==='capstone'?'final':'training')+' · '+u(s.variant?'variantB':'variantA')+'</small><h1>'+txt(lesson.title)+'</h1><details class="as-brief"><summary>'+txt(lesson.object)+'</summary><p>'+txt(lesson.intro)+'</p></details></div><div class="as-progress" aria-label="'+u('step')+'"><span><bdi dir="ltr">'+done+' / '+lesson.steps.length+'</bdi></span><progress value="'+done+'" max="'+lesson.steps.length+'"></progress></div></header>'
  const nav='<nav class="as-nav" aria-label="'+u('step')+'">'+lesson.steps.map((step,i)=>{
   return '<button type="button" data-as="step-'+i+'" aria-label="'+txt(step.title)+'" '+(i===s.step?'aria-current="step"':'')+'><span>'+String(i+1)+(s.entries[i].passed?' ✓':'')+'</span><span class="as-nav-label">'+txt(step.title)+'</span></button>'
  }).join('')+'<button type="button" data-as="step-'+lesson.steps.length+'" '+(report?'aria-current="step"':'')+' aria-label="'+u('checkTitle')+'"><span aria-hidden="true">'+(s.verdict?'✓':'≡')+'</span><span class="as-nav-label">'+u('checkTitle')+'</span></button></nav>'
  const scope='<details class="as-scope"><summary>'+u('scope')+'</summary><p>'+u('scopeText')+'</p><a href="https://www.bipm.org/en/doi/10.59161/JCGM106-2012" target="_blank" rel="noopener noreferrer">JCGM 106:2012</a> · <a href="https://www.npl.co.uk/resources/gpgs/dimensional-metrology-guide" target="_blank" rel="noopener noreferrer">NPL GPG80</a></details>'
  let body:string
  if(report){
   const rows=lesson.steps.map((step,i)=>{
    const v=step.variants[s.variant],r=result(step,v),entry=s.entries[i]
    return '<tr><th scope="row">'+txt(step.title)+'</th><td>'+(entry.passed?num(r.value,step.units)+' '+unit(step):'—')+'</td><td data-outcome="'+(entry.passed?r.decision:'')+'">'+(entry.passed?labelDecision(r.decision):txt('Не зачтено'))+'</td><td><bdi dir="ltr">'+entry.attempts+' / '+entry.hints+'</bdi></td></tr>'
   }).join('')
   body='<section class="as-report"><h2>'+u('checkTitle')+'</h2><p>'+u('noGrade')+'</p><div class="as-table"><table><thead><tr><th>'+u('table')+'</th><th>'+u('result')+'</th><th>'+u('decide')+'</th><th>'+u('attempts')+' / '+u('hints')+'</th></tr></thead><tbody>'+rows+'</tbody></table></div><p>'+u('decisionInfo')+'</p>'+
    (s.verdict?'<div class="as-success" data-outcome="'+s.verdict+'"><h3>'+u('completed')+'</h3><p>'+u('finalDecision')+': <strong>'+labelDecision(s.verdict)+'</strong></p><p>'+u(s.entries.every(x=>x.attempts===1&&x.hints===0)?'withoutHints':'revised')+'</p></div><div class="as-actions">'+btn('new',u('new'),'as-primary')+btn('print',u('print'))+'</div>':
    !s.entries.every(x=>x.passed)?'<p class="as-meta">'+txt('Есть незавершённые этапы. Вернитесь к ним для зачёта.')+'</p><div class="as-actions">'+btn('resume',txt('К незавершённому этапу'),'as-primary')+btn('print',u('print'))+'</div>':
    '<form class="as-final"><fieldset><legend>'+u('finalDecision')+'</legend>'+decisions.map((d,i)=>choice('overall','as-o'+i,d,pendingFinal===d)).join('')+'</fieldset><button class="as-primary" type="submit">'+u('verifyFinal')+'</button></form>')+'</section>'
  }else if(st&&en&&v){
   const measurements=st.labels.map((label,i)=>{
    const measured=Boolean(en.mask&(1<<i))
    return '<button type="button" data-as="read-'+i+'" class="as-reading" '+(!en.method||measured?'disabled':'')+'><span class="as-index">'+(i+1)+'</span><span>'+txt(label)+'</span><span class="as-reading-value">'+(measured?num(v.values[i],st.units)+' '+unit(st):u('measure'))+'</span></button>'
   }).join('')
   const order=(s.variant+s.step)%2===0?[true,false]:[false,true]
   const method='<section class="as-work"><h2>'+u('method')+'</h2>'+(en.method?'<div class="as-method-done"><span>✓</span>'+txt(st.correct)+'</div>':order.map(correct=>btn('method-'+String(correct),txt(correct?st.correct:st.wrong),'as-choice')).join(''))+'</section>'
   const ready=en.method&&en.mask===allMask(st,v)
   const calc=ready?'<section class="as-work"><h2>'+u('calculation')+'</h2>'+(en.passed?
    '<p>'+txt(st.solution)+'</p>'+calculation(st,v)+'<p class="as-decision" data-outcome="'+en.decision+'">'+u('doneStep')+' · '+labelDecision(en.decision as Decision)+'</p><div class="as-actions">'+btn('next',u(s.step===lesson.steps.length-1?'report':'next'),'as-primary')+'</div>':
    '<form class="as-calc"><label for="as-answer">'+txt(st.question)+'</label><div class="as-entry"><input id="as-answer" name="answer" inputmode="'+(st.units==='count'?'numeric':'decimal')+'" autocomplete="off" maxlength="24" required value="'+e(en.answer)+'" dir="ltr"/><span>'+unit(st)+'</span></div><fieldset><legend>'+u('decide')+'</legend>'+decisions.map((d,i)=>choice('decision','as-d'+i,d,en.decision===d)).join('')+'</fieldset><button class="as-primary" type="submit">'+u('check')+'</button></form>'+btn('hint',u('hint'),'as-hint')+
    (en.hints?'<p class="as-reveal">'+txt(st.hint)+'</p>':'') )+'</section>':''
   body='<div class="as-layout"><section class="as-sketch"><div class="as-panel-title"><h2>'+u('diagram')+'</h2></div>'+diagram(st.diagram,st.frame,u('diagram'))+'<p>'+txt(st.problem)+'</p><details class="as-conditions" '+(en.method?'open':'')+'><summary>'+u('criterion')+'</summary><ul class="as-criteria">'+threshold(st,v)+'</ul></details></section><section class="as-method-card"><h2>'+txt(st.title)+'</h2>'+method+'</section><section class="as-measures" '+(!en.method?'hidden':'')+'><div class="as-panel-title"><h2>'+u('measurement')+'</h2><bdi dir="ltr">'+st.labels.filter((_,i)=>en.mask&(1<<i)).length+' / '+st.labels.length+'</bdi></div>'+measurements+'</section>'+(ready?'<div class="as-calc-card">'+calc+'</div>':'')+'<p class="as-meta">'+u('attempts')+': <bdi dir="ltr">'+en.attempts+'</bdi> · '+u('hints')+': <bdi dir="ltr">'+en.hints+'</bdi></p>'+(!en.passed?'<div class="as-actions">'+btn('next',txt('Далее без зачёта'))+'</div>':'')+'</div>'
  }else body=''
  root.innerHTML='<article class="as-root">'+header+(explore?'<p class="as-explore">'+u('explore')+'</p>':'')+nav+'<div class="as-feedback" role="status" aria-live="polite" data-status="'+status+'">'+e(message)+'</div>'+body+scope+'</article>'
  if(focus){
   const target=root.querySelector<HTMLElement>('[data-as="'+focus+'"]')??root.querySelector<HTMLElement>('#as-answer')
   target?.focus();focus=''
  }
 }
 function selectStep(i:number){
  if(!Number.isInteger(i)||i<0||i>lesson.steps.length)return
  s.step=i;message='';pendingFinal='';focus='step-'+i
 }
 function click(ev:Event){
  const target=(ev.target as HTMLElement).closest<HTMLButtonElement>('button[data-as]')
  if(!target||target.disabled||disposed)return
  const k=target.dataset.as!,step=current(),entry=s.entries[s.step],v=step?.variants[s.variant]
  if(k.startsWith('step-'))selectStep(Number(k.slice(5)))
  else if(k==='print'){window.print();return}
  else if(k==='new'&&s.verdict){s=fresh(id,s.variant?0:1);message='';status='info';pendingFinal='';focus='step-0'}
  else if(k==='resume')selectStep(s.entries.findIndex(x=>!x.passed))
  else if(k==='next'&&entry){
   if(!entry.passed)event('Переход без зачёта',t(step.title),'info')
   selectStep(s.step+1)
  }
  else if(entry&&step&&v){
   if(k.startsWith('method-')&&!entry.method){
    const correct=k==='method-true'
    entry.method=correct
    if(!correct)entry.attempts=Math.min(10000,entry.attempts+1)
    feedback(t(correct?ui.methodOK:step.diagnosis),correct?'pass':'retry')
    event(t(ui.selectedMethod)+' · '+t(step.title),t(correct?step.correct:step.wrong),correct?'pass':'retry')
    focus=correct?'read-0':k
   }else if(k.startsWith('read-')&&entry.method){
    const i=Number(k.slice(5))
    if(i>=0&&i<v.values.length){entry.mask|=1<<i;feedback(t(ui.read)+' · '+t(step.labels[i])+': '+val(v.values[i],step.units)+(step.units==='mm'?' '+t(ui.mm):''));event(t(ui.measurements),t(step.labels[i])+': '+val(v.values[i],step.units),'info');const next=step.labels.findIndex((_,j)=>!(entry.mask&(1<<j)));focus=next<0?'answer':'read-'+next}
   }else if(k==='hint'&&entry.mask===allMask(step,v)&&!entry.passed){
    entry.hints=Math.min(10000,entry.hints+1);feedback(t(step.hint));event(t(ui.hint),t(step.title),'info');focus='hint'
   }
  }
  save();render()
 }
 function input(ev:Event){
  const target=ev.target as HTMLInputElement,entry=s.entries[s.step]
  if(!entry||entry.passed)return
  if(target.id==='as-answer'){entry.answer=target.value.slice(0,24);save()}
  else if(target.name==='decision'&&decisions.includes(target.value as Decision)){entry.decision=target.value as Decision;save()}
 }
 function change(ev:Event){
  const target=ev.target as HTMLInputElement
  if(target.name==='overall'&&decisions.includes(target.value as Decision))pendingFinal=target.value as Decision
 }
 function submit(ev:Event){
  const f=ev.target as HTMLFormElement
  if(!f.matches('.as-calc,.as-final'))return
  ev.preventDefault()
  if(f.matches('.as-final')&&s.entries.every(x=>x.passed)){
   const correct=overall(lesson.steps.map(x=>result(x,x.variants[s.variant]).decision))
   if(pendingFinal===correct){
    s.verdict=correct;feedback(t(ui.correct),'pass');event(t(ui.overallLog),t(ui[correct]),'pass')
   }else{feedback(t(ui.wrongFinal),'retry');event(t(ui.overallLog),pendingFinal?t(ui[pendingFinal]):'', 'retry')}
  }else{
   const st=current(),entry=s.entries[s.step],v=st?.variants[s.variant]
   if(!st||!entry||!v||entry.passed||!entry.method||entry.mask!==allMask(st,v))return
   const form=new FormData(f)
   entry.answer=String(form.get('answer')??'').slice(0,24)
   const decision=String(form.get('decision')??'')
   entry.decision=decisions.includes(decision as Decision)?decision as Decision:''
   entry.attempts=Math.min(10000,entry.attempts+1)
   const calculationOK=accepts(entry.answer,st,v),decisionOK=entry.decision===result(st,v).decision
   entry.passed=calculationOK&&decisionOK
   feedback(t(entry.passed?ui.correct:calculationOK?ui.retryDecision:ui.retryCalc),entry.passed?'pass':'retry')
   event(t(ui.calcLog)+' · '+t(st.title),entry.answer+' · '+(entry.decision?t(ui[entry.decision]):''),entry.passed?'pass':'retry')
   focus=entry.passed?'next':'answer'
  }
  save();render()
 }
 root.addEventListener('click',click);root.addEventListener('input',input);root.addEventListener('change',change);root.addEventListener('submit',submit)
 render();save()
 return ()=>{disposed=true;root.removeEventListener('click',click);root.removeEventListener('input',input);root.removeEventListener('change',change);root.removeEventListener('submit',submit);root.replaceChildren()}
}
