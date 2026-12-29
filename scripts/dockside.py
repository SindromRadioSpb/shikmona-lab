"""Blender 5.3 • metres. Model coordinates are web X, height, Z; +Z faces the viewer.
Run with blender-launcher --background --factory-startup --python <absolute path>.
"""
import bpy, bmesh, random
from math import pi, cos, sin
from mathutils import Vector as V
from pathlib import Path

root=Path(__file__).resolve().parents[1]
out=root/'authoring'
out.mkdir(exist_ok=True)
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
    data.materials.append(mat)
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
def screw(x,y,z):
    tube([(x,y,z),(x,y,z+.003),(x,y,z+.004),(x,y,z+.011)],[.013,.013,.009,.009],[iron,iron,zinc,zinc],6)
# Caged cast bulkhead. Glass is a turned, fluted opal dome.
for sign in [-1,1]:
    box(sign*.133,0,.022,.06,.068,.038,zinc,.01);screw(.149*sign,0,.041)
def disc(z,r,c):
    tube([(0,0,a) for a in z],r,c,32)
disc([-.007,.009,.017,.05,.063,.072],[.113,.136,.136,.126,.14,.14],[iron,zinc,iron,iron,zinc,zinc])
disc([.071,.082,.094,.103,.117,.127,.133,.135],[.112,.11,.108,.107,.091,.069,.043,.008],glass)
loop(0,0,.085,.121,.121,.007,iron)
for j in range(-2,3):
    x=j*.041;half=(.121**2-x*x)**.5
    tube([(x,half*sin(k*pi/16),.084+.061*cos(k*pi/16)) for k in range(-8,9)],.0043,iron)
for y in [-.046,.046]:
    tube([(.111*sin(k*pi/16),y,.084+.062*cos(k*pi/16)) for k in range(-8,9)],.004,iron)
for i in range(6):screw(.127*cos(i*pi/3),.127*sin(i*pi/3),.072)
finish('Bulkhead',(0,0,2.4))
# A weathered hose saddle and stop valve inside the service lane.
box(0,0,.022,.37,.41,.045,blue,.018)
for x in [-.148,.148]:
    for y in [-.165,.165]:screw(x,y,.045)
    box(x,.115,.117,.028,.08,.194,zinc)
    box(x,.145,.211,.028,.15,.026,zinc)
# A single continuous winding passes over the two saddles. The two
# loose ends blend into the nozzle and into the clamped wall fitting.
def bezier(a,b,c,d,steps):
    ans=[]
    for j in range(steps+1):
        t=j/steps;u=1-t
        ans.append(u**3*V(a)+3*u*u*t*V(b)+3*t*t*u*V(c)+t**3*V(d))
    return ans
pipe=[]
turns=5.5
for i in range(331):
    t=i/330; a=pi-turns*2*pi*t
    rise=.003*sin(3*a+6.2*t)+.009*sin(1.15*a)
    pipe.append((.010*t+(.256-.046*t)*cos(a),-.151+.037*t+(.364-.044*t)*sin(a)+rise,.199-.137*t+.002*sin(4*a)))
tail=bezier((-.172,-.66,.207),(-.159,-.46,.232),(-.264,-.394,.208),pipe[0],19)
bend=bezier(pipe[-1],(.221,-.31,.061),(.345,-.327,.114),(.345,-.05,.114),16)
head=bend[:-1]+bezier(bend[-1],(.345,.185,.114),(.47,.22,.113),(.47,.036,.113),20)
tube(tail[:-1]+pipe+head[1:],.0126,'3c544c',10)
tube([(-.172,-.65,.207),(-.17,-.694,.208),(-.167,-.765,.21),(-.164,-.824,.215)],[.018,.023,.016,.011],'b3955e',16)
for j in range(3):
    tube([(-.17,-.677-.012*j,.206),(-.17,-.682-.012*j,.206)],.024,'826038',12)
tube([(-.164,-.825,.215),(-.164,-.826,.215)],.008,rubber,12)
# Bronze isolation valve, gland, two union nuts and a recessed flange.
tube([(.47,-.062,-.014),(.47,-.062,.01),(.47,-.062,.022),(.47,-.062,.031)],
     [.069,.074,.073,.044],zinc,28)
for j in range(4):screw(.47+.057*cos(j*pi/2),-.062+.057*sin(j*pi/2),.019)
def shaft(depth,length,r,c,n=16):
    tube([(.47,-.062,depth),(.47,-.062,depth+length)],r,c,n)
shaft(.017,.138,.025,'806034')
shaft(.047,.026,.036,'b28b57',6)
shaft(.079,.062,.043,'8d6940',16)
shaft(.141,.029,.029,'a58a56',6)
shaft(.17,.052,.012,zinc,12)
shaft(.211,.018,.021,red)
shaft(.226,.013,.012,zinc,6)
tube([(.47,-.064,.113),(.47,.016,.113)],.024,'9c7d50',14)
for y,h,r,c in [(-.013,.028,.033,'9e8055'),(.016,.022,.024,zinc),(.039,.021,.018,'9d7842'),(.061,.008,.018,iron)]:
    tube([(.47,y,.113),(.47,y+h,.113)],r,c,12)
for y in [.074,.088]:tube([(.47,y,.113),(.47,y+.006,.113)],.015,iron,12)
loop(.47,-.062,.217,.072,.072,.008,'9c3527',42)
for j in range(5):tube([(.47,-.062,.215),(.47+.069*cos(j*2*pi/5),-.062+.069*sin(j*2*pi/5),.217)],.0058,red)
finish('Hose',(1.2,0,1.3))
# Salvage float on two galvanized hooks. Interrupted grab line, four pale tape wraps.
for x in [-.226,.226]:
    box(x,0,.017,.063,.736,.039,zinc)
    for y in [-.334,.334]:screw(x,y,.037)
    tube([(x,-.213,.02),(x,-.251,.11),(x,-.238,.194),(x,-.171,.208)],.015,iron)
tube([(.302*cos(a*pi/42),.302*sin(a*pi/42),.119) for a in range(85)],.077,'c34e2c',18)
for i in range(4):
    a=i*pi/2+.785
    tube([(.302*cos(a+j*.05),.302*sin(a+j*.05),.119) for j in range(-3,4)],.079,salt,18)
    tube([((.364+.062*sin(j*pi/24))*cos(a+j*pi/48),(.364+.062*sin(j*pi/24))*sin(a+j*pi/48),.115+.028*sin(j*pi/24)) for j in range(25)],.009,rope,6)
for i in range(4):
    a=i*pi*.5+.785
    x,y=.366*cos(a),.366*sin(a)
    tube([(x,y,.097),(x,y,.125),(x,y,.134)],[.019,.019,.014],iron,12)
    tube([(x,y,.133),(x,y,.138)],.012,zinc,6)
    for j in [-1,1]:
        p=a+.049*j
        r=.374
        tube([(r*cos(p),r*sin(p),.118),(r*cos(p+.016*j),r*sin(p+.016*j),.118)],.0128,'776c54',8)
finish('Float',(2.5,0,1.4))
# Service box vents, cover rails, captive locks, cable glands.
for x in [-.24,.25]:
    for y in [-.574,.566]:
        box(x,y,0,.344,.276,.012,iron)
        for i in range(9):box(x,y-.119+i*.029,.017,.353,.023,.044,'96998e',.004)
        for side in [-1,1]:
            box(x+side*.174,y,.018,.016,.28,.049,zinc)
            screw(x+side*.189,y,.01)
    for y in [-.33,.33]:box(x-.215,y,.012,.027,.116,.034,iron)
    loop(x+.115,.049,.026,.021,.021,.006,zinc,12)
    box(x+.115,-.015,.046,.025,.147,.036,iron)
    box(x+.115,-.012,.065,.011,.096,.007,zinc)
    for dx in [-.105,.043]:
        tube([(x+dx,-.808,-.104),(x+dx,-.912,-.104),(x+dx,-.99,-.211)],.022,iron)
finish('Louvers',(3.9,0,1.1))
# Stacked timber fish boxes, open slats, flaking paint, different grain per board.
for x in [-.442,.442]:
    for z in [-.253,.253]:box(x,.283,z,.064,.565,.064,'746048')
for i in range(5):
    y=.064+i*.101
    for side in [-1,1]:
        wood=rng.choice(['ae9169','96856a','998264','ae997c','ac9176'])
        box(0,y,side*.302,.956,.087,.031,wood,.005)
        box(side*.488,y,0,.032,.088,.63,wood)
        for x in [-.439,.439]:screw(x,y,.317)
for i in range(6):box(-.384+i*.154,.031,0,.147,.043,.567,'816c52')
for x in [-.301,.296]:
    box(x,.262,.322,.028,.515,.009,blue)
    box(x,.262,-.322,.028,.515,.009,blue)
for i in range(7):
    tube([(.028+.32*cos(j*pi/19+i*.21),.39+.031*i+.015*sin(j*pi/9),.18*sin(j*pi/19+i*.21)) for j in range(39)],.019,rope,6)
for x,y,z,c in [(-.123,.566,.047,red),(.113,.531,-.05,salt),(.23,.526,.067,red)]:
    tube([(x,y+j*.024,z) for j in range(-4,5)],[.031,.059,.077,.087,.091,.087,.077,.059,.031],c,12)
    tube([(x,y+.094,z),(x,y+.118,z)],.016,iron)
finish('FishBox',(5.2,0,0))
bpy.ops.wm.save_as_mainfile(filepath=str(out/'dockside.blend'),compress=True)
for obj in graph.objects:obj.location=(0,0,0)
bpy.ops.export_scene.gltf(filepath=str(root/'lab/tide/harbor/dockside.glb'),export_format='GLB',export_vertex_color='ACTIVE',export_yup=True)
