"""Local visual acceptance sheet for versioned WebGL captures. No OEM photography."""
import base64,json,subprocess,hashlib
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
root=Path(__file__).resolve().parents[2]
B=root/'build'
folder=B/'optics-040'
board=B/'references-board'
out=root/'release'/'0.4.0'
out.mkdir(parents=True,exist_ok=True)
sheet=folder/'Сравнение.html'
rows=[]
def embed(path):
    data=path.read_bytes() if path.suffix=='.jpg' else subprocess.check_output(
        ['ffmpeg','-v','error','-i',str(path),'-frames:v','1','-q:v','2','-vcodec','mjpeg','-f','image2pipe','-'])
    return 'data:image/jpeg;base64,'+base64.b64encode(data).decode()
def add(title,caption,a,b):
    rows.append([title,caption,embed(a),embed(b)])
for key,title,caption in [
 ('steel','Наконечник индикатора','Следите за отражением шарика на оправке и за резкостью стойки позади неё.'),
 ('dial','Циферблат','Сравните край защитного стекла, форму стрелки и читаемость делений.'),
 ('bench','Стенд в центрах','Посмотрите на направляющие, крепления и контактные тени.')]:
    add(title,caption,B/'optics-030/reference'/(key+'.jpg'),B/'indicator-studio/locked'/(key+'.jpg'))
for key,title,caption in [
 ('ruby','Рубиновый шарик','Обратите внимание на нижнюю кромку шарика и отражение наконечника.'),
 ('surface','Стол КИМ','Сравните структуру гранита и обработку стальной поверхности.'),
 ('cmm','Мостовая КИМ','Осмотрите механизм каретки, защитные чехлы, крепления и основание.')]:
    add(title,caption+' Кадрировка уточнена.',B/'optics-030/reference'/(key+'.jpg'),board/'studio'/(key+'.jpg'))
for key,title,caption in [
 ('ring','Стол кругломера','Точение и отражения на цилиндре, гравировка и узел щупа.'),
 ('turntable','Корпус кругломера','Исправлены пропорции корпуса и стойки. Здесь оставлена старая камера, поэтому основание частично за нижней границей кадра.'),
 ('profile-detail','Профилометр','Сравните головку, шлифовку бруска и тени под деталью.'),
 ('high','Цилиндричность','Верхний пояс цилиндра и положение датчика.')]:
    add(title,caption,B/'roundtest-studio'/('before-'+key+'.jpg'),B/'roundtest-studio'/('fixed-'+key+'.jpg'))
for key,title,caption in [
 ('shaftMMC','Палец и контрольное кольцо','На торце видны следы точения. Внешняя насечка кольца имеет собственный рельеф.'),
 ('concentricity','Стальная втулка','Обратите внимание на переход от фаски к стенке отверстия.'),
 ('lmc','Отверстие у края','Свет на плоскостях и внутренняя тень в отверстии. Красная метка обозначает узкую перемычку.'),
 ('datums','Базирование','Опоры, крепёж и тени на установочной плите.'),
 ('intro','Измерение толщины','Щуп у правого края, фактура и тень под пластиной.'),
 ('profileSurface','Профиль поверхности','Сравните гнёзда, блики на криволинейной поверхности и корпус головки.'),
 ('perpendicularity','Боковой щуп','Горизонтальное касание вертикальной грани.'),
 ('angularity','Наклон','Освещение скоса при неизменном положении детали.'),
 ('symmetry','Паз','Касание стенки и затенение внутри паза.')]:
    add(title,caption,B/'optics-030/first'/(key+'.jpg'),folder/'first'/(key+'.jpg'))
height=B/'height-studio'
if (height/'after').exists():
    for key,title in [('gauge','Высотомер'),('angle','Штифт и измерительная лапка'),('contact','Касание внутри отверстия'),('turned','Поворот детали'),('touch','КИМ и отверстие')]:
        if (height/'after'/(key+'.png')).is_file():
            add(title,'Сцена из исходного урока о позиционном допуске.',height/'before-still'/(key+'.png'),height/'after'/(key+'.png'))
html=(root/'lab/studio/proof.html').read_text('utf8')
sheet.write_text(html.replace('/*DATA*/[]',json.dumps(rows,separators=(',',':'),ensure_ascii=False)),encoding='utf8')
print(len(rows),'comparison pairs',sheet.stat().st_size,'bytes')

# Package only renders authored by this project. Do not take entire working directories.
items={'Сравнение.html':sheet}
for name in ['dial','shaft','ruby','round','rail','profile','wall','gauge','bore','fixture']:
    items['WebGL/'+name+'.png']=folder/'gallery'/(name+'.png')
for key,source in [('bench','indicator-studio/hero'),('tip','indicator-studio/contact')]:
    items['Blender/'+key+'.png']=B/(source+'.png')
for name,source in [('cmm','cmm-studio/hero-full'),('plate','cmm-studio/hero-part'),('probe','cmm-studio/hero'),('roundness','roundtest-studio/hero'),('cylinder','roundtest-studio/cylindricity'),('straightness','roundtest-studio/straightness')]:
    items['WebGL/plans/'+name+'.png']=B/(source+'.png')
archive=out/'Metrology-Lab-0.4.0-Gallery.zip'
with ZipFile(archive.with_suffix('.tmp.zip'),'w',ZIP_DEFLATED,compresslevel=2) as z:
    for n,path in items.items():
        z.write(path,n)
    z.writestr('Описание.txt','Снимки 0.4.0. В папке Blender — предметные рендеры Cycles. В WebGL — кадры браузерных сцен. Откройте Сравнение.html для сопоставления двух версий. Фотографии производителей в архив не входят. Внешняя сеть не нужна.')
with ZipFile(archive.with_suffix('.tmp.zip')) as z:
    assert z.testzip() is None
archive.with_suffix('.tmp.zip').replace(archive)
print(archive.name,archive.stat().st_size,'bytes')
