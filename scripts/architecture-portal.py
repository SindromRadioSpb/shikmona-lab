"""Shikmona. Entrance and accessible exterior metalwork, artistic reconstruction.
Blender --background --factory-startup --python scripts/architecture-portal.py
Web coordinates in metres (x along the approach, y up, z to the right).
No images, service connections or non-standard Blender plugins required.
"""
from pathlib import Path
from math import pi, sin, cos
from collections import defaultdict
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'authoring' / 'architecture'
OUT.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.length_unit = 'METERS'
bpy.context.preferences.filepaths.save_version = 0

def alloy(name, linear, metallic, roughness):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*linear, 1)
    m.use_nodes = True
    p = m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value = m.diffuse_color
    p.inputs['Metallic'].default_value = metallic
    p.inputs['Roughness'].default_value = roughness
    return m

steel = alloy('Architecture Satin 316', (.46, .46, .425), .79, .31)
bronze = alloy('Architecture Oxidised bronze', (.146, .125, .093), .65, .47)
seal = alloy('Architecture Neoprene', (.025, .031, .033), .05, .71)
batch = defaultdict(lambda: [[], [], []])
def pos(p):
    x, y, z = p
    return Vector((x, -z, y))

def tube(material, line, r, n=10):
    """Parallel-transported tube sweep with closed flat ends."""
    vv, ff, smooth = batch[material]
    points = list(map(pos, line))
    start = len(vv)
    previous = None
    for j, p in enumerate(points):
        tangent = (points[min(j+1,len(points)-1)]-points[max(j-1,0)]).normalized()
        if previous is None:
            u = tangent.orthogonal().normalized()
        else:
            u = previous.rotation_difference(tangent) @ u
        v = tangent.cross(u).normalized()
        for i in range(n):
            a = 2*pi*i/n
            vv.append(p+(cos(a)*u+sin(a)*v)*r)
        if j:
            for i in range(n):
                a = start+(j-1)*n+i
                b = start+(j-1)*n+(i+1)%n
                smooth.append(len(ff))
                ff.append([a,b,b+n,a+n])
        previous = tangent
    ff.append(list(range(start,start+n))[::-1])
    ff.append(list(range(len(vv)-n,len(vv))))

def box(material, p, dims):
    vv, ff, _ = batch[material]
    first = len(vv)
    x, z, y = [s/2 for s in dims]
    for k in (-z,z):
        for i,j in [(-x,-y),(x,-y),(x,y),(-x,y)]:
            vv.append(pos(p)+Vector((i,j,k)))
    for f in [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:
        ff.append([first+i for i in f])

def rod(m,a,b,r,n=10):
    tube(m,[a,b],r,n)

def collar(material, y, z, section, sides=24):
    """Turn a sequence of (depth from the door, radius) along -X.
    Chamfers share the ring positions. Keep the flat ends separate."""
    vv, ff, smooth = batch[material]
    start = len(vv)
    for j, (depth, radius) in enumerate(section):
        for k in range(sides):
            a = 2*pi*k/sides
            vv.append(pos((-28.15-depth,y+radius*cos(a),z-radius*sin(a))))
        if j:
            for k in range(sides):
                a = start + (j-1)*sides+k
                b = start + (j-1)*sides+(k+1)%sides
                smooth.append(len(ff))
                ff.append([a,b,b+sides,a+sides])
    ff.append(list(range(start,start+sides))[::-1])
    ff.append(list(range(len(vv)-sides,len(vv))))

def pull(z):
    low, high = 3.661, 4.018
    bend = .047
    x0 = -28.358+bend
    line = [(-28.20,low,z)]
    for i in range(10):
        a = pi*i/18
        line.append((x0-bend*sin(a),low+bend*(1-cos(a)),z))
    for i in range(10):
        a = pi*i/18
        line.append((x0-bend*cos(a),high-bend*(1-sin(a)),z))
    line.append((-28.20,high,z))
    tube(steel,line,.017,22)
    for y in [low,high]:
        collar(seal,y,z,[(.042,.041),(.050,.043),(.055,.041)])
        collar(steel,y,z,[(.054,.039),(.068,.039),(.071,.036),(.072,.022),(.077,.020)])
        collar(bronze,y,z,[(.077,.019),(.079,.019)])
        for sign in [-1,1]:
            z0=z+sign*.029
            collar(bronze,y,z0,[(.070,.0038),(.073,.0032)],10)
            box(seal,(-28.2232,y,z0),(.0008,.0039,.0008))

def rail_y(x):
    return 2.741 + .93*max(0,min(1,(x+41.5)/2.16))

# Radius 98 mm returned grips, low guard and midrail beside the planting.
for side in [-1,1]:
    z = -8.46+side*1.34
    end = -38.71 if side == -1 else -29.57
    start = -41.93
    r = .098
    pts = [(start,rail_y(start)-.31,z)]
    for i in range(9):
        a = pi*i/16
        pts.append((start+r-r*cos(a),rail_y(start)-r+r*sin(a),z))
    for x in [-41.56,-41.5,-41.44,-39.40,-39.34,-39.28]:
        pts.append((x,rail_y(x)+(.006 if x==-41.5 else -.006 if x==-39.34 else 0),z))
    for i in range(9):
        a = pi*i/16
        pts.append((end-r+r*sin(a),rail_y(end)-r+r*cos(a),z))
    pts.append((end,rail_y(end)-.31,z))
    tube(steel,pts,.024,18)
    for x,base in [(-41.78,1.73),(-41.31,1.885),(-40.23,2.35),(-39.14,2.66),(-38.87,2.66)]:
        y = rail_y(x)
        rod(steel,(x,base,z),(x,y-.022,z),.021)
        rod(seal,(x,base-.006,z),(x,base+.012,z),.066,12)
        rod(steel,(x,base+.009,z),(x,base+.029,z),.059,12)
        rod(bronze,(x,y-.082,z),(x,y-.03,z),.026)
        for u in (-1,1):
            rod(steel,(x+u*.042,base+.029,z),(x+u*.042,base+.035,z),.007,6)
    if side<0:
        tube(bronze,[(x,rail_y(x)-.46,z) for x in [-41.78,-41.5,-39.34,-38.87]],.014)
    else:
        for x in [-38.28,-36.78,-35.28,-33.78,-32.28,-30.78,-29.57]:
            rod(steel,(x,3.516,z),(x,3.655,z),.012)
            rod(steel,(x,3.516,z),(x,3.516,z+.134),.013)
            rod(bronze,(x,3.516,z+.103),(x,3.516,z+.13),.051,14)
            for j in [-1,1]:
                rod(steel,(x+.032*j,3.516,z+.096),(x+.032*j,3.516,z+.109),.007,6)

# Galvanised portal stays and folded jambs. The wall and drip flashings
# are generated in TypeScript at the same opening datum.
for sign in [-1,1]:
    z = -8.46+sign*1.58
    box(bronze,(-28.276,3.978,z),(.094,2.645,.084))
    box(steel,(-28.32,4.84,z),(.078,.384,.117))
    rod(steel,(-28.326,4.697,z),(-29.34,5.257,z),.021)
    for x,y in [(-28.34,4.704),(-29.34,5.237)]:
        box(bronze,(x,y,z),(.097,.092,.083))
        rod(steel,(x,y,z-.054),(x,y,z+.054),.018,6)
    for j in range(8):
        x=-28.34-j*.146
        box(seal,(x,5.221,z),(.015,.016,.080))
    # Paired pull handles with through bolts, escutcheons and recessed lock.
    pull(-8.46+sign*.115)
    for y in [2.97,3.78,4.62]:
        h=-8.46+sign*.93
        box(bronze,(-28.248,y,h),(.070,.074,.043))
        rod(bronze,(-28.278,y-.068,h),(-28.278,y+.069,h),.019)
        for d in [-.035,.032]:
            rod(steel,(-28.278,y+d,h),(-28.278,y+d+.018,h),.021)
    # Door closer and pivoting arm.
    h=-8.46+sign*.70
    box(bronze,(-28.247,4.837,h),(.098,.075,.32))
    rod(steel,(-28.273,4.87,h),(-28.384,4.887,h-sign*.20),.008)
    rod(steel,(-28.384,4.887,h-sign*.20),(-28.199,4.91,h-sign*.30),.008)
    # Return of the roof fascia.
    box(steel,(-28.82,5.361,z+sign*.225),(1.477,.159,.038))
    box(seal,(-28.822,5.396,z+sign*.245),(1.48,.028,.016))

# Recessed barrel and two-piece escutcheon over the meeting stile.
collar(seal,3.70,-8.46,[(.109,.031),(.116,.031)])
collar(steel,3.70,-8.46,[(.116,.030),(.123,.030),(.127,.027),(.128,.023)])
collar(seal,3.70,-8.46,[(.127,.022),(.1289,.022)])
collar(bronze,3.70,-8.46,[(.1286,.0205),(.130,.020),(.132,.019)])
collar(seal,3.70,-8.46,[(.131,.012),(.1327,.012)])
collar(steel,3.70,-8.46,[(.132,.0112),(.1334,.0109)])
for y,z in [(3.705,-8.46),(3.701,-8.4614),(3.697,-8.4603),(3.693,-8.4612)]:
    box(seal,(-28.2835,y,z),(.0014,.0049,.0036))

for m,(vv,ff,smooth) in batch.items():
    mesh = bpy.data.meshes.new(m.name)
    mesh.from_pydata(vv,[],ff)
    mesh.materials.append(m)
    for i in smooth:
        mesh.polygons[i].use_smooth = True
    mesh.update()
    obj = bpy.data.objects.new(m.name,mesh)
    scene.collection.objects.link(obj)
    obj.select_set(True)

# Centre the default viewport on the stairs when reopening the source.
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        region=area.spaces.active.region_3d
        region.view_location = pos((-35.1,3.5,-8.46))
        region.view_distance = 11
        region.view_rotation = Vector((1,-1,-.45)).to_track_quat('-Z','Y')
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'architecture-portal.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(ROOT/'lab/tide/harbor/architecture-portal.glb'),
    export_format='GLB',use_selection=True,export_tangents=False,export_texcoords=False,
    export_animations=False,export_yup=True)
