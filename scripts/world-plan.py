"""Project the evaluated mesh into a north-up site plan. No mapping service required."""
from pathlib import Path
import numpy as np, cv2 as cv, json
from PIL import Image, ImageDraw, ImageFont
from math import cos,sin,radians
root=Path(__file__).resolve().parents[1]; art=root/'build/art'
rows=json.loads((art/'geometry.json').read_text('utf8'));blob=(art/'geometry.bin').read_bytes()
def data(rec,key,n=3,dt='f'):
    at,count=rec[key]
    return np.frombuffer(blob,dtype=dt,count=count,offset=at).reshape(-1,n)
a=radians(38)
basis=np.array([[-cos(a),-sin(a)],[0,0],[sin(a),-cos(a)]])
scale=7; width,height=1110,1080
def place(x,z):return tuple(np.rint(np.array((x,0,z))@basis*scale+[601,451]).astype(int))
def layer(x):return np.full((height,width),x,dtype=np.uint8)
classes=layer(0)
for row in rows:
    if row['name']=='Shingle_and_low_dunes_shore':continue
    if row['group']=='terrain' and row['name']!='Shikmona coastal terraces':continue
    if 'transforms' in row:continue
    mesh=data(row,'positionData')
    matrix=np.array(row['world']).reshape(4,4)
    world=mesh@matrix[:3,:3]+matrix[3,:3]
    ix=data(row,'faces',3,'i') if 'faces' in row else np.arange(len(mesh)).reshape(-1,3)
    plan=np.rint(world@basis*scale+[601,451]).astype('int32')
    tri=plan[ix];levels=world[ix,1].mean(1)
    area=(tri[:,1]-tri[:,0])[:,0]*(tri[:,2]-tri[:,0])[:,1]-(tri[:,1]-tri[:,0])[:,1]*(tri[:,2]-tri[:,0])[:,0]
    ok=(abs(area)>1)&(tri[:,:,0].max(1)>0)&(tri[:,:,1].max(1)>0)&(tri[:,:,0].min(1)<width)&(tri[:,:,1].min(1)<height)
    zone=row['group']
    thresholds={'terrain':[(.06,1),(1.65,2),(3,3)],'yard':[(.33,5),(2.73,6)],'campus':[(.04,4),(1.56,5),(3.48,6),(7.1,7),(13,8),(19,9)],'palms':[(4.0,10)],'passage':[(.12,5)],'shore':[(.06,4)]}
    for limit,colour in thresholds.get(zone,[]):
        polygons=tri[ok&(levels>=limit)]
        if not len(polygons):continue
        mask=layer(0)
        for poly in polygons:cv.fillConvexPoly(mask,poly,colour)
        np.maximum(classes,mask,out=classes)
colours=['#aad4d8','#e3d7bb','#ccd0ae','#93ae95','#ad9f81','#e9e6d8','#b3b8af','#819594','#526b70','#243f45','#558365']
paper='#fcfaf3';ink='#173943';muted='#51696e'
im=Image.new('RGB',(1680,1250),paper)
lut=np.array([list(bytes.fromhex(colour[1:])) for colour in colours],dtype=np.uint8)
colourMap=lut[classes]
delta=cv.distanceTransform((classes==0).astype('uint8'),cv.DIST_L2,3)
for dist,water in [(1,'#b8dbda'),(35,'#a0cdd2'),(104,'#8dbfc9'),(224,'#7fb1bf')]:
    waterMask=delta>dist
    colourMap[waterMask]=list(bytes.fromhex(water[1:]))
for level in [6,7,8,9]:
    contours,_=cv.findContours((classes>=level).astype('uint8'),cv.RETR_EXTERNAL,cv.CHAIN_APPROX_SIMPLE)
    for contour in contours:
        if cv.contourArea(contour)>160:cv.drawContours(colourMap,[contour],-1,(244,245,226),2,cv.LINE_AA)
panel=Image.fromarray(colourMap);im.paste(panel,(42,128))
d=ImageDraw.Draw(im)
def text(x,y,t,sz=22,fill=ink,bold=False,anchor='la'):
    font=ImageFont.truetype('arialbd.ttf' if bold else 'arial.ttf',sz)
    d.text((x,y),t,font=font,anchor=anchor,fill=fill)
def mark(x,y,label,fill,r=17):
    d.ellipse((x-r-2,y-r-2,x+r+2,y+r+2),fill=paper)
    d.ellipse((x-r,y-r,x+r,y+r),fill=fill)
    text(x,y,label,18,paper,True,'mm')
def pin(x,z,label,colour):
    u,v=place(x,z)
    mark(u+42,v+128,label,colour)
def section(y,label,items,colour):
    text(1190,y,label,26,ink,True)
    for i,(key,x,z,name,photo) in enumerate(items):
        line=y+69+i*91
        mark(1208,line,key,colour)
        text(1243,line-17,name,21,ink,True)
        text(1243,line+13,photo,19,muted)
        pin(x,z,key,colour)
text(42,24,'Шикмона  /  План прогулки',47,ink,True)
text(45,84,'Хайфа    ·    Проекция 3D-модели на горизонтальную плоскость    ·    0.10.0',21,muted)
text(1628,67,'СРЕДИЗЕМНОЕ МОРЕ     /     ИЗРАИЛЬ',18,muted,True,'ra')
# Route swept by WalkSurface in both directions, drawn in the same coordinates.
route=[(11.715,-1.95),(12.22,-7.3),(12.48,-10.98),(13.62,-16.3),(13.84,-20),(16,-26),(19,-32),(20,-44),(25.7,-64)]
trace=[(42+place(x,z)[0],128+place(x,z)[1]) for x,z in route]
d.line(trace,fill=paper,width=11,joint='curve')
d.line(trace,fill='#ac4528',width=6,joint='curve')
section(146,'Стартовые точки',[
 ('1',11.715,-1.95,'Под корпусом','152, 153  ·  дорожка у воды'),
 ('2',9,-44,'У служебного двора','037, 125  ·  калитка и навес'),
 ('3',-40,-13,'Подход с суши','026, 031  ·  сад и галереи'),
 ('4',-52,-8.46,'Входная лестница','031, 106  ·  ось входа'),
 ('5',-63,8.04,'Служебный проезд','106  ·  пальмы, ограда, слип'),
 ('6',25.7,-64,'Береговая тропа','140, 143, 162  ·  прибой')],'#ab4528')
section(755,'Ориентиры',[
 ('А',4,-1,'Башня и крыши','006, 046  ·  аэрофото Эльдади'),
 ('Б',-12.93,-21.74,'Подъёмная рама','037  ·  южная стена'),
 ('В',41,-69,'Камни у пляжа','022  ·  три выступа куркара')],'#154c59')
text(1190,1111,'Числа под названиями — номера фото.',19,muted)
text(1190,1142,'Линия соединяет проход и тропу.',19,muted)
text(1190,1173,'Высота глаз при ходьбе — 1,68 м.',19,muted)
text(298,240,'С Р Е Д И З Е М Н О Е   М О Р Е',19,'#285a6b',True,'mm')
text(641,1120,'К  С К Л О Н У  К А Р М Е Л Я',17,'#5e6b5b',True,'mm')
d.polygon([(99,168),(84,216),(99,206),(114,216)],fill=ink);text(99,146,'С',18,ink,True,'ma')
for i in range(2):d.rectangle((82+i*70,1158,152+i*70,1167),outline=ink,fill=ink if not i else paper)
for i in range(3):text(82+i*70,1173,str(i*10)+(' м' if i==2 else ''),16,ink,True,'ma')
im.save(root/'docs/world-0100-map.png')
im.thumbnail((990,740));im.save(root/'build/map-review.png')
