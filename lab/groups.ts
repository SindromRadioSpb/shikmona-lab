import type {LessonId} from './core'
import mandrel from './images/shaft.jpg'
import probe from './images/plane.jpg'
import position from './images/position.jpg'
import setup from './images/setup.jpg'
import rotation from './images/rotation.jpg'
import profile from './images/profile.jpg'
import gauge from './studio/thumbs/gauge.jpg'
import bore from './studio/thumbs/bore.jpg'

type Group={name:string,photo:string,lessons:LessonId[]}
export const groups:Group[]=[
 {name:'Основы измерений',photo:gauge,lessons:['measureUnits','readInstrument','repeatMeasure','conformity']},
 {name:'Чертёж и установка',photo:setup,lessons:['intro','datums','straightness','checkpoint1']},
 {name:'Плоские грани',photo:probe,lessons:['flatness','parallelism','perpendicularity','checkpoint2']},
 {name:'Угол и профиль',photo:profile,lessons:['angularity','profileLine','profileSurface','checkpoint3']},
 {name:'Тела вращения',photo:rotation,lessons:['roundness','cylindricity','concentricity','checkpoint4']},
 {name:'Вал и паз',photo:mandrel,lessons:['runout','total','symmetry','checkpoint5']},
 {name:'Сборка и материал',photo:position,lessons:['position','shaftMMC','lmc','checkpoint6']},
 {name:'Итоговый практикум',photo:bore,lessons:['capstone']}
]
export const bridges:Record<LessonId,string>={
 measureUnits:'Теперь прочитаем шкалу и выберем подходящий прибор.',
 readInstrument:'Снимем несколько показаний и оценим разброс.',
 repeatMeasure:'Проверим, как неопределённость влияет на решение о соответствии.',
 conformity:'Откроем чертёж и проверим размер и форму.',
 checkpoint1:'Проверяем плоские грани в установленной системе отсчёта.',
 checkpoint2:'Переходим к заданным углам и поверхностям сложной формы.',
 checkpoint3:'Применим тот же принцип к круглым деталям.',
 checkpoint4:'Теперь сравним форму с биением при вращении.',
 checkpoint5:'Проверим положение оси и условия сборки.',
 checkpoint6:'Соберём методы контроля в одну инженерную работу.',
 capstone:'Курс завершён. Сохраните отчёт и при необходимости повторите сложные темы.',
 intro:'Размер и форма проверяются отдельно. Теперь разберёмся, как поставить деталь, чтобы повторить измерение.',
 datums:'Установка задаёт систему отсчёта. Нужно ли сохранять её наклон при проверке формы одной линии?',
 straightness:'Проверим, как вместе работают чтение чертежа, установка и контроль линии.',
 flatness:'Когда наклон границ свободен, оцениваем форму. Посмотрим, что изменится при привязке к базе.',
 parallelism:'Теперь вместо верхней грани возьмём боковую. Куда направить границы зоны?',
 perpendicularity:'Сравним результаты трёх проверок плоских граней.',
 angularity:'Для плоскости направление нормали постоянно. У дуги оно меняется от точки к точке.',
 profileLine:'Одна дуга проверена. Сохраняет ли деталь тот же профиль по всей длине?',
 profileSurface:'Проверим, как выбрать метод контроля угла и профиля.',
 roundness:'Мы оценили один контур между двумя окружностями. Как выбрать общую ось для всех сечений?',
 cylindricity:'До этого положение оси можно было выбирать. Теперь центр задан другой окружностью.',
 concentricity:'Сравним форму тел вращения и положение их центров.',
 runout:'Проверили одно сечение. Сохраним ноль и перейдём к другим сечениям.',
 total:'Сравнивали крайние показания. Для паза важнее середины между противоположными стенками.',
 symmetry:'Проверим биение и положение срединной плоскости в новой задаче.',
 position:'Вы проверили отверстие. Теперь рассмотрим ответный палец и подумаем, когда в нём больше металла.',
 shaftMMC:'При сборке важен самый толстый палец. Когда отверстие близко к краю, важна толщина оставшейся стенки.',
 lmc:'Проверим, как размер и положение влияют на собираемость и толщину стенки.'
}
