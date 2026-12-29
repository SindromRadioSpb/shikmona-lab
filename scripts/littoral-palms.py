"""Palm and hedgerow studies in metres. Local +X points out of the crown.
blender --background --factory-startup --python scripts/littoral-palms.py
"""
from math import cos, sin, pi, sqrt
from pathlib import Path
from random import Random
import bpy
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
bpy.context.scene.unit_settings.system = 'METRIC'
root = Path(__file__).resolve().parents[1]
source = root/'authoring/littoral'
source.mkdir(exist_ok=True, parents=True)
rnd = Random(106026).random
up = Vector((0,0,1))
X, Y = Vector((1,0,0)), Vector((0,1,0))
def radial(a):
    return X*cos(a)+Y*sin(a)

def finish(name, roughness):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tint = mat.node_tree.nodes.new('ShaderNodeVertexColor')
    tint.layer_name = 'Pigment'
    tint.location = (-400,300)
    bsdf = mat.node_tree.nodes['Principled BSDF']
    mat.node_tree.links.new(tint.outputs[0],bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = roughness
    return mat

green = finish('Waxy sunlit blades',.57)
wood = finish('Stripped leaf bases',.89)

class Form:
    def __init__(self,name):
        self.name,self.p,self.colors,self.f = name,[],[],[]
    def vertex(self,p,c,l=1):
        self.p.append(p[:])
        self.colors.append(tuple(max(0,min(1,x*l)) for x in c)+(1,))
        return len(self.p)-1
    def cane(self,p,q,r,w,c,l):
        axis=(q-p).normalized()
        s=axis.orthogonal().normalized()
        t=axis.cross(s)
        start=len(self.p)
        for a in range(4):
            arm=s*cos(a*pi/2)+t*sin(a*pi/2)
            self.vertex(p+r*arm,c,l*(.62+.17*a))
            self.vertex(q+w*arm,c,l*(.67+.16*a))
        for a in range(4):
            i=start+a*2
            j=start+((a+1)%4)*2
            self.f.append((i,j,j+1,i+1))
    def save(self,x,y,mat):
        me=bpy.data.meshes.new(self.name)
        me.from_pydata(self.p,[],self.f)
        me.update()
        pigment=me.color_attributes.new(name='Pigment',type='BYTE_COLOR',domain='POINT')
        for pixel,c in zip(pigment.data,self.colors):
            pixel.color=c
        for face in me.polygons:
            face.use_smooth=True
        obj=bpy.data.objects.new(self.name,me)
        bpy.context.collection.objects.link(obj)
        obj.location=(x,y,0)
        me.materials.append(mat)

def pinnate(aged):
    plant=Form('Drooping' if aged else 'Pinnate')
    rib=(.31,.30,.132)
    def spine(t):
        # Increasing curvature and twist in the older frond.
        curl=.73 if aged else .29
        return X*(3.44*t-curl*t**3)+Y*(.14*sin(3.51*t)+.26*t*t)+up*(1.07*t-(1.22+curl)*t**2.34)
    for j in range(15):
        t=j/15
        plant.cane(spine(t),spine(t+1/15),.047*(1.1-t),.047*(1.1-t-1/15),rib,.55+.47*t)
    # Tapered blades emerge in groups on two planes along the rachis.
    for side in (-1,1):
        for j in range(53):
            t=.12+.88*(j+rnd()*.53)/53
            if rnd() < (.14 if aged else .033):
                continue
            p=spine(t)
            h=(.19+.62*sin(t*pi)**.78)*(.72+.37*rnd())
            w=(.011+.014*sin(t*pi))*(.83+.31*rnd())
            arc=.14+.25*rnd()
            roll=.16*cos(j*2.3)+.37*rnd()
            tilt=.18+.39*rnd()+.25*sin(j*1.93)
            leaf=(.13,.22,.081) if j%7 else (.21,.27,.115)
            lum=(.61+.62*rnd())*(.61+.46*t)
            axis=Y*side+X*(.26+.65*t)
            for k in range(4):
                u=k/3
                mid=p+axis*(u*h)+up*(h*(tilt*u-(.31+.3*aged+.35*rnd() if k==3 else .34+.3*aged)*u*u))
                mid+=X*(arc*u*u*h)
                margin=(X+up*(roll+u*.49))*w*(.14+.89*sin(pi*u)**.54)
                n=plant.vertex(mid-margin,leaf,lum*(.62+.21*u))
                plant.vertex(mid+up*(.41*w),leaf,lum*(.81+.44*u))
                tip=(.52,.39,.18) if k==3 and rnd()<(.34 if aged else .11) else leaf
                plant.vertex(mid+margin,tip,lum*(.71+.41*u))
                if k:
                    plant.f.extend(((n-3,n,n+1,n-2),(n-2,n+1,n+2,n-1)))
    plant.save(-3,(-1.1 if aged else 1.1),green)

def palmate(weathered):
    plant=Form('Splayed' if weathered else 'Folded')
    joint=Vector((.97,.04,.20))
    stem=(.29,.292,.117)
    for j in range(6):
        def rib(t):
            return joint*t+up*(.21*t*(1-t))
        plant.cane(rib(j/6),rib((j+1)/6),.043-j*.004,.039-j*.004,stem,.66+.06*j)
    count=37 if not weathered else 31
    opening=1.04 if weathered else 1.26
    def point(angle,r,fold):
        # Radial concertina with unsupported, bent terminal segments.
        spread=1-.25*weathered
        return joint+X*(cos(angle)*r-.08*r**3)+Y*(spread*sin(angle)*r+.056*r*r)+up*(fold+.14*r+.25*r*sin(angle)**2-(.51+.25*weathered)*r**2.48)
    pigment=(.142,.226,.084)
    base=plant.vertex(joint,pigment,.35)
    previous=None
    for j in range(count):
        a,b=[(2*k/count-1)*opening for k in (j,j+1)]
        m=.5*(a+b)
        h=(.72+.31*cos(m))*(.85+.33*rnd())
        if rnd()<(.22 if weathered else .08):
            h*=.62
        shade=.64+.48*rnd()
        left=previous if previous is not None else plant.vertex(point(a,.37,0),pigment,.69)
        right=plant.vertex(point(b,.37,0),pigment,.61*shade)
        previous=right
        peak=plant.vertex(point(m,.39,.022),pigment,1.15*shade)
        plant.f.extend(((base,left,peak),(base,peak,right)))
        spread=.36+.31*rnd()
        for t in (.56,.84,1):
            d=.37+t*(h-.37)
            fold=.023*(1-t*.67)
            tip=(.39,.32,.126) if t==1 and rnd()<(.34 if weathered else .09) else pigment
            shear=.043*(rnd()-.5)*t*t
            ll=plant.vertex(point(m+(a-m)*(1-spread*t)+shear,d,0),tip,.57*shade)
            rr=plant.vertex(point(m+(b-m)*(1-spread*t)+shear,d,-.006),tip,.75*shade)
            pp=plant.vertex(point(m+shear,d+.017,fold),tip,1.21*shade)
            plant.f.extend(((left,ll,pp,peak),(peak,pp,rr,right)))
            left,right,peak=ll,rr,pp
    plant.save(1.4,-1.1 if weathered else 1.1,green)

def heel():
    # Each scar wraps the stem. The upper cut has irregular fibre groups
    # and a pale inner cross-section where an older leaf was pruned.
    form=Form('Heel')
    for row,(z,r,w,l) in enumerate([(-.132,-.019,.033,.21),(-.052,.014,.097,.46),(.024,.059,.083,.83),
                                     (.077,.097,.063,.82),(.091,.059,.057,1.25),(.056,-.012,.039,.38)]):
        for j in range(7):
            t=j/3-1
            v=Vector((r-.031*t*t+.009*cos(j*3.0),t*w,z-.014*t*t+.014*rnd()))
            k=form.vertex(v,(.75,.58,.39) if row!=4 else (.83,.71,.55),l*(.81+.25*rnd()))
            if row and j:
                form.f.append((k-8,k-7,k,k-1))
    for j in range(13):
        origin=Vector((.057+.022*rnd(),.11*(rnd()-.5),.046+.018*rnd()))
        axis=Vector((.046*rnd(),.024*(rnd()-.5),.049+.058*rnd()))
        k=form.vertex(origin,(.54,.39,.26),.61)
        form.vertex(origin+Y*.005,(.63,.53,.31))
        form.vertex(origin+axis,(.83,.74,.49),.87)
        form.f.append((k,k+1,k+2))
    form.save(.35,0,wood)

def spathe():
    form=Form('Spathe')
    for j in range(19):
        a=2.4*j
        pivot=Vector((.32+.09*rnd(),.08*sin(a),.03*rnd()))
        top=pivot+radial(a)*(.11+.16*rnd())-up*(.18+.27*rnd())
        end=top+radial(a)*.04-up*(.12+.16*rnd())
        axis=(.31,.217,.068)
        form.cane(Vector(),pivot,.009,.006,axis,.69)
        form.cane(pivot,top,.005,.002,axis,.94)
        form.cane(top,end,.003,.001,axis,1.08)
        for i in range(11):
            u=(i+rnd())/11
            p=pivot.lerp(top,u*1.4) if u<.71 else top.lerp(end,(u-.71)*3.45)
            hue=(.44,.232,.042) if rnd()<.71 else (.239,.132,.032)
            k=form.vertex(p-up*.017,hue,.41)
            for n in range(3):
                form.vertex(p+.015*radial(n*2*pi/3),hue,.81+.26*rnd())
                form.f.append((k,k+1+n,k+1+(n+1)%3))
            form.f.append((k+1,k+2,k+3))
    form.save(.61,.0,green)
pinnate(False)
pinnate(True)
palmate(False)
palmate(True)
heel()
spathe()
bpy.ops.wm.save_as_mainfile(filepath=str(source/'palm-studies.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(root/'lab/tide/harbor/littoral-palms.glb'),export_format='GLB',
    export_vertex_color='ACTIVE',export_materials='NONE',export_active_vertex_color_when_no_material=True,
    export_animations=False,export_texcoords=False,export_yup=True)
