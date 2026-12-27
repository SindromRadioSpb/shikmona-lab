"""Build a standalone visual comparison from actual browser captures and the credited originals."""
import base64,io
from html import escape
from pathlib import Path
from PIL import Image
root=Path(__file__).resolve().parents[3]
originals=root/'concepts/environment/sea/references'
frames=root/'build/survey-061/chrome'
out=root/'release/0.6.1'
out.mkdir(parents=True,exist_ok=True)
ground_url='https://commons.wikimedia.org/wiki/File:Israeli_national_institute_of_oceanography_at_Tel_Shikmona.jpg'
air_url='https://commons.wikimedia.org/wiki/File:Haifa_Oceanographic_Institute_air_dec_2021.jpg'
views=[
 ('pools','Южный берег','Or-Bialik-2025.jpg',(0,125,1600,925),'Ор Бялик, 22 октября 2025',ground_url,'CC0','https://creativecommons.org/publicdomain/zero/1.0/',
  'Сопоставьте тёмную внутреннюю кромку ванны, прозрачное дно, линию открытого моря слева и положение корпуса на горизонте. В модели береговая полка имеет объём. Мелкие уступы, песчаные наносы и состояние воды приближены.'),
 ('rear','Южный фасад','Or-Bialik-2025.jpg',(711,192,1287,480),'Ор Бялик, 22 октября 2025',ground_url,'CC0','https://creativecommons.org/publicdomain/zero/1.0/',
  'Проследите два ряда окон от морского угла до глубокой ниши. Под выступающей нижней галереей виден навес. В браузере камера подходит ближе, поэтому соотношение видимых боковых плоскостей меняется.'),
 ('aerial','Кровли и хозяйственный двор','Eldar-Eldadi-2021.jpg',(1000,690,3580,1980),'Элдар Эльдади, 25 декабря 2021',air_url,'CC BY-SA 4.0','https://creativecommons.org/licenses/by-sa/4.0/',
  'Купол, ступенчатые крыши и отступы между объёмами помогают прочитать план института. Отследите подъезд со стороны суши и малые служебные постройки. Уточнены план двух крыльев и вынос морского корпуса. Высоты зданий и скрытые детали кровли реконструированы по видимым пропорциям.')
]
def jpeg(path,box=None):
 with Image.open(path) as source:
  im=source.crop(box) if box else source.copy()
 im.thumbnail((1520,800),Image.Resampling.LANCZOS)
 stream=io.BytesIO();im.convert('RGB').save(stream,'JPEG',quality=93,optimize=True)
 return 'data:image/jpeg;base64,'+base64.b64encode(stream.getvalue()).decode()
def save_refs():
 for key,_,file,box,*_ in views:
  with Image.open(originals/file) as photo:
   cut=photo.crop(box);cut.thumbnail((1440,720),Image.Resampling.LANCZOS)
   cut.convert('RGB').save(root/f'lab/tide/harbor/reference-{key}.jpg',quality=94,optimize=True)
if '--references' in __import__('sys').argv:
 save_refs()
 raise SystemExit
sections=[]
for key,title,file,box,author,source,license,terms,caption in views:
 original=jpeg(originals/file,box)
 render=jpeg(frames/(key+'-day.jpg'))
 sections.append(f'''<section id="{key}"><h2>{title}</h2><div class="pair">
 <figure><figcaption>Фотография <span>{escape(author)}</span></figcaption><button class="picture" aria-label="Увеличить фотографию"><img src="{original}" alt="{title} на исходной фотографии"></button></figure>
 <figure><figcaption>Трёхмерная сцена <span>Кадр из Chrome · дневной свет</span></figcaption><button class="picture" aria-label="Увеличить кадр модели"><img src="{render}" alt="{title} в работающем обходе"></button></figure></div>
 <p>{caption}</p><footer><a href="http://127.0.0.1:52349/#/tide/orbit/{key}/day">Посмотреть ракурс в 3D</a>
 <a href="{source}">Исходный снимок целиком</a><a href="{terms}">Кадрирование и уменьшение фото · {license}</a></footer></section>''')
html='''<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Шикмона · Сверка с фотографиями</title><style>
*{box-sizing:border-box}body{margin:auto;max-width:1700px;background:#f5f5ef;color:#192e32;font:17px/1.48 system-ui,sans-serif;padding:clamp(18px,3vw,55px)}
h1{font:500 clamp(34px,4vw,64px)/1.02 Georgia,serif;letter-spacing:-.045em;margin:.26em 0 .28em}h2{font:500 30px Georgia,serif;margin:0 0 14px}header p,section p{max-width:93ch}
nav,footer{display:flex;gap:1.25em;flex-wrap:wrap}a{color:#145651;text-underline-offset:3px}section{border-top:1px solid #bbc7bf;margin-top:38px;padding-top:25px}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:12px}figure{margin:0}figcaption{font-weight:680;margin-bottom:7px}figcaption span{font-size:.84em;font-weight:400;color:#536866}.picture{padding:0;border:0;background:#dbe2de;cursor:zoom-in;width:100%}
img{width:100%;display:block}footer{font-size:.86em}dialog{border:0;padding:0;max-width:96vw;max-height:96vh;background:#1c2528}
dialog img{width:auto;max-width:95vw;max-height:88vh}dialog button{border:0;padding:.6em 1em;font:inherit;cursor:pointer}
dialog::backdrop{background:#0c161de0}@media(max-width:760px){.pair{grid-template-columns:1fr}figcaption span{display:block}}
</style><header><small>Инженерная лаборатория · Шикмона · 0.6.1</small><h1>Институт в объективе и в 3D</h1>
<p>Слева — подписанные фрагменты натурных фотографий, справа — кадры наружного обхода. Нажмите на изображение, чтобы рассмотреть детали. Начальные направления камер подобраны по видимым ориентирам.</p>
<p>Для аэрофотографии использованы четыре точки вдоль подъезда, развилок и железной дороги. При обратном проектировании на изображение шириной 1000 пикселей остаток на этих же четырёх точках составил от 0,8 до 6,7 пикселя. Он характеризует привязку наземных ориентиров. Геометрию кровли сверяли отдельно по её углам и куполу.</p>
<nav><a href="#pools">Южный берег</a><a href="#rear">Фасад</a><a href="#aerial">Кровли и двор</a></nav></header>'''+''.join(sections)+'''
<dialog><form method="dialog"><button>Закрыть</button></form><img alt=""></dialog>
<script>const d=document.querySelector('dialog');for(const b of document.querySelectorAll('.picture'))b.onclick=()=>{const im=b.querySelector('img');d.querySelector('img').src=im.src;d.querySelector('img').alt=im.alt;d.showModal()};d.onclick=e=>{if(e.target===d)d.close()}</script></html>'''
(out/'Фотосверка.html').write_text(html,encoding='utf8')
print(out/'Фотосверка.html')
