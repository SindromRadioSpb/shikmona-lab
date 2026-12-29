"""Street hardware, metric Blender assembly. Reference 106 fixes the group, not the component dimensions."""
import bpy, bmesh, random
from math import pi, cos, sin
from mathutils import Vector as V
from pathlib import Path

root=Path(__file__).resolve().parents[1]
out=root/'authoring'/'quay'
out.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
rng=random.Random(8406)
graph=bpy.context.scene
graph.unit_settings.system='METRIC'
iron='414641'; zinc='91978d'; salt='d7d6c5'; oxide='825336'; rubber='252c2c'
rope='b4a37c'; red='be5030'; blue='41656e'; glass='f0ead1'
def rgb(code):
    return tuple(((v/255+.055)/1.055)**2.4 for v in bytes.fromhex(code))
mat=bpy.data.materials.new('Sea air • powder coat')
mat.use_nodes=True
nodes=mat.node_tree.nodes
color=nodes.new('ShaderNodeVertexColor');color.layer_name='Color'
shader=nodes.get('Principled BSDF')
shader.inputs['Roughness'].default_value=.58
mat.node_tree.links.new(color.outputs[0],shader.inputs['Base Color'])
verts=[]; faces=[]; colors=[]; smooth=[]
def point(p,c):
    x,y,z=p
    verts.append((x,-z,y));colors.append((*rgb(c),1))
    return len(verts)-1
def face(indices,soft=False):
    faces.append(indices);smooth.append(soft)
def finish(name,layout):
    data=bpy.data.meshes.new(name)
    data.from_pydata(verts,[],faces); data.update()
    metal=mat.copy()
    metal.name=name+' / finish'
    metal.node_tree.nodes.get('Principled BSDF').inputs['Metallic'].default_value=.54 if name in ['Rims','Transmission','Fixings'] else .18
    data.materials.append(metal)
    data.polygons.foreach_set('use_smooth',smooth)
    ca=data.color_attributes.new(name='Color',type='BYTE_COLOR',domain='POINT')
    for item,c in zip(ca.data,colors):item.color=c
    obj=bpy.data.objects.new(name,data);graph.collection.objects.link(obj);obj.location=layout
    verts.clear();colors.clear();faces.clear();smooth.clear()
def box(x,y,z,w,h,d,c,b=.003):
    bm=bmesh.new()
    bmesh.ops.create_cube(bm,size=1)
    for v in bm.verts:v.co=V((v.co.x*w,v.co.y*h,v.co.z*d))
    if b:bmesh.ops.bevel(bm,geom=list(bm.edges),offset=min(b,min(w,h,d)*.27),segments=1,affect='EDGES',profile=.5)
    ids={v:point(v.co+V((x,y,z)),c) for v in bm.verts}
    for f in bm.faces:face([ids[v] for v in f.verts])
    bm.free()
def tube(path,r,c,n=8):
    p=list(map(V,path))
    old=None; axis=None
    for k,v in enumerate(p):
        t=(p[min(k+1,len(p)-1)]-p[max(0,k-1)]).normalized()
        if axis is None:axis=V((0,0,1)) if abs(t.z)<.93 else V((0,1,0))
        side=t.cross(axis).normalized();axis=side.cross(t).normalized()
        col=c[k] if isinstance(c,list) else c
        radius=r[k] if isinstance(r,list) else r
        row=[point(v+radius*(axis*cos(i*2*pi/n)+side*sin(i*2*pi/n)),col) for i in range(n)]
        if old:
            for i in range(n):face([old[i-1],old[i],row[i],row[i-1]],True)
        else:face(row[::-1])
        old=row
    face(row)
def loop(x,y,z,rx,ry,r,c,n=40,depth=0):
    tube([(x+rx*cos(i*2*pi/n),y+ry*sin(i*2*pi/n),z+depth*sin(i*4*pi/n)) for i in range(n+1)],r,c)
# Longitudinal profiles in the web (x, height, z) convention.
red='85352b';al='a7a69e';black='232320';yellow='d19728';brass='ad8544'
def pin(x,y,z,r,c,l=.02,n=8):
 tube([(x,y,z-l/2),(x,y,z+l/2)],r,c,n)
def wheel(cx):
 for radius,section,c,n in [(.329,.019,rubber,80),(.318,.008,'4d4740',64),(.305,.009,al,64)]:
  ring=[(cx+radius*cos(k*pi*2/n),.348+radius*sin(k*pi*2/n),0) for k in range(n+1)]
  tube(ring,section,c,10 if radius==.329 else 6)
 pin(cx,.348,0,.011,iron,.114)
 for s in [-1,1]:
  pin(cx,.348,s*.028,.026,zinc,.007,12)
  pin(cx,.348,s*.063,.012,iron,.014,6)
  for k in range(14):
   a=k*pi/7+(s+1)*pi/28
   b=a+.60*(-1 if k%2 else 1)
   tube([(cx+.019*cos(b),.348+.019*sin(b),.028*s),
         (cx+.303*cos(a),.348+.303*sin(a),0)],.00106,zinc,4)
 tube([(cx,.044,0),(cx,.066,0)],.003,black,5)
 for side in [-1,1]:
  tube([(cx+.325*cos(i*pi/34),.348+.325*sin(i*pi/34),.018*side) for i in range(69)],.00145,'6f6658',4)
  pin(cx,.348,.047*side,.017,al,.012,10)
for cx in [-.536,.536]:wheel(cx)
finish('Rims',(0,0,0))
# Steel touring frame and fork crown. Both wheels lie on the ground plane.
hub=(-.132,.288,0);seat=(-.264,.731,0);top=(.343,.757,0);bottom=(.389,.622,0)
tube([hub,seat],.016,red,12);tube([hub,bottom],.018,red,12)
tube([seat,top],.0145,red,12);tube([bottom,top],.021,red,12)
tube([top,(.326,.842,0),(.384,.884,0)],.012,al,10)
for t in [.024,.33,.89]:
 p=V(hub).lerp(V(bottom),t);q=V(hub).lerp(V(bottom),t+.02)
 tube([p,q],.019,brass,12)
for s in [-1,1]:
 rear=(-.536,.348,.052*s)
 tube([seat,(-.284,.696,.032*s),rear],.0098,red)
 tube([hub,(-.207,.30,.043*s),rear],.011,red)
 tube([bottom,(.418,.590,.041*s),(.461,.428,.045*s),(.489,.383,.045*s),(.536,.348,.05*s)], [.016,.015,.011,.009,.008],red,10)
 pin(.536,.348,.049*s,.014,oxide,.017)
 # Pull-back handlebar with textured grips and two short brake levers.
 tube([(.384,.884,0),(.381,.888,.092*s),(.364,.909,.161*s),(.293,.935,.213*s),(.192,.940,.272*s)],.0112,al,10)
 tube([(.308,.928,.205*s),(.187,.941,.275*s)],.0168,rubber,10)
 tube([(.343,.92,.194*s),(.364,.896,.21*s),(.289,.898,.257*s)],.0051,al)
 for j in range(6):
  a=V((.298,.93,.21*s));b=V((.198,.94,.27*s))
  tube([a.lerp(b,.16*j),a.lerp(b,.16*j+.04)],.01746,black)
 tube([(.352,.917,.207*s),(.432,.884,.202*s),(.498,.813,.142*s),(.492,.758,.068*s),(.424,.691,.025*s),(.403,.605,.022*s)],.0029,black,5)
pin(.389,.875,0,.017,iron,.056)
tube([(-.24,.648,0),(-.305,.866,0)],.014,al,10)
tube([(-.265,.728,0),(-.272,.75,0)],.019,zinc,12)
# Pan, padding, leather skirt and narrow nose. The stitching follows the
# same sections as the body instead of intersecting a rectangular cushion.
saddle=[(-.407,.899,.012,.004),(-.398,.895,.053,.013),(-.38,.89,.074,.020),(-.349,.885,.083,.025),(-.317,.883,.084,.026),(-.287,.88,.076,.023),(-.26,.879,.058,.020),(-.23,.878,.038,.019),(-.204,.879,.029,.018),(-.145,.884,.024,.016),(-.132,.885,.019,.013),(-.123,.885,.008,.008)]
previous=None
for x,y,w,h in saddle:
 row=[]
 for j in range(20):
  a=j*pi/10
  ring=y+h*sin(a)-.007*max(0,sin(a))**6*max(0,1-abs(x+.322)*10)
  row.append(point((x,ring,w*cos(a)),'4b392e' if sin(a)>-.26 else '342820'))
 if previous:
  for j in range(20):face([previous[j-1],row[j-1],row[j],previous[j]],True)
 else:face(row)
 previous=row
face(previous[::-1])
for sign in [-1,1]:
 tube([(x,y-.14*h,(w+.0008)*sign) for x,y,w,h in saddle],.0018,'8a6951',5)
 tube([(-.365,.869,.044*sign),(-.345,.846,.029*sign),(-.288,.847,.023*sign),(-.201,.865,.014*sign)],.0035,iron,5)
# Fork brake, cable stop, pads and an exposed caliper under the crown.
for x,y in [(.425,.612),(-.338,.603)]:
 for side in [-1,1]:
  tube([(x-.022,y,.046*side),(x,y+.057,.052*side),(x+.013,y+.087,.025*side)],.0056,al)
  pin(x,y+.036,.044*side,.008,iron,.015)
  box(x+.015,y+.012,side*.032,.04,.014,.017,rubber)
 pin(x+.01,y+.085,0,.009,zinc,.042)
for z in [-.012,0,.012]:
 tube([(.338,.765+z,0),(.334,.775+z,0)],.019,iron,12)
# Enamel bands on the seat tube and a bolted bottle cage.
for t in [.14,.516,.544,.818]:
 a,b=V(hub),V(seat)
 tube([a.lerp(b,t),a.lerp(b,t+.012)],.0166,brass,10)
for sign in [-1,1]:
 tube([(.011,.442,.016*sign),(.009,.445,.041*sign),(.036,.477,.046*sign),(.114,.539,.032*sign),(.136,.566,.018*sign)],.0025,iron,5)
tube([(.011,.442,-.016),(.031,.44,0),(.011,.442,.016)],.0025,iron,5)
tube([(.136,.566,-.018),(.148,.563,0),(.136,.566,.018)],.0025,iron,5)
# Cable guides, rear stays and brazed-on light clips.
tube([(-.507,.389,.063),(-.368,.636,.033),(-.267,.738,.017),(.231,.759,.017),(.335,.753,.023)],.0025,black)
for s in [-1,1]:
 tube([(-.518,.369,s*.052),(-.725,.724,s*.063),(-.345,.724,s*.063),(-.279,.71,s*.022)],.005,iron,6)
 tube([(-.528,.369,s*.052),(-.454,.724,s*.063)],.004,iron,6)
 for r in [.361,.367]:
  tube([(-.536+r*cos(.49+k*.107),.348+r*sin(.49+k*.107),.019*s) for k in range(25)],.006,iron,5)
for j in range(6):pin(-.713+j*.068,.724,0,.004,iron,.126)
box(-.716,.698,0,.025,.044,.074,'a12c21')
box(.427,.610,0,.048,.044,.043,iron)
box(.455,.61,0,.01,.032,.035,glass)
finish('Cycle',(0,0,0))
pin(*hub,.028,iron,.136,12)
pin(-.536,.348,.042,.059,iron,.018,19)
pin(-.536,.348,.054,.041,zinc,.015,17)
loop(-.132,.288,-.069,.095,.095,.006,zinc,36)
for j in range(5):
 a=j*2*pi/5
 tube([(-.132,.288,-.068),(-.132+.093*cos(a),.288+.093*sin(a),-.068)],.006,iron,5)
for s in [-1,1]:
 t=.174*s
 tube([(-.132,.288,s*.074),(-.132+t*.853,.288+t*.521,s*.091)],.011,al,7)
 pin(-.132+t*.853,.288+t*.521,s*.125,.0075,zinc,.092,6)
 box(-.132+t*.853,.288+t*.521,s*.132,.071,.021,.096,black,.004)
 box(-.132+t*.853-.036,.288+t*.521,s*.132,.005,.014,.063,brass,.001)
pin(-.536,.348,-.062,.049,'4b443a',.019,18)
for s in [-1,1]:tube([(-.536,.348+.048*s,-.069),(-.132,.288+.096*s,-.069)],.004,iron,5)
tube([(-.27,.309,.021),(-.329,.017,.128)],.008,iron)
box(-.33,.009,.128,.04,.018,.024,black)
finish('Transmission',(0,0,0))
# Two sloped painted service containers as seen alongside the lane.
def cutbox(layers,c):
 prev=[]
 for y,w,f,b in layers:
  row=[point((sg*w,y,z),c) for sg,z in [(-1,f),(-1,b),(1,b),(1,f)]]
  if prev:
   for i in range(4):face([prev[i-1],prev[i],row[i],row[i-1]])
  else:face(row[::-1])
  prev=row
 face(row)
cutbox([(.144,.38,-.339,.304),(.805,.433,-.371,.331),(1.22,.433,-.018,.331)],yellow)
for s in [-1,1]:
 x=.441*s
 for z in [-.278,.259]:
  box(x,.158,z,.03,.164,.074,iron)
  tube([(x-.024,.105,z),(x+.024,.105,z)],.104,rubber,22)
  tube([(x-.026,.105,z),(x+.026,.105,z)],.042,zinc,14)
 for z in [-.291,.284]:
  box(x,.484,z,.025,.641,.043,'a16f20',.006)
 box(x,.923,.195,.021,.411,.045,'c18424')
 for h in [.334,.746]:
  box(x,h,-.011,.039,.029,.667,'a56b18')
  for at in [-.285,.269]:
   tube([(x,h,at),(x+s*.027,h,at)],.013,zinc,6)
 tube([(x,.79,-.35),(x,1.225,-.02),(x,1.225,.343)],.026,'875a19')
box(0,.819,-.389,.925,.054,.089,iron)
box(0,.194,-.338,.766,.054,.043,'976327')
for s in [-1,1]:
 x=.416*s
 box(x,.51,-.363,.033,.607,.046,yellow)
 tube([(x,.887,-.21),(x,.994,-.124),(x,1.011,-.071)],.014,iron,6)
def panel(x,y,z,w,h,d,ang,c):
 start=len(verts);box(x,y,z,w,h,d,c,.007)
 for i in range(start,len(verts)):
  xx,nz,yy=verts[i]
  dy,dz=yy-y,-nz-z
  verts[i]=(xx,-(z+dy*sin(ang)+dz*cos(ang)),y+dy*cos(ang)-dz*sin(ang))
panel(0,1.031,-.206,.842,.569,.043,.86,'d59221')
for x in [-.32,-.16,.16,.32]:panel(x,1.045,-.227,.027,.464,.021,.86,'b87d20')
box(0,1.248,.158,.9,.047,.389,'dda342',.009)
tube([(-.446,1.252,-.042),(.446,1.252,-.042)],.024,iron)
box(0,.885,-.388,.299,.049,.073,rubber)
box(-.236,.616,-.369,.205,.128,.015,'b3aa8b')
for k in range(4):box(-.236,.649-.019*k,-.378,.155-k*.006,.005,.005,'544c40',0)
finish('ServiceBin',(1.64,0,0))
# Galvanised clamp with backing plate and inset hex nuts. Origin is
# the centreline of the post, 42 cm above the wall sill.
box(0,0,-.038,.114,.072,.014,iron,.005)
box(0,0,-.046,.121,.068,.006,zinc)
for s in [-1,1]:
 pin(.041*s,0,-.055,.012,'64665d',.009)
 pin(.041*s,0,-.063,.009,al,.008,6)
for y in [-.029,.029]:
 tube([(.045*cos(pi*j/9),y,.041*sin(pi*j/9)) for j in range(10)],.006,zinc,5)
finish('Fixings',(2.5,0,.65))
# Circular cast-iron cleanout cover and a recessed coarse grate.
tube([(0,-.041,0),(0,-.003,0),(0,.0,0)],[.278,.278,.27],['3c3530',oxide,'514d42'],40)
for r,c in [(.256,iron),(.244,black),(.205,'79644b')]:
 tube([(r*cos(i*pi/23),.003,r*sin(i*pi/23)) for i in range(47)],.005,c,6)
for i in range(-4,5):
 r=.19*(1-(i*.037/.19)**2)**.5
 for s in [-1,1]:
  tube([(-r,.005,.037*i),(r,.005,.037*i)] if s<0 else [(.037*i,.005,-r),(.037*i,.005,r)],.0036,'645a4c',5)
for i in range(8):
 x=.228*cos(i*pi/4);z=.228*sin(i*pi/4)
 tube([(x,.002,z),(x,.009,z)],.011,iron,6)
finish('Cover',(3.27,0,0))
# Storm-water inlet. Slots are open down to a recessed, dark catch pan;
# the seating rim remains flush with the adjacent asphalt.
iron='544a3e'; scale='42382e'
box(0,-.096,0,.793,.022,.555,'141616',.004)
for sign in [-1,1]:
 box(sign*.372,-.039,0,.042,.094,.529,scale,.004)
 box(0,-.039,sign*.251,.711,.094,.029,scale,.003)
 box(sign*.367,-.007,0,.041,.028,.501,'695e50',.003)
 box(0,-.007,sign*.236,.724,.027,.036,'645848',.003)
 box(0,-.003,sign*.207,.699,.025,.024,iron,.003)
 box(0,-.009,sign*.184,.667,.022,.01,oxide,.002)
 for x in [-.351,.351]:
  z=sign*.225
  tube([(x,.005,z),(x,.012,z)],.0186,scale,13)
  tube([(x,.009,z),(x,.017,z)],.013,zinc,6)
  tube([(x,.017,z),(x,.0176,z)],.005,rubber,6)
for i in range(-7,8):
 x=i*.045
 tone=rng.choice(['665e52','6e6151','706352','6d6052','695948'])
 box(x,-.012,0,.025,.041,.418,tone,.004)
 for sign in [-1,1]:
  box(x,-.024,sign*.178,.029,.026,.057,scale,.002)
  for k in range(3):
   y=sign*(.064+.042*k)
   box(x,.0091,y,.019,.002,.005,'898276',.0004)
box(0,-.008,0,.692,.031,.021,iron,.002)
for i in range(19):
 x=(rng.random()-.5)*.65
 z=(rng.random()-.5)*.39
 box(x,-.078,z,.018+.019*rng.random(),.013,.023,rng.choice([scale,'372a23','261e18']),.004)
finish('Grating',(4.1,0,0))
bpy.ops.wm.save_as_mainfile(filepath=str(out/'quay-metal.blend'),compress=True)
for obj in graph.objects:obj.location=(0,0,0)
bpy.ops.export_scene.gltf(filepath=str(root/'lab/tide/harbor/quay-metal.glb'),export_format='GLB',export_vertex_color='ACTIVE',export_yup=True)
