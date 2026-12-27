"""Publish the actual browser acceptance frames, including the separate position setup."""
from pathlib import Path
from base64 import b64encode
from io import BytesIO
from html import escape
import json
from PIL import Image
root=Path(__file__).resolve().parents[2]
work=root/'build/cinema'
frames=work/'release-chrome-1440'
rows=json.loads((frames/'frames.json').read_text('utf8'))
names={'intro':'Как читать допуск','datums':'Базы и установка','straightness':'Прямолинейность','flatness':'Плоскостность','parallelism':'Параллельность','perpendicularity':'Перпендикулярность','angularity':'Наклон','profileLine':'Профиль линии','profileSurface':'Профиль поверхности','roundness':'Круглость','cylindricity':'Цилиндричность','concentricity':'Концентричность','runout':'Радиальное биение','total':'Полное радиальное биение','symmetry':'Симметричность','shaftMMC':'Максимум материала вала','lmc':'Минимум материала'}
def image(path,label):
    im=Image.open(path).convert('RGB');im.thumbnail((960,660))
    buf=BytesIO();im.save(buf,'JPEG',quality=89)
    return '<figure><img alt="'+escape(label)+'" src="data:image/jpeg;base64,'+b64encode(buf.getvalue()).decode()+'"><figcaption>'+escape(label)+'</figcaption></figure>'
def section(title,files):
    return '<section><h2>'+title+'</h2><div>'+''.join(image(p,n) for p,n in files)+'</div></section>'
def plates(frames,position):
    rows=json.loads((frames/'frames.json').read_text('utf8'))
    sections=[section('Позиционный допуск · КИМ',[(position/(key+'.png'),label) for key,label in [('wide','Стенд'),('dual','К измерению'),('touch','Контакт внутри отверстия')]]),section('Позиционный допуск · высотомер',[(position/(key+'.png'),label) for key,label in [('gauge','Стенд'),('gauge-measure','К измерению'),('gauge-contact','Контакт лапки со штифтом')]])]
    for id,title in names.items():
        views=[r['view'] for r in rows if r['id']==id]
        assert len(views)==3,id
        sections.append(section(title,[(frames/f'{id}-{i}.jpg',v) for i,v in enumerate(views)]))
    return ''.join(sections)

out='''<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Метрология · Контрольные ракурсы 0.5.0</title><style>*{box-sizing:border-box}body{margin:0;padding:24px clamp(14px,3vw,70px);background:#17252a;color:#f4f8f7;font:16px/1.48 "Segoe UI",sans-serif}h1,h2{line-height:1.15}h1{margin:5px 0 10px}h2{font-size:20px;margin:24px 0 8px}p,figcaption{color:#c5d7d7}nav{position:sticky;top:0;z-index:1;padding:6px;background:#17252a;display:flex;gap:6px}button{background:#213c40;color:white;font:inherit;border:1px solid #a7c6c9;border-radius:6px;padding:5px 14px;cursor:pointer}button[aria-pressed=true]{background:#bdedda;color:#173c38}section>div{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}figure{margin:0;background:#27393f;border-radius:7px;overflow:hidden}img{width:100%;height:clamp(150px,18vw,340px);object-fit:contain;display:block}figcaption{padding:8px 12px}@media(max-width:650px){section>div{grid-template-columns:1fr}img{height:auto}}</style><main><h1>Метрология · контрольные ракурсы</h1><p>Выпуск 0.5.0. Кадры из браузерной сборки. Для КИМ и высотомера показаны разные способы измерения позиции. В остальных строках выбран один и тот же пример для трёх ракурсов.</p><nav aria-label="Размер окна"><button id="desktop">ПК</button><button id="mobile">Узкое окно</button></nav>'''+('<article id="pc">'+plates(frames,work/'delivered/position')+'</article><article id="phone" hidden>'+plates(work/'release-msedge-390',work/'delivered390/position')+'</article>')+'''</main><script>
const set=n=>{document.querySelector('#pc').hidden=n;document.querySelector('#phone').hidden=!n;document.querySelector('#desktop').setAttribute('aria-pressed',String(!n));document.querySelector('#mobile').setAttribute('aria-pressed',String(n))}
document.querySelector('#desktop').onclick=()=>set(false);document.querySelector('#mobile').onclick=()=>set(true);set(false)
</script></html>'''
(work/'Ракурсы.html').write_text(out,'utf8')
print('57 frames per layout, 18 lessons, 114 images')
