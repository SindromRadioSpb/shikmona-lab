"""Self-contained before/after page from two folders of photoreal-capture.mjs.
Usage: python scripts/photoreal-pairs.py BEFORE AFTER OUT.html "0.13.0" "0.14.0"
"""
from pathlib import Path
from PIL import Image
from io import BytesIO
import base64, html, json, sys
before,after,out=map(Path,sys.argv[1:4]);old,new=sys.argv[4:6]
names={'court':'Двор института','court-wall':'Стена двора','south-face':'Южная сторона','stairs':'Входная лестница','entry-wall':'У входа','lane-near':'Служебный проезд','beach-inst':'Институт с пляжа','beach-stones':'Камни у воды','beach-south':'Пляж на юг','carmel':'Кармель с берега','tel-inst':'Институт с холма','passage':'Под корпусом',
 'view-facade':'Весь корпус','view-pools':'С приливного рифа','view-rear':'Южный фасад','view-sea':'Открытое море','view-boulders':'Камни у пляжа','view-piers':'Опоры у воды','view-slip':'Слип','view-tower':'Башня','view-hillside':'Со склона Кармеля','view-gallery':'Галереи с суши'}
light={'day':'день','sunset':'закат','rain':'дождь'}
def uri(p,w,q):
    with Image.open(p) as im:
        im=im.convert('RGB');im.thumbnail((w,w),Image.Resampling.LANCZOS);b=BytesIO();im.save(b,'WEBP',quality=q)
    return 'data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()
data=[]
for key,title in names.items():
    for l,word in light.items():
        a,b=before/f'{key}-{l}.jpg',after/f'{key}-{l}.jpg'
        if a.exists() and b.exists():data.append([f'{title} · {word}',uri(a,1600,80),uri(b,1600,80),uri(b,300,70)])
assert len(data)>=12
page='''<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Шикмона · OLD и NEW</title>
<style>*{box-sizing:border-box}body{margin:0;background:#11191b;color:#e9efee;font:16px/1.45 system-ui,sans-serif}main{max-width:1500px;margin:auto;padding:16px}h1{font-size:1.25rem;margin:0 0 10px}
#v{position:relative;touch-action:pan-y;user-select:none;cursor:ew-resize}#v img{display:block;width:100%;pointer-events:none}#b{position:absolute;inset:0;clip-path:inset(0 0 0 var(--x))}#v{--x:50%}#v i{position:absolute;top:0;bottom:0;left:var(--x);width:2px;background:#fff}
#v span{position:absolute;bottom:10px;padding:3px 9px;border-radius:6px;background:#000a;font-size:.85rem}#v span:first-of-type{left:10px}#v span:last-of-type{right:10px}input{width:100%;margin:12px 0}
nav{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}button{padding:0 0 6px;border:2px solid transparent;border-radius:8px;overflow:hidden;background:#1d292b;color:inherit;font:inherit;font-size:.8rem;text-align:left;cursor:pointer}button img{display:block;width:100%;margin-bottom:5px}button[aria-pressed=true]{border-color:#5cc7b2}</style>
<main><h1 id="t"></h1><div id="v"><img id="a" alt="OLD"><img id="b" alt="NEW"><i></i><span>OLD</span><span>NEW</span></div><input id="r" type="range" min="0" max="100" value="50" aria-label="Граница между версиями"><nav id="n"></nav></main>
<script>const D=DATA,$=i=>document.getElementById(i),set=x=>{$('v').style.setProperty('--x',x+'%');$('r').value=x};
function show(i){$('t').textContent=D[i][0];$('a').src=D[i][1];$('b').src=D[i][2];[...$('n').children].forEach((b,j)=>b.setAttribute('aria-pressed',i===j))}
D.forEach((d,i)=>{const b=document.createElement('button'),m=new Image;m.src=d[3];m.alt='';b.append(m,' '+d[0]);b.onclick=()=>{show(i);scrollTo({top:0,behavior:'smooth'})};$('n').append(b)});
$('r').oninput=e=>set(+e.target.value);const drag=e=>{const r=$('v').getBoundingClientRect();set(Math.max(0,Math.min(100,(e.clientX-r.left)/r.width*100)))};
$('v').onpointerdown=e=>{$('v').setPointerCapture(e.pointerId);drag(e)};$('v').onpointermove=e=>{if(e.buttons)drag(e)};show(0)</script></html>'''
out.parent.mkdir(parents=True,exist_ok=True)
out.write_text(page.replace('DATA',json.dumps(data,ensure_ascii=False)).replace('OLD',html.escape(old)).replace('NEW',html.escape(new)),encoding='utf8')
print(out,len(data),'pairs',out.stat().st_size)
