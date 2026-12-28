import type {Dispose,LabEvent} from '../core'
import {lessonText} from '../language'
import {displayFixed} from '../decimal'
import {diagram} from './diagram'
import {ui,isOriginalId,lessons,restore,fresh,solve,answerMatches,orderedOptions,type OriginalLessonId} from './model'
import './style.css'

export interface TransferContext{
 id:string
 saved:unknown
 signal:AbortSignal
 save:(state:unknown)=>void
 log:(event:LabEvent)=>void
 complete:(summary:string)=>void
 mastered?:boolean
 offerRestart?:(restart?:()=>void)=>void
}
const t=lessonText
function el<K extends keyof HTMLElementTagNameMap>(tag:K,content?:string,cls?:string):HTMLElementTagNameMap[K]{
 const n=document.createElement(tag)
 if(content!==undefined){
  for(const part of t(content).split(/(\u2066[^\u2069]+\u2069)/u)){
   if(part.startsWith('\u2066')&&part.endsWith('\u2069')){
    const formula=document.createElement('bdi')
    formula.dir='ltr';formula.className='tr-formula';formula.textContent=part.slice(1,-1);n.append(formula)
   }else n.append(document.createTextNode(part))
  }
 }
 if(cls)n.className=cls
 return n
}
const fmt=(n:number,unit:'mm'|'count')=>unit==='count'?String(n):displayFixed(n/1000,3).replace('-', '−')
const inlineNumber=(n:number,unit:'mm'|'count')=>{
 const s=el('bdi',fmt(n,unit),'tr-number');s.dir='ltr';return s
}
const append=(target:HTMLElement,...children:Node[])=>{target.append(...children);return target}
export const mountTransfer=(root:HTMLElement,ctx:TransferContext):Dispose=>{
 if(!isOriginalId(ctx.id)){root.append(el('p',ui.unknown));return ()=>{}}
 const id:OriginalLessonId=ctx.id
 const L=lessons[id]
 let s=restore(id,ctx.saved)
 let feedback=''
 let feedbackStyle:'ok'|'bad'|''=''
 let wrong=new Set<number>()
 let wrongDecision=false
 let focusTarget:string|undefined
 const article=el('article',undefined,'tr-card')
 article.setAttribute('aria-labelledby','tr-heading')
 root.replaceChildren(article)
 const safe=()=>!ctx.signal.aborted
 const save=()=>{if(safe())ctx.save(structuredClone(s))}
 const log=(step:string,detail:string,outcome:LabEvent['outcome'])=>{if(safe())ctx.log({step:t(step),detail:t(detail),outcome})}
 const setFeedback=(msg:string,kind:'ok'|'bad')=>{feedback=t(msg);feedbackStyle=kind}
 function spanText(label:string,value:string){
  const p=el('span');p.append(el('b',label),document.createTextNode(' '+value));return p
 }
 function button(label:string,action:()=>void,kind='tr-primary'){
  const b=el('button',label,kind);b.type='button';b.addEventListener('click',()=>{if(safe())action()});return b
 }
 function radioChoice(options:string[],value:number|null,name:'method'|'reason',readOnly=false){
  const fs=el('fieldset',undefined,'tr-choices')
  const l=el('legend', name==='method'?ui.methodHelp:ui.why);fs.append(l)
  for(const i of orderedOptions(id,s.variant,name)){
   const row=el('label',undefined,'tr-choice')
   const input=el('input')
   input.type='radio';input.name='tr-'+name;input.value=String(i);input.checked=value===i;input.disabled=readOnly
   input.addEventListener('change',()=>{
    if(!safe())return
    s[name]=i;save()
   })
   row.append(input,el('span',options[i]))
   fs.append(row)
  }
  return fs
 }
 function status(parent:HTMLElement){
  const out=el('div',undefined,'tr-feedback '+(feedbackStyle==='ok'?'tr-ok':feedbackStyle==='bad'?'tr-bad':''))
  out.setAttribute('role','status');out.setAttribute('aria-live','polite')
  out.textContent=feedback;if(feedback){out.tabIndex=-1;out.dataset.trFeedback='true'}parent.append(out)
 }
 function hint(parent:HTMLElement,stage:number,text:string){
  const d=el('details',undefined,'tr-hint');d.append(el('summary',ui.hint),el('p',text))
  d.open=s.usedHints.includes(stage)
  d.addEventListener('toggle',()=>{
   if(!safe()||!d.open||s.usedHints.includes(stage))return
   s.usedHints.push(stage);s.hints=s.usedHints.length;save()
   log(ui.hintOpened,text,'info')
   const count=article.querySelector<HTMLElement>('[data-tr-hints]')
   if(count)count.textContent=String(s.hints)
  })
  parent.append(d)
 }
 function heading(label:string,active=false){
  const h=el('h3',label)
  if(active){h.tabIndex=-1;h.dataset.trActive='true'}
  return h
 }
 function repeatScenario(variant:0|1){
  if(!safe())return
  const same=variant===s.variant
  s=fresh(id,variant)
  wrong.clear();wrongDecision=false;feedback='';feedbackStyle=''
  log(same?'Пройти заново':ui.newVariant,t(ui.scenario)+' '+(variant+1),'info')
  save();focusTarget='heading';render()
 }
 function render(){
  if(!safe())return
  ctx.offerRestart?.(s.stage===4?()=>repeatScenario(s.variant):undefined)
  const scenario=L.scenarios[s.variant],answer=solve(id,s.variant)
  article.replaceChildren()
  const head=el('header',undefined,'tr-head')
  const eyebrow=el('p',t(ui.scenario)+' '+(s.variant+1),'tr-eyebrow')
  const h=el('h2',ui.title);h.id='tr-heading';head.append(eyebrow,h,el('p',ui.subtitle))
  const metrics=el('div',undefined,'tr-metrics')
  const hcount=el('strong',String(s.hints));hcount.dataset.trHints='true'
  metrics.append(spanText(ui.attempts,String(s.attempts)),append(el('span'),el('b',ui.hints),document.createTextNode(' '),hcount))
  head.append(metrics)
  article.append(head)
  const steplist=el('ol',undefined,'tr-steps')
  const labels=[ui.method,ui.measure,ui.calc,ui.explain]
  labels.forEach((label,i)=>{
   const li=el('li',label)
   const track= i===s.stage?'active':i<s.stage?(s.skipped.includes(i)?'pending':'done'):'pending'
   li.classList.add('tr-'+track)
   if(i===s.stage)li.setAttribute('aria-current','step')
   steplist.append(li)
  })
  article.append(steplist)
  const body=el('div',undefined,'tr-layout')
  const visual=el('aside',undefined,'tr-visual')
  visual.append(el('h3',ui.variantDesc),diagram(id),el('p',ui.diagram,'tr-caption'),el('p',L.question,'tr-condition'),el('p',ui.scope,'tr-scope'),el('p',ui.eq,'tr-scope'))
  body.append(visual)
  const workspace=el('section',undefined,'tr-work')
  if(s.stage===0){
   workspace.append(heading(ui.method,true),radioChoice(L.methods,s.method,'method'))
   workspace.append(button(ui.checkMethod,()=>{
    if(s.method===null){setFeedback(ui.wrongRequired,'bad');focusTarget='feedback';render();return}
    s.attempts++
    if(s.method!==0){
     log(ui.planLog,L.methods[s.method],'retry');setFeedback(ui.methodWrong,'bad');save();focusTarget='feedback';render();return
    }
    log(ui.planLog,L.methods[0],'pass');s.stage=1;setFeedback(ui.methodRight,'ok');save();focusTarget='heading';render()
   }))
   hint(workspace,0,L.methodHint)
   status(workspace)
  }else{
   const methodDone=el('p',s.skipped.includes(0)?'Не зачтено · '+t(L.methods[0]):L.methods[0],s.skipped.includes(0)?'tr-caption':'tr-plan-done');methodDone.setAttribute('aria-label',t(ui.method));workspace.append(methodDone)
   workspace.append(heading(ui.measure,s.stage===1))
   if(s.stage===1)workspace.append(el('p',ui.measureHelp))
   const table=el('table',undefined,'tr-readings')
   const header=el('thead'),hr=el('tr')
   hr.append(el('th',ui.point))
   for(const key of L.headers){const th=el('th',key);th.scope='col';if(/^[^а-яё]+$/i.test(key))th.dir='ltr';hr.append(th)}
   if(s.stage===1){const th=el('th',ui.measure);th.scope='col';hr.append(th)}
   header.append(hr);table.append(header)
   const tb=el('tbody')
   scenario.rows.forEach((r,i)=>{
    const row=el('tr'),label=el('th',scenario.rowNames[i]);label.scope='row';if(/^[^а-яё]+$/i.test(scenario.rowNames[i]))label.dir='ltr';row.append(label)
    const done=s.recorded.includes(i)
    for(const v of r){
     const td=el('td')
     td.append(done||s.skipped.includes(1)?inlineNumber(v,id==='datums'?'count':'mm'):document.createTextNode('—'))
     row.append(td)
    }
    if(s.stage===1){
     const td=el('td')
     if(done)td.append(el('span',ui.recorded,'tr-recorded'))
     else {
      const b=button(ui.read,()=>{
       s.recorded.push(i);log(ui.readingLog,t(scenario.rowNames[i])+': '+r.map(v=>fmt(v,id==='datums'?'count':'mm')).join(' / '),'info')
       if(s.recorded.length===scenario.rows.length){s.stage=2;setFeedback(ui.measureComplete,'ok');focusTarget='heading'}
       else {
        const next=scenario.rows.findIndex((_,j)=>!s.recorded.includes(j))
        focusTarget='read'+next
       }
       save();render()
      },'tr-secondary');b.dataset.trRead=String(i);b.setAttribute('aria-label',t(ui.read)+' · '+t(scenario.rowNames[i]))
      td.append(b)
     }
     row.append(td)
    }
    tb.append(row)
   })
   table.append(tb); workspace.append(append(el('div',undefined,'tr-table-wrap'),table))
   if(s.skipped.includes(1))workspace.append(el('p','Показаны исходные данные модели, а не ваши измерения.','tr-caption'))
   if(s.stage===1)status(workspace)
   if(s.stage>=2){
    workspace.append(heading(ui.calc,s.stage===2))
    if(s.stage===2)workspace.append(el('p',ui.calcHelp))
    const form=el('form',undefined,'tr-calc')
    form.noValidate=true
    L.fields.forEach((field,i)=>{
     const label=el('label',field.label,'tr-field')
     if(s.stage===2){
      const input=el('input')
      input.type='text';input.inputMode=field.unit==='count'?'numeric':'decimal'
      input.dir='ltr';input.autocomplete='off';input.maxLength=20;input.value=s.answers[i]
      input.required=true;input.dataset.trAnswer=String(i)
      input.setAttribute('aria-invalid',String(wrong.has(i)))
      input.addEventListener('input',()=>{
       if(!safe())return
       s.answers[i]=input.value;wrong.delete(i);input.setAttribute('aria-invalid','false');save()
      })
      label.append(input)
     }else label.append(inlineNumber(answer.values[i],field.unit))
     form.append(label)
    })
    const ds=el('fieldset',undefined,'tr-choices')
    ds.append(el('legend',ui.decision))
    const order=['pass','fail'] as const
    for(const choice of order){
     const row=el('label',undefined,'tr-choice')
     const input=el('input');input.type='radio';input.name='tr-decision';input.value=choice
     input.checked=s.decision===choice;input.disabled=s.stage>=3
     input.setAttribute('aria-invalid',String(wrongDecision))
     input.addEventListener('change',()=>{
      if(!safe())return
      s.decision=choice;wrongDecision=false
      for(const r of ds.querySelectorAll('input'))r.setAttribute('aria-invalid','false')
      save()
     })
     row.append(input,el('span',ui[choice]));ds.append(row)
    }
    form.append(ds)
    if(s.stage===2){
     const submit=el('button',ui.check,'tr-primary');submit.type='submit';form.append(submit)
     form.addEventListener('submit',e=>{
      e.preventDefault();if(!safe())return
      if(s.answers.some(x=>!x.trim())||s.decision===null){
       setFeedback(ui.wrongRequired,'bad');focusTarget='feedback';render();return
      }
      s.attempts++
      wrong=new Set(s.answers.flatMap((a,i)=>answerMatches(a,answer.values[i],L.fields[i].unit)?[]:[i]))
      wrongDecision=s.decision!==(answer.pass?'pass':'fail')
      const detail=s.answers.join(' / ')+' · '+t(ui[s.decision])
      if(wrong.size||wrongDecision){
       log(ui.answerLog,detail,'retry')
       setFeedback(wrong.size?ui.calcWrong:ui.decisionWrong,'bad')
       focusTarget=wrong.size?'answer'+[...wrong][0]:'feedback'
       save();render();return
      }
      s.stage=3;log(ui.answerLog,detail,'pass');setFeedback(ui.numberRight,'ok');save();focusTarget='heading';render()
     })
    }
    workspace.append(form)
    if(s.skipped.includes(2))workspace.append(el('p','Показан пример расчёта. Ответ не зачтён.','tr-caption'))
    if(s.stage===2){hint(workspace,2,L.calcHint);status(workspace)}
   }
   if(s.stage>=3){
    workspace.append(heading(ui.explain,s.stage===3))
    workspace.append(radioChoice(L.reasons,s.reason,'reason',s.stage===4))
    if(s.stage===3){
     workspace.append(button(ui.checkReason,()=>{
      if(s.reason===null){setFeedback(ui.wrongRequired,'bad');focusTarget='feedback';render();return}
      s.attempts++
      if(s.reason!==0){
       log(ui.reasonLog,L.reasons[s.reason],'retry');setFeedback(ui.reasonWrong,'bad');save();focusTarget='feedback';render();return
      }
      s.stage=4;log(ui.reasonLog,L.reasons[0],'pass')
      const detail=t(ui.summary)+' · '+t(ui.attempts)+' '+s.attempts+' · '+t(ui.hints)+' '+s.hints
      if(!s.skipped.length){log(ui.completedLog,detail,'pass');setFeedback(ui.summary,'ok')}
      save();focusTarget='complete';render()
      if(safe()&&!s.skipped.length)ctx.complete(detail)
     }))
     hint(workspace,3,L.reasonHint);status(workspace)
    }else{
     const complete=el('section',undefined,'tr-finish');const title=el('h3',s.skipped.length?'Задание не зачтено':ui.complete);title.tabIndex=-1;title.dataset.trComplete='true'
     complete.append(title,el('p',s.skipped.length?'Есть незавершённые этапы. Вернитесь к ним для зачёта.':ui.summary),el('h4',ui.solved),el('p',L.calcHint),el('p',L.reasons[0]),el('p',ui.retryHelp))
     if(s.skipped.length)complete.append(button('Повторить этот вариант',()=>{
      s=fresh(id,s.variant);wrong.clear();wrongDecision=false;feedback='';feedbackStyle='';save();focusTarget='heading';render()
     }))
     complete.append(button(ui.retry,()=>repeatScenario(s.variant===0?1:0),'tr-secondary'))
     workspace.append(complete)
    }
   }
  }
  if(s.stage<4){
   workspace.append(button('Далее без зачёта',()=>{
    const skipped=s.stage
    if(skipped>=4)return
    s.skipped.push(skipped)
    log('Переход без зачёта',labels[skipped],'info')
    s.stage=(skipped+1) as typeof s.stage;feedback='';feedbackStyle='';wrong.clear();wrongDecision=false
    save();focusTarget=s.stage===4?'complete':'heading';render()
   },'tr-secondary'))
  }
  body.append(workspace);article.append(body)
  if(focusTarget){
   const key=focusTarget;focusTarget=undefined
   const target=key==='heading'?article.querySelector<HTMLElement>('[data-tr-active]'):key==='complete'?article.querySelector<HTMLElement>('[data-tr-complete]'):
    key==='feedback'?article.querySelector<HTMLElement>('[data-tr-feedback]'):key.startsWith('read')?article.querySelector<HTMLElement>('[data-tr-read="'+key.slice(4)+'"]'):
    key.startsWith('answer')?article.querySelector<HTMLElement>('[data-tr-answer="'+key.slice(6)+'"]'):null
   target?.focus({preventScroll:false})
  }
 }
 if(s.stage===1&&s.recorded.length===L.scenarios[s.variant].rows.length){s.stage=2;save()}
 render()
 // An interrupted save between verification and shell completion can be recovered.
 if(!ctx.mastered&&s.stage===4&&!s.skipped.length)queueMicrotask(()=>{if(s.stage===4&&!s.skipped.length&&safe())ctx.complete(t(ui.summary)+' · '+t(ui.attempts)+' '+s.attempts+' · '+t(ui.hints)+' '+s.hints)})
 const dispose=()=>{if(article.parentElement===root)article.remove()}
 ctx.signal.addEventListener('abort',dispose,{once:true})
 return dispose
}
