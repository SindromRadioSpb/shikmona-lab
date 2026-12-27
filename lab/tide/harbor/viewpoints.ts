type XYZ=[number,number,number]
type Viewpoint={eye:XYZ,target:XYZ,fov:number,near:number,far:number,title:string,description:string,shift?:[number,number],source?:string}
export const viewpoints={
 strand:{eye:[25.7,2.54,-64],target:[13,2.8,-5],fov:50,near:.1,far:170,title:'Береговая тропа',description:'У кромки воды песок темнее. Выше по склону видны полоса ракушек, галька и низкие кусты. Сравните с фотографией 162.'},
 lane:{eye:[-63,3.32,8.04],target:[-22,12.9,6.35],fov:42,near:.1,far:180,title:'Служебный проезд',description:'За оградой справа видны слип и море. Сравните вывеску, вынос этажей и линию пальм со снимком 106.'},
 facade:{eye:[45,13,77],target:[-5,10,0],fov:35,near:14,far:190,title:'Весь корпус',description:'Со стороны моря видны ленточные окна, козырьки и выступающий корпус на опорах.'},
 pools:{eye:[81,2,-119],target:[0,8,0],fov:54,near:10,far:260,shift:[-.075,.17],title:'С приливного рифа',description:'Взгляд через приливную ванну к южному фасаду. На фото Ора Бялика этот ракурс связывает кромку рифа, купол и склон Кармеля.',source:'https://commons.wikimedia.org/wiki/File:Israeli_national_institute_of_oceanography_at_Tel_Shikmona.jpg'},
 rear:{eye:[42,5.2,-76],target:[-2,9,-7],fov:33,near:4,far:145,title:'Южный фасад',description:'За бетонным простенком открывается глубокая остеклённая ниша. Ниже видны выносная галерея и навес хозяйственной площадки.'},
 aerial:{eye:[-380,266,-205],target:[-5,8,0],fov:8.75,near:12,far:680,shift:[-.112,-.098],title:'Кровли сверху',description:'Наклонный вид со стороны суши. Сравните форму крыльев, перепады кровли и служебный двор со снимком Элдара Эльдади.',source:'https://commons.wikimedia.org/wiki/File:Haifa_Oceanographic_Institute_air_dec_2021.jpg'},
 sea:{eye:[54,2.4,-63],target:[645,2.4,-527],fov:47,near:80,far:1400,shift:[0,-.045],title:'Открытое море',description:'Низкие облака, несколько линий прибоя и силуэты судов на морском горизонте.'},
 gallery:{eye:[-147,20,-24],target:[-9.5,12.4,-2.5],fov:16,near:4,far:220,title:'Галереи с суши',description:'За выступающими ярусами видны центральное остекление и наружные галереи.'},
 yard:{eye:[9,3.65,-44],target:[-20,3.6,-22],fov:44,near:2.5,far:120,title:'У служебного двора',description:'Охристая рама, ограждение и низкие хозяйственные корпуса со стороны пляжа.'},
 hillside:{eye:[-771.5,127.7,796.6],target:[0,6,0],fov:6.44,near:40,far:1600,title:'Со склона Кармеля',description:'Дорога, железнодорожный переход и жилая застройка связывают склон с береговой площадкой института.'},
 headland:{eye:[-110,75,200],target:[-9,8.6,-3],fov:19,near:10,far:540,title:'Мыс со склона',description:'Отсюда видны связь кровли с двором, полоса пляжа у основания и светлые участки мелководья.'},
 tower:{eye:[22,29,22],target:[4,23.8,-1],fov:42,near:3.4,far:69,title:'Башня',description:'Гранёная башня возвышается над парапетами. За кромкой кровли видны вентиляционные установки.'},
 passage:{eye:[11.715,1.73,-1.95],target:[12.56,1.69,-11.30],fov:70,near:.10,far:.10,title:'Под корпусом',description:'Вдоль узкой бетонной дорожки видны боковая стена, опора и открытый проход к воде. Потяните изображение, чтобы осмотреться.'},
 boulders:{eye:[41,1.10,-69],target:[1,6,0],fov:54,near:3,far:165,shift:[0,.16],title:'Камни у пляжа',description:'С уровня камней видны погружённые кромки рифа, узкие каналы с водой и южная стена института.'},
 piers:{eye:[26,3.4,19],target:[8,3.0,-1],fov:42,near:3.4,far:69,title:'Опоры у воды',description:'Под свесом видны опоры, мокрая полоса бетона и отражение здания в воде.'},
 slip:{eye:[-48,9,40],target:[-26,3.2,13],fov:42,near:3.4,far:69,title:'Слип',description:'Спуск к воде ведёт от служебной площадки мимо ограждений и низких рифовых уступов.'}
} satisfies Record<string,Viewpoint>
export type Landmark=keyof typeof viewpoints
export const shot=(key:Landmark):Viewpoint=>viewpoints[key]
