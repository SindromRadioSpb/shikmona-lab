// Stable metadata is separate from the displayed language of the historic event.
export type AttemptKind='tolerance'|'assessment'
export type AttemptOutcome='pass'|'retry'|'info'
export type Attempt={method:string,source:string,response:string,feedback:string,kind?:AttemptKind,stepIndex?:number,outcome?:AttemptOutcome}

// Recover indices from v0.8.0 records whose human-readable labels were saved
// before metadata was added. RegExp literals are intentionally never localized.
const toleranceLabel=/^(?:Допуск|Tolerance|סבולת)\s+(\d+)$/u
const assessmentLabel=/^(?:Зачёт|Assessment|Pass|Test|מבחן|מבחן מסכם|השלמה בהצלחה)\s+(\d+)$/u
const approved=/^(?:Верно|Correct|נכון)$/u
export function attemptMeta(a:Attempt, currentHint?:string){
 const t=toleranceLabel.exec(a.method),e=assessmentLabel.exec(a.method)
 const kind=a.kind==='tolerance'||a.kind==='assessment'?a.kind:t?'tolerance':e?'assessment':undefined
 const index=Number.isInteger(a.stepIndex)&&a.stepIndex!>=0?a.stepIndex!:(t||e)?Number((t||e)![1])-1:undefined
 const outcome=a.outcome==='pass'||a.outcome==='retry'||a.outcome==='info'?a.outcome:(kind==='assessment'?(approved.test(a.feedback)?'pass':'retry'):kind==='tolerance'&&currentHint!==undefined&&a.feedback===currentHint?'retry':'info')
 return {kind,index,outcome}
}
