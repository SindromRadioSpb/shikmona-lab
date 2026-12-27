# Generates the Russian content + the two independent locale dictionaries.
import json,pathlib
p=pathlib.Path(__file__).parent
en={};he={}
def T(ru,e,h):
 assert ru and e and h
 if ru in en: assert en[ru]==e and he[ru]==h,ru
 en[ru]=e;he[ru]=h
 return ru
def V(values,limit,**kw):return dict(values=values,limit=limit,**kw)
def S(title,diagram,frame,problem,methods,diagnosis,labels,operation,rule,requirement,question,hint,solution,variants,units='mm'):
 return dict(title=T(*title),diagram=diagram,frame=frame,problem=T(*problem),correct=T(*methods[0]),wrong=T(*methods[1]),diagnosis=T(*diagnosis),labels=[T(*l) for l in labels],operation=operation,rule=rule,requirement=T(*requirement),question=T(*question),hint=T(*hint),solution=T(*solution),variants=variants,units=units)
def L(title,obj,intro,steps):return dict(title=T(*title),object=T(*obj),intro=T(*intro),steps=steps)
P1=('Наибольшее отклонение от номинала','Largest deviation from nominal','הסטייה המרבית מהמידה הנומינלית')
P2=('Ширина зоны допуска','Tolerance zone width','רוחב אזור הסבולת')
P3=('Положение оси / центра','Axis / centre position','מיקום הציר / המרכז')
R=('Максимально допустимое значение','Maximum permitted value','הערך המרבי המותר')
W=('Минимально допустимая толщина','Minimum permitted thickness','עובי מזערי מותר')
F=('Размах отсчётов, мм','Range of readings, mm','טווח הקריאות, מ״מ')
H=('Вычтите минимальный отсчёт из максимального.','Subtract the smallest reading from the largest.','חסרו את הקריאה הקטנה ביותר מהקריאה הגדולה ביותר.')
J=('Размах сравнивается с заданным пределом. Равенство допускается в этой учебной модели.','Compare the range with the stated limit. Equality is accepted in this teaching model.','משווים את הטווח לגבול הנתון. שוויון מותר במודל הלימודי הזה.')
FN=('Каков диаметр требуемой зоны, мм?','What is the diameter of the required zone, mm?','מהו קוטר אזור הסבולת הנדרש, במ״מ?')
FP=('Найдите удвоенный модуль максимального отклонения.','Find twice the largest absolute deviation.','חשבו פי שניים מערכה המוחלט של הסטייה הגדולה ביותר.')
FP2=('При симметричной фиксированной зоне всю ширину сравнивают с удвоенным наибольшим абсолютным отклонением.','For a fixed symmetric zone, compare the full width with twice the largest absolute deviation.','באזור סימטרי שמיקומו קבוע משווים את מלוא רוחב האזור לפי שניים מערכה המוחלט של הסטייה הגדולה ביותר.')
Z1=('Слева','Left','משמאל'); Z2=('Середина','Middle','אמצע'); Z3=('Справа','Right','מימין')
LOW=('Минимум','Minimum','מינימום');HIGH=('Максимум','Maximum','מקסימום')
BOTTOM=('Низ','Bottom','תחתית');MIDDLE=('Средний пояс','Middle band','חתך אמצעי');TOP=('Верх','Top','חלק עליון')
DX=('Смещение по X','X displacement','היסט בציר X');DY=('Смещение по Y','Y displacement','היסט בציר Y')
EDGE=('До края','Distance to edge','מרחק לקצה');DIAM=('Диаметр','Diameter','קוטר')
D1=('Независимые свободные движения','Independent free movements','תנועות חופשיות בלתי תלויות')
D2=('Ограничено базой A','Constrained by datum A','מוגבל על ידי בסיס A')
D3=('Ограничено базой B','Constrained by datum B','מוגבל על ידי בסיס B')
D4=('Ограничено базой C','Constrained by datum C','מוגבל על ידי בסיס C')
DASK=('Сколько свободных движений осталось?','How many free movements remain?','כמה תנועות חופשיות נותרו?')
DR=('Для полной установки требуется','Full location requires','לקיבוע מלא נדרש')
DH=('Начните с общего числа движений, затем вычтите независимые ограничения.','Start with all degrees of freedom and subtract the independent constraints.','התחילו מכל דרגות החופש וחסרו את המגבלות הבלתי תלויות.')
DS=('Упрощённая жёсткая установка исключает 3 + 2 + 1 независимых движения.','The simplified rigid setup removes 3 + 2 + 1 independent degrees of freedom.','הקיבוע הקשיח המפושט מבטל 3 + 2 + 1 דרגות חופש בלתי תלויות.')
C1=[
S(('Размер крышки','Cover size','מידת המכסה'),'plate','10 ± 0.100',
 ('Проверьте местную толщину крышки в трёх отмеченных точках. Номинал — 10 мм. Допустимы размеры от 9,900 до 10,100 мм. Это не проверка плоскостности.','Check local cover thickness at three marked points. Nominal size is 10 mm. Permitted sizes are 9.900–10.100 mm. This is not a flatness check.','בדקו את עובי המכסה המקומי בשלוש הנקודות המסומנות. המידה הנומינלית היא 10 מ״מ. המידות המותרות הן 9.900–10.100 מ״מ. זו אינה בדיקת מישוריות.'),
 [('Измерить толщину с противоположных сторон','Measure thickness between opposite faces','למדוד עובי בין שני משטחים נגדיים'),('Измерить высоту только одной грани от стола','Measure only one face height from the table','למדוד רק את גובה משטח אחד מהשולחן')],
 ('Отсчёт от стола сам по себе включает положение детали и не даёт местного размера.','A reading from the table alone includes part location and does not give local size.','קריאה מן השולחן לבדה כוללת את מיקום החלק ואינה נותנת מידה מקומית.'),
 [Z1,Z2,Z3],'sizeDeviation','max',R,
 ('Каково максимальное абсолютное отклонение толщины от 10 мм?','What is the largest absolute thickness deviation from 10 mm?','מהי הסטייה המוחלטת המרבית של העובי מ־10 מ״מ?'),
 ('Из каждого значения вычтите 10 мм и сравните модули.','Subtract 10 mm from each reading and compare absolute values.','חסרו 10 מ״מ מכל קריאה והשוו ערכים מוחלטים.'),
 ('Местные размеры соответствуют требованию, если ни одно расстояние от номинала не превышает 0,100 мм. По этим данным нельзя установить плоскостность.','Local sizes meet the requirement if no distance from nominal exceeds 0.100 mm. These data do not establish flatness.','המידות המקומיות עומדות בדרישה אם אף מרחק מהמידה הנומינלית אינו עולה על 0.100 מ״מ. מן הנתונים האלה אי אפשר לקבוע מישוריות.'),
 [V([9960,10080,10020],100),V([9900,10105,10000],100)]),
S(('Установка крышки','Cover location','קיבוע המכסה'),'datum','A | B | C',
 ('Крышку ставят на непараллельные опоры в условной схеме 3–2–1. Проверьте готовность к измерению координат. Опоры независимы, деталь жёсткая. Если упор C не установлен, его вклад равен нулю.','The cover is located on nonparallel support groups in a simplified 3–2–1 setup. Check whether it is ready for coordinate measurement. The constraints are independent and the part is rigid. If stop C is absent, its contribution is zero.','המכסה ממוקם על קבוצות תמיכה שאינן מקבילות בסידור 3–2–1 מפושט. בדקו אם הוא מוכן למדידת קואורדינטות. המגבלות בלתי תלויות והחלק קשיח. אם מעצור C חסר, תרומתו אפס.'),
 [('Проверить число независимых ограничений','Check the number of independent constraints','לבדוק את מספר המגבלות הבלתי תלויות'),('Считать число опор достаточным без учёта движений','לספור תמיכות בלבד בלי להתחשב בתנועות','לספור רק את התמיכות ללא התייחסות לתנועות')],
 ('Число контактов не заменяет проверку независимых степеней свободы.','The number of contacts does not replace checking independent degrees of freedom.','מספר המגעים אינו תחליף לבדיקת דרגות חופש בלתי תלויות.'),
 [D1,D2,D3,D4],'locks','lock',DR,DASK,DH,DS,[V([6,3,2,0],0),V([6,3,2,1],0)],'count'),
S(('Прямолинейность ребра','Edge straightness','ישרות השפה'),'line','— | 0.050',
 ('Проверьте длинное ребро направляющей. После выравнивания концов профиль модели симметричен и крайние отсчёты равны — здесь плоская полоса минимальна.','Check the long edge of a guide. After aligning the endpoints the model profile is symmetric and both end readings are equal; for this model the strip is minimal.','בדקו את השפה הארוכה של המוביל. לאחר יישור הקצוות הפרופיל במודל סימטרי והקריאות בקצוות שוות; במודל זה רצועת הסבולת מזערית.'),
 [('Снять высоты вдоль ребра после выравнивания','Record heights along the aligned edge','למדוד גבהים לאורך השפה לאחר יישורה'),('Сравнить абсолютную высоту детали с нулём стола','Compare absolute part height with the table zero','להשוות את גובה החלק המוחלט לאפס השולחן')],
 ('Прямолинейность ограничивает форму линии, а не высоту детали относительно стола.','Straightness limits line form, not part height relative to the table.','ישרות מגבילה את צורת הקו ולא את גובה החלק ביחס לשולחן.'),
 [Z1,Z2,Z3],'range','max',R,F,H,J,[V([20,65,20],50),V([25,75,25],50)])
]
# Correct accidental English text above before dictionary is written.
en['Считать число опор достаточным без учёта движений']='Assume the number of supports is sufficient without considering motion'
C2=[
S(('Плоскостность опорной площадки','Pad flatness','מישוריות משטח התמיכה'),'plate','▱ | 0.060',
 ('Для учебной симметричной площадки отсчёты в указанной свободной ориентации уже являются проекциями на нормаль. Центральный выступ и одинаковые краевые значения задают минимальную ширину.','For this symmetric teaching pad, readings in the indicated free orientation are already normal projections. The central bump and equal edge readings establish the minimum width.','במשטח הלימודי הסימטרי הקריאות בכיוון החופשי המוצג הן היטלים על הנורמל. הבליטה במרכז והערכים השווים בשוליים קובעים את הרוחב המזערי.'),
 [('Искать свободную зону по самой форме','Find a free zone from the form itself','לחפש אזור חופשי לפי הצורה עצמה'),('Фиксировать зону параллельно внешнему основанию A','Fix the zone parallel to external datum A','לקבע את האזור במקביל לבסיס חיצוני A')],
 ('У плоскостности нет предписанного внешнего направления зоны.','Flatness has no prescribed external zone direction.','במישוריות אין כיוון חיצוני מוכתב לאזור הסבולת.'),
 [Z1,Z2,Z3],'range','max',R,F,H,J,[V([10,50,10],60),V([10,75,10],60)]),
S(('Параллельность площадки к A','Pad parallelism to A','מקביליות המשטח לבסיס A'),'datum','∥ | 0.060 | A',
 ('Та же площадка проверяется теперь относительно нижней базы A. Все отсчёты направлены по нормали к A, наклон входит в результат.','Now inspect the same pad relative to lower datum A. All readings are along the normal to A, so tilt contributes to the result.','כעת בודקים את אותו משטח ביחס לבסיס התחתון A. כל הקריאות בכיוון הנורמל ל־A ולכן גם הנטייה משפיעה על התוצאה.'),
 [('Сохранить направление зоны параллельно A','Keep the zone direction parallel to A','לשמור את כיוון האזור במקביל ל־A'),('Повернуть зону вместе с наклонённой площадкой','Rotate the zone with the tilted pad','לסובב את האזור יחד עם המשטח הנטוי')],
 ('Если повернуть зону, часть отклонения ориентации исчезнет из результата.','Rotating the zone would remove part of the orientation error from the result.','סיבוב האזור יגרום לחלק מסטיית הכיוון להיעלם מהתוצאה.'),
 [Z1,Z2,Z3],'range','max',R,F,H,J,[V([100,170,160],60),V([100,195,160],60)]),
S(('Перпендикулярность упора','Stop perpendicularity','ניצבות המעצור'),'angle','⊥ | 0.060 | A',
 ('Вертикальная стенка должна быть перпендикулярна A. Проверьте X-отсчёты на трёх высотах. Модель имеет линейные участки между точками.','The vertical stop wall must be perpendicular to A. Check X readings at three heights. The model has linear segments between the points.','דופן המעצור האנכית חייבת להיות ניצבת ל־A. בדקו קריאות X בשלושה גבהים. במודל קיימים קטעים ישרים בין הנקודות.'),
 [('Снять боковые координаты при фиксированном направлении 90° к A','Record side coordinates with a direction fixed at 90° to A','למדוד קואורדינטות צד בכיוון קבוע של 90° ל־A'),('Сравнить длину стенки в вертикальном направлении','Compare the vertical wall length','להשוות את אורך הדופן בכיוון האנכי')],
 ('Отклонение оценивается поперёк вертикальной зоны, а не вдоль высоты стены.','The deviation is evaluated across the vertical zone, not along the wall height.','הסטייה נמדדת לרוחב האזור האנכי ולא לאורך גובה הדופן.'),
 [BOTTOM,MIDDLE,TOP],'range','max',R,F,H,J,[V([20000,20020,20040],60),V([20000,20040,20070],60)])
]
C3=[
S(('Угловатость скоса','Bevel angularity','זוויתיות המשטח המשופע'),'angle','∠ | 0.060 | A',
 ('На кронштейне задан скос 30°. Отсчёты уже приведены к нормали к линии идеального скоса. Направление зоны фиксировано, её положение может смещаться.','A bracket has a specified 30° bevel. Readings are already resolved along the normal to the ideal bevel. The zone direction is fixed but its position can shift.','לתושבת נקבע שיפוע של 30°. הקריאות כבר מומרות לכיוון הנורמל לקו השיפוע האידיאלי. כיוון האזור קבוע אך מיקומו יכול לזוז.'),
 [('Использовать нормальные расстояния в миллиметрах','Use normal distances in millimetres','להשתמש במרחקים נורמליים במילימטרים'),('Сравнить угол в градусах с пределом в миллиметрах','Compare an angle in degrees with a millimetre limit','להשוות זווית במעלות לגבול במילימטרים')],
 ('Геометрический предел задаёт ширину зоны, а не разность углов.','The geometrical limit specifies zone width, not an angular difference.','הגבול הגאומטרי מגדיר את רוחב האזור, לא הפרש זוויות.'),
 [Z1,Z2,Z3],'range','max',R,F,H,J,[V([-20,0,40],60),V([-35,5,35],60)]),
S(('Профиль линии гребня','Ridge line profile','פרופיל קו הרכס'),'profile','⌒ | 0.080 | A B C',
 ('В одном поперечном сечении гребня задан номинальный профиль. Три знаковых нормальных отклонения от номинала. Зона фиксирована симметрично относительно него. Между станциями отклонение меняется линейно.','The nominal ridge profile is specified in one cross-section. Three signed normal deviations from nominal are available. The zone is fixed symmetrically about the nominal profile. Deviations vary linearly between stations.','בחתך רוחבי אחד של הרכס מוגדר פרופיל נומינלי. ניתנות שלוש סטיות נורמליות עם סימן מהנומינל. האזור קבוע וסימטרי סביבו. הסטייה משתנה באופן לינארי בין התחנות.'),
 [('Измерить нормальные отклонения от номинального контура','Measure normal deviations from the nominal contour','למדוד סטיות נורמליות מהמתאר הנומינלי'),('Усреднить все подписанные отклонения до нуля','Average all signed deviations toward zero','למצע את כל הסטיות עם הסימן עד קרוב לאפס')],
 ('Положительные и отрицательные отклонения при усреднении могут взаимно скрыться.','Positive and negative deviations can cancel and hide one another in an average.','סטיות חיוביות ושליליות עלולות להתבטל בממוצע ולהסתיר זו את זו.'),
 [Z1,Z2,Z3],'profileWidth','max',R,('Какая полная ширина фиксированной зоны нужна, мм?','What full fixed-zone width is required, mm?','מהו הרוחב המלא הנדרש של האזור הקבוע, במ״מ?'),FP,FP2,[V([-40,20,10],80),V([-30,40,15],80)]),
S(('Профиль поверхности гребня','Ridge surface profile','פרופיל משטח הרכס'),'profile3','⌓ | 0.080 | A B C',
 ('Теперь проверяется вся поверхность. Девять нормальных отклонений сгруппированы по трём сечениям. В учебной модели они интерполируются линейно по координатам.','Now inspect the complete surface. Nine normal deviations are grouped in three cross-sections. In this teaching model they interpolate linearly with the coordinates.','כעת נבדק המשטח כולו. תשע סטיות נורמליות מקובצות בשלושה חתכים. במודל הלימודי הערכים משתנים לינארית עם הקואורדינטות.'),
 [('Использовать все три сечения и сохранить общую зону','Use all three cross-sections in one common zone','להשתמש בכל שלושת החתכים באזור משותף אחד'),('Проверить лишь центральное сечение','Check only the central cross-section','לבדוק רק את החתך האמצעי')],
 ('Одно центральное сечение не обнаружит дефекта в другом сечении.','One central cross-section cannot detect a defect in another section.','חתך אמצעי יחיד אינו מגלה פגם בחתך אחר.'),
 [(f'{s} · {k}',f'{e} · {k}',f'{h} · {k}') for s,e,h in [('Ближнее','Near','קרוב'),('Среднее','Middle','אמצעי'),('Дальнее','Far','רחוק')] for k in ['1','2','3']],'profileWidth','max',R,('Какой ширины требует вся поверхность, мм?','What zone width does the whole surface require, mm?','איזה רוחב אזור נדרש לכל המשטח, במ״מ?'),FP,FP2,[V([-25,5,30,-40,20,10,-20,20,50],80),V([-40,5,30,-30,40,15,-20,20,40],80)])
]
C4=[
S(('Круглость втулки','Bushing roundness','עגילות התותב'),'circle','○ | 0.050',
 ('Поперечный контур втулки имеет известную симметрию: противоположные радиусы равны, экстремумы расположены под прямым углом. Радиусы отсчитаны от центра этой модели.','The bushing cross-section has known symmetry: opposite radii are equal and the extremes are at right angles. Radii are referenced to the centre of this model.','חתך התותב בעל סימטריה ידועה: רדיוסים נגדיים שווים והקיצונים בזוויות ישרות. הרדיוסים נמדדים ממרכז המודל הזה.'),
 [('Проверить радиальный размах вокруг центра формы','Check the radial range about the form centre','לבדוק את הטווח הרדיאלי סביב מרכז הצורה'),('Измерить биение относительно произвольной оси установки','Measure runout about an arbitrary setup axis','למדוד ריצת רדיאלית סביב ציר קיבוע שרירותי')],
 ('Биение относительно внешней оси может включать эксцентриситет, которого нет в оценке чистой формы.','Runout about an external axis can include eccentricity absent from pure form evaluation.','ריצה ביחס לציר חיצוני עשויה לכלול אקסצנטריות שאינה כלולה בהערכת הצורה בלבד.'),
 [(f'{i}°',f'{i}°',f'{i}°') for i in [0,90,180,270]],'range','max',R,F,H,J,[V([10025,9975,10025,9975],50),V([10030,9970,10030,9970],50)]),
S(('Цилиндричность втулки','Bushing cylindricity','גליליות התותב'),'shaft','⌭ | 0.060',
 ('В этой учебной модели все поперечные сечения круглые, соосны, а поверхность между тремя поясами меняется монотонно. Оцените общую ширину двух соосных цилиндров.','In this teaching model all cross-sections are circular and coaxial, with monotonic surface changes between the three bands. Evaluate the common width between coaxial cylinders.','במודל הלימודי כל החתכים עגולים ובעלי ציר משותף, והמשטח משתנה באופן מונוטוני בין שלוש התחנות. העריכו את הרוחב המשותף בין שני גלילים קואקסיאליים.'),
 [('Сравнить радиусы всех поясов относительно одной оси','Compare all band radii relative to one axis','להשוות בין רדיוסי כל התחנות ביחס לציר אחד'),('Оценить лишь круглость каждого пояса по отдельности','Evaluate only the roundness of each band separately','להעריך רק עגילות של כל תחנה בנפרד')],
 ('Круглость отдельных сечений не ограничивает изменение радиуса по длине.','Roundness of separate cross-sections does not constrain radius variation along the part.','עגילות חתכים נפרדים אינה מגבילה שינוי רדיוס לאורך החלק.'),
 [BOTTOM,MIDDLE,TOP],'range','max',R,F,H,J,[V([10000,10070,10000],60),V([10000,10030,10060],60)]),
S(('Концентричность в сечении','Concentricity in one cross-section','קונצנטריות בחתך אחד'),'centre','◎ | ⌀0.100 | A',
 ('Контур и отверстие — идеальные окружности в одном сечении. Даны X и Y смещения центра отверстия относительно центра базовой окружности A.','The contour and bore are ideal circles in one cross-section. X and Y displacements of the bore centre relative to datum circle A are given.','המתאר והקדח הם מעגלים אידיאליים בחתך אחד. נתונים ההיסטים X ו־Y של מרכז הקדח ביחס למרכז מעגל הבסיס A.'),
 [('Определить расстояние между центрами по двум координатам','Find the centre separation using two coordinates','לחשב את המרחק בין המרכזים לפי שתי קואורדינטות'),('Использовать только смещение по одной координате','Use displacement along only one coordinate','להשתמש רק בהיסט לאורך קואורדינטה אחת')],
 ('Смещения действуют одновременно. Требуемая зона диаметральна.','The displacements act together. The specified zone is diametrical.','שני ההיסטים פועלים יחד. אזור הסבולת מוגדר בקוטר.'),
 [DX,DY],'centre','max',R,FN,('Используйте теорему Пифагора и удвойте радиальное расстояние.','Use the Pythagorean theorem and double the radial distance.','השתמשו במשפט פיתגורס והכפילו את המרחק הרדיאלי פי שניים.'),('Диаметр зоны равен удвоенному расстоянию между центрами. Вывод относится только к данному сечению.','The zone diameter equals twice the centre separation. The conclusion applies only to this cross-section.','קוטר האזור שווה לפי שניים מהמרחק בין המרכזים. המסקנה תקפה לחתך הזה בלבד.'),[V([30,-40],100),V([60,80],100)])
]
C5=[
S(('Радиальное биение вала','Circular radial runout of a shaft','ריצה רדיאלית בחתך הציר'),'shaft','↗ | 0.080 | A',
 ('Установите условный вал на ось A. Получена полная серия индикаторных отсчётов за оборот в одном заданном сечении. Даны экстремумы.','Locate the teaching shaft about axis A. A full revolution of indicator readings in one specified cross-section has been obtained. The extrema are given.','מקמו את הציר הלימודי סביב ציר A. התקבלה סדרה מלאה של קריאות מחוון בסיבוב שלם בחתך מוגדר אחד. נתונים ערכי הקיצון.'),
 [('Сохранить базовую ось и снять полный оборот','Retain the datum axis and record a full revolution','לשמור על ציר הבסיס ולמדוד סיבוב מלא'),('Определить только среднее показание индикатора','Determine only the average indicator reading','לקבוע רק את ממוצע קריאות המחוון')],
 ('Среднее показание не характеризует полный ход индикатора.','An average does not measure the full indicator travel.','הממוצע אינו מודד את מלוא מהלך המחוון.'),
 [LOW,HIGH],'range','max',R,F,H,J,[V([140,210],80),V([120,170],80)]),
S(('Полное радиальное биение','Total radial runout','ריצה רדיאלית כוללת'),'shaft','⌯ | 0.100 | A',
 ('На том же валу индикатор перемещают вдоль оси с общим нулём. В каждом поясе известны экстремумы за полный оборот, в модели между поясами поверхность монотонна.','Move the indicator along the same shaft while retaining a common zero. Each band has full-turn extrema, with monotonic surface variation between bands in the model.','הזיזו את המחוון לאורך אותו ציר תוך שמירת אפס משותף. בכל חתך ידועים קיצוני סיבוב מלא, ובמודל המשטח משתנה באופן מונוטוני בין החתכים.'),
 [('Сохранить общий ноль и сравнить крайние отсчёты всех поясов','Keep one common zero and compare extrema across all bands','לשמור על אפס משותף ולהשוות קיצונים בכל החתכים'),('Обнулить прибор отдельно в каждом поясе','Zero the instrument separately in each band','לאפס את המכשיר בנפרד בכל חתך')],
 ('Отдельное обнуление уничтожит разность уровней между сечениями.','Separate zeroing removes height differences between cross-sections.','איפוס נפרד מוחק הפרשי גובה בין החתכים.'),
 [(f'{s} · {r}',f'{e} · {t}',f'{h} · {u}') for s,e,h in [('Левый пояс','Left band','חתך שמאלי'),('Средний пояс','Middle band','חתך אמצעי'),('Правый пояс','Right band','חתך ימני')] for r,t,u in [('минимум','minimum','מינימום'),('максимум','maximum','מקסימום')]],'range','max',R,F,H,J,[V([100,170,140,210,190,260],100),V([100,150,120,170,150,200],100)]),
S(('Симметричность паза','Slot symmetry','סימטריות החריץ'),'slot','≡ | 0.080 | A',
 ('Срединная плоскость базы A имеет координату X = 0. В двух сечениях измерены знаковые координаты противоположных стенок паза. В модели середины между сечениями меняются линейно.','Datum median plane A is at X = 0. Signed coordinates of opposite slot walls were measured in two cross-sections. In the model the midpoints vary linearly between sections.','מישור האמצע של בסיס A נמצא ב־X = 0. בשני חתכים נמדדו קואורדינטות עם סימן של דפנות חריץ נגדיות. במודל נקודות האמצע משתנות לינארית בין החתכים.'),
 [('Найти полусуммы двух стенок каждого сечения','Find half-sums of both walls in each cross-section','לחשב מחצית סכום קואורדינטות הדפנות בכל חתך'),('Найти только ширину паза как разность стенок','Find only slot width from the wall difference','לחשב רק את רוחב החריץ כהפרש בין הדפנות')],
 ('Ширина может меняться даже при неизменном положении середины.','Width may change while the midpoint remains unchanged.','רוחב החריץ עשוי להשתנות בלי שמיקומו האמצעי ישתנה.'),
 [(f'{s} · {r}',f'{e} · {t}',f'{h} · {u}') for s,e,h in [('Сечение 1','Section 1','חתך 1'),('Сечение 2','Section 2','חתך 2')] for r,t,u in [('левая стенка','left wall','דופן שמאלית'),('правая стенка','right wall','דופן ימנית')]],'symmetry','max',R,('Какова удвоенная максимальная абсолютная координата середины, мм?','What is twice the largest absolute midpoint coordinate, mm?','מהו פי שניים מהערך המוחלט המרבי של קואורדינטת האמצע, במ״מ?'),('Для каждого сечения сложите знаковые координаты и разделите на два. Затем удвойте наибольший модуль.','For each cross-section add the signed coordinates and divide by two. Then double the largest absolute value.','בכל חתך חברו קואורדינטות עם סימן וחלקו בשתיים. לאחר מכן הכפילו את הערך המוחלט המרבי פי שניים.'),FP2,[V([-3010,3050,-2980,3060],80),V([-3000,3020,-2970,3070],80)])
]
C6=[
S(('Позиционный допуск отверстия','Bore positional tolerance','סבולת מיקום הקדח'),'centre','⌖ | ⌀0.100 | A B C',
 ('Требуется положение всей прямой оси отверстия относительно A, B и C. Два крайних сечения имеют известные X и Y смещения от номинала. Для прямой оси максимум радиального расстояния достигается на одном из концов.','The position of the entire straight bore axis relative to A, B and C is required. The two end cross-sections have known nominal X and Y displacements. For a straight axis the maximum radial separation occurs at an endpoint.','יש לבדוק את מיקום הציר הישר כולו של הקדח ביחס ל־A, B ו־C. בשני חתכי הקצה ידועים היסטי X ו־Y מהנומינל. בציר ישר המרחק הרדיאלי המרבי מתקבל באחד הקצוות.'),
 [('Проверить центры обоих крайних сечений в общей системе баз','Check the centres of both end sections in the common datum system','לבדוק את מרכזי שני חתכי הקצה במערכת בסיסים משותפת'),('Оценить только центр у входа','Evaluate only the entry centre','להעריך רק את המרכז בפתח')],
 ('Одно сечение не выявляет наклон оси отверстия.','One cross-section does not reveal the bore-axis tilt.','חתך אחד אינו מגלה נטייה של ציר הקדח.'),
 [(a+' · '+b,c+' · '+d,e+' · '+f) for a,c,e in [('Вход','Entry','כניסה'),('Выход','Exit','יציאה')] for b,d,f in [DX,DY]],'axis','max',R,FN,('Удвойте расстояние от номинала в каждом крайнем сечении и выберите большее.','Double the distance from nominal in each end section and select the larger.','הכפילו את המרחק מהנומינל פי שניים בכל חתך קצה ובחרו את הגדול.'),('В этой модели вся прямая ось заключена в цилиндрическую зону, если оба конца попадают в неё.','In this model the entire straight axis is enclosed by the cylindrical zone if both endpoints fit within it.','במודל זה כל הציר הישר נמצא בתוך האזור הגלילי אם שני הקצוות בתוכו.'),[V([30,40,0,40],100),V([0,40,60,80],100)]),
S(('Максимум материала пальца','Maximum material requirement for the pin','דרישת חומר מרבי לפין'),'pin','⌖ | ⌀0.100 Ⓜ | A B',
 ('Палец имеет идеальную цилиндрическую форму и параллельную номиналу ось. Допустимый диаметр 9,900–10,000 мм. Виртуальная граница 10,100 мм. Проверяются и местный размер, и наружная огибающая.','The pin has ideal cylindrical form and an axis parallel to nominal. Permitted diameter: 9.900–10.000 mm. Virtual boundary: 10.100 mm. Check both local size and the outer envelope.','לפין צורה גלילית אידיאלית וציר מקביל לנומינל. הקוטר המותר הוא 9.900–10.000 מ״מ. הגבול הווירטואלי 10.100 מ״מ. יש לבדוק גם מידה מקומית וגם מעטפת חיצונית.'),
 [('Измерить размер и вычислить наружную огибающую относительно баз','Measure size and evaluate the outer envelope relative to the datums','למדוד מידה ולחשב מעטפת חיצונית ביחס לבסיסים'),('Проверить лишь проход через идеальное кольцо','Check only passage through an ideal ring','לבדוק רק מעבר בטבעת אידיאלית')],
 ('Даже если кольцо проходит, слишком тонкий палец нарушает размер.','Even if the ring passes, an undersize pin violates the size requirement.','גם אם הפין עובר בטבעת, פין דק מדי אינו עומד בדרישת המידה.'),
 [DIAM,DX,DY],'envelope','materialPin',('Диаметр виртуальной границы','Virtual boundary diameter','קוטר הגבול הווירטואלי'),('Найдите диаметр огибающей пальца, мм.','Find the pin envelope diameter, mm.','מצאו את קוטר מעטפת הפין במ״מ.'),('К диаметру пальца прибавьте удвоенное расстояние его центра от номинала.','Add twice the centre distance from nominal to the pin diameter.','הוסיפו לקוטר הפין פי שניים ממרחק המרכז מהנומינל.'),('В этой упрощённой схеме наружная огибающая и действительный размер проверяются независимо.','In this simplified setup, the outer envelope and actual size are checked independently.','בסידור מפושט זה בודקים את המעטפת החיצונית ואת המידה בפועל בנפרד.'),[V([9940,30,40],10100,lower=9900,upper=10000),V([9890,30,40],10100,lower=9900,upper=10000)]),
S(('Минимум материала у края','Least material requirement near an edge','דרישת חומר מזערי ליד שפה'),'pin','⌖ | ⌀0.100 Ⓛ | A B C',
 ('Идеальное отверстие около фиксированной правой наружной грани. Номинальный центр отстоит на 6 мм от края. Размер 10,000–10,100 мм, виртуальная граница 10,200 мм, стенка справа не менее 0,900 мм. Иных смещений нет.','An ideal bore lies near a fixed right outer face. The nominal centre is 6 mm from the edge. Size 10.000–10.100 mm, virtual boundary 10.200 mm, right wall at least 0.900 mm. No other displacements occur.','קדח אידיאלי ליד משטח חיצוני ימני קבוע. המרחק הנומינלי של המרכז מהשפה הוא 6 מ״מ. המידה 10.000–10.100 מ״מ, הגבול הווירטואלי 10.200 מ״מ, עובי הדופן הימנית לפחות 0.900 מ״מ. אין היסטים אחרים.'),
 [('Измерить размер, смещение, толщину и проверить круговую границу','Measure size, displacement, wall thickness and check the circular boundary','למדוד מידה, היסט ועובי דופן ולבדוק את הגבול המעגלי'),('Проверить только толщину справа, игнорируя другие условия','Check the right wall alone and ignore other requirements','לבדוק רק עובי דופן מימין ולהתעלם משאר הדרישות')],
 ('При смещении влево правая стенка может быть толстой, хотя круговая граница нарушена.','With a leftward shift, the right wall can be thick even though the circular boundary is violated.','בהיסט שמאלה הדופן הימנית יכולה להיות עבה גם כשהגבול המעגלי מופר.'),
 [EDGE,DX,DIAM],'wall','materialHole',W,('Какова толщина стенки справа, мм?','What is the right wall thickness, mm?','מהו עובי הדופן הימנית במ״מ?'),('Из расстояния до края вычтите знаковое смещение и радиус отверстия.','Subtract the signed displacement and bore radius from the edge distance.','חסרו ממרחק השפה את ההיסט עם הסימן ואת רדיוס הקדח.'),('Проверьте отдельно размер и диаметр охватывающей окружности около номинального центра.','Check the size and the diameter of the enclosing circle about the nominal centre separately.','בדקו בנפרד את המידה ואת קוטר המעגל העוטף סביב המרכז הנומינלי.'),[V([6000,50,10100],900,lower=10000,upper=10100),V([6000,-80,10100],900,lower=10000,upper=10100)])
]
import copy
datum=copy.deepcopy(C1[1]);datum['title']=T('Повторяемость установки пластины','Repeatable plate setup','קיבוע חוזר של הלוח')
datum['problem']=T('Поставьте жёсткую крепёжную пластину на три группы взаимно перпендикулярных опор A, B, C. Проверьте, что перед измерениями не осталось свободных движений.','Locate the rigid mounting plate on three mutually perpendicular support groups A, B, C. Check that no free movements remain before measurement.','מקמו את לוח ההתקנה הקשיח על שלוש קבוצות תמיכה ניצבות A, B, C. ודאו שלא נותרו תנועות חופשיות לפני המדידה.')
datum['variants']=[V([6,3,2,1],0),V([6,3,2,1],0)]
thickness=S(('Толщина крепёжной пластины с неопределённостью','Mounting plate thickness with uncertainty','עובי לוח ההתקנה עם אי־ודאות'),'plate','10 ± 0.100',
 ('В указанном месте пластины выполните три повторных измерения толщины микрометром. Измеряем неизменную величину. Для результата усреднения задана расширенная неопределённость U. Принято учебное правило: принять, если весь интервал результата внутри допуска; отклонить, если он целиком вне допуска; иначе требуется уточнение.','At the specified location on the plate, repeat the micrometer thickness measurement three times. The measurand is unchanged. Expanded uncertainty U is given for the average. The teaching decision rule is: accept if the whole result interval lies within tolerance; reject if entirely outside; otherwise clarification is required.','במיקום המוגדר בלוח בצעו שלוש מדידות חוזרות של העובי במיקרומטר. הגודל הנמדד אינו משתנה. אי־ודאות מורחבת U נתונה לממוצע. כלל ההחלטה הלימודי: לקבל אם כל תחום התוצאה בתוך הסבולת; לדחות אם כולו מחוץ לה; אחרת נדרש בירור.'),
 [('Выбрать микрометр и трижды измерить одну и ту же толщину','Choose a micrometer and repeat the same thickness measurement three times','לבחור מיקרומטר ולמדוד שלוש פעמים את אותו עובי'),('Усреднить толщины разных участков как повторы одной величины','Average thicknesses from different locations as repeats of one measurand','למצע עוביים ממיקומים שונים כאילו היו חזרות על אותה מדידה')],
 ('Различные участки могут иметь разную толщину. Это не повторная оценка одной величины.','Different locations can have different thicknesses; these are not repeats of one measurand.','במיקומים שונים העובי יכול להשתנות. אלה אינן מדידות חוזרות של אותו גודל.'),
 [(f'Измерение {i}',f'Measurement {i}',f'מדידה {i}') for i in range(1,4)],'mean','uInterval',('Предельные размеры','Size limits','גבולות המידה'),
 ('Найдите среднее показаний, мм.','Find the mean of the readings, mm.','חשבו את ממוצע הקריאות במ״מ.'),
 ('Сложите три показания и разделите на три. Проверьте нижнюю и верхнюю границы среднего с U.','Add the three readings and divide by three. Check the lower and upper bounds of the mean with U.','חברו את שלוש הקריאות וחלקו בשלוש. בדקו את גבולות הממוצע התחתון והעליון עם U.'),
 ('Если интервал пересекает предельный размер, соответствие не доказано, но и несоответствие не доказано.','If the interval crosses a size limit, neither conformity nor nonconformity is established.','אם תחום התוצאה חוצה גבול מידה, לא הוכחו לא התאמה ולא אי־התאמה.'),
 [V([10040,10050,10060],100,lower=9900,upper=10100,uncertainty=20),V([10080,10090,10100],100,lower=9900,upper=10100,uncertainty=20)])
position=copy.deepcopy(C6[0]);position['title']=T('Ось втулки в крепёжной пластине','Bushing axis in the mounting plate','ציר התותב בלוח ההתקנה')
position['problem']=T('Положение прямой оси втулки проверяется по A, B, C. Даны смещения крайних центров после коррекции щупа КИМ. Для диаметральной величины E задана расширенная неопределённость U. Применяется то же правило охвата интервала.','The position of the straight bushing axis is checked relative to A, B, C. End-centre offsets are provided after CMM stylus correction. Expanded uncertainty U is given for the diametrical value E. Use the same interval-inclusion decision rule.','מיקום הציר הישר של התותב נבדק ביחס ל־A, B ו־C. היסטי מרכזי הקצה ניתנים לאחר תיקון החיישן של מכונת המדידה הקואורדינטית. אי־ודאות מורחבת U נתונה לערך הקוטרי E. השתמשו באותו כלל החלטה של הכלת תחום התוצאה.')
position['rule']='uMax';position['variants']=[V([15,20,30,40],110,uncertainty=10),V([30,40,0,40],100,uncertainty=10)];position['frame']='⌖ | ⌀ T | A B C'
position['solution']=T('Вычислите E по большему удалению конца оси и сравните E плюс или минус U с допустимым диаметром зоны.','Calculate E from the larger endpoint offset and compare E plus or minus U with the permitted zone diameter.','חשבו E לפי ההיסט הגדול יותר של קצה הציר והשוו E בתוספת או בהפחתה של U לקוטר אזור הסבולת המותר.')
pin=copy.deepcopy(C6[1]);pin['title']=T('Сопрягаемый палец: проверка сборки','Mating pin: assembly check','פין תואם: בדיקת ההרכבה')
pin['variants']=[V([9940,30,40],10100,lower=9900,upper=10000),V([9980,15,20],10100,lower=9900,upper=10000)]
wall=copy.deepcopy(C6[2]);wall['title']=T('Отдельное крепёжное отверстие у края','Separate mounting hole near the edge','חור התקנה נפרד ליד השפה');wall['variants']=[V([6000,25,10100],900,lower=10000,upper=10100),V([6000,-50,10100],900,lower=10000,upper=10100)]
# In the idealized assembly, the pin-axis and bore-axis offsets are independent
# bounded checks relative to their specified nominal datums; we do not infer fit
# for real parts or claim a complete functional-gage inspection.
courses={
 'checkpoint1':L(('Проверка 1 · Чертёж и установка','Checkpoint 1 · Drawing and setup','תחנת בדיקה 1 · שרטוט וקיבוע'),('Крышка и направляющая','Cover and guide','מכסה ומוביל'),('Новая партия учебных деталей. Проверьте размер, установку и линию поверхности.','A new batch of teaching parts. Check size, location and a surface line.','סדרת חלקים לימודיים חדשה. בדקו מידה, קיבוע וקו משטח.'),C1),
 'checkpoint2':L(('Проверка 2 · Плоские грани','Checkpoint 2 · Planar faces','תחנת בדיקה 2 · משטחים מישוריים'),('Монтажный упор','Mounting stop','מעצור התקנה'),('Одну и ту же монтажную деталь проверяют по форме и ориентации. Различайте свободную и фиксированную зоны.','The same mounting part is inspected for form and orientation. Distinguish free and fixed-direction zones.','אותו חלק התקנה נבדק מבחינת צורה וכיוון. הבחינו בין אזור חופשי לאזור שכיוונו קבוע.'),C2),
 'checkpoint3':L(('Проверка 3 · Скос и профиль','Checkpoint 3 · Bevel and profile','תחנת בדיקה 3 · שיפוע ופרופיל'),('Кронштейн с гребнем','Ribbed bracket','תושבת עם רכס'),('Проверьте скос, линию одного сечения, затем всю поверхность.','Inspect the bevel, one cross-section line, then the full surface.','בדקו את השיפוע, קו של חתך אחד ולאחר מכן את כל המשטח.'),C3),
 'checkpoint4':L(('Проверка 4 · Тела вращения','Checkpoint 4 · Rotational bodies','תחנת בדיקה 4 · גופי סיבוב'),('Втулка опоры','Support bushing','תותב תמיכה'),('Отличите круглость от цилиндричности и положения центра.','Distinguish roundness from cylindricity and centre position.','הבחינו בין עגילות, גליליות ומיקום המרכז.'),C4),
 'checkpoint5':L(('Проверка 5 · Вал и паз','Checkpoint 5 · Shaft and slot','תחנת בדיקה 5 · ציר וחריץ'),('Вал и приводной паз','Shaft and drive slot','ציר וחריץ הנעה'),('Индикаторный отсчёт и координаты стенок дают разные характеристики. Сохраняйте общий ноль.','Indicator readings and wall coordinates represent different characteristics. Retain a common zero.','קריאות המחוון וקואורדינטות הדפנות מייצגות מאפיינים שונים. שמרו על אפס משותף.'),C5),
 'checkpoint6':L(('Проверка 6 · Сборка и материал','Checkpoint 6 · Assembly and material','תחנת בדיקה 6 · הרכבה וחומר'),('Пластина с пальцем','Plate and pin','לוח ופין'),('Проверьте требуемую область положения, независимый размер и виртуальные границы.','Check the required positional zone, independent size and virtual boundaries.','בדקו את אזור המיקום הנדרש, המידה העצמאית והגבולות הווירטואליים.'),C6),
 'capstone':L(('Итоговая работа · Приёмка узла','Final project · Assembly inspection','עבודת גמר · בדיקת מכלול'),('Крепёжная пластина, втулка и палец','Mounting plate, bushing and pin','לוח התקנה, תותב ופין'),('Вы контролируете гражданский механический узел. Выберите последовательность измерений и подготовьте единое заключение по пяти заданным требованиям. Оно относится к учебным характеристикам, а не ко всем возможным параметрам сборки.','You are inspecting a civilian mechanical assembly. Choose the measurement sequence and prepare one conclusion for five specified requirements. It applies to these teaching characteristics, not all possible assembly parameters.','אתם בודקים מכלול מכני אזרחי. בחרו את רצף המדידות והכינו מסקנה אחת לחמש הדרישות המוגדרות. המסקנה חלה על המאפיינים הלימודיים האלה ולא על כל פרמטר אפשרי של המכלול.'),[datum,thickness,position,pin,wall])
}
ui={
 'training':T('Накопительное задание','Cumulative challenge','תרגיל מצטבר'),
 'final':T('Комплексный практикум','Integrated practical','תרגיל מעשי משולב'),
 'variant':T('Вариант','Variant','גרסה'),
 'variantA':T('Вариант A','Variant A','גרסה A'),
 'variantB':T('Вариант B','Variant B','גרסה B'),
 'step':T('Этап','Stage','שלב'),
 'method':T('1. Выберите способ контроля','1. Choose the inspection method','1. בחרו שיטת בדיקה'),
 'measurement':T('2. Снимите все отсчёты','2. Record all readings','2. בצעו את כל הקריאות'),
 'calculation':T('3. Рассчитайте и примите решение','3. Calculate and decide','3. חשבו וקבלו החלטה'),
 'measure':T('Снять отсчёт','Record reading','בצעו קריאה'),
 'hidden':T('Не измерено','Not measured','לא נמדד'),
 'read':T('Получено','Recorded','נמדד'),
 'value':T('Полученное значение','Calculated value','הערך המחושב'),
 'criterion':T('Условие решения','Decision criterion','תנאי ההחלטה'),
 'size':T('Допустимый размер','Permitted size','מידה מותרת'),
 'uncertainty':T('Заданная расширенная неопределённость','Given expanded uncertainty','אי־ודאות מורחבת נתונה'),
 'hint':T('Подсказка по расчёту','Calculation hint','רמז לחישוב'),
 'attempts':T('Попыток','Attempts','ניסיונות'),
 'hints':T('Подсказок','Hints used','רמזים'),
 'pass':T('Соответствует','Conforms','מתאים'),
 'fail':T('Не соответствует','Does not conform','אינו מתאים'),
 'review':T('Нужно уточнить','Needs clarification','נדרש בירור'),
 'decide':T('Ваш вывод по этому требованию','Your decision on this requirement','ההחלטה שלכם לגבי הדרישה הזאת'),
 'check':T('Проверить расчёт и решение','Check calculation and decision','בדקו חישוב והחלטה'),
 'retryCalc':T('Перепроверьте численное значение и единицу.','Recheck the numerical value and unit.','בדקו שוב את הערך המספרי ואת היחידה.'),
 'retryDecision':T('Расчёт верен. Сравните его со всеми указанными требованиями.','The calculation is correct. Compare it with all the stated requirements.','החישוב נכון. השוו אותו לכל הדרישות המוגדרות.'),
 'correct':T('Верно. Этап выполнен.','Correct. Stage completed.','נכון. השלב הושלם.'),
 'methodOK':T('Способ подходит для заданной модели.','The method suits the stated model.','השיטה מתאימה למודל הנתון.'),
 'next':T('К следующему требованию','Next requirement','לדרישה הבאה'),
 'report':T('К общему заключению','Continue to final decision','למסקנה הכוללת'),
 'prior':T('К предыдущему этапу','Previous stage','לשלב הקודם'),
 'new':T('Решить другой вариант','Solve the other variant','פתרו גרסה אחרת'),
 'explore':T('Ознакомительный режим: результаты не учитываются в зачёте.','Exploration mode: results do not count towards mastery.','מצב היכרות: התוצאות אינן נרשמות כהישגים.'),
 'scope':T('Условия учебной модели','Teaching model assumptions','הנחות המודל הלימודי'),
 'scopeText':T('Схемы условные, отклонения увеличены. Отсчёты смоделированы. Для реальной детали необходимо обосновать выборку, калибровку, методы установления баз, неопределённость и правило решения. В этих опытах неопределённость учитывается только там, где она задана явно.','Diagrams are schematic and deviations are exaggerated. Readings are simulated. For real parts, sampling, calibration, datum establishment, uncertainty and decision rules must be justified. Here uncertainty is considered only where explicitly given.','התרשימים סכמטיים והסטיות מוגדלות. הקריאות מדומות. בחלק אמיתי יש לנמק את הדגימה, הכיול, הקמת הבסיסים, אי־הוודאות וכלל ההחלטה. כאן אי־ודאות נלקחת בחשבון רק כאשר היא נתונה במפורש.'),
 'diagram':T('Учебный эскиз детали','Teaching part sketch','שרטוט לימודי של החלק'),
 'decisionInfo':T('Соберите выводы: если хотя бы одно требование не выполнено, узел по проверенному набору не соответствует; если установленного нарушения нет, но есть неопределённый результат, требуется уточнение. Иначе все заданные требования выполнены.','Combine the decisions: if any requirement fails, the assembly does not conform to the checked set. If no failure is established but a result is inconclusive, clarification is required. Otherwise all stated requirements are met.','שלבו את ההחלטות: אם דרישה אחת לפחות אינה מתקיימת, המכלול אינו מתאים לקבוצת הדרישות שנבדקה. אם לא נקבעה אי־התאמה אך קיימת תוצאה לא חד־משמעית, נדרש בירור. אחרת כל הדרישות המוגדרות מתקיימות.'),
 'finalDecision':T('Ваше общее заключение','Your overall conclusion','המסקנה הכוללת שלכם'),
 'verifyFinal':T('Подтвердить заключение','Confirm final conclusion','אשרו את המסקנה'),
 'wrongFinal':T('Ещё раз сопоставьте выводы отдельных этапов.','Compare the decisions from the individual stages again.','השוו שוב את ההחלטות בכל שלב.'),
 'completed':T('Практикум выполнен','Practical completed','התרגיל הושלם'),
 'checkTitle':T('Заключение по результатам контроля','Inspection conclusion','מסקנה לפי תוצאות הבדיקה'),
 'result':T('Фактическое значение','Evaluated value','הערך שחושב'),
 'withoutHints':T('Без подсказок','Without hints','ללא רמזים'),
 'revised':T('С исправлениями','With revisions','עם תיקונים'),
 'measurements':T('Измерительные данные','Measurement data','נתוני מדידה'),
 'table':T('Требование','Requirement','דרישה'),
 'print':T('Печать заключения','Print conclusion','הדפסת המסקנה'),
 'prompt':T('Выберите вывод','Select a decision','בחרו מסקנה'),
 'remaining':T('Ещё не проверено','Not yet checked','טרם נבדק'),
 'exact':T('В учебных расчётах граница включена.','In the teaching calculations, the boundary is included.','בחישובים הלימודיים הגבול כלול.'),
 'noGrade':T('Все числовые поля — данные модели, не протокол реальной приёмки.','All numerical fields are model data, not an actual inspection report.','כל השדות המספריים הם נתוני מודל ולא דוח בדיקה אמיתי.'),
 'uRule':T('Интервал с U целиком внутри допуска — соответствие; целиком снаружи — несоответствие; пересекает границу — уточнить.','The interval with U entirely within tolerance means conformity; entirely outside means nonconformity; crossing a limit needs clarification.','התחום עם U כולו בתוך הסבולת — התאמה; כולו בחוץ — אי־התאמה; חוצה גבול — נדרש בירור.'),
 'doneStep':T('Результат сохранён','Result saved','התוצאה נשמרה'),
 'selectedMethod':T('Выбранный способ контроля','Selected inspection method','שיטת הבדיקה שנבחרה'),
 'calcLog':T('Расчёт и вывод','Calculation and decision','חישוב והחלטה'),
 'overallLog':T('Общее заключение','Overall conclusion','מסקנה כוללת'),
 'wrongMethod':T('Способ не подходит','Method does not fit','שיטת הבדיקה אינה מתאימה'),
 'wait':T('Сначала завершите предыдущий этап.','Complete the previous stage first.','השלימו תחילה את השלב הקודם.'),
 'numeric':T('Число','Number','מספר'),
 'mm':T('мм','mm','מ״מ'),
}
# Fix translation punctuation consistency and minor terminology.
he['Измерить биение относительно произвольной оси установки']='למדוד ריצה רדיאלית סביב ציר קיבוע שרירותי'
def write(path,obj):path.write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
write(p/'content.json',courses);write(p/'ui.json',ui)
write(p.parent/'locale-assessment.en.json',en);write(p.parent/'locale-assessment.he.json',he)
