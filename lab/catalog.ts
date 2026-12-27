import {groups} from './groups'
import type {LessonDefinition} from './core'

const runout=()=>import('./runout')
const planes=()=>import('./planes')
const between=['mahr','mitutoyo','mandrel','runout','gps']
const plate=['prismo','stylus','gps','datums','flat','parallel','sampling']
const measurement=()=>import('./measurement')
const assessment=()=>import('./assessment')
// Keep retired units available only for journal backup and restore.
export const archiveCatalog:LessonDefinition[]=[
 {id:'measureUnits',page:0,revision:1,title:'Размер и единицы',objective:'Читать размеры, переводить единицы и находить пределы допуска.',station:'Чертёж и размер',methods:['Миллиметры и микрометры'],sources:['npl'],load:measurement},
 {id:'readInstrument',page:0,revision:1,title:'Как читать прибор',objective:'Выбирать инструмент и понимать его показание и разрешение.',station:'Измерительные приборы',methods:['Шкала и отсчёт'],sources:['npl'],load:measurement},
 {id:'repeatMeasure',page:0,revision:1,title:'Повторные измерения',objective:'Различать среднее, разброс и постоянное смещение показаний.',station:'Серия измерений',methods:['Повторяемость'],sources:['npl'],load:measurement},
 {id:'conformity',page:0,revision:1,title:'Неопределённость и решение',objective:'Учитывать интервал неопределённости при решении о соответствии.',station:'Оценка результата',methods:['Правило решения'],sources:['npl','jcgm'],load:measurement},
 {id:'checkpoint1',page:0,revision:1,title:'Контроль · Чертёж и установка',objective:'Связать чертёж, выбор баз и проверку линии.',station:'Накопительный практикум',methods:[],sources:['gps','datums'],load:assessment},
 {id:'checkpoint2',page:0,revision:1,title:'Контроль · Плоские грани',objective:'Самостоятельно выбрать проверку формы и ориентации.',station:'Накопительный практикум',methods:[],sources:['gps','datums'],load:assessment},
 {id:'checkpoint3',page:0,revision:1,title:'Контроль · Угол и профиль',objective:'Сопоставить нормаль, заданный профиль и измеренные сечения.',station:'Накопительный практикум',methods:[],sources:['gps','profile'],load:assessment},
 {id:'checkpoint4',page:0,revision:1,title:'Контроль · Тела вращения',objective:'Различить круглость, цилиндричность и концентричность.',station:'Накопительный практикум',methods:[],sources:['gps','round'],load:assessment},
 {id:'checkpoint5',page:0,revision:1,title:'Контроль · Вал и паз',objective:'Сравнить биение и положение средней плоскости.',station:'Накопительный практикум',methods:[],sources:['gps','runout'],load:assessment},
 {id:'checkpoint6',page:0,revision:1,title:'Контроль · Сборка и материал',objective:'Проверить условия размера, положения, максимума и минимума материала.',station:'Накопительный практикум',methods:[],sources:['gps','mmr'],load:assessment},
 {id:'capstone',page:0,revision:1,title:'Итоговая приёмка детали',objective:'Выбрать базирование и методы, провести контроль и оформить заключение.',station:'Инженерная работа',methods:[],sources:['gps','datums','mmr','jcgm'],load:assessment},
 {id:'intro',page:491,revision:1,title:'Как читать допуск',objective:'Отличить размер детали от отклонения её формы.',station:'Поверхность',methods:['Верхняя грань'],sources:["gps","gd","frame"],load:()=>import('./fundamentals')},
 {id:'datums',page:499,revision:1,title:'Базы и установка',objective:'Поставить деталь на опоры и исключить шесть свободных движений.',station:'Опоры 3–2–1',methods:['Система A, B, C'],sources:["datums","zeiss","common"],load:()=>import('./fundamentals')},
 {id:'straightness',page:492,revision:1,title:'Прямолинейность',objective:'Охватить линию на поверхности двумя параллельными прямыми.',station:'Линия',methods:['Свободная зона'],sources:["gps","form","straight"],load:()=>import('./form')},
 {id:'flatness',page:493,revision:1,title:'Плоскостность',objective:'Отделить неровность от общего наклона пластины.',station:'Плита и щуп КИМ',methods:['Сетка 3 × 3','Свободная зона'],sources:plate,load:planes},
 {id:'parallelism',page:500,revision:1,title:'Параллельность',objective:'Сравнить ту же поверхность с заданной базой A.',station:'Плита и щуп КИМ',methods:['Сетка 3 × 3','База A'],sources:plate,load:planes},
 {id:'perpendicularity',page:501,revision:1,title:'Перпендикулярность',objective:'Проверить боковую грань под углом 90° к базе.',station:'Грань',methods:['База A'],sources:["gps","datums","orientation"],load:()=>import('./geometry')},
 {id:'angularity',page:502,revision:1,title:'Наклон',objective:'Сравнить скос с заданным углом и найти ширину зоны.',station:'Скос 30°',methods:['База A'],sources:["gps","datums","orientation"],load:()=>import('./geometry')},
 {id:'profileLine',page:496,revision:1,title:'Профиль линии',objective:'Измерить отклонения по нормали к дуге в одном сечении.',station:'Профиль',methods:['Дуга'],sources:["gps","form","profile"],load:()=>import('./geometry')},
 {id:'profileSurface',page:497,revision:1,title:'Профиль поверхности',objective:'Узнать, где другие сечения выходят за границы зоны.',station:'Профиль',methods:['Три сечения'],sources:["gps","form","profile"],load:()=>import('./geometry')},
 {id:'roundness',page:494,revision:1,title:'Круглость',objective:'Охватить контур двумя окружностями с общим центром.',station:'Круглограмма',methods:['Одно сечение'],sources:["gps","form","round"],load:()=>import('./form')},
 {id:'cylindricity',page:495,revision:1,title:'Цилиндричность',objective:'Проверить всю поверхность между соосными цилиндрами.',station:'Вал',methods:['Общая ось'],sources:["gps","form","cylinder"],load:()=>import('./form')},
 {id:'concentricity',page:504,revision:1,title:'Концентричность',objective:'Сравнить центры двух окружностей в заданном сечении.',station:'Втулка',methods:['Центр A'],sources:["gps","location","centres"],load:()=>import('./fundamentals')},
 {id:'runout',page:503,revision:1,title:'Радиальное биение',objective:'Измерить размах показаний в одном сечении за оборот.',station:'Оправка между центрами',methods:['Индикатор','Один оборот'],sources:between,load:runout},
 {id:'total',page:507,revision:1,title:'Полное радиальное биение',objective:'Сохранить общий ноль и найти крайние показания по длине вала.',station:'Оправка между центрами',methods:['Индикатор','Три сечения'],sources:between,load:runout},
 {id:'symmetry',page:506,revision:1,title:'Симметричность',objective:'Сравнить середины паза с плоскостью симметрии детали.',station:'Паз',methods:['Срединная плоскость'],sources:["gps","location","datums","sym"],load:()=>import('./geometry')},
 {id:'position',page:505,revision:1,title:'Позиционный допуск',objective:'Проверить положение оси отверстия. Сравнить показания КИМ и высотомера.',station:'Пластина с отверстиями',methods:['10 разделов','Зачёт'],sources:['gps','datums','mmr','renishaw'],load:()=>import('./position')},
 {id:'shaftMMC',page:509,revision:1,title:'Максимум материала вала',objective:'Проверить диаметр пальца и прохождение через кольцо.',station:'Палец',methods:['Требование Ⓜ'],sources:["mmr","gps","mmrExamples"],load:()=>import('./fundamentals')},
 {id:'lmc',page:510,revision:1,title:'Минимум материала',objective:'Узнать, сколько материала осталось между отверстием и краем.',station:'Отверстие',methods:['Требование Ⓛ'],sources:["mmr","gps","mmrExamples"],load:()=>import('./fundamentals')}
]
export const catalog=groups.flatMap(g=>g.lessons.map(id=>{
 const lesson=archiveCatalog.find(d=>d.id===id)
 if(!lesson)throw Error('Missing lesson '+id)
 return lesson
}))
if(new Set(catalog).size!==catalog.length||catalog.length!==22)throw Error('Check lesson groups')
export const references:Record<string,[string,string]>={
 npl:['NPL · размерные измерения','https://www.npl.co.uk/resources/gpgs/dimensional-metrology-guide'],
 jcgm:['JCGM 106 · решение о соответствии','https://www.bipm.org/en/doi/10.59161/JCGM106-2012'],
 gd:['KEYENCE · понятия и обозначения','https://www.keyence.com/ss/products/measure-sys/gd-and-t/basic/about.jsp'],
 frame:['KEYENCE · рамка допуска','https://www.keyence.com/ss/products/measure-sys/gd-and-t/basic/tolerance-entry-frame.jsp'],
 common:['KEYENCE · системы баз','https://www.keyence.com/ss/products/measure-sys/gd-and-t/datum/common.jsp'],
 zeiss:['ZEISS · установка детали на КИМ','https://www.zeiss.com/metrology/us/explore/topics/reducing-cmm-inspection-errors.html'],
 sym:['KEYENCE · контроль симметрии','https://www.keyence.com/ss/products/measure-sys/gd-and-t/location-tolerance/symmetry.jsp'],
 location:['KEYENCE · расположение элементов','https://www.keyence.com/ss/products/measure-sys/gd-and-t/type/location-tolerance.jsp'],
 centres:['Lumafield · концентричность в одном сечении','https://support.lumafield.com/voyager/2d-dimensioning/concentricity'],
 form:['KEYENCE · допуски формы','https://www.keyence.com/ss/products/measure-sys/gd-and-t/type/form-tolerance.jsp'],
 straight:['KEYENCE · прямолинейность','https://www.keyence.com/ss/products/measure-sys/gd-and-t/form-tolerance/straightness.jsp'],
 round:['Mitutoyo · оценка круглости','https://www2.mitutoyo.co.jp/eng/support/service/catalog/08/E11003.pdf#page=33'],
 cylinder:['KEYENCE · цилиндричность','https://www.keyence.com/ss/products/measure-sys/gd-and-t/form-tolerance/cylindricity.jsp'],
 orientation:['KEYENCE · ориентация','https://www.keyence.com/ss/products/measure-sys/gd-and-t/type/orientation-tolerance.jsp'],
 profile:['ISO 1660 · профиль линии и поверхности','https://www.iso.org/standard/63218.html'],
 mahr:['Mahr MarStand 818 · компоновка стенда','https://shop.mahr.com/DE-en/radial-run-out-gage-with-center-supports-marstand-818-19141.html'],
 mitutoyo:['Mitutoyo 2046A · фото и размеры','https://www.mitutoyo.co.jp/products/measuring-tools/indicators/dial/regular/standard/2046a/'],
 mandrel:['Контрольная оправка Ø20 × 200 мм','https://messwelt.com/en/Products/Checking-mandrel/cylindrical/22542/Checking-mandrel-OE-20-x-L-200-mm-cylindrical'],
 runout:['KEYENCE · круговое и полное биение','https://www.keyence.com/ss/products/measure-sys/gd-and-t/type/run-out-tolerance.jsp'],
 gps:['ISO 1101 · геометрические допуски','https://www.iso.org/standard/66777.html'],
 datums:['ISO 5459 · базы','https://www.iso.org/standard/87855.html'],
 mmrExamples:['ISO 2692 · открытый фрагмент, формулы 1–4','https://cdn.standards.iteh.ai/samples/74592/aa66d32a86dc44cdb63ee26e8e754a59/ISO-2692-2021.pdf#page=12'],
 mmr:['ISO 2692 · максимум и минимум материала','https://www.iso.org/standard/74592.html'],
 prismo:['ZEISS PRISMO · компоновка КИМ','https://www.zeiss.com/metrology/en/systems/cmms/bridge-type-cmms/prismo-family/zeiss-prismo.html'],
 stylus:['Renishaw M2 · щуп Ø2 × 20 мм, стр. 12','https://www.renishaw.com/cmmsupport/knowledgebase/media/pdf/en/e0f30c2863ad4f94bea12ff5b7113634.pdf#page=12'],
 renishaw:['Renishaw · измерительные головки TP20','https://www.renishaw.com/en/tp20--6670'],
 flat:['ISO 12781-2 · плоскостность','https://www.iso.org/standard/53625.html'],
 parallel:['KEYENCE · параллельность','https://www.keyence.com/ss/products/measure-sys/gd-and-t/orientation-tolerance/parallelism.jsp'],
 sampling:['NIST · выбор точек контроля плоскостности','https://nvlpubs.nist.gov/nistpubs/Legacy/IR/nistir4897.pdf']
}
