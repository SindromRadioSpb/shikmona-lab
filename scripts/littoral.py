"""Haifa foredune and intertidal specimens. Blender 5.3, no external assets.
Run blender --background --factory-startup --python scripts/littoral.py
The GLB contains editable prototypes. Placement (metres), weather, light
and camera-dependent density are handled by the Three.js shore layer.
"""
from pathlib import Path
from math import sin, cos, exp, pi
import random
import bmesh
import bpy
from mathutils import Vector, noise

root = Path(__file__).resolve().parents[1]
source = root / 'authoring' / 'littoral'
source.mkdir(exist_ok=True, parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
bpy.context.scene.unit_settings.system = 'METRIC'
dice = random.Random(162041)
rnd = dice.random
up = Vector((0, 0, 1))
def ray(a):
    return Vector((cos(a), sin(a), 0))

def material(name, roughness):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    pbr = mat.node_tree.nodes['Principled BSDF']
    pigment = mat.node_tree.nodes.new('ShaderNodeVertexColor')
    pigment.layer_name = 'Pigment'
    pigment.location = (-530, 370)
    mat.node_tree.links.new(pigment.outputs[0], pbr.inputs['Base Color'])
    pbr.inputs['Roughness'].default_value = roughness
    return mat

stone = material('Laminated calcareous sandstone', .86)
greens = material('Waxy leaves and stems', .61)

class Form:
    def __init__(self, name):
        self.name, self.p, self.colors, self.faces = name, [], [], []

    def point(self, position, color, light=1):
        self.p.append(tuple(position))
        self.colors.append(tuple(max(.001, min(1, c*light)) for c in color)+(1,))
        return len(self.p)-1

    def build(self, at, mat):
        me = bpy.data.meshes.new(self.name)
        me.from_pydata(self.p, [], self.faces)
        me.update()
        pigment = me.color_attributes.new(name='Pigment', type='BYTE_COLOR', domain='POINT')
        for item, value in zip(pigment.data, self.colors):
            item.color = value
        for poly in me.polygons:
            poly.use_smooth = True
        obj = bpy.data.objects.new(self.name, me)
        bpy.context.collection.objects.link(obj)
        obj.location = at
        me.materials.append(mat)
        return obj

    def stem(self, p, q, r, radius, color):
        axis = (q-p).normalized()
        side = axis.orthogonal().normalized()
        edge = axis.cross(side).normalized()
        k = len(self.p)
        for j, (pt, size) in enumerate([(p, r), (q, radius)]):
            for i in range(3):
                a = i*2*pi/3
                self.point(pt + (side*cos(a) + edge*sin(a))*size, color, (.48, 1)[j])
        for j in range(3):
            a, b = k+j, k+(j+1)%3
            self.faces.append((a, b, b+3, a+3))

    def frond(self, p, a, length, height, sag, width, color, steps=4):
        side = ray(a+pi/2)
        lean = rnd()-.5
        for j in range(steps+1):
            t = j/steps
            mid = p + ray(a+lean*t)*length*t + up*(height*t + sag*4*t*(1-t))
            w = width*(.13+sin(pi*t)**.7)
            normal = side + up*(t-.42)*lean*2
            k = self.point(mid - normal*w, color, .36+.46*t)
            self.point(mid - up*w*.43, color, .43+.76*t)
            self.point(mid + normal*w, color, .32+.70*t)
            if j:
                self.faces.extend([(k-3, k, k+1, k-2), (k-2, k+1, k+2, k-1)])

# Spherical topology warped into asymmetric convex beds with stepped
# erosion, a softer undercut band and individually gouged depressions.
def kurkar(name, i, resolution):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=resolution, radius=1.)
    bm.verts.index_update()
    shape = Form(name)
    phase = Vector((i*3.47, -7.94*i, 3.6))
    pockets = [(ray(2*pi*rnd())*(.18+.86*rnd()), .07+.18*rnd()) for _ in range(17)]
    for v in bm.verts:
        p = v.co.copy()
        x, y, z = p
        v1 = noise.noise(phase + p*1.87)
        v2 = noise.noise(phase + Vector((x*4, y*4, z*8)))
        v3 = noise.noise(phase + p*13.2)
        exponent = 2.7+i*.86
        p /= sum(abs(u)**exponent for u in p)**(1/exponent)
        p *= min(1, .80/max(.01, p.x-.24*p.y+.12*p.z), .85/max(.01, -p.y-.47*p.x))
        ground = p.z + .28*x - .14*y
        layer = sin(ground*11+.34*v2+i)
        seam = exp(-((layer+.87)**2)*36)
        p *= 1 + .21*v1 + .104*v2 + .053*v3 - .069*seam
        p.z = min(p.z, .83 - .18*x + .16*y + .18*v1 + .10*v2 + .087*v3)
        cavity = max(exp(-((p.xy-q.xy).length/r)**2) for q, r in pockets) * min(1, max(0, 2*z))
        p.z -= cavity*.19
        p.x += .16*p.y + .14*p.z
        light = (.88 + .17*v1 + .21*v2 + .09*v3) * (1-.53*cavity) * (1-.36*seam)
        shape.point(p, (1, .93+.06*layer, .84+.11*layer), light)
    shape.faces = [tuple(v.index for v in f.verts) for f in bm.faces]
    bm.free()
    shape.build((3*i-3, 1.4, 0), stone)

def fennel():
    shape = Form('Umbels')
    wood = (.24, .20, .064)
    for j in range(4):
        a = j*2.4+rnd()
        p = .057*ray(a)-.08*up
        h = .49+.48*rnd()
        q = ray(a)*.15 + up*h*.56
        shape.stem(p, q, .006, .004, wood)
        for b in (-1,1):
            heading = a+b*.62
            tip = q+ray(heading)*(.08+.17*rnd())+up*h*(.26+.25*rnd())
            shape.stem(q, tip, .004, .002, wood)
            for k in range(4):
                t = k*.21
                shape.frond(q.lerp(tip,t), heading+(1 if k%2 else -1)*.67,
                            .12, .052, .022, .008, (.16, .21, .043), 2)
            # A shallow bowl of unequal rays, each holding a small open crown.
            for k in range(11):
                d = k*2.4
                u = .013+.071*(k/10)**.56
                centre = tip+ray(d)*u+up*(.046+.018*rnd()-.18*u)
                shape.stem(tip, centre, .0016, .0009, wood)
                flower = (.69, .58, .31) if j else (.43, .32, .14)
                point = shape.point(centre, flower, .48)
                for l in range(5):
                    shape.point(centre+ray(l*2*pi/5)*(.009+.011*rnd())+up*(.014*rnd()), flower, .67+.68*rnd())
                    shape.faces.append((point,point+l+1,point+(l+1)%5+1))
    shape.build((-.5, -1, 0), greens)

def lily():
    shape = Form('StrapLeaves')
    for j in range(24):
        a = j*2.4
        young = rnd()
        p = ray(a)*.044-.047*up
        clr = (.087,.187,.108) if j%6 else (.26,.22,.066)
        shape.frond(p, a, .35-.24*young, .103+.28*young, .113+.12*rnd(), .010+.009*rnd(), clr, 6)
    for j in range(2):
        a = j*2.4
        base = ray(a)*.034-.043*up
        tip = ray(a)*.104+up*(.32+j*.16)
        shape.stem(base, tip, .007, .004, (.11,.22,.083))
        for k in range(3):
            angle = a+k*2*pi/3
            blossom = tip+ray(angle)*.062+up*(.074+.052*rnd())
            shape.stem(tip, blossom, .003, .008, (.55,.57,.32))
            for l in range(6):
                u = l*pi/3+angle
                shape.frond(blossom,u,.058,.018+.024*rnd(),.026,.006,(.98,.95,.85),3)
                tail = blossom+ray(u)*.009+up*.051
                shape.stem(blossom, tail,.008,.009,(.98,.94,.74))
                shape.stem(tail, tail+ray(u)*.007+up*.008,.002,.001,(.87,.55,.13))
    shape.build((.66, -1, 0), greens)

def perennial():
    shape = Form('SandSpurge')
    for j in range(12):
        a = j*2.4
        root = ray(a)*.023-.05*up
        high = ray(a)*(.094+.16*rnd())+up*(.096+.16*rnd())
        shape.stem(root, high, .0045, .003, (.21,.12,.039))
        for k in range(9):
            u = (k+1)/9
            shape.frond(root.lerp(high,u),a+k*2.4,.052,.042+rnd()*.032,.009,.013,
                        (.11+.12*u,.20+.098*u,.077+.045*rnd()),2)
    shape.build((1.63, -1, 0), greens)

for i, name in enumerate(('Bedrock', 'Notch', 'Flake')):
    kurkar(name, i, 4 if i<2 else 3)
fennel()
lily()
perennial()
# Preserve the original photographic registration data while replacing
# the heightfield's clipped top and extruded flank with closed volumes.
def shoulders():
    import ast
    bed = Form('Channel')
    script = root / 'concepts/environment/pilot/shore_selection.py'
    traces = [ast.literal_eval(ast.Tuple(elts=n.value.args,ctx=ast.Load()))
              for n in ast.parse(script.read_text(encoding='utf-8')).body
              if isinstance(n, ast.Expr) and isinstance(n.value, ast.Call)
              and getattr(n.value.func, 'id', '') == 'shoulder']
    assert len(traces)==3

    def trace(points,u):
        for (x,y),(a,b) in zip(points,points[1:]):
            if x <= u <= a:
                return y+(b-y)*(u-x)/(a-x)
        return points[-1][1]

    def slope(pixel):
        v = (270.-pixel)/450.
        return (v-80/450)/(1+v*80/450)

    eye = Vector((41.,69.,0))
    approach = Vector((-41.,-69.,0)).normalized()
    across = Vector((approach.y,-approach.x,0))
    for piece,(top,foot,d,b,seed) in enumerate(traces):
        origin = len(bed.p)
        cols, rows = (66,32) if piece!=1 else (47,28)
        for j in range(cols+1):
            fraction = j/cols
            fade = max(.0, min(1., 9*min(fraction,1-fraction)))
            u = top[0][0]+fraction*(top[-1][0]-top[0][0])
            front = -1.1/slope(trace(foot,u))
            high = max(.025,1.1+(front+d)*slope(trace(top,u)))
            high = high*(.73+.27*fade)
            # Underside is below low water. Upper faces flare seaward
            # above an eroded basal notch. Back thickness is inferred.
            for i in range(rows):
                a = i*2*pi/rows
                z = sin(a)*(high if i<rows/2 else .54)
                base = d-cos(a)*(d if cos(a)>=0 else b)
                depth = front+.24+(base-.24)*(.66+.34*fade)
                horiz = (u-236.)/450*(depth*.984562+(1.1-z)*.175033)
                p = across*horiz+approach*depth+up*z
                n = noise.noise(p*3.4)
                crust = noise.noise(p*11.4)
                pore = noise.noise(p*21.3)
                folded = z-.11*horiz+.095*depth+.066*n
                cut = exp(-((folded-.36)/.055)**2)
                fissure = exp(-((horiz*.64+depth*.49+.06*sin(depth*4.3)+seed+.031*n)/.045)**2)
                gnaw = exp(-((z-.148)/.069)**2)*(.64+.36*n)
                wear = .087*n+.032*crust+.017*pore-.047*cut-.094*fissure-.057*gnaw
                direction = -approach*cos(a)+up*sin(a)
                p += direction*wear + across*(.046*n + .02*crust)
                if not fade:
                    p += across*(.038 if j else -.038)
                k = bed.point(eye+p,(.91,.79,.56),.86+.17*n-.31*cut-.33*fissure)
                if j:
                    m = k+1 if i+1<rows else k+1-rows
                    bed.faces.append((k-rows,k,m,m-rows))
        for side in (0,cols):
            k = origin+side*rows
            mid = sum((Vector(pt) for pt in bed.p[k:k+rows]), Vector())/rows
            tip = bed.point(mid+across*(.079 if side else -.079),(.58,.44,.21))
            for i in range(rows):
                a,b = k+i,k+(i+1)%rows
                bed.faces.append((a,b,tip) if side==0 else (b,a,tip))
    bed.build((0,0,0),stone)

shoulders()

bpy.ops.wm.save_as_mainfile(filepath=str(source/'littoral.blend'), compress=True)
bpy.ops.export_scene.gltf(filepath=str(root/'lab/tide/harbor/littoral.glb'), export_format='GLB',
    export_materials='NONE', export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True,
    export_animations=False, export_texcoords=False, export_yup=True)
