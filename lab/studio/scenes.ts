import type {LessonId} from '../core'
import {defaults} from '../runout/physics'
import {fresh} from '../form/physics'
import {choices} from '../fundamentals/model'
import {presets,model,type P} from '../geometry/model'
import {contact} from '../planes/model'

type Camera={dispose:()=>void,redraw:()=>void,view:(plan:number,animate:boolean)=>void}
type Scene={key:string,name:string,title:string,caption:string,lesson:LessonId,plans:string[]}
export const catalogue:Scene[]=[
 {key:'dial',name:'Индикатор',title:'Стрелочный индикатор',caption:'Цена деления 0,01 мм. Оборот большой стрелки соответствует перемещению штока на 1 мм.',lesson:'runout',plans:['Циферблат','Касание','Весь стенд']},
 {key:'shaft',name:'Оправка',title:'Оправка между центрами',caption:'Контактный шарик Ø3 мм касается стальной оправки Ø20 мм. Ось вращения задают два центра.',lesson:'total',plans:['Наконечник','Весь стенд','Циферблат']},
 {key:'ruby',name:'КИМ',title:'Координатно-измерительная машина',caption:'Рубиновый шарик Ø2 мм касается вершины пластины. При осмотре можно приблизить щуп и повернуть вид.',lesson:'flatness',plans:['Касание','Пластина','Вся КИМ']},
 {key:'round',name:'Кругломер',title:'Кругломер с поворотным столом',caption:'При измерении круглости проверяют одно поперечное сечение. Изменения формы в 3D увеличены в 40 раз.',lesson:'roundness',plans:['Рабочий стол','Вся установка']},
 {key:'rail',name:'Профилометр',title:'Измерение прямолинейности',caption:'Наконечник идёт по одной дорожке на верхней грани. Изменения формы в 3D увеличены в 40 раз.',lesson:'straightness',plans:['Измерительная линия','Вся установка']},
 {key:'profile',name:'Профиль',title:'Касание криволинейной поверхности',caption:'На гребне направление нормали меняется. Оно задаёт линию от точки касания к центру шарика.',lesson:'profileSurface',plans:['Профиль','Касание']},
 {key:'wall',name:'Боковая грань',title:'Боковой щуп КИМ',caption:'Горизонтальный щуп касается боковой поверхности. По крайним координатам проверяем её перпендикулярность основанию.',lesson:'perpendicularity',plans:['Касание','Общий вид']},
 {key:'gauge',name:'Калибр',title:'Палец и контрольное кольцо',caption:'При требовании максимума материала кольцо задаёт границу Ø10,100 мм. Цветная полоса показывает результат проверки.',lesson:'shaftMMC',plans:['Посадка','Без кольца','Упор']},
 {key:'bore',name:'Втулка',title:'Стальная втулка',caption:'В одном сечении сравнивают центры наружной окружности и отверстия. Внутренний диаметр 10 мм, наружный 20 мм.',lesson:'concentricity',plans:['Деталь','Точки измерения']},
 {key:'fixture',name:'Опоры',title:'Установка по трём базам',caption:'Три опоры под нижней гранью, две сбоку и одна у торца исключают шесть свободных движений детали.',lesson:'datums',plans:['На опорах','До установки','У всех упоров']}
]
export async function mountCamera(key:string,root:HTMLElement):Promise<Camera>{
 if(key==='dial'||key==='shaft'){
  const {createBench}=await import('../bench/scene')
  const rig=await createBench(root)
  const order=key==='dial'?['dial','contact','whole'] as const:['contact','whole','dial'] as const
  rig.update(defaults,0,155)
  return {...rig,view:(i,animate)=>rig.focus(order[i],!animate)}
 }
 if(key==='ruby'){
  const {buildBench}=await import('../planes/bench')
  const rig=buildBench(root),p=contact(0,4)
  rig.update(0,4,0,{x:p.x,y:p.y,z:10+p.h/1000})
  return {...rig,view:(i,animate)=>rig.focus((['contact','part','full'] as const)[i],animate)}
 }
 if(key==='round'||key==='rail'){
  const {instrument}=await import('../form/station')
  const s=fresh(key==='round'?'roundness':'straightness',true)
  s.aligned=true;s.at=key==='round'?48:50;s.view='detail'
  const rig=await instrument(root,s)
  return {...rig,view:i=>{s.view=i?'station':'detail';rig.update(s);rig.home()}}
 }
 if(key==='profile'||key==='wall'){
  const {buildBench}=await import('../geometry/bench')
  const id=key==='profile'?'profileSurface':'perpendicularity'
  const c=presets(id)[0].config,m=model(id,c),index=key==='profile'?5:1
  const rig=buildBench(root,id,c,m,()=>{})
  const point=m.contacts[index],tip=point.point.map((n,i)=>n+point.normal[i]) as P
  rig.update(c,m,index,0,tip)
  return {...rig,view:(i,animate)=>rig.setFocus(key==='wall'?i===0:i===1,animate)}
 }
 const {buildStage}=await import('../fundamentals/stage')
 const k=key==='bore'?'concentricity':key==='fixture'?'datums':'shaftMMC'
 const rig=buildStage(root,k,true)
 return {...rig,view:i=>{
  const step=k==='datums'?[1,0,3][i]:k==='concentricity'?i*2:i===1?2:3
  rig.update(choices[k][k==='shaftMMC'&&i===2?1:0],step)
  rig.reset()
 }}
}
