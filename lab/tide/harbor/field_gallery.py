"""Build an offline review from the same reference files and browser views as the interactive visit."""
from base64 import b64encode
from html import escape
from pathlib import Path

root = Path(__file__).resolve().parents[3]
refs = Path(__file__).with_name('selected')
captures = root / 'build/field-world/chrome'
output = root / 'release/0.7.0/Фотосверка.html'
shots = [
    ('passage', 'day', 21, '152_panorama', 'Проход под корпусом', 'Поворот бетонной дорожки, рисунок стены и свет в дальнем проёме.'),
    ('boulders', 'day', 4, '022', 'У камней', 'Силуэт ближних валунов и щель с водой между ними.'),
    ('gallery', 'day', 6, '031', 'Галереи с суши', 'Центральное остекление, выступающие ярусы и линия пальм.'),
    ('yard', 'day', 7, '037', 'Служебный двор', 'Низкие корпуса, навес и ограда вдоль берега.'),
    ('hillside', 'day', 12, '085', 'Со склона Кармеля', 'Жилые дома, переход через железную дорогу и линия берега.'),
    ('piers', 'rain', 19, '144', 'Опоры у воды', 'Вынос фасада, узкие ленты стекла и окраска бетона.'),
    ('sea', 'rain', 1, '028', 'Морской горизонт', 'Линии прибоя, облака и дальние суда.'),
]

def figure(file, label):
    encoded = b64encode(file.read_bytes()).decode('ascii')
    return f'<figure><figcaption>{escape(label)}</figcaption><img loading="lazy" alt="{escape(label)}" src="data:image/jpeg;base64,{encoded}"></figure>'

sections = []
for spot, light, number, filename, title, note in shots:
    weather = 'день' if light == 'day' else 'дождь'
    url = 'http://127.0.0.1:52345/#/tide/orbit/' + spot + ('/day' if light == 'day' else '')
    pair = figure(refs / f'view-{filename}.jpg', f'Натурный снимок №{number} · {filename}.jpg')
    pair += figure(captures / f'{spot}-{light}.jpg', f'Кадр из 3D · {weather}')
    sections.append(f'<section><h2>{title}</h2><p>{note}</p><div>{pair}</div><p><a href="{url}">Осмотреть в локальной сцене ↗</a></p></section>')

output.parent.mkdir(parents=True, exist_ok=True)
output.write_text('''<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Шикмона · Фотосверка мира</title><style>*{box-sizing:border-box}body{max-width:1480px;margin:auto;padding:2vw 4vw 6vw;background:#f4f3ee;color:#24322e;font:17px/1.5 system-ui,sans-serif}h1{font-size:clamp(32px,4vw,58px);line-height:1.06;margin:.7em 0 .3em}h2{margin:0}header p{max-width:82ch}section{margin-top:2.5em;border-top:1px solid #9ea9a2;padding-top:1.4em}section div{display:grid;grid-template-columns:1fr 1fr;gap:1em}figure{margin:0;min-width:0}figcaption{font-size:.9em;color:#42534e;margin-bottom:.4em}img{display:block;width:100%;height:auto}a{color:#145947}@media(max-width:720px){section div{grid-template-columns:1fr}body{padding:5vw}}</style>
<header><h1>Шикмона с берега и со склона</h1><p>Семь пар для сверки рабочего прототипа. Рядом с каждым снимком из избранного показан кадр интерактивной сцены. Для панорамы №21 выделено направление взгляда вдоль стены. Высоты, глубина проёмов и положение камер приблизительны. Время съёмки и освещение в парах различаются.</p></header>'''
    + ''.join(sections) + '</html>', encoding='utf-8')
print(len(shots), 'photographic pairs', output.stat().st_size, 'bytes')
