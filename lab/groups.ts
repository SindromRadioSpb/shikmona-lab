import type {LessonId} from './core'
import mandrel from './images/shaft.jpg'
import probe from './images/plane.jpg'
import position from './images/position.jpg'
import setup from './images/setup.jpg'
import rotation from './images/rotation.jpg'
import profile from './images/profile.jpg'

type Group={name:string,photo:string,lessons:LessonId[]}
export const groups:Group[]=[
 {name:'Чертёж и установка',photo:setup,lessons:['intro','datums','straightness']},
 {name:'Плоские грани',photo:probe,lessons:['flatness','parallelism','perpendicularity']},
 {name:'Угол и профиль',photo:profile,lessons:['angularity','profileLine','profileSurface']},
 {name:'Тела вращения',photo:rotation,lessons:['roundness','cylindricity','concentricity']},
 {name:'Вал и паз',photo:mandrel,lessons:['runout','total','symmetry']},
 {name:'Сборка и материал',photo:position,lessons:['position','shaftMMC','lmc']}
]
export const bridges:Record<LessonId,string>={
 intro:'Размер и форма проверяются отдельно. Теперь разберёмся, как поставить деталь, чтобы повторить измерение.',
 datums:'Установка задаёт систему отсчёта. Нужно ли сохранять её наклон при проверке формы одной линии?',
 straightness:'Измерили одну дорожку. Между соседними дорожками поверхность может отличаться.',
 flatness:'Когда наклон границ свободен, оцениваем форму. Посмотрим, что изменится при привязке к базе.',
 parallelism:'Теперь вместо верхней грани возьмём боковую. Куда направить границы зоны?',
 perpendicularity:'Боковая грань должна стоять под углом 90°. Как проверить скос под углом 30°?',
 angularity:'Для плоскости направление нормали постоянно. У дуги оно меняется от точки к точке.',
 profileLine:'Одна дуга проверена. Сохраняет ли деталь тот же профиль по всей длине?',
 profileSurface:'Для заданного профиля важна привязка. А если требуется только форма круглого среза?',
 roundness:'Мы оценили один контур между двумя окружностями. Как выбрать общую ось для всех сечений?',
 cylindricity:'До этого положение оси можно было выбирать. Теперь центр задан другой окружностью.',
 concentricity:'Центр отверстия может быть смещён. Что при таком смещении покажет индикатор на вращающейся детали?',
 runout:'Проверили одно сечение. Сохраним ноль и перейдём к другим сечениям.',
 total:'Сравнивали крайние показания. Для паза важнее середины между противоположными стенками.',
 symmetry:'Для паза проверяли срединную плоскость. У отверстия нужно проверить положение оси.',
 position:'Вы проверили отверстие. Теперь рассмотрим ответный палец и подумаем, когда в нём больше металла.',
 shaftMMC:'При сборке важен самый толстый палец. Когда отверстие близко к краю, важна толщина оставшейся стенки.',
 lmc:'Вернитесь к любому опыту для сравнения и сохраните журнал перед закрытием вкладки.'
}
