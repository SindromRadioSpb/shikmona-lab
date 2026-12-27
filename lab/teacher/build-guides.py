#!/usr/bin/env python3
"""Build self-contained, printable multilingual teacher and learner HTML from checked originals.
Keep answer-bearing files separate from learner worksheets. All calculations use mm unless indicated.
"""
from pathlib import Path
from html import escape
import re
import json
from math import hypot
HERE=Path(__file__).parent
CSS='''
@page{size:A4;margin:13mm 14mm}
*{box-sizing:border-box}
:root{color-scheme:light;--ink:#183540;--muted:#506a72;--accent:#00695e;--line:#c9dcda;--pale:#eaf3ef;--navy:#174560}
body{margin:0;background:#e6eeec;color:var(--ink);font:11pt/1.45 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif;font-variant-numeric:tabular-nums}
.page{background:white;max-width:210mm;margin:7mm auto;padding:12mm 14mm;min-height:265mm;display:flex;flex-direction:column}
header,footer{display:flex;align-items:center;justify-content:space-between;gap:8mm;color:var(--muted);font-size:9pt;border-bottom:1px solid var(--line);padding-bottom:2.5mm}
footer{border-bottom:none;border-top:1px solid var(--line);padding-top:2.5mm;margin-top:auto}
header b{color:var(--accent);font-weight:720}
h1,h2,h3,p,ol,ul,figure{margin:0}h1,h2{line-height:1.19;letter-spacing:-.03em}
h1{font-size:27pt;margin:6mm 0 3mm}h2{font-size:22pt;margin:5mm 0 3mm}
h3{font-size:13.2pt;margin:3mm 0 1.2mm}p+p{margin-top:1.3mm}
p,li,td{hyphens:auto;overflow-wrap:break-word}
small{font-size:9.5pt;color:var(--muted)}
.page-id{font-weight:700;color:var(--accent);white-space:nowrap}
.kicker{font-size:10pt;letter-spacing:.05em;color:var(--accent);font-weight:750}
p.lead{font-size:12pt;line-height:1.42;margin-bottom:2mm}
.box{border-inline-start:3px solid var(--accent);background:var(--pale);padding:3mm 4mm;margin:3mm 0}
.box h3{margin:0 0 1mm}.box p{margin:1mm 0}
.badge{display:inline-block;color:var(--accent);font-size:9pt;font-weight:700;background:var(--pale);padding:.8mm 1.7mm;border-radius:1.3mm;white-space:nowrap}
article{border-bottom:1px solid var(--line);padding:2.4mm 0;break-inside:avoid}article h3{margin:0 0 1.2mm;display:flex;align-items:baseline;gap:2.5mm}article h3 .n{font-size:10pt;color:var(--accent);min-width:10mm}
article p{margin-top:1mm}.lab-key{color:#0c5f54;font-size:10.6pt}.math{display:inline;direction:ltr;unicode-bidi:isolate;font-family:system-ui,"Segoe UI",Arial,sans-serif;white-space:normal;font-weight:670}
a{color:#075f56;text-decoration:underline;text-underline-offset:2px}
table{border-collapse:collapse;width:100%;margin:2mm 0;font-size:10.2pt;table-layout:fixed}td,th{border-bottom:1px solid var(--line);padding:1.5mm 2mm;text-align:start;vertical-align:top;overflow-wrap:anywhere}th{background:var(--pale);color:var(--accent);font-weight:700}td:first-child,th:first-child{width:24mm}
tr{break-inside:avoid}.transfer-table th:first-child,.transfer-table td:first-child{width:47%}thead{display:table-header-group}
ol,ul{padding-inline-start:6mm;margin:1.6mm 0}li{margin:.9mm 0}
.rule{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:2mm;margin:3mm 0}
.rule div{border:1px solid var(--line);padding:3mm;border-radius:1.7mm}.rule strong{display:block;color:var(--accent)}
.track{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:2mm;margin:4mm 0}
.track div{color:var(--navy);border-top:3px solid var(--accent);padding:2mm;background:var(--pale);font-size:10pt}.track b{display:block;font-size:19pt;font-weight:700}
.links{font-size:9.6pt}
.checkpoint{background:#f0f5f8;border-inline-start:3px solid var(--navy);margin:3mm 0;padding:3mm 4mm;break-inside:avoid}
.checkpoint h3{margin:0 0 1mm;color:var(--navy)}
.term-row{margin:2mm 0;color:var(--muted);font-size:10pt}
.blank{border-bottom:1px solid #889b9d;min-height:9mm;margin:1mm 0 3mm}.blank.small{min-height:6mm}
.blanklabel{font-weight:650;color:var(--accent)}
.worksheet table td{height:12mm}.worksheet .wide th:first-child,.worksheet .wide td:first-child{width:36mm}
[dir=rtl] body{font-family:Arial,"Segoe UI",sans-serif}
[dir=rtl] h1,[dir=rtl] h2{letter-spacing:0}
[dir=rtl] .math,[dir=rtl] .page-id,[dir=rtl] time{direction:ltr;unicode-bidi:isolate}
@media print{
 body{background:white;font-size:10.5pt;line-height:1.34;print-color-adjust:exact;-webkit-print-color-adjust:exact}
 .page{display:block;max-width:none;min-height:0;margin:0;padding:0;break-after:page}
 .page:last-child{break-after:auto}
 footer{margin-top:5mm}
 h1,h2,h3{break-after:avoid}
 a{text-decoration:none}
 .box,.rule,.track,.checkpoint{break-inside:avoid}
 /* Dense answer tables must keep their footer on the same A4 sheet. */
 .transfer-table td,.transfer-table th{padding:1.05mm 1.65mm}
 .transfer-table+aside{padding:2.5mm 3mm;margin:2.5mm 0}
 /* The answer-free worksheet is genuinely one writable A4 sheet. */
 .worksheet h1{font-size:21pt;margin:4mm 0 2mm}
 .worksheet .blank{min-height:7mm;margin:0.5mm 0 1.5mm}
 .worksheet .blank.small{min-height:5mm}
 .worksheet table td{height:10mm}
 .worksheet .page>ul{display:grid;grid-template-columns:1fr 1fr;column-gap:4mm;margin:1mm 0;padding-inline-start:4mm}
 .worksheet .page>ul li{margin:0}
 .worksheet footer{margin-top:3mm}
}
@media screen and (max-width:700px){
 .page{max-width:100%;margin:0 0 4mm;padding:5vw;min-height:0}
 h1{font-size:23pt}h2{font-size:19pt}header,footer{font-size:8.2pt;gap:3mm}
 .rule,.track{grid-template-columns:repeat(2,minmax(0,1fr))}.track b{font-size:16pt}
 table{font-size:9.1pt}td,th{padding:1.5mm 1mm}td:first-child,th:first-child{width:22mm}.math{white-space:normal}
}
'''
D={
'ru':{
'title':'Шикмона · Руководство преподавателя','sub':'Инженерная метрология','teacher':'Для преподавателя · содержит ключи','learner':'Лист учащегося · без ответов','candidate':'Следующий этап после 0.8.1 · учебная версия','route':'Единая учебная траектория','lead':'Курс для выпускников 9–11 классов и первокурсников инженерных направлений. Сначала научиться измерять, затем проверить геометрические допуски, перенести умение на новую деталь и обосновать инженерное решение.',
'track':['Вводные практикумы','Геометрические практикумы','Накопительные работы','Итоговая работа'],
'instruction':'Как организовать занятие','steps':['2–4 мин · Инженерная проблема и прогноз. Ученик объясняет, какой элемент и условие проверяет.','5–8 мин · Демонстрация и управляемый опыт. Обсудите прибор, базирование, шкалу, единицы.','8–15 мин · Самостоятельная новая задача. Не показывайте решение заранее; другой учащийся контролирует запись измерений.','3–5 мин · Разбор ошибок, вывод и переход. Попросите объяснить выбор метода и границу применимости.'],
'pair':'В паре: оператор управляет прибором, контролёр проверяет чертёж и фиксирует показания. После опыта поменяться ролями. Индивидуальный контроль выполняется без ответа второго учащегося.',
'mode':'Учебный режим оценивает выполненное задание; свободное исследование помогает проверять гипотезы. Не засчитывайте переход сразу за завершение. Долю прохождения и самостоятельное освоение оценивайте раздельно. Печатайте чистый лист учащегося, а ключи оставляйте у преподавателя.',
'route-head':['Порядок','Тема / ориентир по времени'],
'prep':'Размер, прибор, повторяемость, неопределённость · 4 × 15–25 мин',
'block-times':['3 × 15–25 мин + 10–15 мин','3 × 20–30 мин + 10–15 мин','3 × 20–30 мин + 10–15 мин','3 × 20–30 мин + 10–15 мин','3 × 20–30 мин + 10–15 мин','True Position 45–75 мин; 2 × 20–30 мин; контроль 15 мин'],
'final-time':'Комплексная приёмка · 45–60 мин',
'time-note':'Длительности — проектные ориентиры, не измеренный норматив; проведите пилот с целевой аудиторией. При необходимости разделите True Position и финальную работу на два занятия.',
'base':'Проверенные исходные задачи 0.8.1','baseNote':'Ключ относится только к исходному управляемому примеру. В самостоятельном варианте меняются данные; сравнивайте по условию нового варианта. Числа ниже в мм, если не указаны мкм. Не выдавать ключ ученику до проверки.',
'new':'Самостоятельная работа / критерий','answer':'Ключ исходного примера','checkpoint':'Накопительная работа','source':'Источники и ограничения','scope':'Цифровые модели идеализированы. Формулы относятся к заданной геометрии, указанному базированию и выборке; реальная приёмка требует подходящей измерительной стратегии, аттестованных средств, условий, прослеживаемости и правила решения. Граница допуска входит в зону в показанных идеализированных задачах.',
'foundation':'Учимся измерять','foundation_lead':'Четыре практикума формируют основу. Ни шкала, ни число разрядов сами по себе не определяют погрешность измерения.',
'guide':'Рабочий порядок','teacher-key':'Ключ для преподавателя','new-check':'Независимые задачи','mastery':'Самостоятельное освоение','rubricTitle':'Как оценивать работу','rubricLead':'Предложенная шкала для преподавателя — не системный балл приложения. Уровень 0: отсутствует/неверно; 1: частично или только после содержательной подсказки; 2: правильно и самостоятельно. Оценивайте каждый критерий отдельно.',
'rubrics':[
('Чтение чертежа','Указывает элемент, единицы, номинал, пределы или геометрическую зону.'),
('Метод и база','Выбирает средство, направление и установку; объясняет пригодность диапазона/разрешения.'),
('Измерения','Записывает наблюдения с единицами; сохраняет общий ноль и обосновывает полноту выборки.'),
('Расчёт','Использует корректную формулу, знаки, нормаль, радиус/диаметр; сравнивает до округления.'),
('Решение','Различает соответствие, несоответствие и неопределённый результат по заданному правилу, пределы модели.'),
('Перенос','Решает новый вариант без готового ответа и объясняет, что изменилось.')],
'threshold':'Рекомендация: самостоятельное освоение при 10/12 и выше, при этом метод, расчёт и решение — по 2. После подсказки повторить на ином варианте; не путать рекомендацию с автоматическим зачётом приложения. Для зачёта курса — все шесть накопительных задач и итоговая работа.',
'privacy':'Данные ученика','privacy_text':'Работайте без имени и внешнего аккаунта по умолчанию. На общем ПК начните новую локальную сессию после экспорта предыдущей с согласия учащегося; не открывайте чужой журнал. Состояние для возобновления и отчёт для преподавателя — разные файлы. Перед оцениванием проверьте закрытие и повторное открытие приложения, экспорт/импорт на том же комплекте.',
'offline':'Очный и автономный режим','offline_text':'Заранее проверьте браузер или автономный комплект Windows: доступность всех уроков, печать PDF, сохранение при новой сессии. Если WebGL недоступен, используйте расчётную схему и таблицу показаний. Документы самодостаточны; внешние ссылки источников требуют интернета.',
'sourcesNote':'Официальные открытые источники для подготовки; не заменяют полный текст применимых стандартов и документацию прибора. Не утверждается соответствие всей программе МАХАТ.',
'capTitle':'Итоговая инженерная приёмка','capLead':'Незнакомая гражданская деталь или сборка: прочитать чертёж, сформулировать требования, установить систему отсчёта, выбрать метод, снять показания, рассчитать геометрические и размерные параметры, применить заданное правило решения и оформить краткое заключение.',
'capTasks':['Определить требование к размеру отдельно от формы/расположения.','Объяснить выбор базы и измерительного средства, проверить диапазон и разрешение.','Записать исходные показания, единицы и число точек/сечений; отметить модельные ограничения.','Рассчитать без промежуточного округления, сравнить с пределами и учесть заданную неопределённость.','Представить инженерное заключение: решение, основание и следующий контроль при необходимости.'],
'keyPolicy':'Ключ нового варианта преподаватель сверяет с параметрами задачи и отчётом приложения. Не переносите числа из примеров 0.8.1 и не печатайте их на ученическом листе. Новые варианты и их ключи проверяются по исходным моделям; при расхождении фиксировать точный идентификатор кейса.',
'capConclusion':'В заключении «требуется уточнение» — самостоятельный результат по заданному правилу; это не автоматическая негодность. Разделять истинное соответствие неизвестной детали и решение по имеющейся информации.',
'key16Title':'True Position · разбор преподавателю','key16Lead':'Десять разделов исходного практикума № 16. 9 содержательных разделов и зачёт из 8 ответов; 10-й раздел содержит отчёт. Отдельно требуется новый самостоятельный вариант. Исходный ключ приводится здесь для подготовки.',
'steps16head':['Этап','Исходный контроль / ожидаемое наблюдение'],
'quizTitle':'Исходный зачёт · восемь ответов','worksheetTitle':'Лист измерения и инженерного решения',
'wsIntro':'Сначала прочитайте условие в выбранном практикуме. Перепишите исходные данные самостоятельно. Не используйте ключ, пока не выполнили расчёт и вывод.',
'wsFields':['Тема / вариант / дата (имя необязательно)','Контролируемый элемент и условие (размер / форма / ориентация / расположение / биение)','Выбранный прибор, база, диапазон / разрешение и причина выбора','Формула, подстановка, единицы и результат','Граница или интервал неопределённости и правило сравнения','Инженерное решение и его обоснование','Что ещё следует проверить? Что ограничивает модель?','Что я сделал после ошибки или подсказки?'],
'wsColumns':['Точка / сечение','Показание','Единица','Условия / примечание'],
'wsCheck':['Я проверил единицы и пределы.','Я не перепутал радиус и диаметр.','Я отделил размер от геометрии.','Я обосновал базу, выбор точек и сравнение.','Я сформулировал решение своими словами.'],
'return':'К маршруту','note':'Время: ориентир'
},
'en':{
'title':'Shikmona · Teacher’s guide','sub':'Engineering metrology','teacher':'Teacher edition · contains answer keys','learner':'Learner worksheet · no answers','candidate':'Next-stage course after 0.8.1 · teaching edition','route':'A coherent learning path','lead':'For students entering engineering after grades 9–11 and first-year engineering students. Learn to measure first, evaluate geometrical tolerances next, then transfer the skill to an unfamiliar workpiece and justify an engineering decision.',
'track':['Foundation labs','Geometrical labs','Cumulative tasks','Final project'],
'instruction':'How to run a lesson','steps':['2–4 min · Engineering problem and prediction. Ask learners to explain what feature and requirement they are checking.','5–8 min · Demonstration and guided practice. Discuss the instrument, setup, scale, and units.','8–15 min · Independent new task. Do not reveal the answer in advance; another student can check the recorded readings.','3–5 min · Error review, conclusion, and transition. Ask learners to justify the method and state the model’s limitations.'],
'pair':'In pairs: the operator controls the instrument; the recorder checks the drawing and logs readings. Swap roles after the experiment. Complete individual assessment without the partner’s answers.',
'mode':'Study mode checks completion; free exploration supports hypotheses. A link to the next topic does not prove mastery. Distinguish completion from independent attainment. Print the separate learner worksheet and retain the solutions for the teacher.',
'route-head':['Sequence','Topic / suggested time'],
'prep':'Size, instruments, repeatability, uncertainty · 4 × 15–25 min',
'block-times':['3 × 15–25 min + 10–15 min','3 × 20–30 min + 10–15 min','3 × 20–30 min + 10–15 min','3 × 20–30 min + 10–15 min','3 × 20–30 min + 10–15 min','True Position 45–75 min; 2 × 20–30 min; checkpoint 15 min'],
'final-time':'Integrated inspection · 45–60 min',
'time-note':'The times are planning estimates, not measured standards. Pilot them with the intended audience. If needed, split True Position and the final project into two sessions.',
'base':'Verified guided examples from 0.8.1','baseNote':'These answers apply only to the original guided example. Independent variants change the data; use the new task condition. All dimensions below are in mm unless µm is specified. Do not distribute the answers before solving.',
'new':'Independent work / criterion','answer':'Guided example key','checkpoint':'Cumulative checkpoint','source':'Sources and limitations','scope':'Digital models are idealised. Equations apply to the specified geometry, setup and sampling. Inspection of actual workpieces requires a suitable measurement strategy, verified instruments, controlled conditions, traceability and decision rules. In the specified idealised tasks, the tolerance boundary is included.',
'foundation':'Learning to measure','foundation_lead':'Four laboratories establish the measurement foundation. Neither the scale division nor number of displayed digits establishes the measurement error by itself.',
'guide':'Working sequence','teacher-key':'Teacher’s key','new-check':'Independent tasks','mastery':'Independent attainment','rubricTitle':'Assessment rubric','rubricLead':'This is a suggested teacher rubric, not the application’s automatic score. Level 0: absent or incorrect; 1: partly correct or only after a substantive hint; 2: independently correct. Assess each criterion separately.',
'rubrics':[
('Drawing interpretation','Identifies the feature, units, nominal size, limits or geometrical zone.'),
('Method and datum','Selects an instrument, direction and setup; explains the suitability of range and resolution.'),
('Measurements','Records readings and units; retains a common zero and justifies sampling coverage.'),
('Calculation','Uses the correct equation, signs, normal direction, radius/diameter; compares before rounding.'),
('Decision','Distinguishes conformity, nonconformity and an inconclusive result under the specified rule, with limitations.'),
('Transfer','Solves an unfamiliar variant without the answer and explains what changed.')],
'threshold':'Suggested independent attainment: 10/12 or above with scores of 2 for method, calculation and decision. After a hint, retry on a different variant. This is not the application’s automatic grading rule. Course assessment: all six checkpoints and the final project.',
'privacy':'Learner data','privacy_text':'Do not require a name or external account by default. On a shared PC, start a new local session after exporting the previous one with the learner’s consent; do not open another learner’s journal. A resume-state file is different from a teacher’s results report. Before an assessment, verify closing and reopening the application, and export/import in the same package.',
'offline':'Classroom and offline use','offline_text':'Check the browser or standalone Windows package ahead of class: all lessons, PDF printing and session recovery. Where WebGL is unavailable, use the calculation diagram and readings table. These documents work offline; external reference links require internet access.',
'sourcesNote':'Official open resources for teaching preparation; they do not replace the full applicable standards and instrument documentation. No claim of complete coverage of the MAHAT syllabus is made.',
'capTitle':'Final engineering inspection','capLead':'An unfamiliar civilian component or assembly: read the drawing, formulate requirements, establish a reference frame, select the method, take readings, calculate size and geometrical quantities, apply the specified decision rule, and prepare a short inspection report.',
'capTasks':['Identify the size requirement separately from form or location.','Justify datum and instrument selection, including range and resolution.','Record raw readings, units and the points or sections sampled; state model limitations.','Calculate without intermediate rounding, compare with limits, and use the specified uncertainty.','Present an engineering conclusion: decision, evidence, and further checks if needed.'],
'keyPolicy':'Check the new variant against its task parameters and the application report. Do not carry the example values from 0.8.1 into an independent task or print them on the learner worksheet. Verify new numeric keys against source models; record the exact case identifier if any discrepancy is found.',
'capConclusion':'“Further evidence required” is a legitimate conclusion under the given decision rule, not automatic rejection. Distinguish actual conformity of an unknown component from the decision supported by available evidence.',
'key16Title':'True Position · teacher walkthrough','key16Lead':'The original practical 16 contains ten sections, nine with required activity and an eight-response assessment; section 10 is a report. Independent transfer is a separate task. The original key is included here for preparation.',
'steps16head':['Stage','Original check / expected observation'],
'quizTitle':'Original assessment · eight answers','worksheetTitle':'Measurement and engineering decision worksheet',
'wsIntro':'Read the selected practical’s task. Record the supplied data independently. Do not use the key until you have completed your calculation and decision.',
'wsFields':['Topic / variant / date (name optional)','Feature and requirement (size / form / orientation / location / run-out)','Instrument, datum, range/resolution and reason for selection','Equation, substitution, units and result','Boundary or uncertainty interval and comparison rule','Engineering decision and supporting reasoning','What else must be checked? What limits the model?','What did I do after an error or hint?'],
'wsColumns':['Point / section','Reading','Unit','Conditions / note'],
'wsCheck':['I checked units and limits.','I distinguished radius from diameter.','I separated size from geometry.','I justified the datum, sampling and comparison.','I stated the decision in my own words.'],
'return':'Back to route','note':'Suggested time'
},
'he':{
'title':'שיקמונה · מדריך למורה','sub':'מטרולוגיה הנדסית','teacher':'מהדורה למורים · כוללת מפתחות תשובה','learner':'דף עבודה ללומד · ללא תשובות','candidate':'שלב הקורס הבא לאחר 0.8.1 · מהדורת הוראה','route':'מסלול למידה רציף','lead':'למסיימי כיתות ט׳–י״א הנכנסים ללימודי הנדסה ולסטודנטים בשנה הראשונה. תחילה לומדים למדוד, אחר כך בודקים סבולות גיאומטריות, ולבסוף מיישמים את המיומנות על חלק לא מוכר ומנמקים החלטה הנדסית.',
'track':['מעבדות מבוא','מעבדות גיאומטריות','משימות מצטברות','פרויקט מסכם'],
'instruction':'כיצד לנהל שיעור','steps':['2–4 דק׳ · בעיה הנדסית ותחזית. בקשו מהלומד להסביר איזה רכיב ואיזו דרישה הוא בודק.','5–8 דק׳ · הדגמה והתנסות מודרכת. דונו במכשיר, בהתקנה, בסולם המדידה וביחידות.','8–15 דק׳ · משימה עצמאית חדשה. אל תציגו את הפתרון מראש; לומד נוסף יכול לבדוק את רישום הקריאות.','3–5 דק׳ · ניתוח טעויות, מסקנה ומעבר. בקשו לנמק את שיטת המדידה ואת מגבלות המודל.'],
'pair':'בזוגות: המפעיל שולט במכשיר והמתעד בודק את השרטוט ורושם את הקריאות. לאחר הניסוי מחליפים תפקידים. ההערכה האישית מתבצעת ללא תשובות מהשותף.',
'mode':'מצב הלימוד בודק השלמת משימה; מצב החקר החופשי מיועד לבדיקת השערות. מעבר לנושא הבא אינו הוכחת שליטה. הפרידו בין השלמה לבין ביצוע עצמאי. הדפיסו את דף העבודה הנפרד ושמרו את הפתרונות בידי המורה.',
'route-head':['סדר','נושא / זמן מומלץ'],
'prep':'מידות, מכשירים, הדירות, אי־ודאות · 4 × 15–25 דק׳',
'block-times':['3 × 15–25 דק׳ + 10–15 דק׳','3 × 20–30 דק׳ + 10–15 דק׳','3 × 20–30 דק׳ + 10–15 דק׳','3 × 20–30 דק׳ + 10–15 דק׳','3 × 20–30 דק׳ + 10–15 דק׳','True Position: 45–75 דק׳; 2 × 20–30 דק׳; בקרה 15 דק׳'],
'final-time':'בדיקת קבלה משולבת · 45–60 דק׳',
'time-note':'הזמנים הם אומדני תכנון, לא תקן שנמדד. יש לבחון אותם עם קהל היעד. במידת הצורך חלקו את שיעור True Position ואת הפרויקט המסכם לשני מפגשים.',
'base':'הדוגמאות המודרכות המאומתות מ־0.8.1','baseNote':'מפתחות אלה חלים רק על הדוגמה המודרכת המקורית. בגרסאות העצמאיות הנתונים משתנים; השתמשו בתנאי המשימה החדשה. המידות להלן במ״מ, אלא אם צוין מיקרומטר. אין למסור את התשובות ללומד לפני הפתרון.',
'new':'משימה עצמאית / קריטריון','answer':'מפתח לדוגמה המודרכת','checkpoint':'משימת בקרה מצטברת','source':'מקורות ומגבלות','scope':'המודלים הדיגיטליים הם אידיאליזציות. הנוסחאות חלות על הגיאומטריה, ההתקנה והדגימה המוגדרות. בדיקה של חלק ממשי מחייבת אסטרטגיית מדידה מתאימה, אמצעי מדידה מאומתים, תנאים מבוקרים, עקיבות וכלל החלטה. במשימות האידיאליות המוצגות גבול הסבולת נכלל בתחום.',
'foundation':'לומדים למדוד','foundation_lead':'ארבע מעבדות מקנות את יסודות המדידה. ערך החלוקה בסולם ומספר הספרות בתצוגה אינם קובעים כשלעצמם את שגיאת המדידה.',
'guide':'מהלך עבודה','teacher-key':'מפתח למורה','new-check':'משימות עצמאיות','mastery':'שליטה עצמאית','rubricTitle':'מחוון להערכת העבודה','rubricLead':'זהו מחוון מוצע למורה, ולא הציון האוטומטי ביישום. רמה 0: חסר או שגוי; 1: נכון חלקית או רק לאחר רמז מהותי; 2: נכון באופן עצמאי. העריכו כל קריטריון בנפרד.',
'rubrics':[
('קריאת שרטוט','זיהוי הרכיב הנבדק, היחידות, המידה הנקובה, הגבולות או אזור הסבולת.'),
('שיטה ובסיס ייחוס','בחירת מכשיר, כיוון והתקנה; נימוק התאמת תחום המדידה והרזולוציה.'),
('מדידות','רישום קריאות ויחידות; שמירה על אפס משותף ונימוק כיסוי הדגימה.'),
('חישוב','שימוש בנוסחה, סימנים, נורמל, רדיוס או קוטר נכונים; השוואה לפני עיגול.'),
('החלטה','הבחנה בין התאמה, אי־התאמה ותוצאה שאינה חד־משמעית לפי הכלל הנתון, תוך ציון המגבלות.'),
('העברה למצב חדש','פתרון גרסה לא מוכרת ללא תשובה מוכנה והסבר מה השתנה.')],
'threshold':'המלצה לשליטה עצמאית: 10/12 ומעלה, עם ציון 2 בשיטה, בחישוב ובהחלטה. לאחר רמז, נסו גרסה אחרת. זו אינה שיטת הניקוד האוטומטית של היישום. הערכת הקורס: שש משימות הבקרה והפרויקט המסכם.',
'privacy':'נתוני הלומד','privacy_text':'כברירת מחדל אין לדרוש שם או חשבון חיצוני. במחשב משותף פתחו מפגש מקומי חדש לאחר ייצוא המפגש הקודם בהסכמת הלומד; אין לפתוח יומן של לומד אחר. קובץ מצב לחידוש הלמידה שונה מדוח תוצאות למורה. לפני הערכה, בדקו סגירה ופתיחה מחדש של היישום וייצוא/ייבוא באותה חבילה.',
'offline':'בכיתה ובמצב לא מקוון','offline_text':'בדקו מראש את הדפדפן או את חבילת Windows העצמאית: כל השיעורים, הדפסת PDF ושחזור המפגש. אם WebGL אינו זמין, השתמשו בתרשים החישוב ובטבלת הקריאות. מסמכים אלה עובדים ללא אינטרנט; הקישורים למקורות חיצוניים דורשים חיבור.',
'sourcesNote':'מקורות רשמיים פתוחים להכנת הוראה; אינם מחליפים את נוסח התקנים המלא ואת תיעוד המכשיר. אין כאן טענה לכיסוי מלא של תוכנית מה״ט.',
'capTitle':'בדיקת קבלה הנדסית מסכמת','capLead':'חלק אזרחי או מכלול שאינו מוכר: קריאת השרטוט, ניסוח הדרישות, קביעת מערכת ייחוס, בחירת השיטה, ביצוע קריאות, חישוב גדלים ממדיים וגיאומטריים, יישום כלל ההחלטה הנתון והכנת דוח בדיקה קצר.',
'capTasks':['זהו דרישת מידה בנפרד מדרישת צורה או מיקום.','נמקו את בחירת בסיס הייחוס ומכשיר המדידה, לרבות תחום ורזולוציה.','רשמו קריאות מקור, יחידות ונקודות או חתכים שנדגמו; ציינו את מגבלות המודל.','חשבו ללא עיגול ביניים, השוו לגבולות והתחשבו באי־הוודאות הנתונה.','הציגו מסקנה הנדסית: החלטה, ראיות ובדיקות המשך בעת הצורך.'],
'keyPolicy':'בדקו את הגרסה החדשה מול פרמטרי המשימה ודוח היישום. אין להעביר את ערכי הדוגמאות מ־0.8.1 למשימה עצמאית או להדפיסם בדף הלומד. מפתחות מספריים חדשים נבדקים מול מודלי המקור; אם מתגלה פער יש לרשום את מזהה המקרה המדויק.',
'capConclusion':'״נדרשת בדיקת המשך״ היא מסקנה תקפה לפי כלל ההחלטה הנתון, ולא פסילה אוטומטית. יש להבחין בין ההתאמה בפועל של חלק שמצבו אינו ידוע לבין ההחלטה הנתמכת במידע הקיים.',
'key16Title':'True Position · מהלך למורה','key16Lead':'השיעור המקורי 16 כולל עשרה חלקים: תשעה ובהם פעילות נדרשת ומבחן בן שמונה תשובות; חלק 10 הוא דוח. העברת הידע באופן עצמאי היא משימה נפרדת. המפתח המקורי מובא כאן להכנה.',
'steps16head':['שלב','בדיקה מקורית / תוצאה צפויה'],
'quizTitle':'המבחן המקורי · שמונה תשובות','worksheetTitle':'דף עבודה למדידה ולקבלת החלטה הנדסית',
'wsIntro':'קראו את התנאי במעבדה שנבחרה. רשמו את הנתונים בכוחות עצמכם. אל תשתמשו במפתח לפני השלמת החישוב והמסקנה.',
'wsFields':['נושא / גרסה / תאריך (שם אינו חובה)','רכיב נבדק ודרישה (מידה / צורה / כיוון / מיקום / סטיית סיבוב)','מכשיר נבחר, בסיס, תחום / רזולוציה ונימוק','נוסחה, הצבה, יחידות ותוצאה','גבול או רווח אי־ודאות וכלל השוואה','החלטה הנדסית ונימוקה','מה עוד יש לבדוק? מה מגביל את המודל?','מה עשיתי בעקבות טעות או רמז?'],
'wsColumns':['נקודה / חתך','קריאה','יחידה','תנאים / הערה'],
'wsCheck':['בדקתי את היחידות והגבולות.','הבחנתי בין רדיוס לקוטר.','הפרדתי בין מידה לגיאומטריה.','נימקתי את הבסיס, הדגימה וההשוואה.','ניסחתי את ההחלטה במילים שלי.'],
'return':'חזרה למסלול','note':'זמן מומלץ'
}}
# original 0.8.1 guided numerical key, source-model checked; punctuation localised at render.
BASE_MATH=[
'9.980; 10.050; 9.980 | 9.900 ≤ h ≤ 10.100 | 10.050 − 9.980 = 0.070 > 0.050',
'6 → 3 → 1 → 0; A → B → C; +X',
'20.040 − 20.000 = 0.040 ≤ 0.050',
'0.030 / √(1 + (0.100/80)²) ≈ 0.0300 ≤ 0.060',
'0.050 − (−0.050) = 0.1000 > 0.060',
'20.060 − 19.980 = 0.080 > 0.060',
'0.015; 0.055; 0.045 | 0.055 − 0.015 = 0.040 ≤ 0.060',
'19.990…20.020 | d = −0.010…+0.020 | 2 × 0.020 = 0.040 ≤ 0.060',
'19.965…20.045 | 2 × 0.045 = 0.090 > 0.060',
'25.035 − 24.965 = 0.070 > 0.050',
'25.000; 25.075; 25.030 | 25.075 − 25.000 = 0.075 > 0.060',
'X = (−4.970 + 5.030)/2 = 0.030; Y = (−4.960 + 5.040)/2 = 0.040 | 2r = 0.100 > 0.080',
'0.210 − 0.150 = 0.060 ≤ 0.080',
'0.260 − 0.150 = 0.110 > 0.080 | 0.110 − 0.080 = 0.030',
'(−5.990 + 6.060)/2 = 0.035 | 2 × 0.035 = 0.070 > 0.060',
'H4: E = 2√(0.060² + 0.040²) ≈ 0.1442 ≤ 0.200 | H3: E₀ ≈ 0.0447; E₈ ≈ 0.2474 > 0.200',
'10.000 + 0.100 = 10.100 | 10.100 − 9.940 = 0.160 | E = 2 × 0.075 = 0.150 ≤ 0.160',
'6.000 − 0.080 − 10.060/2 = 0.890 < 0.900 | 10.060 + 2 × 0.080 = 10.220 > 10.200']
GROUPS={
'ru':[
('Чертёж и установка','Почему одинаковые размеры не гарантируют нужную форму?','По новому образцу различить размер и форму, выбрать устойчивую установку и обосновать дорожку щупа.'),
('Плоские грани','Может ли ровная грань идти под уклон?','По одной детали выбрать базовую плоскость, сравнить свободную и ориентированную зоны, определить необходимость дополнительного контроля.'),
('Угол и профиль','Где шаблон заденет гребень?','Выбрать нормаль к профилю/скосу; оценить один срез и поверхность, не усреднять выход за границу.'),
('Тела вращения','Каждый пояс круглый. Означает ли это годность цилиндра?','Найти геометрический центр, оценить радиусы нескольких сечений и различить круговой контур и положение центра.'),
('Вал и паз','Почему нельзя обнулять индикатор в каждом сечении?','По данным вращения с общим нулём вычислить локальный и полный размах; проверить срединную плоскость паза.'),
('Сборка и материал','Пройдёт ли палец? Хватит ли металла?','По новой паре деталей вычислить позиционное отклонение, сравнить размер и функциональные границы MMR/LMR.')
],
'en':[
('Drawing and setup','Why do matching sizes not guarantee the required form?','On an unfamiliar part, distinguish size and form, select a stable setup, and justify the probe path.'),
('Plane surfaces','Can a flat surface be tilted?','For one workpiece, select the datum plane, compare free and oriented zones, and decide if more measurements are needed.'),
('Angle and profile','Where will a template catch the ridge?','Choose the normal to a profile or bevel; evaluate one section and the surface. Never average away an out-of-zone point.'),
('Bodies of revolution','Every section is circular. Does the complete cylinder conform?','Find a geometrical centre, evaluate radii at several sections, and distinguish contour form from centre location.'),
('Shaft and slot','Why must the indicator retain a common zero?','From rotation readings with one zero, compute local and total ranges; evaluate the slot’s median plane.'),
('Assembly and material','Will the pin fit? Is enough material left?','For a new mating pair, calculate position deviation, check size separately and compare MMR/LMR functional boundaries.')
],
'he':[
('שרטוט והתקנה','מדוע מידות תואמות אינן מבטיחות את הצורה הנדרשת?','בחלק חדש הבחינו בין מידה לצורה, בחרו התקנה יציבה ונמקו את מסלול הגשש.'),
('משטחים מישוריים','האם משטח מישורי יכול להיות מוטה?','בחרו מישור ייחוס, השוו אזור חופשי לאזור מכוון והחליטו אם דרושות מדידות נוספות.'),
('זווית ופרופיל','היכן תיתקל התבנית ברכס?','בחרו נורמל לפרופיל או למשטח המשופע; העריכו חתך אחד ומשטח שלם. אין לבטל נקודה מחוץ לאזור באמצעות ממוצע.'),
('גופי סיבוב','כל חתך עגול. האם הגליל השלם מתאים?','מצאו מרכז גיאומטרי, העריכו רדיוסים במספר חתכים והבחינו בין צורת המתאר למיקום המרכז.'),
('גל וחריץ','מדוע אין לאפס את המחוגן בכל חתך?','חשבו תחום מקומי וכולל מנתוני סיבוב באפס משותף; בדקו את מישור האמצע של החריץ.'),
('הרכבה וכמות חומר','האם הפין ייכנס? האם יישאר מספיק חומר?','בזוג חלקים חדש חשבו סטיית מיקום, בדקו מידה בנפרד והשוו גבולות פונקציונליים של MMR/LMR.')
]}
# title, action, verdict+scope, new transfer target
LESSONS={
'ru':[
('Как читать допуск','Крышка качается: измерить толщину в трёх местах и найти ширину минимальной зоны верхней грани.','Размер в допуске, форма нет. Только для заданной симметричной поверхности трёх высот достаточно.','По другой пластине определить два независимых результата — размер и форму.'),
('Базы и установка','Продемонстрировать шесть движений, установить опоры A, B, C.','После A и B остаётся сдвиг X. Базовый элемент физический; база идеальная, построена по нему.','Распознать недостаточную/коллинеарную установку и объяснить оставшуюся степень свободы.'),
('Прямолинейность','Выровнять концы и записать дорожку 100 мм; отделить общий наклон.','Линия в допуске. Для этой симметричной дуги выравнивание концов даёт минимум.','Различить наклон прямой и изгиб; объяснить необходимость соседней дорожки.'),
('Плоскостность','Измерить сетку 3 × 3 на участке 80 × 40; разрешить общий наклон двух границ.','В допуске. В «Скрытом выступе» после точки 10 ширина 0,1500 мм, вне допуска.','Выбрать свободную зону и показать, почему разреженная сетка может пропустить дефект.'),
('Параллельность','На тех же девяти точках построить слой параллельно базе A.','Вне допуска. Ровный клин имеет нулевую плоскостность и 0,1000 мм параллельности. При скрытом выступе 0,1750 мм.','Сравнить два требования одной детали; не наклонять ориентированную зону.'),
('Перпендикулярность','Снять X боковой стенки на высотах 5, 20, 35 мм; сохранить 90° к A.','Вне допуска. Общий сдвиг не меняет ширину зоны; положение проверяют отдельно.','Выбрать базу и направление, отличить сдвиг стенки от наклона.'),
('Наклон','Скос 30°; снять три отсчёта d по нормали к скосу при s = −15, 0, 15 мм.','В допуске. 0,060 в рамке — ширина зоны в мм, не градусы.','Выбрать направление измерения и сравнить нормальные отклонения.'),
('Профиль линии','Для дуги R20 с базами A/B/C измерить радиусы при −45°, 0°, +45° на Y = 20 мм.','Срез в допуске. Зона симметрична вокруг заданной дуги; другие срезы неизвестны.','Определить знак отклонения, оценить удвоенный максимум модуля.'),
('Профиль поверхности','Измерить по три радиуса на Y = 5, 20, 35 мм.','Поверхность вне допуска. Усреднение срезов не устраняет точку за границей.','Выбрать сечения и выявить нарушение, незаметное в среднем срезе.'),
('Круглость','Совместить центры, убрать смещение установки 0,060 мм, записать оборот.','Вне допуска. Для этого симметричного контура центр известен, для произвольного — ищется.','Отличить овальность центрированного контура от эксцентриситета круглого.'),
('Цилиндричность','Записать три оборота на высотах 10, 50 и 90 мм с общим нулём.','Вне допуска. Без середины получили бы 0,030 мм; для реальной детали трёх поясов может быть мало.','Выбрать общую ось, отличить конусность/бочкообразность от отдельных круглостей.'),
('Концентричность','Центр наружной окружности задаёт A; взять полусуммы двух пар координат.','Вне допуска. Половина зоны Ø0,080 = 0,040 мм; один срез не характеризует всю ось.','Найти центр по знаковым координатам и диаметральное отклонение; обосновать второй срез.'),
('Радиальное биение','Выбрать индикатор; полный оборот в левом сечении, общий ноль.','Сечение в допуске. Деление шкалы 0,01 мм, тысячные на экране — расчёт модели, не подтверждённая точность прибора.','Независимо снять min/max, вычислить размах, объяснить движение круглого среза.'),
('Полное радиальное биение','Записать обороты в трёх сечениях −80, 0, +80 мм, сохранить ноль.','Поверхность вне допуска. Размах каждого сечения 0,060 мм, но крайние значения разных сечений дают превышение.','Указать глобальные min и max и объяснить ошибку отдельного обнуления.'),
('Симметричность','Снять стороны паза в трёх сечениях, взять полусуммы координат.','Вне допуска. Середины 0,005; 0,020; 0,035 мм; симметричное изменение ширины не меняет середину.','Отделить ширину паза от расположения его срединной плоскости.'),
('Позиционный допуск','На КИМ сравнить H4 и H3; у H3 измерить срезы на 2 и 4 мм, восстановить прямую ось.','H4 — параллельная ось в допуске; H3 — выход за зону на глубине 8 мм. Для изогнутой оси двух срезов мало.','Самостоятельно выбрать базы и метод, сравнить размер и цилиндрическую зону; проверить всю ось.'),
('Требование максимума материала (вал)','Палец Ø9,940, допустимый размер 9,900…10,000, требование MMR Ⓜ Ø0,100.','Палец проходит кольцо. При Ø9,880 кольцо проходит, но размер вне пределов. MMC — состояние, MMR — требование.','Рассчитать границу наружного элемента и доступный E, размер проверить отдельно.'),
('Требование минимума материала','Отверстие Ø10,060, сдвиг +0,080, номинальный отступ 6,000; минимум стенки 0,900.','Негодна; стенка меньше на 0,010 мм. При сдвиге от края правой стенки хватает, но возможно нарушение круговой границы LMR.','Проверить минимум материала, размер и границу целиком, учитывать положение края.')
],
'en':[
('Reading a tolerance','A cover rocks: measure three thicknesses and find the upper surface’s minimum-zone width.','Size conforms; form does not. Three heights suffice only for this specified symmetric surface.','For a new plate, decide independently on size and form.'),
('Datums and setup','Demonstrate six degrees of freedom, then apply supports A, B, C.','After A and B, translation along X remains. The datum feature is physical; the derived datum is ideal.','Identify inadequate/collinear support and explain the remaining degree of freedom.'),
('Straightness','Level the ends and record the 100 mm track; separate overall tilt from form.','The line conforms. For this symmetric curve, levelling the ends yields the minimum.','Distinguish tilt of a straight line from bend; justify an additional track.'),
('Flatness','Measure a 3 × 3 grid over 80 × 40; allow both zone boundaries to tilt together.','Conforms. In the Hidden bump case, adding point 10 gives 0.1500 mm, out of tolerance.','Choose a free zone and show why sparse sampling may miss a defect.'),
('Parallelism','Using the same nine points, construct a zone parallel to datum A.','Does not conform. A perfectly flat wedge gives zero flatness deviation and 0.1000 mm parallelism deviation. Hidden bump: 0.1750 mm.','Compare two requirements on one part; do not tilt the oriented zone.'),
('Perpendicularity','Record side-wall X at heights 5, 20, 35 mm; retain 90° to A.','Does not conform. A rigid translation does not change zone width; location is checked separately.','Select the datum and measuring direction; distinguish shift from tilt.'),
('Angularity','30° bevel: obtain three normal readings d at s = −15, 0, 15 mm.','Conforms. The 0.060 in the frame is zone width in mm, not degrees.','Select the measurement direction and compare normal deviations.'),
('Profile of a line','For the R20 arc with A/B/C, measure radii at −45°, 0°, +45° on Y = 20 mm.','The section conforms. The zone is symmetric about the specified arc; other sections are unknown.','Find the deviation sign and evaluate twice the largest absolute deviation.'),
('Profile of a surface','Take three radii on each of Y = 5, 20 and 35 mm.','The surface does not conform. Averaging sections cannot remove a point outside the zone.','Select sections and detect a defect missed by the middle section.'),
('Circularity (roundness)','Align centres, removing 0.060 mm setup offset, and record a rotation.','Does not conform. Symmetry fixes the centre here; for a general contour, the centre must be determined.','Distinguish ovality of a centred contour from eccentricity of a circular contour.'),
('Cylindricity','Record a rotation at each of 10, 50 and 90 mm with one zero.','Does not conform. Without the middle band, the range would be 0.030 mm; three bands may not suffice for a real part.','Select a common axis; distinguish taper/barrel form from the circularity of individual sections.'),
('Concentricity','Outer-circle centre defines A; average the two pairs of signed coordinates.','Does not conform. The radius of the Ø0.080 zone is 0.040 mm; one section does not establish the entire axis.','Find the centre and diametrical deviation; justify a second section.'),
('Circular radial run-out','Select an indicator, record one full revolution in the left section, maintain the zero.','Section conforms. The scale division is 0.01 mm; thousandths on screen are calculated model values, not validated instrument accuracy.','Independently read min/max, compute the range and explain the signal from a round section.'),
('Total radial run-out','Record revolutions at −80, 0 and +80 mm; retain the common zero.','The surface does not conform. Each local range is 0.060 mm, but extremes across sections exceed the limit.','Identify global min and max, and explain the error of resetting zero at each section.'),
('Symmetry','Measure both slot faces in three sections; average each pair of signed coordinates.','Does not conform. Midpoints are 0.005, 0.020 and 0.035 mm. Symmetric changes of width do not move the midpoint.','Distinguish slot width from location of its median plane.'),
('True Position','On a CMM, compare H4 and H3; sample H3 at depths 2 and 4 mm and reconstruct a straight axis.','H4 has a conforming parallel axis; H3 exceeds the zone at depth 8 mm. Two sections are not enough for a curved axis.','Independently select the datums and method; check size and cylindrical zone along the entire axis.'),
('Maximum material requirement (shaft)','Pin Ø9.940, size limits 9.900–10.000, MMR Ⓜ Ø0.100.','The pin fits the ring. At Ø9.880 the ring still fits, but the size fails. MMC is a condition; MMR a requirement.','Compute the external-feature boundary and available E; assess size separately.'),
('Least material requirement','Hole Ø10.060, shift +0.080, nominal edge distance 6.000; minimum web 0.900.','Fails; web is 0.010 mm too thin. A shift away from the edge may preserve the right web yet violate the full LMR boundary.','Check least material, size and the complete boundary; account for edge location.')
],
'he':[
('איך קוראים סימון סבולת','המכסה מתנדנד: מדדו עובי בשלוש נקודות ומצאו את רוחב האזור המזערי למשטח העליון.','המידה בתחום, הצורה מחוץ לתחום. שלושה גבהים מספיקים רק במשטח הסימטרי הנתון.','בלוח חדש קבעו בנפרד התאמת מידה והתאמת צורה.'),
('בסיסי ייחוס והצבה','הדגימו שש דרגות חופש והתקינו את התומכים לפי A, B, C.','אחרי A ו־B נותרת הזזה לאורך X. רכיב הייחוס ממשי; בסיס הייחוס הנגזר הוא אידיאלי.','זהו תמיכה חסרה או קוליניארית והסבירו את דרגת החופש שנותרה.'),
('ישרות','יישרו את הקצוות ורשמו מסלול באורך 100 מ״מ; הפרידו בין ההטיה הכוללת לצורה.','הקו בתחום. בעקומה הסימטרית הזאת יישור הקצוות נותן את המינימום.','הבחינו בין הטיית קו ישר לכיפוף; נמקו מדידה במסלול נוסף.'),
('מישוריות','מדדו רשת 3 × 3 בשטח 80 × 40; אפשרו לשני גבולות האזור להיות מוטים יחד.','בתוך הסבולת. במקרה הבליטה הנסתרת, הוספת נקודה 10 נותנת 0.1500 מ״מ, מחוץ לסבולת.','בחרו אזור חופשי והסבירו כיצד דגימה דלילה עלולה להחמיץ פגם.'),
('מקביליות','באותן תשע נקודות בנו אזור מקביל לבסיס ייחוס A.','מחוץ לסבולת. טריז מישורי לחלוטין נותן סטיית מישוריות אפס ומקביליות 0.1000 מ״מ. בליטה נסתרת: 0.1750 מ״מ.','השוו שתי דרישות באותו חלק; אין להטות את האזור המכוון.'),
('ניצבות','מדדו X של הדופן בגבהים 5, 20, 35 מ״מ; שמרו 90° ביחס ל־A.','מחוץ לסבולת. הזזה קשיחה אינה משנה את רוחב האזור; המיקום נבדק בנפרד.','בחרו בסיס וכיוון מדידה; הבחינו בין הזזת הדופן להטייתה.'),
('נטייה (זוויתיות)','משטח משופע ב־30°: קחו שלוש קריאות d בכיוון הנורמל במיקומים s = −15, 0, 15 מ״מ.','בתוך הסבולת. 0.060 במסגרת הוא רוחב האזור במ״מ, לא מעלות.','בחרו כיוון מדידה והשוו סטיות נורמליות.'),
('פרופיל קו','בקשת R20 עם A/B/C מדדו רדיוסים בזוויות −45°, 0°, +45° בחתך Y = 20 מ״מ.','החתך בתחום. האזור סימטרי סביב הקשת הנתונה; יתר החתכים טרם נבדקו.','קבעו את סימן הסטייה וחשבו פעמיים את הסטייה המוחלטת הגדולה ביותר.'),
('פרופיל משטח','מדדו שלושה רדיוסים בכל אחד מהחתכים Y = 5, 20, 35 מ״מ.','המשטח מחוץ לסבולת. ממוצע החתכים אינו מבטל נקודה מחוץ לאזור.','בחרו חתכים וגלו פגם שלא נצפה בחתך האמצעי.'),
('עגוליות (עגילות)','התאימו את המרכזים, הסירו סטיית התקנה 0.060 מ״מ ורשמו סיבוב.','מחוץ לסבולת. הסימטריה קובעת את המרכז כאן; במתאר כללי יש לקבוע את המרכז.','הבחינו בין אובליות במתאר ממורכז לאקסצנטריות של מתאר עגול.'),
('גליליות','רשמו סיבוב בכל אחד מהגבהים 10, 50, 90 מ״מ באפס משותף.','מחוץ לסבולת. ללא החתך האמצעי היה מתקבל תחום 0.030 מ״מ; בחלק אמיתי ייתכן ששלושה חתכים אינם מספיקים.','בחרו ציר משותף והבחינו בין חרוטיות או צורת חבית לעגילות של חתכים נפרדים.'),
('מרכזיות (קונצנטריות)','מרכז המעגל החיצוני קובע את A; חשבו ממוצע של כל זוג קואורדינטות מסומנות.','מחוץ לסבולת. רדיוס אזור Ø0.080 הוא 0.040 מ״מ; חתך אחד אינו קובע את הציר כולו.','מצאו מרכז וסטייה קוטרית; נמקו את הצורך בחתך שני.'),
('סטייה רדיאלית בסיבוב','בחרו מחוגן ורשמו סיבוב מלא בחתך השמאלי, תוך שמירת האפס.','החתך בתחום. ערך החלוקה הוא 0.01 מ״מ; אלפיות בתצוגה הן ערכי מודל מחושבים, לא דיוק מוכח של המכשיר.','קראו מינימום ומקסימום, חשבו את תחום הקריאות והסבירו מדוע מתקבל אות בחתך עגול.'),
('סטייה רדיאלית כוללת בסיבוב','רשמו סיבובים ב־−80, 0, +80 מ״מ ושמרו אפס משותף.','המשטח מחוץ לסבולת. בכל חתך התחום 0.060 מ״מ, אך הקיצונים בחתכים שונים חורגים מהגבול.','זהו מינימום ומקסימום כוללים והסבירו את השגיאה של איפוס בכל חתך.'),
('סימטריות','מדדו את שתי דופנות החריץ בשלושה חתכים וחשבו את ממוצע הקואורדינטות בכל זוג.','מחוץ לסבולת. נקודות האמצע 0.005, 0.020, 0.035 מ״מ; שינוי סימטרי ברוחב אינו מזיז את האמצע.','הפרידו בין רוחב החריץ למיקום מישור האמצע.'),
('סבולת מיקום (True Position)','במכונת מדידה קואורדינטיבית השוו H4 ו־H3; ב־H3 מדדו בעומקים 2 ו־4 מ״מ ושחזרו ציר ישר.','ל־H4 ציר מקביל בתחום; H3 חורג מהאזור בעומק 8 מ״מ. שני חתכים אינם מספיקים לציר מעוקל.','בחרו בעצמכם בסיסים ושיטה; בדקו בנפרד את המידה ואת האזור הגלילי לאורך הציר כולו.'),
('מצב חומר מרבי של ציר (דרישת MMR)','פין Ø9.940, גבולות מידה 9.900–10.000, דרישת MMR Ⓜ Ø0.100.','הפין עובר בטבעת. בקוטר Ø9.880 הוא עדיין עובר אך המידה נכשלת. MMC הוא מצב; MMR היא דרישה.','חשבו גבול לרכיב חיצוני ואת E הזמין; בדקו מידה בנפרד.'),
('מצב חומר מזערי (דרישת LMR)','קדח Ø10.060, הזזה +0.080, מרחק נקוב לשפה 6.000; עובי דופן מזערי 0.900.','נכשל; הדופן דקה מדי ב־0.010 מ״מ. הזזה מהשפה יכולה לשמור על הדופן הימנית ועדיין לחרוג מגבול LMR המלא.','בדקו חומר מזערי, מידה והגבול כולו; התחשבו במיקום השפה.')
]}
# original guided position assessment, source app/course.ts and lab/guide.html.
TP_MATH=[
'D = 10.000; d = 9.900; (D−d)/2 = 0.050 | ΔX = 0.040 → 0.010; ΔX = 0.060 → −0.010; E = 0.1200 ≤ 0.200',
'A → B → C: 3 → 1 → 0',
'Ø0.200 ⇒ R = 0.100 | ΔX = ΔY = 0.080 ⇒ E ≈ 0.2263 > 0.200',
'H4: X = (35.060 + 45.060)/2 = 40.060; Y = 40.040 | H3: z = 0; 8',
'd = 9.980; d/2 = 4.990; X = 40.060; Y = 40.040; play ≤ 0.010',
'MMC: D = 9.900 | Emax = 0.200 + (10.000−9.900) = 0.300 | D = 10.050 → 0.350',
'Ø9.900 − 0.200 = Ø9.700 | D = 10.120 > 10.100',
'4 → 32']
TP={
'ru':[
('Сборка','Штифт при сдвиге 0,040 имеет зазор; при 0,060 задевает край, хотя позиционный допуск выполнен.'),
('Базирование','A слева, B снизу, C на входе. После B свободен сдвиг по Z.'),
('Допуск','Оба компонента смещения меньше радиуса, но центр вне круга.'),
('КИМ','Четыре касания на двух глубинах; для прямой оси H3 восстановите вход и выход.'),
('Высотомер','Из верхнего отсчёта вычесть радиус штифта; зазор допускает отклонение центра штифта от центра отверстия.'),
('Максимум материала','Для отверстия MMC при наименьшем диаметре. Условия на листе с Ⓜ отличаются от листа без Ⓜ.'),
('Калибр','Все четыре штифта должны войти. Прохождение калибра не отменяет контроль размера.'),
('Форма и точки','Сравнить 4 и 32 касания, повернуть места касаний; между точками может быть выступ.')
],
'en':[
('Assembly','At offset 0.040 the pin has clearance; at 0.060 it catches despite the position tolerance.'),
('Datums','A is left, B below, C at entry. After B, translation along Z remains.'),
('Tolerance','Both offset components are below the radius, yet the centre lies outside the circle.'),
('CMM','Four contacts at each of two depths; reconstruct entry and exit for the straight H3 axis.'),
('Height gauge','Subtract pin radius from the top reading; clearance allows pin centre to differ from hole centre.'),
('Maximum material','For a hole, MMC occurs at the smallest diameter. The Ⓜ drawing differs from the drawing without Ⓜ.'),
('Gauge','All four pins must engage. Gauge passage does not replace size inspection.'),
('Form and points','Compare 4 and 32 contacts and rotate their positions; a bump may lie between points.')
],
'he':[
('הרכבה','בהזזה 0.040 לפין יש מרווח; ב־0.060 הוא נוגע בשפה אף שסבולת המיקום מתקיימת.'),
('בסיסי ייחוס','A משמאל, B מלמטה, C בכניסה. לאחר B נותרת הזזה לאורך Z.'),
('סבולת','שני רכיבי ההזזה קטנים מהרדיוס, אך המרכז מחוץ למעגל.'),
('מכונת מדידה קואורדינטיבית','ארבע נגיעות בשני עומקים; שחזרו את הכניסה והיציאה של ציר H3 הישר.'),
('מד גובה','החסירו את רדיוס הפין מהקריאה העליונה; המרווח מאפשר למרכז הפין לסטות ממרכז הקדח.'),
('חומר מרבי','בקדח MMC מתקבל בקוטר הקטן ביותר. דרישה עם Ⓜ שונה מדרישה ללא Ⓜ.'),
('מדיד גבול','כל ארבעת הפינים חייבים להיכנס. מעבר המדיד אינו מחליף בדיקת מידה.'),
('צורה ונקודות','השוו 4 ל־32 נגיעות וסובבו את מיקומן; בליטה עשויה להימצא בין הנקודות.')
]}
QUIZ={
'ru':['Базы ABC; H2: X = 40, Y = 10.','По отсчётам: X = 40,080, Y = 10,060.','r = 0,1000; E = 0,2000.','При параллельной оси центр на границе, входит в зону.','При неизвестном наклоне одного сечения недостаточно.','На отдельном листе с Ⓜ, Ø10,000: Emax = 0,300.','Калибр Ø9,900 − 0,200 = Ø9,700.','При изменении результата проверять форму стенки и расположение точек.'],
'en':['Datums ABC; H2: X = 40, Y = 10.','From readings: X = 40.080, Y = 10.060.','r = 0.1000; E = 0.2000.','For the parallel axis, the centre lies on the inclusive boundary.','If inclination is unknown, one section is insufficient.','On a separate Ⓜ drawing, Ø10.000: Emax = 0.300.','Gauge Ø9.900 − 0.200 = Ø9.700.','If the result changes, check wall form and sampling-point distribution.'],
'he':['בסיסי ייחוס ABC; H2: X = 40, Y = 10.','מן הקריאות: X = 40.080, Y = 10.060.','r = 0.1000; E = 0.2000.','בציר מקביל המרכז על הגבול הנכלל באזור.','כאשר ההטיה אינה ידועה, חתך אחד אינו מספיק.','בשרטוט נפרד עם Ⓜ, Ø10.000: Emax = 0.300.','מדיד גבול Ø9.900 − 0.200 = Ø9.700.','אם התוצאה משתנה, בדקו את צורת הדופן ואת פיזור נקודות הדגימה.']}
FOUNDATION={
'ru':[
('Размеры и единицы','Разобрать обозначения номинала, верхнего и нижнего отклонения; читать размер и вычислять знаковую разность.','Вердикты по идеальным размерам: первый соответствует, второй не соответствует, третий точно на включённой границе.','Измерить новый размер; определить оба предела и действительное отклонение в мм/мкм; не менять знаки.'),
('Прибор и показание','Сопоставить ожидаемый диапазон и требуемое разрешение. Штангенциркуль и линейка в этих задачах не подходят по разрешению.','Первый микрометр 0–25 мм; второй 25–50 мм. Базовый размер по маркировке второго — 25 мм, относительный ноль проверяют мерой 25 мм. Цена деления модели 0,010 мм.','Выбрать прибор для новой детали и считать показание по стеблю и барабану.'),
('Повторные измерения','Записать 5 повторов и отсчёт эталона. Рассчитать среднее, размах, смещение эталона и скорректированное среднее.','Коррекция предполагает постоянное смещение в условиях примера. Размах не определяет неопределённость и не заменяет её оценку.','На новой серии вычислить смещение правильного знака и поправку; объяснить, почему разброс после постоянной поправки не изменился.'),
('Допуск, неопределённость и решение','Для заданного U строить [y−U; y+U], сравнивая с включёнными пределами допуска.','В порядке пяти вариантов: требуется уточнение, соответствие, несоответствие, требуется уточнение, соответствие. Если интервалы лишь касаются, но не вложены, требуется уточнение.','Не принимать пограничный результат только по y; объяснить три исхода и правило интервала (учебное, не универсальное).')
],
'en':[
('Size and units','Interpret nominal size and upper/lower deviations; read a size and compute the signed difference.','Ideal size decisions: first conforms, second fails, third lies exactly on the inclusive boundary.','Measure a new size, find both limits and the actual deviation in mm/µm; retain its sign.'),
('Instruments and reading','Compare expected range and required resolution. The ruler and calliper do not meet the resolution for these tasks.','First micrometer: 0–25 mm; second: 25–50 mm. The second has a marked base size of 25 mm; verify its relative zero against a 25 mm standard. Model scale division is 0.010 mm.','Select the instrument for a new part and read sleeve and thimble.'),
('Repeated measurements','Record five repeats and the reference reading. Calculate mean, range, reference bias and corrected mean.','Correction assumes a stable bias under the conditions of this example. Range is not uncertainty and does not replace its evaluation.','For a new series, calculate the signed bias and correction; explain why a constant correction does not alter the spread.'),
('Tolerance, uncertainty and decision','Given U, construct [y−U, y+U] and compare it against the inclusive tolerance limits.','Across five cases: further evidence required, conforming, nonconforming, further evidence required, conforming. Intervals touching only at a boundary without containment are inconclusive.','Do not accept a borderline result from y alone; explain the three outcomes under this teaching rule, not a universal rule.')
],
'he':[
('מידות ויחידות','פרשו מידה נקובה וסטיות עליונה ותחתונה; קראו מידה וחשבו הפרש עם סימן.','החלטות לפי מידות אידיאליות: הראשון מתאים, השני אינו מתאים, השלישי בדיוק על הגבול הנכלל בתחום.','מדדו מידה חדשה, קבעו את שני הגבולות ואת הסטייה בפועל במ״מ ובמיקרומטר, ללא שינוי הסימן.'),
('מכשיר וקריאה','השוו תחום מדידה צפוי לרזולוציה הנדרשת. במשימות אלה סרגל וזחיח אינם מתאימים מבחינת הרזולוציה.','מיקרומטר ראשון 0–25 מ״מ; שני 25–50 מ״מ. מידת הבסיס המסומנת של השני היא 25 מ״מ; בדקו את האפס היחסי במידת ייחוס של 25 מ״מ. ערך החלוקה במודל 0.010 מ״מ.','בחרו מכשיר לחלק חדש וקראו את הסולם הקבוע ואת התוף.'),
('מדידות חוזרות','רשמו חמש מדידות חוזרות וקריאת ייחוס. חשבו ממוצע, תחום, הטיית קריאת הייחוס וממוצע מתוקן.','התיקון מניח הטיה קבועה בתנאי הדוגמה. התחום אינו אי־ודאות ואינו מחליף הערכה שלה.','בסדרה חדשה חשבו הטיה עם סימן נכון ותיקון; הסבירו מדוע תיקון קבוע אינו משנה את הפיזור.'),
('סבולת, אי־ודאות והחלטה','עבור U נתונה בנו את הרווח [y−U, y+U] והשוו לגבולות הסבולת הנכללים בתחום.','בחמשת המקרים: דרושה בדיקת המשך, התאמה, אי־התאמה, דרושה בדיקת המשך, התאמה. מגע בלבד בגבול ללא הכלה נותן תוצאה שאינה חד־משמעית.','אין לקבל תוצאה גבולית על סמך y בלבד; הסבירו את שלוש התוצאות לפי כלל ההוראה, שאינו כלל אוניברסלי.')
]}
FOUNDATION_MATH=[
'25 ± 0.020 → [24.980;25.020], y = 24.986, Δ = −0.014 = −14 µm | 18 (+0.035/−0.015) → [17.985;18.035], y = 18.036, Δ = +0.036 = +36 µm; y = 18.035, Δ = +0.035 = +35 µm',
'12.000 + 37 × 0.010 = 12.370 | 25.000 + 7.500 + 13 × 0.010 = 32.630',
'10.024,10.020,10.022,10.026,10.018 ⇒ mean 10.022; range 0.008; bias +0.004; corrected 10.018 | 24.996,24.997,24.994,24.992,24.996 ⇒ mean 24.995; range 0.005; bias −0.003; corrected 24.998',
'[9.900;10.100]\n10.090 ± 0.020 → [10.070;10.110]; 10.090 ± 0.005 → [10.085;10.095]; 10.120 ± 0.010 → [10.110;10.130]; 9.890 ± 0.010 → [9.880;9.900]; 10.095 ± 0.005 → [10.090;10.100]'
]
# officially verified public sources; not normative substitute
SOURCES=[
('MAHAT · mechanical engineering curriculum, pp. 81–82 / 106','https://www.gov.il/BlobFolder/dynamiccollectorresultitem/mechanical-engineering-tibm/he/mechanical-engineering-tibm.pdf#page=81'),
('NPL · GPG 80: dimensional metrology','https://www.npl.co.uk/resources/gpgs/dimensional-metrology-guide'),
('JCGM 106:2012 · conformity assessment / uncertainty','https://www.bipm.org/en/doi/10.59161/JCGM106-2012'),
('ISO 1101 · geometrical tolerancing','https://www.iso.org/standard/66777.html'),
('ISO 5459 · datums and datum systems','https://www.iso.org/standard/87855.html'),
('ISO 5458 · pattern and combined geometrical specification','https://www.iso.org/standard/65559.html'),
('ISO 2692 · MMR / LMR','https://www.iso.org/standard/74592.html'),
('ISO 1660 · profile tolerancing','https://www.iso.org/standard/63218.html'),
]
def e(s):
    # Explicitly isolate technical LTR sequences within Hebrew prose; HTML escaping
    # is applied to the original segments before markup is inserted.
    if not re.search(r'[א-ת]',s):return escape(s)
    pattern=r'(?:[A-Za-z0-9ØⓂⓁΔµ−+][A-Za-z0-9ØⓂⓁΔµ.,:°/²×+−=<>–-]*)(?:[ ]+(?:[A-Za-z0-9ØⓂⓁΔµ−+][A-Za-z0-9ØⓂⓁΔµ.,:°/²×+−=<>–-]*))*'
    out=[];start=0
    for m in re.finditer(pattern,s):
      out.append(escape(s[start:m.start()]))
      out.append('<bdi dir="ltr">'+escape(m.group(0))+'</bdi>')
      start=m.end()
    out.append(escape(s[start:]))
    return ''.join(out)

def num(s,lang):
    # The formulas have text-free labels except shared common scientific abbreviations.
    if lang=='ru':s=re.sub(r'(?<=\d)\.(?=\d)',',',s).replace('mean','среднее').replace('range','размах').replace('bias','смещение').replace('corrected','с поправкой').replace('play','люфт')
    if lang=='he':s=s.replace('mean','x̄').replace('range','R').replace('bias','b').replace('corrected','x̄_corr')
    return '<bdi class="math" dir="ltr">'+e(s).replace('\n','<br>')+'</bdi>'
def p(s):return '<p>'+e(s)+'</p>'
def box(title,content,cl='box'):return f'<aside class="{cl}"><h3>{e(title)}</h3>{p(content)}</aside>'
def li(items):return '<ol>'+''.join('<li>'+e(item)+'</li>' for item in items)+'</ol>'
def label(s):return '<strong>'+e(s)+':</strong> '
def article(n,lesson,math,lang):
    d=D[lang]; title,action,verdict,transfer=lesson
    return f'<article><h3><bdi class="n" dir="ltr">{n}</bdi>{e(title)}</h3>{p(action)}<p class="lab-key">{label(d["answer"])}{num(math,lang)}. {e(verdict)}</p><p>{label(d["new"])}{e(transfer)}</p></article>'
def page(id,caption,body,idx,total,d,teacher=True):
    nav=f'<a href="#start">{e(d["return"])}</a>' if id!='start' and teacher else ''
    return f'<section class="page" id="{id}"><header><b>{e(d["sub"])}</b><span>{e(d["teacher"] if teacher else d["learner"])}</span></header><p class="kicker" style="margin-top:3mm">{e(caption)}</p>{body}<footer><span>{e(d["candidate"])}</span>{nav}<bdi class="page-id" dir="ltr">{idx:02d} / {total:02d}</bdi></footer></section>'
def table(headers,rows,cls=''):
    return '<table class="'+cls+'"><thead><tr>'+''.join('<th scope="col">'+e(h)+'</th>' for h in headers)+'</tr></thead><tbody>'+''.join('<tr>'+''.join('<td>'+c+'</td>' for c in row)+'</tr>' for row in rows)+'</tbody></table>'
def document(lang,title,pages,cls=''):
    rtl='rtl' if lang=='he' else 'ltr'
    return f'<!doctype html>\n<html lang="{lang}" dir="{rtl}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>{escape(title)}</title><style>{CSS}</style></head><body class="{cls}">\n'+'\n'.join(pages)+'\n</body></html>\n'
TRANSFER_IDS=['intro','datums','straightness','flatness','parallelism','perpendicularity','angularity','profileLine','profileSurface','roundness','cylindricity','concentricity','runout','total','symmetry','position','shaftMMC','lmc']
KEY_I18N={
 'ru':('Ключ самостоятельных вариантов','Вариант 1','Вариант 2','соответствует / условие выполнено','не соответствует / условие не выполнено','Числа в порядке полей задания; используйте параметры соответствующего варианта. Метод и обоснование оцениваются по смыслу, а не по позиции кнопки.'),
 'en':('Independent variant key','Variant 1','Variant 2','conforming / requirement satisfied','nonconforming / requirement not satisfied','Values follow the order of the task fields. Use the matching case parameters. Assess the substance of the method and explanation, not the option position.'),
 'he':('מפתח הגרסאות העצמאיות','גרסה 1','גרסה 2','מתאים / הדרישה מתקיימת','אינו מתאים / הדרישה אינה מתקיימת','הערכים לפי סדר שדות המשימה. השתמשו בפרמטרים של הגרסה המתאימה. העריכו את מהות השיטה והנימוק, ולא את מיקום הכפתור.')
}
def transfer_keys(lang,half):
    d=D[lang]; title,v1,v2,yes,no,expl=KEY_I18N[lang]
    source=HERE.parent/'transfer'
    content=json.loads((source/'content.json').read_text(encoding='utf-8'))['lessons']
    test=(source/'model.test.ts').read_text(encoding='utf-8')
    mapping={}
    for id in TRANSFER_IDS:
      match=re.search(r'^ '+id+r':(\[.*?\]),?$',test,re.M)
      assert match,id
      mapping[id]=json.loads(match.group(1))
    dictionary={} if lang=='ru' else json.loads((HERE.parent/f'locale-transfer.{lang}.json').read_text(encoding='utf-8'))
    rows=[]
    for i in range(half*9,half*9+9):
      id=TRANSFER_IDS[i]; labels=content[id]['fields']; found=mapping[id]
      fields=[dictionary.get(f['label'],f['label']) for f in labels]
      if lang!='ru':assert all(f['label'] in dictionary for f in labels),id
      def values(key):
        numbers,passed=key
        assert len(numbers)==len(labels)
        vals=[str(n) if f['unit']=='count' else f'{n/1000:.3f}' for n,f in zip(numbers,labels)]
        return num(' / '.join(vals),lang)+'<br>'+e(yes if passed else no)
      rows.append((f'<strong>{i+1:02d}. {e(LESSONS[lang][i][0])}</strong><br><small>'+e(' / '.join(fields))+'</small>',values(found[0]),values(found[1])))
    # table first column needs most width; override standard numerical column.
    return '<h2>'+e(title)+' · '+str(half+1)+'/2</h2>'+p(expl)+table([d['new'],v1,v2],rows,'transfer-table')+box(d['mastery'],d['keyPolicy'])

ASSESS_IDS=[f'checkpoint{i}' for i in range(1,7)]+['capstone']
ASSESS_TRANSLATIONS={
 'ru':('Ключ накопительных заданий и финальной работы','Требуется уточнение','По каждому этапу сверьте исходное число и вывод. Для итогового решения любое нарушение имеет приоритет; иначе при наличии неопределённого результата требуется уточнение.','Итог'),
 'en':('Cumulative assessment and final project key','Further evidence required','Check the quantity and decision for each step independently. For the overall decision, any failure dominates; otherwise any inconclusive result requires further evidence.','Overall'),
 'he':('מפתח משימות הבקרה והפרויקט המסכם','נדרשת בדיקת המשך','בדקו את הכמות ואת ההחלטה בכל שלב בנפרד. בהחלטה הכוללת אי־התאמה גוברת; אחרת, אם יש תוצאה לא חד־משמעית נדרשת בדיקת המשך.','מסקנה כוללת')
}
def assessment_oracle(step,v):
    # Independent Python implementation of the stated model equations in µm.
    a=v['values']; op=step['operation']; r=v['limit']; rule=step['rule']
    if op=='sizeDeviation':x=max(abs(n-10000) for n in a)
    elif op=='locks':x=a[0]-sum(a[1:])
    elif op=='range':x=max(a)-min(a)
    elif op=='profileWidth':x=2*max(abs(n) for n in a)
    elif op=='centre':x=2*hypot(*a)
    elif op=='axis':x=2*max(hypot(*a[:2]),hypot(*a[2:]))
    elif op=='symmetry':x=max(abs(a[i]+a[i+1]) for i in range(0,len(a),2))
    elif op=='envelope':x=a[0]+2*hypot(*a[1:])
    elif op=='wall':x=a[0]-a[1]-a[2]/2
    elif op=='mean':x=sum(a)/len(a)
    else:raise ValueError(op)
    if rule in ('max','lock'):verdict='pass' if x<=r else 'fail'
    elif rule=='min':verdict='pass' if x>=r else 'fail'
    elif rule=='interval':verdict='pass' if v['lower']<=x<=v['upper'] else 'fail'
    elif rule=='materialPin':verdict='pass' if v['lower']<=a[0]<=v['upper'] and x<=r else 'fail'
    elif rule=='materialHole':verdict='pass' if v['lower']<=a[2]<=v['upper'] and a[2]+2*abs(a[1])<=2*a[0]-2*r and x>=r else 'fail'
    elif rule in ('uInterval','uMax'):
      lo=v['lower'] if rule=='uInterval' else float('-inf')
      hi=v['upper'] if rule=='uInterval' else r
      u=v['uncertainty'];left,right=x-u,x+u
      verdict='pass' if lo<=left and right<=hi else 'fail' if right<lo or left>hi else 'review'
    else:raise ValueError(rule)
    return x,verdict
def assessment_keys(lang,part):
    d=D[lang]; _,v1,v2,yes,no,_=KEY_I18N[lang]
    title,review,explanation,overall=ASSESS_TRANSLATIONS[lang]
    source=HERE.parent/'assessment'/'content.json'
    content=json.loads(source.read_text(encoding='utf-8'))
    dictionary={} if lang=='ru' else json.loads((HERE.parent/f'locale-assessment.{lang}.json').read_text(encoding='utf-8'))
    keys={'pass':yes,'fail':no,'review':review}
    rows=[];subset=ASSESS_IDS[part*3:part*3+3] if part<2 else ASSESS_IDS[6:]
    def verdict(result,units):
      x,k=result
      value=f'{x:g}' if units=='count' else f'{x/1000:.3f}'
      return num(value,lang)+'<br>'+e(keys[k])
    for id in subset:
      lesson=content[id]; step_results=[[],[]]
      for step in lesson['steps']:
        label=dictionary.get(step['title'],step['title'])
        if lang!='ru':assert step['title'] in dictionary,step['title']
        vals=[assessment_oracle(step,v) for v in step['variants']]
        for i,res in enumerate(vals):step_results[i].append(res[1])
        rows.append((e(('F' if id=='capstone' else 'C'+id[-1])+'. ')+e(label),verdict(vals[0],step['units']),verdict(vals[1],step['units'])))
      def combine(a):return 'fail' if 'fail' in a else 'review' if 'review' in a else 'pass'
      if part==2:rows.append((e(overall),e(keys[combine(step_results[0])]),e(keys[combine(step_results[1])])))
    return '<h2>'+e(title)+' · '+str(part+1)+'/3</h2>'+p(explanation)+table([d['new'],v1,v2],rows,'transfer-table')+box(d['mastery'],d['keyPolicy'])

def guides(lang):
    d=D[lang];groups=GROUPS[lang];lessons=LESSONS[lang];pages=[];total=18
    route_rows=[(num('00.1–00.4',lang),'<a href="#foundation">'+e(d['prep'])+'</a>')]
    for i,(g,_,_) in enumerate(groups):
      route_rows.append((num(f'{i*3+1:02d}–{i*3+3:02d} + C{i+1}',lang),f'<a href="#g{i+1}">{e(g)}</a> · '+e(d['block-times'][i])))
    route_rows.append((num('F',lang),'<a href="#capstone">'+e(d['final-time'])+'</a>'))
    route_rows.append((num('16',lang),'<a href="#position">'+e(d['key16Title'])+'</a>'))
    splash='<h1>'+e(d['route'])+'</h1><p class="lead">'+e(d['lead'])+'</p><div class="track">'+''.join('<div><bdi dir="ltr"><b>'+n+'</b></bdi>'+e(name)+'</div>' for n,name in zip(['4','18','6','1'],d['track']))+'</div>'
    splash+='<h3>'+e(d['instruction'])+'</h3>'+li(d['steps'])+p(d['pair'])+p(d['mode'])+table(d['route-head'],route_rows)+p(d['time-note'])
    pages.append(page('start',d['title'],splash,1,total,d))
    for j in range(2):
      foundation='<h2>'+e(d['foundation'])+' · '+str(j+1)+'/2</h2>'+p(d['foundation_lead'])
      for i in range(j*2,j*2+2):foundation+=article(f'00.{i+1}',FOUNDATION[lang][i],FOUNDATION_MATH[i],lang)
      if j==1:foundation+=box(d['source'],d['capConclusion'])
      pages.append(page('foundation' if j==0 else 'foundation2',d['prep'],foundation,j+2,total,d))
    for i,(name,hook,checkpoint) in enumerate(groups):
      body='<h2>'+e(name)+'</h2><p class="lead">'+e(hook)+'</p><p><small>'+e(d['baseNote'])+'</small></p>'
      for j in range(3):
        k=i*3+j;body+=article(f'{k+1:02d}',lessons[k],BASE_MATH[k],lang)
      body+=box(d['checkpoint']+' · C'+str(i+1),checkpoint,'checkpoint')
      body+='<p class="term-row">'+e(d['note'])+': '+e(d['block-times'][i])+'</p>'
      pages.append(page(f'g{i+1}',d['base'],body,i+4,total,d))
    position='<h2>'+e(d['key16Title'])+'</h2>'+p(d['key16Lead'])+table(d['steps16head'],[(e(a),e(b)+'<br>'+num(m,lang)) for (a,b),m in zip(TP[lang],TP_MATH)])
    pages.append(page('position',d['teacher-key'],position,10,total,d))
    position2='<h2>'+e(d['quizTitle'])+'</h2>'+p(d['key16Lead'])+li(QUIZ[lang])+box(d['mastery'],d['keyPolicy'])
    pages.append(page('position2',d['teacher-key'],position2,11,total,d))
    for j in range(2):
      pages.append(page('transfer'+str(j+1),d['teacher-key'],transfer_keys(lang,j),12+j,total,d))
    for j in range(3):
      pages.append(page('assessment'+str(j+1),d['teacher-key'],assessment_keys(lang,j),14+j,total,d))
    cap='<h2>'+e(d['capTitle'])+'</h2>'+p(d['capLead'])+'<h3>'+e(d['guide'])+'</h3>'+li(d['capTasks'])+box(d['mastery'],d['capConclusion'])+p(d['keyPolicy'])+box(d['source'],d['scope'])
    cap+='<h3>'+e(d['offline'])+'</h3>'+p(d['offline_text'])+'<h3>'+e(d['privacy'])+'</h3>'+p(d['privacy_text'])
    pages.append(page('capstone',d['final-time'],cap,17,total,d))
    assess='<h2>'+e(d['rubricTitle'])+'</h2>'+p(d['rubricLead'])+table([d['rubricTitle'],d['mastery']],[(e(a),e(b)) for a,b in d['rubrics']])+box(d['mastery'],d['threshold'])
    assess+='<h3>'+e(d['source'])+'</h3>'+p(d['sourcesNote'])+'<ul class="links">'+''.join(f'<li><a href="{e(url)}">{e(name)}</a></li>' for name,url in SOURCES)+'</ul>'
    pages.append(page('rubric',d['source'],assess,18,total,d))
    assert len(pages)==total
    return document(lang,d['title'],pages)
def worksheet(lang):
    d=D[lang]
    body='<h1>'+e(d['worksheetTitle'])+'</h1>'+p(d['wsIntro'])
    for field in d['wsFields'][:3]:
      body+='<p class="blanklabel">'+e(field)+'</p><div class="blank"></div>'
    body+=table(d['wsColumns'],[('','','','') for _ in range(5)],'wide')
    for field in d['wsFields'][3:]:
      body+='<p class="blanklabel">'+e(field)+'</p><div class="blank small"></div>'
    body+='<h3>'+e(d['mastery'])+'</h3><ul>'+''.join('<li>□ '+e(s)+'</li>' for s in d['wsCheck'])+'</ul>'
    return document(lang,d['worksheetTitle'],[page('start',d['learner'],body,1,1,d,False)],'worksheet')
if __name__=='__main__':
 for lang in D:
    (HERE/f'guide.{lang}.html').write_text(guides(lang),encoding='utf-8')
    (HERE/f'worksheet.{lang}.html').write_text(worksheet(lang),encoding='utf-8')
