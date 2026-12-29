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
for i in range(6):
    loop(.003*i,-.122-i*.009,.062+i*.023,.217+i*.01,.316+i*.009,.013,'354d49' if i%2 else '394f4b',52,.008)
tube([(-.25,-.15,.18),(-.241,-.315,.19),(-.19,-.53,.18),(-.172,-.68,.16)],.013,'354d49')
tube([(-.172,-.68,.16),(-.17,-.715,.16),(-.163,-.765,.16),(-.16,-.842,.16)],[.022,.022,.016,.011],'b3955e',12)
tube([(.257,-.14,.116),(.321,.088,.112),(.386,.149,.112),(.453,.124,.112),(.47,.034,.112)],.014,'354d49')
tube([(.47,.034,.11),(.47,-.062,.11),(.47,-.062,-.01)],.029,'99845e')
tube([(.47,-.062,.11),(.47,-.062,.216)],.014,zinc)
loop(.47,-.062,.217,.066,.066,.007,red,24)
for j in range(3):tube([(.47,-.062,.217),(.47+.064*cos(j*2*pi/3),-.062+.064*sin(j*2*pi/3),.217)],.006,red)
finish('Hose',(1.2,0,1.3))
# Salvage float on two galvanized hooks. Interrupted grab line, four pale tape wraps.
for x in [-.226,.226]:
    box(x,0,.017,.063,.736,.039,zinc)
    for y in [-.334,.334]:screw(x,y,.037)
    tube([(x,-.213,.02),(x,-.251,.11),(x,-.238,.194),(x,-.171,.208)],.015,iron)
loop(0,0,.119,.302,.302,.077,'cc5934',64)
for i in range(4):
    a=i*pi/2+.785
    tube([(.302*cos(a+j*.05),.302*sin(a+j*.05),.119) for j in range(-3,4)],.079,salt,12)
    tube([((.364+.062*sin(j*pi/24))*cos(a+j*pi/48),(.364+.062*sin(j*pi/24))*sin(a+j*pi/48),.115+.028*sin(j*pi/24)) for j in range(25)],.009,rope,6)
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
