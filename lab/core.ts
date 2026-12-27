export type OriginalLessonId='runout'|'total'|'flatness'|'parallelism'|'position'|'intro'|'straightness'|'roundness'|'cylindricity'|'profileLine'|'profileSurface'|'datums'|'perpendicularity'|'angularity'|'concentricity'|'symmetry'|'shaftMMC'|'lmc'
export type FoundationId='measureUnits'|'readInstrument'|'repeatMeasure'|'conformity'
export type AssessmentId='checkpoint1'|'checkpoint2'|'checkpoint3'|'checkpoint4'|'checkpoint5'|'checkpoint6'|'capstone'
export type LessonId=OriginalLessonId|FoundationId|AssessmentId
export type Outcome='pass'|'retry'|'info'
export interface LabEvent {
 step:string
 detail:string
 outcome:Outcome
}
export interface LessonContext {
 id:LessonId
 mode:'study'|'explore'
 saved:unknown
 reducedMotion:boolean
 enteredFromCatalog?:boolean
 save:(snapshot:unknown)=>void
 log:(event:LabEvent)=>void
 progress:(percent:number,summary:string)=>void
 navigate:(id:LessonId,mode?:'study'|'explore')=>void
 signal:AbortSignal
}
export type Dispose=()=>void
export type Mount=(root:HTMLElement,ctx:LessonContext)=>Dispose|Promise<Dispose>
export interface LessonDefinition{
 id:LessonId
 revision:number
 page:number
 title:string
 objective:string
 station:string
 methods:string[]
 sources:string[]
 load:()=>Promise<{mount:Mount}>
}
