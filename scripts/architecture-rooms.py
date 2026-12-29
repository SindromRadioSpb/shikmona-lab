"""Shikmona. Working rooms behind the western glazing, artistic reconstruction.
Run in Blender with --background --factory-startup --python scripts/architecture-rooms.py.
World metres, in each room X enters the building, Y rises from the floor and Z goes right.
"""
from math import sin, cos, pi, sqrt
from pathlib import Path
from random import Random
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import bpy
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'authoring' / 'architecture'
OUT.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.length_unit = 'METERS'
rng = Random(26099)
stone, white, slate, oxide, blue, alloy, rubber, clay = 0xbab3a7,0xcdd2c9,0x38505b,0x7c5537,0x1d404e,0x959e9d,0x18262c,0xb87c55
lamp = 0xfff2de
wood = [0xb58255,0x976642,0xa97750,0xac7e58,0xb48058]

def begin(name,x,y,z):
    global positions,faces,colors,origin,title
    positions,faces,colors = [],[],[]
    origin = Vector((x,y,z))
    title=name

def vec(x,y,z):
    p=origin+Vector((x,y,z))
    return Vector((p.x,-p.z,p.y))

def box(c,x,y,z,w,h,d):
    b=len(positions)
    center=vec(x,y,z)
    for k in (-.5*h,.5*h):
        for i,j in [(-w,-d),(w,-d),(w,d),(-w,d)]:
            positions.append(center+Vector((i*.5,j*.5,k)))
    for f in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:
        faces.append([b+i for i in f])
        colors.append(c)

def rod(c,a,b,r,n=8,end=None):
    start=len(positions)
    p,q=vec(*a),vec(*b)
    axis=(q-p).normalized()
    u=axis.orthogonal().normalized()
    v=axis.cross(u)
    for center,rad in [(p,r),(q,r if end is None else end)]:
        for i in range(n):
            angle=2*pi*i/n
            positions.append(center+(u*cos(angle)+v*sin(angle))*rad)
    for i in range(n):
        k=start+i;j=start+(i+1)%n
        faces.append([k,j,j+n,k+n])
    faces.append(list(range(start,start+n))[::-1])
    faces.append(list(range(start+n,start+2*n)))
    colors.extend([c]*(n+2))

def upright(c,x,y,z,r,h,n=8,end=None):
    rod(c,(x,y,z),(x,y+h,z),r,n,end)

def finish():
    # Short-ray hemispherical occlusion and directional room bounce are
    # baked into linear vertex colours. No runtime shadow lights or lightmap.
    mesh=bpy.data.meshes.new(title)
    mesh.from_pydata(positions,[],faces)
    mesh.update()
    assert not mesh.validate()
    obj=bpy.data.objects.new(title,mesh)
    scene.collection.objects.link(obj)
    obj.select_set(True)
    tree=BVHTree.FromPolygons(positions,faces)
    color=mesh.color_attributes.new(name='Irradiance',type='BYTE_COLOR',domain='CORNER')
    mesh.color_attributes.active_color=color
    rays=[]
    for k in range(16):
        a=k*2.39996
        r=sqrt((k+.38)/16)
        rays.append(Vector((r*cos(a),r*sin(a),sqrt(1-r*r))))
    for face,col in zip(mesh.polygons,colors):
        normal=face.normal
        tilt=Vector((0,0,1)).rotation_difference(normal)
        dirs=[tilt@d for d in rays]
        rgb=[((col>>n&255)/255)**2.2 for n in [16,8,0]]
        for i in face.loop_indices:
            p=positions[mesh.loops[i].vertex_index]
            sample=p.lerp(face.center,min(.09,.012/max(.012,(p-face.center).length)))+normal*.002
            shade=0
            if col!=lamp:
                for d in dirs:
                    distance=tree.ray_cast(sample,d,.385)[3]
                    if distance is not None:
                        shade+=1./(1+8.*distance)
            depth=max(0,p.x-origin.x)
            diffuse=.69+.17*max(0,normal.z)-.21*max(0,-normal.z)+.145*max(0,-normal.x)
            gain=diffuse*(1.-min(.79,shade/13.5))*(.85+.15/(1+depth))
            color.data[i].color=(*[v*(1 if col==lamp else gain) for v in rgb],1)
    mat=bpy.data.materials.new(title+' | baked')
    mat.use_nodes=True
    graph=mat.node_tree
    shader=graph.nodes.get('Principled BSDF')
    vc=graph.nodes.new('ShaderNodeVertexColor')
    vc.layer_name='Irradiance'
    vc.location=(-450,200)
    graph.links.new(vc.outputs['Color'],shader.inputs['Base Color'])
    shader.inputs['Roughness'].default_value=.64
    mesh.materials.append(mat)

def shell(depth,height,width):
    for sign in [-1,1]:
        box(stone,depth*.5,height*.5,width*.5*sign,depth,height,.08)
        box(slate,depth*.5,.054,(width*.5-.041)*sign,depth,.108,.038)
    box(stone,depth,height*.5,0,.083,height,width)
    box(white,depth*.5,height,0,depth,.071,width+.08)
    box(stone,depth*.5,-.047,0,depth,.113,width+.08)
    for k in range(1,int(depth/.58)+1):
        box(alloy,k*.58,height-.039,0,.016,.009,width-.05)
    for sign in [-1,1]:
        box(alloy,depth*.5,height-.039,sign*.92,depth,.009,.017)

def suspended(x,y,z,width):
    for s in [-1,1]:
        upright(alloy,x,y,z+s*width*.41,.006,.162,5)
    box(slate,x,y,z,.098,.055,width)
    box(lamp,x,y-.031,z,.083,.013,width-.058)
    box(lamp,x-.052,y-.024,z,.008,.009,width-.026)

def volumes(x,y,z,count):
    for i in range(count):
        h=rng.uniform(.158,.296)
        width=rng.uniform(.025,.065)
        box(rng.choice([oxide,blue,white,slate,clay,0x506578]),x,y+h*.5,z,.19,h,width)
        if i%3!=0:
            box(white,x-.096,y+.061,z,.006,.014,width-.012)
        z+=width+.006

def bottle(x,y,z,r,h,idx):
    col=[0x7a4728,0x3c6662,0x315966,0x864b2d,0x95a9a0][idx%5]
    n=12 if title=='Architecture Sample room' and x<.8 else 8
    upright(col,x,y,z,r,h*.71,n)
    upright(col,x,y+h*.71,z,r,h*.124,n,r*.49)
    upright(slate if idx%2 else white,x,y+h*.833,z,r*.52,h*.167,n)
    upright(0xd6cfb7,x,y+h*.18,z,r+.001,h*.295,n)
    box(0x7a7364,x-r-.0015,y+h*.34,z,.002,.005,r*1.029)
    box(0x8b816e,x-r-.0015,y+h*.28,z,.002,.003,r*.81)

def tasklight(x,y,z):
    upright(slate,x,y,z,.106,.027,14)
    rod(alloy,(x,y,z),(x,y+.36,z-.077),.012)
    rod(slate,(x,y+.36,z-.077),(x-.058,y+.56,z+.235),.013)
    upright(slate,x-.058,y+.469,z+.235,.10,.106,12,.035)
    upright(lamp,x-.058,y+.466,z+.235,.089,.009,12)

def sensor(x,y,z):
    # Enamelled base with a rolled edge. The cast yoke is a continuous
    # curved extrusion, with the operating controls on its exposed side.
    start=len(positions)
    profile=[(.0,.114,.142,.018),(.016,.126,.153,.026),(.047,.12,.145,.026),(.057,.109,.138,.023)]
    n=16
    for j,(h,w,d,r) in enumerate(profile):
        for k,(sx,sz) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]):
            for i in range(4):
                a=(k+i/3)*pi/2
                positions.append(vec(x+sx*(w-r)+r*cos(a),y+h,z+sz*(d-r)+r*sin(a)))
        if j:
            for k in range(n):
                u=start+(j-1)*n+k;v=start+(j-1)*n+(k+1)%n
                faces.append([u,u+n,v+n,v])
                colors.append(white if j>1 else slate)
    faces.append(list(range(start,start+n))); colors.append(slate)
    faces.append(list(range(start+3*n,start+4*n))[::-1]);colors.append(white)
    arm=[(.044,.039),(.043,.139),(.087,.145),(.17,.158),(.264,.171),(.319,.161),(.365,.138),
         (.406,.099),(.437,.048),(.426,.013),(.349,.0),(.329,.053),(.298,.081),(.26,.096),
         (.217,.106),(.175,.101),(.113,.082),(.081,.052)]
    start=len(positions);n=len(arm)
    for side in [-1,1]:
        for height,offset in arm:positions.append(vec(x+side*.043,y+height,z+offset))
    faces.append(list(range(start,start+n)));colors.append(white)
    faces.append(list(range(start+n,start+2*n))[::-1]);colors.append(white)
    for i in range(n):
        j=(i+1)%n
        faces.append([start+i,start+n+i,start+n+j,start+j])
        colors.append(white)
    upright(white,x,y+.31,z,.044,.132,12,.057)
    upright(slate,x,y+.294,z,.052,.03,12)
    for side in [-1,1]:
        rod(white,(x+side*.021,y+.411,z),(x+side*.035,y+.49,z-.062),.031,10,.023)
        rod(slate,(x+side*.035,y+.484,z-.057),(x+side*.035,y+.539,z-.097),.021,12)
        rod(rubber,(x+side*.035,y+.525,z-.086),(x+side*.035,y+.55,z-.104),.027,12)
        rod(alloy,(x,y+.31,z+side*.017),(x,y+.243,z+side*.066),.016)
        rod(oxide,(x,y+.258,z+side*.055),(x,y+.248,z+side*.062),.017)
    upright(alloy,x,y+.218,z,.012,.088,10)
    upright(rubber,x,y+.219,z,.009,.019,10)
    box(rubber,x,y+.178,z,.221,.034,.188)
    box(alloy,x-.048,y+.20,z,.106,.005,.049)
    rod(slate,(x-.081,y+.19,z+.126),(x+.094,y+.19,z+.126),.048,16)
    rod(white,(x-.092,y+.19,z+.126),(x-.08,y+.19,z+.126),.029,12)
    upright(slate,x,y+.055,z,.054,.044,12,.046)
    upright(white,x,y+.10,z,.045,.034,12,.032)
    upright(alloy,x,y+.129,z,.028,.039,10)
    box(alloy,x-.078,y+.204,z,.013,.015,.111)
    box(slate,x-.093,y+.215,z-.052,.043,.017,.021)
    rod(rubber,(x-.112,y+.19,z+.126),(x-.09,y+.19,z+.126),.019,12)
    rod(alloy,(x-.053,y+.406,z+.034),(x+.051,y+.406,z+.034),.022,10)

def archivelight(x,y,z):
    box(slate,x,y,z,.196,.026,.262)
    box(slate,x+.042,y+.154,z,.034,.267,.042)
    box(rubber,x-.019,y+.284,z,.058,.344,.514)
    box(0x315666,x-.05,y+.284,z,.005,.311,.482)
    for j in range(7):
        box(0x789a9a,x-.054,y+.164+j*.037,z-.072,.004,.012,rng.uniform(.132,.262))
    box(slate,x-.034,y+.31,z+.17,.053,.19,.072)
    for i in range(9):
        h=.028+.074*(.5+.5*sin(.88*i+x))
        box(0x88a8a6,x-.063,y+.172+h/2,z+.053+.021*i,.008,h,.013)
    box(slate,x-.23,y+.016,z,.131,.026,.342)

def cabinet(x,y,z,w,h,d,n):
    box(slate,x,y+.052,z,w-.071,.099,d-.041)
    box(blue,x,y+h*.51,z,w-.012,h-.115,d-.013)
    box(white,x,y+h,z,w+.067,.048,d+.048)
    box(alloy,x-w*.5-.034,y+h-.02,z,.013,.023,d+.055)
    for i in range(n):
        zz=z+d*((i+.5)/n-.5)
        box(0x79928e if i%3!=1 else 0x8e9b94,x-w*.5,y+h*.53,zz,.029,h-.149,d/n-.013)
        box(slate,x-w*.5-.047,y+h-.115,zz,.017,.018,.163)
        for side in [-1,1]:
            box(alloy,x-w*.5-.027,y+h-.115,zz+side*.069,.032,.018,.017)

# Sheltered entry. Keep 1.86 m clear in front of the inner pair of doors.
begin('Architecture Lobby',-28.145,2.66,-8.46)
shell(3.43,2.578,3.176)
for i in range(6):
    for j in range(5):
        box(rng.choice([0xb7ac97,0xaba595,0xaeaa9d]),.288+i*.568,.014,(j-2)*.622,.563,.014,.617)
for s in [-1,1]:
    box(oxide,1.712,1.31,1.53*s,3.416,2.42,.04)
    for j in range(40):
        box(rng.choice(wood),.064+j*.084,1.312,s*1.49,.068,2.416,.05)
    box(slate,3.362,1.115,.504*s,.09,2.233,.998)
    box(0x597573,3.311,1.245,.504*s,.018,1.816,.923)
    box(alloy,3.30,1.09,.504*s,.027,.051,.929)
    box(rubber,3.26,1.11,.093*s,.038,.411,.036)
    for x in [.63,1.73,2.84]:
        box(alloy,x,2.525,s*.816,.20,.036,.912)
        box(lamp,x,2.501,s*.816,.157,.019,.865)
    for y in [.179,2.283]:
        box(slate,1.706,y,s*1.457,3.39,.032,.025)
for x in [.58,1.96]:
    for z in [-1.36,-1.035]:
        box(slate,x,.24,z,.047,.44,.047)
for i in range(5):
    box(wood[i],1.27,.493,-1.389+i*.091,1.762,.072,.081)
box(blue,1.31,.958,1.268,1.712,.122,.397)
for x in [.56,2.06]:
    box(oxide,x,.471,1.23,.144,.934,.261)
for j in range(3):
    box(0xc2bfa3,1.141,1.034+j*.017,1.251,.26,.014,.167)
volumes(.664,1.02,1.166,5)
tasklight(1.911,1.025,1.138)
# Reverse surface of framed prints and narrow picture lights.
for side in [-1,1]:
    box(blue,1.32,1.655,side*1.43,1.388,.784,.072)
    box(white,1.32,1.655,side*1.387,1.344,.746,.023)
    box(slate,1.32,2.137,side*1.35,.573,.045,.207)
    box(lamp,1.32,2.11,side*1.295,.54,.009,.078)
# Frosted stripe in the two inner doors.
for i in range(7):
    box(0x91acaa,3.292,1.36+i*.034,0,.019,.014,1.867)
finish()

# Workbench at the foot of the inclined facade.
begin('Architecture Sample room',-26.48,2.094,-12.346)
shell(2.606,2.269,4.611)
for x in [.61,1.929]:
    for z in [-1.162,.98]:suspended(x,2.108,z,1.042)
cabinet(2.249,.00,0,.573,.911,4.286,8)
for z in [-1.64,-.58,.48,1.54]:
    box(slate,2.373,1.581,z,.385,.577,1.024)
    box(white,2.153,1.581,z,.046,.559,.984)
    box(alloy,2.115,1.483,z,.036,.142,.03)
    box(lamp,2.25,1.278,z,.18,.016,.854)
for j in range(8):
    bottle(2.114,.94,-1.85+j*.124,.038,.195+.046*(j%3),j)
archivelight(2.02,.941,.483)
cabinet(.612,0,-1.002,.587,.874,2.157,4)
sensor(.614,.901,-.867)
sensor(.612,.901,-1.752)
tasklight(.623,.902,-1.441)
for i in range(4):
    bottle(.491,.901,-.445+i*.092,.033,.174+.018*(i%3),i)
cabinet(.638,0,1.144,.596,.873,1.765,3)
archivelight(.782,.905,1.568)
# Sample rack with a staggered row of amber and green bottles.
for h in [.931,1.251,1.526]:
    box(slate,.712,h,.697,.277,.026,.663)
for z in [.388,1.013]:
    upright(alloy,.662,.886,z,.017,.683)
for j in range(5):
    for k in range(2):
        bottle(.652,.948+.318*k,.464+j*.114,.039,.186+rng.uniform(-.032,.036),2*j+k)
# Stool in the aisle, visible below the intermittent roller shade.
upright(slate,1.379,.061,.134,.039,.469)
upright(0x415d67,1.379,.526,.134,.196,.074,16)
for j in range(5):
    a=j*2*pi/5
    rod(slate,(1.379,.152,.134),(1.379+.23*cos(a),.041,.134+.23*sin(a)),.024)
finish()

# High strip above the service court. Only the upper shelves, short ducts
# and underside of the suspended fittings show from eye height.
begin('Architecture Clerestory',-33.375,3.612,-2.9)
shell(1.893,1.122,5.56)
for z in [-1.74,.067,1.967]:
    suspended(.803,.963,z,1.12)
for y in [.496,.749]:
    rod(alloy,(1.317,y,-2.756),(1.317,y,2.756),.078)
    for z in [-2.245,-1.532,-.481,.178,1.46,2.096]:
        rod(slate,(1.317,y,z),(1.317,y,z+.057),.092)
        upright(slate,1.317,y,z,.017,1.112-y,6)
box(white,.56,.078,.529,.334,.055,2.628)
for i in range(17):
    bottle(.521,.109,-.59+i*.134,.044,.21+rng.uniform(-.021,.058),i)
finish()

# The CC0 tide pool photograph by Or Bialik already ships in the lab.
# Prepare only its small framed edition for the initial scene request.
photo=bpy.data.images.load(str(ROOT/'lab/tide/harbor/reference-pools.jpg'))
photo.scale(576,288)
scene.render.image_settings.file_format='JPEG'
scene.render.image_settings.quality=89
scene.view_settings.view_transform='Standard'
photo.save_render(str(ROOT/'lab/tide/harbor/architecture-print.jpg'),scene=scene)
bpy.data.images.remove(photo)

for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        region=area.spaces.active.region_3d
        region.view_location=Vector((-28.5,9.2,3.54))
        region.view_distance=12
        region.view_rotation=Vector((1,.214,-.12)).to_track_quat('-Z','Y')
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'architecture-rooms.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(ROOT/'lab/tide/harbor/architecture-rooms.glb'),
    export_format='GLB',use_selection=True,export_tangents=False,export_texcoords=False,
    export_animations=False,export_yup=True,export_attributes=True,export_vertex_color='ACTIVE')
