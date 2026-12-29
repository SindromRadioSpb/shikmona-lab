"""Offline slider. Pass paired ground directories, tour directories, then light-study directories."""
from pathlib import Path
import base64, json, html, sys, re
from PIL import Image
from io import BytesIO

root=Path(__file__).resolve().parents[1]
before,after,oldWalk,newWalk,detailOld,detailNew=[Path(arg) for arg in sys.argv[1:]]
out=root/'release'/'0.10.0'
out.mkdir(parents=True,exist_ok=True)
sources=root/'lab'/'tide'/'harbor'
titles=dict(re.findall(r" (\w+):\{eye:.*?title:'([^']+)'",(sources/'viewpoints.ts').read_text('utf8')))
ground={
 'glass':'Тамбур за двойным стеклом','desk':'Рабочий стол','lab':'Окно лаборатории','southgate':'Пальмы над оградой','road':'Изгородь и кроны','lid':'Крона изнутри','bark':'Основания листьев','awning':'Ткань над проездом',
 'ledge':'Вдоль стены','rust':'Обнажённая арматура','tie':'Второй скол','raised':'Свет под плитой','toe':'Влажный шов','floor':'Следы прибоя','seal':'Поворот галереи','seaward':'Кромка воды','returning':'Обратный взгляд','pierhead':'Под опорой','foot':'Основание колонны',
 'outlet':'К светлому проёму','stepout':'Первые шаги к берегу','apron':'Размытый край','cross':'Назад под корпус','beyond':'К береговой тропе','shingle':'Фасад со стороны песка','gap':'Под навесом','under':'Южный двор','double':'Технический блок','intake':'Защитные жалюзи','pipes':'Подводящие трубы','intake2':'Забор воздуха','releaseDoor':'Нижняя дверь',
 'portal':'У дверей института','stairs':'Входная лестница','eye':'Поручни','palms':'Между клумбами','forecourt':'Подход к институту',
 'cage':'Светильник под корпусом','lamp':'Кабельная линия','pier':'Под перекрытиями','barrier':'Южная ограда','gate':'Калитка','crate':'Снасти у стены','bollard':'Трубопроводы',
 'float':'Спасательный круг','cabinet':'Служебный шкаф','hose':'Водопровод','curb':'Бордюр','asphalt':'Служебный проезд','drain':'Сток','kerb':'У клумбы','concrete':'У борта',
 'track':'Колея','meadow':'Низкие травы','berm':'От пляжа к институту','swale':'За дюнами','shore':'От кромки воды','tide':'У воды','grit':'Россыпь','wet':'Отлив','shell':'Ракушки','coast':'У площадки','dune':'Дюны','field':'Травы на ветру','ridge':'Склон','path':'Тропа','carmel':'На Кармель'
}
photos=dict(zip('facade pools rear aerial sea gallery yard hillside headland tower passage boulders piers slip lane strand'.split(),'006 pools 125 aerial 028 031 037 085 065 046 152 022 144 153 106 162'.split()))
def uri(p,small=False):
 if not small:return 'data:image/jpeg;base64,'+base64.b64encode(p.read_bytes()).decode()
 with Image.open(p) as im:
  im.thumbnail((510,330));data=BytesIO();im.save(data,'WEBP',quality=84)
 return 'data:image/webp;base64,'+base64.b64encode(data.getvalue()).decode()
refs={}
for key,label in photos.items():
 pic=sources/('reference-'+label+'.jpg') if not label.isnumeric() else next((sources/'selected').glob('view-'+label+'*.jpg'))
 refs[key]=uri(pic)
cards=[];data=[]
def add(section,title,p,q,ref=''):
 assert p.exists() and q.exists(),(p,q)
 with Image.open(p) as a,Image.open(q) as b:assert a.size==b.size,(p,a.size,b.size)
 n=len(data)
 data.append([section,title,uri(p),uri(q),ref])
 cards.append(f'<figure data-section="{section}"><a href="#{n}" data-index="{n}"><img alt="{html.escape(title)}" src="{uri(q,True)}"><figcaption>{html.escape(title)}</figcaption></a></figure>')
for profile,label in [('pc','Обзор'),('mobile','Телефон')]:
 a,b=oldWalk/profile,newWalk/profile
 u,v=[json.loads((path/'report.json').read_text('utf8')) for path in (a,b)]
 assert not u['errors'] and not v['errors'] and len(u['views'])==len(v['views'])==22
 for name in u['views']:
  key=name.split('-')[1]
  for j in [0,2]:
   assert u['views'][name]['visitorPosition'].split(',')[j]==v['views'][name]['visitorPosition'].split(',')[j],name
  walk=name.startswith('walk-')
  title={'facade':'Входная лестница','gallery':'Подход с суши'}.get(key,titles[key]) if walk else titles[key]
  add(label if not walk or profile=='mobile' else 'Прогулка',('Шагом · ' if walk and profile=='mobile' else '')+title,a/(name+'.jpg'),b/(name+'.jpg'),key)
# Fixed technical lenses use identical positions, targets, weather and focal lengths.
sets={'Дальние планы':{'hillside':'Со склона Кармеля','west':'Город с крыши','tower':'Вокруг башни','bridge':'Пешеходный мост','boulevard':'Движение вдоль моря','overlook':'Террасы Хайфы','clouds':'Облака','telecloud':'Длиннофокусный объектив','horizon':'Горизонт','seafront':'Корпус от воды','reef':'С приливной ванны','aerial':'Сверху','clouds-rain':'Дождевой фронт','west-rain':'Склон в дождь'},
 'Отражения':{'lobby':'У входа','lobby-rain':'Тамбур в дождь','lock':'Сталь и стекло','lock-rain':'Мокрая фурнитура','lens':'Лаборатория','lens-rain':'Капли на окне','atrium':'Галерея','atrium-rain':'Галерея после ливня','road-rain':'Лужи на проезде','runoff-rain':'Ограда в воде','macadam-rain':'Край асфальта','terrace-rain':'Отражение у лестницы','path-rain':'Лестница','quay-rain':'Под корпусом'},
 'Проезд':{'road':'К институту','hedge':'Кусты у стены','edge':'Обочина','detailCycle':'У ограды','cover':'Люк на проезде','macadam':'Фаски и стыки','shadeWall':'Вентиль и шланг','drain':'Решётка','drain-rain':'Водосток в дождь','verge':'Плитка у моря'}}
x,y=[json.loads((d/'log.json').read_text('utf8')) for d in [detailOld,detailNew]]
assert not x['errors'] and not y['errors']
for section,subset in sets.items():
 for key,label in subset.items():
  assert all(x['views'][key][prop]==y['views'][key][prop] for prop in ['eye','aim','fov']),key
  add(section,label,detailOld/(key+'.jpg'),detailNew/(key+'.jpg'),{
   'hillside':'hillside','bridge':'hillside','west':'gallery','tower':'tower','seafront':'facade',
   'horizon':'sea','road':'lane','detailCycle':'lane','edge':'lane','verge':'lane','reef':'pools',
   'aerial':'aerial','macadam':'lane','boulevard':'hillside','quay-rain':'passage'}.get(key,''))
for name,title in ground.items():
 add('Вблизи',title,before/(name+'.jpg'),after/(name+'.jpg'))
for name in ['forecourt','kerb','asphalt','palms','tide','coast','shore','grit']:
 add('Дождь',ground[name],before/(name+'-rain.jpg'),after/(name+'-rain.jpg'))
page="""<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Шикмона · фотосверка 0.10.0</title>
<style>
*{box-sizing:border-box}body{margin:0 auto;padding:3vw;max-width:1780px;background:#0b1b22;color:#f2f5f0;font:16px/1.5 system-ui}
h1{font-size:clamp(28px,4vw,62px);letter-spacing:-.04em;line-height:1.05;margin:.3em 0}p{max-width:76ch;color:#b9cdd1}small,a{color:#9fddd1}
nav{display:flex;gap:6px;flex-wrap:wrap;position:sticky;top:0;padding:14px 0;background:#0b1b22;z-index:2}
button{border:1px solid #658087;color:white;background:#142d36;padding:10px 14px;border-radius:7px;cursor:pointer;font:inherit}
button[aria-pressed=true],button:hover{background:#bde3d4;color:#0b2527}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:24px 16px}
figure{margin:0}figure a{text-decoration:none;color:inherit;display:block}figure img{width:100%;aspect-ratio:2;object-fit:cover;background:#13282f;border-radius:6px}
figure[data-section="Телефон"] img{aspect-ratio:1.35;object-fit:contain}figcaption{font-weight:600}dialog{padding:0;border:0;width:100vw;max-width:100vw;height:100dvh;max-height:100dvh;color:white;background:#071419}
dialog[open]{display:grid;grid-template-rows:auto 1fr auto;gap:8px;padding:12px}dialog header,dialog footer{display:flex;gap:10px;align-items:center;justify-content:center;flex-wrap:wrap}
dialog header strong{margin-inline-end:auto}#frame{position:relative;min-height:0;overflow:hidden;touch-action:none;cursor:ew-resize;user-select:none}#frame:has(#now[hidden]){cursor:auto}
#frame img{width:100%;height:100%;object-fit:contain;position:absolute;inset:0}
#frame i{position:absolute;background:white;width:2px;height:100%;left:50%;pointer-events:none;box-shadow:0 0 8px black}
#slide{width:min(55vw,700px);accent-color:#90d7c5;min-height:36px}
body:has(dialog[open]){overflow:hidden}body:has(dialog[open]) nav{visibility:hidden}
@media(max-width:640px){button{padding:8px;font-size:14px}dialog header strong{width:100%}#slide{width:46vw}}
</style>
<small>ХАЙФА　 /　 0.9.9 → 0.10.0</small><h1>Свет над Шикмоной</h1>
<p>Откройте кадр и сдвиньте разделитель. Слева предыдущая версия, справа новая. Стрелки клавиатуры листают виды, когда фокус за пределами ползунка. Кнопка «Фотография» доступна у видов со снимками места.</p>
<nav>""" + ''.join('<button aria-pressed="'+('true' if i==0 else 'false')+'">'+t+'</button>' for i,t in enumerate(['Дальние планы','Отражения','Проезд','Обзор','Прогулка','Вблизи','Дождь','Телефон'])) + """</nav>
<main>""" + ''.join(cards)+"""</main>
<p>Кадры Chrome сняты с одинаковых X и Z. Высота глаз следует рельефу. В разделах с дальними планами, отражениями и проездом в обеих версиях зафиксированы одинаковые высота, точка съёмки и угол обзора. Некоторые ракурсы доступны только при авторской съёмке. Телефон представлен эмуляцией 390 × 844. Ракурсы реальных фотографий приблизительны. Отделка, оборудование, растения и прибой реконструированы художественно.</p>
<p>Фото из подборки проекта. Риф — Ор Бялик, 2025, CC0. Кровли — Элдар Эльдади, 2021, <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. Производные фрагменты сохраняют лицензию. Карта © OpenStreetMap contributors. Дополнительные сведения в документации проекта.</p>
<dialog aria-labelledby="title"><header><strong id="title"></strong><button id="prev" aria-label="Предыдущий вид">←</button><button id="next" aria-label="Следующий вид">→</button><button id="photo">Фотография</button><button id="exit">Закрыть</button></header>
<div id="frame"><img id="old" alt="0.9.9"><img id="now" alt="0.10.0"><i></i></div><footer>0.9.9<input id="slide" aria-label="Граница версий" type="range" value="50">0.10.0</footer></dialog>
<script>
const views="""+json.dumps(data,ensure_ascii=False)+""",sources="""+json.dumps(refs)+"""
const q=s=>document.querySelector(s),dialog=q('dialog'),slide=q('#slide'),photo=q('#photo')
let current=0,items=[]
function select(b){
 document.querySelectorAll('nav button').forEach(o=>o.setAttribute('aria-pressed',String(o===b)))
 items=[];document.querySelectorAll('figure').forEach((f,i)=>{f.hidden=f.dataset.section!==b.textContent;if(!f.hidden)items.push(i)})
}
const frame=q('#frame'),topImage=q('#now')
function bounds(){
 const w=frame.clientWidth,h=frame.clientHeight,aspect=topImage.naturalWidth/(topImage.naturalHeight||1)
 const width=aspect?Math.min(w,h*aspect):w
 return {width,left:(w-width)/2,top:aspect?Math.max(0,(h-width/aspect)/2):0}
}
function update(){
 const {width,left,top}=bounds(),x=left+width*slide.value/100
 topImage.style.clipPath='inset(0 0 0 '+x+'px)'
 Object.assign(q('i').style,{left:x+'px',top:top+'px',height:'calc(100% - '+(top*2)+'px)'})
}
function scrub(e){
 const {width,left}=bounds()
 if(!width)return
 slide.value=(e.clientX-frame.getBoundingClientRect().left-left)*100/width
 update()
}
frame.onpointerdown=e=>{if(e.button===0&&!topImage.hidden){e.preventDefault();frame.setPointerCapture(e.pointerId);scrub(e)}}
frame.onpointermove=e=>{if(frame.hasPointerCapture(e.pointerId))scrub(e)}
topImage.onload=update
new ResizeObserver(update).observe(frame)
function show(i,real=false){
 current=i;const [group,title,a,b,key]=views[i]
 q('#title').textContent=title+' · '+(items.indexOf(i)+1)+' / '+items.length
 q('#old').src=real?sources[key]:a;q('#old').alt=real?'Фотография места':'0.9.9'
 q('#now').src=b;q('#now').hidden=q('i').hidden=real;q('footer').style.visibility=real?'hidden':'visible'
 photo.hidden=!key;photo.textContent=real?'Версии':'Фотография';update()
 if(!dialog.open)dialog.showModal()
}
function move(d){show(items[(items.indexOf(current)+items.length+d)%items.length])}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>select(b))
document.querySelectorAll('figure a').forEach(a=>a.onclick=e=>{e.preventDefault();show(+a.dataset.index)})
q('#exit').onclick=()=>dialog.close();q('#prev').onclick=()=>move(-1);q('#next').onclick=()=>move(1)
photo.onclick=()=>show(current,!q('#now').hidden);slide.oninput=update
dialog.onkeydown=e=>{if(e.target!==slide&&['ArrowLeft','ArrowRight'].includes(e.key))move(e.key==='ArrowRight'?1:-1)}
select(q('nav button'))
</script></html>"""
(out/'Фотосверка.html').write_text(page,encoding='utf8')
print(len(cards),'pairs')
