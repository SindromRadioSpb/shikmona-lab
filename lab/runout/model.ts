import {displayFixed} from '../decimal'
import {type Exercise, type Station, type Measurements, defaults, evaluate, isExercise, stations, trace, parseAnswer} from './physics'

export type Camera='whole'|'dial'|'contact'|'diagram'
export type Decision='pass'|'fail'|''
export type LessonMode='study'|'explore'
export type State={
 version:1
 total:boolean
 mode:LessonMode
 params:Exercise
 camera:Camera
 x:Station
 deg:number
 recorded:Station[]
 pending:number|null
 answer:string
 decision:Decision
 verified:boolean
 completed:boolean
}
export const fmt=(n:number)=> displayFixed(n/1000,3).replace('-','−')
export const place=(x:number)=>x===0?'0':x>0?'+'+x:'−'+Math.abs(x)
export const title=(total:boolean)=>total?'Полное радиальное биение':'Круговое радиальное биение'
export function fresh(total:boolean,mode:LessonMode):State{
 return {version:1,total,mode,params:{...defaults},camera:'whole',x:-80,deg:0,recorded:[],pending:null,answer:'',decision:'',verified:false,completed:false}
}
export function records(s:State): Measurements {
 const values:Measurements={}
 for(const x of s.recorded)values[x]=trace(s.params,x)
 return values
}
export function accept(answer:string,decision:Decision,delta:number,limit:number){
 return Math.abs(parseAnswer(answer)-delta)<1e-6&&decision===(delta<=limit?'pass':'fail')
}
export function restore(value:unknown,total:boolean,mode:LessonMode):State{
 const fallback=fresh(total,mode)
 if(!value||typeof value!=='object')return fallback
 const s=value as State
 if(s.version!==1||s.total!==total||s.mode!==mode||!isExercise(s.params)||!stations.includes(s.x))return fallback
 if(!Number.isInteger(s.deg)||s.deg<0||s.deg>360||!['whole','dial','contact','diagram'].includes(s.camera))return fallback
 if(!Array.isArray(s.recorded)||s.recorded.length>3||!s.recorded.every(n=>stations.includes(n)))return fallback
 if(s.pending!==null&&(!Number.isInteger(s.pending)||s.pending<0||s.pending>=360||s.pending!==s.deg||s.recorded.includes(s.x)))return fallback
 if(!['','pass','fail'].includes(s.decision)||typeof s.answer!=='string'||s.answer.length>20)return fallback
 if(mode==='study'&&(Object.keys(defaults) as Array<keyof Exercise>).some(k=>s.params[k]!==defaults[k]))return fallback
 const result=evaluate(total,s.x,records(s))
 const verified=s.verified===true&&!!result&&accept(s.answer,s.decision,result.delta,s.params.limit)
 return {...fallback,params:{eccentricity:s.params.eccentricity,rise:s.params.rise,limit:s.params.limit},
  camera:s.camera,x:s.x,deg:s.deg,recorded:[...new Set(s.recorded)],pending:s.pending,answer:s.answer,
  decision:s.decision,verified,completed:verified&&s.completed===true}
}

export function guide(total:boolean){
 return total?{
  intro:'Три окружности могут пройти проверку по отдельности, а поверхность целиком — нет. Проверьте это на той же оправке.',
  why:'Представьте две трубы, одна внутри другой. Между ними должна поместиться вся проверяемая поверхность. Общая ось труб проходит через центры стенда.',
  action:'Запишите по одному обороту в каждом из трёх положений щупа. Ноль шкалы останется общим.',
  prompt:'Каков размах по всему участку?',
  tip:'Среди всех трёх кривых найдите самый высокий пик и самую глубокую впадину. Они могут находиться в разных сечениях.',
  transfer:'Почему нельзя заново обнулять индикатор в каждом сечении?',
  choices:['Потеряем разницу высот между сечениями','Изменится скорость вращения'],
  right:1,
  retry:'Посмотрите, насколько одна кривая выше другой. Отдельное обнуление сдвинет каждую кривую на свою величину.',
  closing:'Общий ноль позволяет заметить изменение радиуса вдоль оси. Отдельные размахи эту разницу скрывают.',
 }:{
  intro:'Оправка — стержень между двумя опорами. Её поперечный срез круглый. Почему же при вращении стрелка может колебаться?',
  why:'Сечение — мысленный срез поперёк стержня. Зона допуска ограничена двумя окружностями вокруг оси вращения. Между ними должна поместиться линия среза.',
  action:'Выберите вид «Индикатор» и нажмите «Измерить за оборот». Щуп останется в выбранном сечении.',
  prompt:'Каков размах в этом сечении?',
  tip:'Вычтите наименьший отсчёт из наибольшего. Это весь путь стрелки от одной крайней отметки до другой.',
  transfer:'Доказывает ли этот оборот, что вся поверхность в допуске?',
  choices:['Да, форму уже проверили','Нет, проверено только одно сечение'],
  right:2,
  retry:'Сдвиньте мысленно щуп вдоль оправки. Радиус там может оказаться другим.',
  closing:'Даже с круглым сечением стрелка движется, если центр смещён относительно оси вращения. Остальные сечения требуют отдельной проверки.',
 }
}
