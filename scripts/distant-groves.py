"""Editable skyline trees and roadside details for the distant Carmel.
Blender 5.3.1, standalone. Unit heights for vegetation, metres otherwise.
Loosely based on the silhouettes in 047, 065, 085 and Or Bialik 2025.
"""
from math import pi,cos,sin
from random import Random
from pathlib import Path
import bpy,bmesh
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
bpy.context.scene.unit_settings.system='METRIC'
root=Path(__file__).resolve().parents[1]
folder=root/'authoring/distant'
folder.mkdir(parents=True,exist_ok=True)
u=Vector((0,0,1))
rnd=Random(85041).random
def radial(a):
    return Vector((cos(a),sin(a),0))

mat=bpy.data.materials.new('Distant canopy and street finishes')
mat.use_nodes=True
pbr=mat.node_tree.nodes['Principled BSDF']
color=mat.node_tree.nodes.new('ShaderNodeVertexColor')
color.layer_name='Pigment'
color.location=(-410,280)
mat.node_tree.links.new(color.outputs[0],pbr.inputs['Base Color'])
pbr.inputs['Roughness'].default_value=.81

ico=bmesh.new()
bmesh.ops.create_icosphere(ico,subdivisions=1,radius=1)
ico.verts.index_update()
class Cluster:
    def __init__(self,name):
        self.name,self.pos,self.tint,self.face=name,[],[],[]
    def v(self,p,color,value):
        self.pos.append(tuple(p))
        self.tint.append(tuple(max(.001,min(1,c*value)) for c in color)+(1,))
        return len(self.pos)-1
    def limb(self,a,b,r,w,color=(.106,.081,.055),n=3):
        axis=(b-a).normalized()
        side=axis.orthogonal().normalized()
        tangent=axis.cross(side).normalized()
        start=len(self.pos)
        for i in range(n):
            ray=side*cos(2*pi*i/n)+tangent*sin(2*pi*i/n)
            self.v(a+ray*r,color,.52+.11*i)
            self.v(b+ray*w,color,.67+.11*i)
        for i in range(n):
            j=start+2*i
            k=start+2*((i+1)%n)
            self.face.append((j,k,k+1,j+1))
    def lobe(self,p,r,h,tone,brightness,tufts):
        start=len(self.pos)
        for v in ico.verts:
            x,y,z=v.co
            gain=.73+.49*rnd()
            pt=Vector((x*r,y*r,z*h))*gain
            pt.x+=.31*pt.z
            self.v(p+pt,tone,brightness*(.71+.45*z)*(.79+.36*rnd()))
        for face in ico.faces:
            self.face.append(tuple(start+v.index for v in face.verts))
        # A few uneven, drooping sprays on the canopy silhouette.
        for j in range(tufts):
            a=j*2.399963+.63*rnd()
            d=radial(a)
            side=radial(a+pi/2)
            tip=p+d*(r*(.89+.32*rnd()))+u*h*(rnd()-.54)
            k=self.v(p+d*(r*.49)+side*(r*.36),tone,.45*brightness)
            self.v(tip+u*(.43*h),tone,1.27*brightness)
            self.v(tip-side*(.19*r)-u*(.31*h),tone,.69*brightness)
            self.v(p+d*(r*.49)-side*(r*.36),tone,.57*brightness)
            self.face.append((k,k+1,k+2,k+3))
    def save(self,layout):
        mesh=bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.pos,[],self.face)
        mesh.update()
        pigment=mesh.color_attributes.new(name='Pigment',type='BYTE_COLOR',domain='POINT')
        for pixel,c in zip(pigment.data,self.tint):
            pixel.color=c
        for f in mesh.polygons:f.use_smooth=True
        obj=bpy.data.objects.new(self.name,mesh)
        bpy.context.collection.objects.link(obj)
        obj.location=layout
        mesh.materials.append(mat)

def broad(pine):
    group=Cluster('Pine' if pine else 'Carob')
    trunk=Vector((-.032,.012,.41 if pine else .27))
    group.limb(-.067*u,trunk,.034,.023,n=5)
    count=9 if pine else 11
    for j in range(count):
        t=j/count
        azimuth=j*2.39996+.26*rnd()
        d=radial(azimuth)
        z=(.89-.20*t if pine else .84-.41*t)+rnd()*.07
        radius=(.38 if pine else .34)*t**.58
        p=d*radius+u*z
        base=trunk+u*(.04*rnd())+d*.012
        mid=trunk.lerp(p,.55)-u*.065
        if j%2==0:
            group.limb(base,mid,.014,.009)
            group.limb(mid,p,.009,.0035)
        colour=(.063,.103,.036) if pine else (.090,.128,.054)
        group.lobe(p,.168+.063*rnd(),.136 if pine else .22,colour,(1.32-.6*t)*(.79+.36*rnd()),4)
    group.save((-.8 if pine else .8,0,0))

def narrow():
    group=Cluster('Cypress')
    group.limb(-u*.041,u*.64,.022,.009)
    for j in range(6):
        t=j/5
        p=u*(.29+t*.62)+radial(2.4*j)*(.027+.013*rnd())
        group.lobe(p,.135-.094*t,.215-.083*t,(.059,.087,.035),.74+.45*t,4)
    group.save((1.8,0,0))

def palm():
    group=Cluster('RoadPalm')
    head=Vector((-.046,-.01,.79))
    group.limb(-u*.052,head,.018,.014,(.23,.18,.114),6)
    group.lobe(head-u*.014,.044,.056,(.127,.084,.032),1.1,3)
    for j in range(28):
        a=j*2.39996+.39*rnd()
        age=j/28
        d=radial(a)
        side=radial(a+pi/2)
        # Each small fan still has a midrib, pleats and a weathered tip.
        def palm_point(t):
            arc=.214-.41*age
            reach=(.083+.105*sin(age*2.68))*t
            return head+d*reach+u*(arc*t+.253*t*(1-t))-.033*t*t*radial(.11)
        c=(.132,.157,.056) if age<.8 else (.172,.109,.042)
        middle=palm_point(.54)
        k=group.v(head,c,.31)
        group.v(middle+side*.016,c,.64)
        group.v(middle-side*.016,c,.82)
        group.face.append((k,k+1,k+2))
        hub=group.v(middle,c,.53)
        for j in range(8):
            angle=(j-3.5)*.29
            p=palm_point(.74)+side*.053*sin(angle)
            tip=palm_point(.83+.25*rnd())+side*.099*sin(angle)-u*(.011+.047*rnd())
            k=group.v(p-side*.008,c,.74)
            group.v(p+side*.008,c,1.24)
            group.v(tip,c,.58+.44*rnd())
            group.face.extend(((hub,k,k+1),(k,k+1,k+2)))
    group.save((2.4,0,0))

def car():
    group=Cluster('Estate')
    # Cowl, glazing, hood and body are separate bands. Local +X is forward.
    colour=(.77,.78,.74)
    glass=(.064,.091,.121)
    for j,(z,a,b,w,c,value) in enumerate([
        (.09,-2.13,2.17,.87,(.032,.032,.028),1.),
        (.26,-2.19,2.23,.915,colour,.57),(.81,-2.13,2.19,.886,colour,.83),
        (.869,-2.07,1.34,.853,glass,.86),(1.48,-1.68,.68,.762,glass,1.21),
        (1.526,-1.68,.68,.743,colour,.97)]):
        for x,y in ((a,-w),(b,-w),(b,w),(a,w)):
            group.v(Vector((x,y,z)),c,value)
        if j:
            for i in range(4):
                k=4*j+i
                h=4*j+(i+1)%4
                group.face.append((k-4,h-4,h,k))
    group.face.append((20,21,22,23))
    for side in (-1,1):
        for t in (-1.69,-.34,.63):
            group.limb(Vector((t,.86*side,.81)),Vector((t,.78*side,1.45)),.061,.042,colour)
        group.limb(Vector((-2.14,.59*side,.66)),Vector((-2.14,.81*side,.66)),.08,.07,(.58,.046,.018))
    for t in (-1.41,1.48):
        group.limb(Vector((t,-.93,.313)),Vector((t,.93,.313)),.31,.31,(.022,.022,.019),7)
    group.save((0,-2,0))

broad(True)
broad(False)
narrow()
palm()
car()
ico.free()
bpy.ops.wm.save_as_mainfile(filepath=str(folder/'distant-groves.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(root/'lab/tide/harbor/distant-groves.glb'),
    export_format='GLB',export_materials='NONE',export_vertex_color='ACTIVE',
    export_active_vertex_color_when_no_material=True,export_animations=False,export_texcoords=False)
