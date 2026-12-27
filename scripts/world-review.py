"""Local review gallery. Run after world-review.mjs for base and rc."""
from pathlib import Path
import base64,json,html,sys
from PIL import Image,ImageDraw,ImageFont
root=Path(__file__).resolve().parents[1]
build=root/'build'
out=root/'release'/json.loads((root/'package.json').read_text())['version']
if '--rc4' in sys.argv:out=out/'rc4'
elif '--rc3' in sys.argv:out=out/'rc3'
out.mkdir(exist_ok=True,parents=True)
frames=build/'review'
frames.mkdir(exist_ok=True)
def uri(p):
    return 'data:image/jpeg;base64,'+base64.b64encode(p.read_bytes()).decode()
def img(p,caption):
    return f'<figure><a href="#zoom"><img alt="{caption}" src="{uri(p)}"></a><figcaption>{caption}</figcaption></figure>'
names='Морской фасад|Приливная ванна|Южное крыло|Кровли|Море|Остекление галереи|Двор|Вид с Кармеля|Мыс|Башня|Под корпусом|Куркар|Опоры|Слип'.split('|')
data=json.loads((build/'rc/metrics.json').read_text(encoding='utf8'))
assert len(data['refs'])==14
page=['''<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Шикмона · фотосверка</title>
<style>body{background:#10232b;color:#efeee7;font:16px/1.55 system-ui;margin:4vw}h1{font-size:clamp(30px,4vw,64px);margin-bottom:4px}h2{margin:3em 0 .45em}section{display:grid;gap:1vw;grid-auto-columns:1fr;grid-auto-flow:column}figure{margin:0}img{display:block;width:100%;aspect-ratio:2;object-fit:contain;background:#09161b}p{max-width:76ch;color:#c3d3d2}a,figcaption{color:#96d9d0}figcaption{margin-top:5px}nav a{margin-right:16px;display:inline-block}dialog{max-width:96vw;background:#10232b;color:white;border:0}dialog img{width:90vw;max-height:85vh;aspect-ratio:auto}button{color:white;background:#34605f;border:0;padding:10px} @media(max-width:760px){section{display:block}figure{margin-bottom:16px}}</style>
<h1>Шикмона · 0.9.4</h1><p>Фотографии и контрольные камеры. Нажмите на кадр, чтобы рассмотреть его. Обе версии сняты с одинаковым объективом из одной точки модели. Реальные снимки отличаются кадрированием, местом съёмки и погодой. Для башни, слипа, открытого моря и опор сравнивайте детали, общая перспектива отличается.</p>
<p>Подборка проекта используется для локальной сверки. Авторские отметки сохранены. Риф — Ор Бялик, CC0. Кровли — Элдар Эльдади, <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. Виды приведены из материалов лаборатории, включая перспективные проекции панорам. Составные изображения с материалами CC BY-SA сохраняют эту лицензию в части соответствующих производных. См. также licenses в комплекте Windows.</p><nav>''']
page.extend(f'<a href="#{k}">{n}</a>' for k,n in zip(data['refs'],names))
page.append('</nav>')
if 'strand' in data:
    page.append('<h2>Береговая тропа</h2><p>На снимке 162 сравните профиль берега, полосу ракушек и мелкого камня, положение стены и корпуса. Ракурс оценочный. Волны и сезонное состояние песка могут различаться.</p><section>')
    page.append(img(root/'lab/tide/harbor/selected/view-162.jpg','Избранное · 162')+img(build/'rc/fixed-strand.jpg','Контрольная камера')+img(build/'rc/strand-walk.jpg','В движении')+'</section>')
    page.append('<section>'+img(build/'rc/strand-turn.jpg','С поворотом взгляда')+img(build/'rc/rain-strand.jpg','Дождь')+'</section>')
if 'serviceRoad' in data:
    page.append('<h2>Служебный проезд</h2><p>Уточнён по 106 и аэроснимку. Время съёмки, точка и объектив оценены приблизительно. Транспорт заменён моделями Saloon, Estate, Hatchback из <a href="https://github.com/w1379/Edinburgh-Through-the-Lens">Edinburgh Through the Lens · w1379</a>, изменены материалы и номера, упрощена геометрия, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.</p><section>')
    page.append(img(root/'lab/tide/harbor/selected/view-106.jpg','Избранное · 106')+img(build/'rc/fixed-lane.jpg','Контрольная камера')+img(build/'rc/service-road.jpg','В движении')+'</section>')
if 'stairs' in data:
    page.append('<h2>Новый подход к институту</h2><p>Кадры самой прогулки в дождь. Сопоставьте ступени, парапет и изгородь с <a href="https://www.google.com/maps/@?api=1&amp;map_action=pano&amp;pano=CIHM0ogKEICAgIDqvfvQ1QE&amp;heading=315&amp;pitch=3&amp;fov=80">панорамой Antonin Sulc, июнь 2020</a>. Высота, ось входа и расположение навеса приблизительны.</p><section>')
    for key,title in [('entrance-rain','От парковки'),('stairs','На лестнице'),('landing','Верхняя площадка')]:
        page.append(img(build/f'rc/{key}.jpg',title))
    page.append('</section>')
for i,(key,(file,credit,url)) in enumerate(data['refs'].items()):
    paths=[build/'lab/assets'/file,build/f'base/fixed-{key}.jpg',build/f'rc/fixed-{key}.jpg']
    labels=[credit,'0.9.2','0.9.4']
    page.append(f'<h2 id="{key}">{i+1:02}　{names[i]}</h2><section>')
    panel=Image.new('RGB',(2400,460),'#10232b')
    draw=ImageDraw.Draw(panel)
    for j,(p,l) in enumerate(zip(paths,labels)):
        page.append(img(p,l))
        sample=Image.open(p);sample.thumbnail((794,400))
        panel.paste(sample,(800*j+(800-sample.width)//2,(400-sample.height)//2))
        draw.text((800*j+12,412),l,fill='white',font=ImageFont.truetype('arial.ttf',22))
    panel.save(frames/(key+'.jpg'),quality=94)
    page.append('</section>')
    if url.startswith('https:'):page.append('<a href="'+html.escape(url)+'">Оригинал фотографии</a>')
for key,title in [('passage-walk','Проход'),('yard-walk','Двор'),('gallery-walk','У галереи'),('rain-facade','Фасад в дождь'),('rain-sea','Море в дождь'),('rain-passage','Проход в дождь'),('rain-yard','Двор в дождь')]:
    page.append(f'<h2>{title}</h2><section>'+img(build/f'base/{key}.jpg','0.9.2')+img(build/f'rc/{key}.jpg','0.9.4')+'</section>')
page.append('''<dialog><button>Закрыть</button><img alt=""></dialog><script>const d=document.querySelector("dialog");document.querySelectorAll("figure a").forEach(a=>a.onclick=e=>{e.preventDefault();d.querySelector("img").src=a.querySelector("img").src;d.showModal()});d.onclick=()=>d.close()</script></html>''')
(out/'Фотосверка.html').write_text(''.join(page),encoding='utf8')
