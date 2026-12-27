import {displayFixed} from '../decimal'
export const ids = ['intro','datums','concentricity','shaftMMC','lmc'] as const
export type Task = typeof ids[number]
// All linear input values in integer micrometres. No limits are checked on formatted strings.
export type Inputs={x:number,y:number,d:number}
export type Preset=Inputs & {name:string}
export type Axis='x'|'y'|'d'
type Slider=[Axis,string,number,number,number]
const item=(name:string,x=0,y=0,d=10000):Preset=>({name,x,y,d})
const offsets:Slider[]=[['x','Смещение по X',-120,120,5],['y','Смещение по Y',-120,120,5]]
export const controls:Record<Task,Slider[]>={
 intro:[['d','Толщина у краёв',9850,10150,5],['x','Выступ в середине',-100,100,5]],
 datums:[],
 concentricity:offsets,
 shaftMMC:[['d','Диаметр пальца',9870,10030,5],...offsets],
 lmc:[['d','Диаметр отверстия',9970,10130,5],['x','Сдвиг к правому краю',-140,140,5]]
}
export const choices:Record<Task,Preset[]>={
 intro:[item('Выпуклая поверхность',70,0,9980),item('Плоская, но толстая',0,0,10120),item('Ровно на границе',-50),item('Всё в допуске',20)],
 datums:[item('Без опор'),item('Только A'),item('После A и B'),item('Установка A, B и C')],
 concentricity:[item('Смещённое отверстие',30,40),item('Общий центр'),item('Касание границы',-40),item('Внутри зоны',-15,20)],
 shaftMMC:[item('Сборка с зазором',45,60,9940),item('Наибольший палец',45,60),item('Касание кольца',60,80,9900),item('Слишком тонкий палец',0,0,9880)],
 lmc:[item('Тонкая стенка',80,0,10060),item('Предельное касание',50,0,10100),item('Сдвиг от края',-110,0,10050),item('Меньшее отверстие',80)]
}
export const mm=(u:number,n=3)=>displayFixed(u/1000,n).replace('-','−')
export const sq=(u:number)=>u<0?'('+mm(u)+')²':mm(u)+'²'
export const axes=['Сдвиг X','Сдвиг Y','Сдвиг Z','Поворот X','Поворот Y','Поворот Z']
// Workpiece 80 × 50 mm. Positions of the centres of physical contact pads.
export const supports=[ [[-28,-14],[28,-14],[0,17]], [[-24,-28],[24,-28]], [[-43,0]] ] as const
export const offsetsFor=(step:number)=>({x:step<3?3:0,y:step<2?3:0,z:step<1?11:0})
export const travel=4
export const turn=.05
export const stages=[
 {id:'',locks:[],caption:'Свободная деталь может смещаться вдоль X, Y и Z и вращаться вокруг каждой оси.'},
 {id:'A',locks:[2,3,4],caption:'Три нижние опоры задают плоскость A. Они удерживают деталь по Z и исключают повороты вокруг X и Y.'},
 {id:'B',locks:[2,3,4,1,5],caption:'Две боковые опоры задают направление вдоль X. Они убирают сдвиг по Y и поворот вокруг Z. Вдоль X деталь ещё скользит.'},
 {id:'C',locks:[2,3,4,1,5,0],caption:'Последний упор задаёт начало отсчёта по X. Свободных движений больше нет.'}
]
export function calculate(k:Task,{x,y,d}:Inputs){
 const r=Math.hypot(x,y),e=2*r
 const pin=k==='shaftMMC',hole=k==='lmc'
 const boundary=pin?10100:10200
 const min=pin?9900:10000,max=pin?10000:10100
 const size=k==='intro'?Math.min(d,d+x)>=9900&&Math.max(d,d+x)<=10100:d>=min&&d<=max
 const allowance=k==='concentricity'?80:boundary-d
 const fits=allowance>=0&&4*(x*x+y*y)<=allowance*allowance
 const height=Math.abs(x)
 const wall=(12000-d-2*x)/2
 const envelope=d+e
 const inZone=k==='intro'?height<=50:k==='datums'||fits
 const ok=inZone&&(!(pin||hole||k==='intro')||size)
 const answer=k==='intro'?height:k==='datums'?1:k==='concentricity'?e:pin?allowance:wall
 return {answer,inZone,ok,size,wall,allowance,boundary,min,max,envelope,r,e,height}
}
export function valid(k:Task,v:Inputs){
 if(!v)return false
 const ref=choices[k][0]
 return (['x','y','d'] as const).every(axis=>{
  const setting=controls[k].find(c=>c[0]===axis),n=v[axis]
  return setting?Number.isInteger(n)&&n>=setting[2]&&n<=setting[3]&&(n-setting[2])%setting[4]===0:n===ref[axis]
 })
}
export function accepts(k:Task,value:string,expected:number){
 const n=value.trim().replace(',','.')
 if(!/^(?:\d+|\d*\.\d+)$/.test(n))return false
 return Number(n)===(k==='datums'?expected:expected/1000)
}
