"""Run from the Measuring True Position root. Dimensions in mm. No imported brand assets."""
from pathlib import Path
from math import pi, sin, cos
from os import environ
import bpy
from mathutils import Vector
D=Path(__file__).resolve().parent
O=Path(environ.get('BENCH_RENDER_DIR',Path.cwd()/'build'/'indicator-studio')).resolve()
O.mkdir(parents=True,exist_ok=True)
s=bpy
s.ops.wm.read_factory_settings(use_empty=True)
s.context.preferences.filepaths.save_version=0
sc=s.context.scene
sc.unit_settings.system='METRIC'
sc.unit_settings.scale_length=.001
sc.unit_settings.length_unit='MILLIMETERS'
def mat(n,c,m=0,r=.33):
    a=s.data.materials.new(n)
    a.diffuse_color=(*c,1); a.use_nodes=True
    b=a.node_tree.nodes.get('Principled BSDF')
    for k,v in [('Base Color',(*c,1)),('Metallic',m),('Roughness',r)]: b.inputs[k].default_value=v
    return a
ink=mat('Dial ink',(.003,.0035,.004),0,.75)
carbon=mat('Black enamel',(.012,.014,.016),.19,.335)
steel=mat('Ground tool steel',(.56,.57,.58),.965,.214)
satin=mat('Satin aluminium',(.54,.55,.56),.85,.32)
cast=mat('Iron grey',(.075,.092,.119),.14,.43)
paint=mat('Enamel',(.54,.595,.61),.06,.355)
socket=mat('Blued recess',(.027,.036,.046),.73,.37)
turned=mat('Turned nickel',(.455,.438,.411),.94,.258)
rod=mat('Hard chrome',(.60,.61,.61),.96,.175)
slate=mat('Slate blue',(.038,.111,.155),.42,.34)
white=mat('Ivory dial',(.985,.975,.935),0,.63)
rust=mat('Vermilion',(.96,.073,.006),.12,.37)
brass=mat('Brass',(.56,.32,.097),.87,.26)
polished=mat('Polished carbide',(.45,.47,.49),.99,.085)
shank=mat('Test surface',(.55,.56,.57),.98,.155)
glass=mat('Watch glass',(.98,.995,1),0,.027)
glass.node_tree.nodes.get('Principled BSDF').inputs['Transmission Weight'].default_value=1
glass.node_tree.nodes.get('Principled BSDF').inputs['IOR'].default_value=1.48
flags={}
def group(n,xyz=(0,0,0),parent=None):
    o=s.data.objects.new(n,None);sc.collection.objects.link(o);o.parent=parent;o.location=xyz
    o.empty_display_size=3;flags[n]=o
    return o
bed=group('Bench')
def obj(p,m,loc,rot=(0,0,0),b=0):
    a=s.context.object;a.parent=p;a.location=loc;a.rotation_euler=rot
    a.data.materials.append(m)
    if b:
        bev=a.modifiers.new('Edge break','BEVEL');bev.width=b;bev.segments=3
        bev.harden_normals=True
    return a
def box(p,m,loc,d,b=.5,rot=(0,0,0)):
    s.ops.mesh.primitive_cube_add(size=1)
    a=s.context.object;a.dimensions=d
    s.ops.object.transform_apply(location=False,rotation=False,scale=True)
    a=obj(p,m,loc,rot,b)
    if b:
        for f in a.data.polygons:f.use_smooth=True
    return a
T=pi/2
def turn(axis):
    return {'x':(0,T,0),'y':(T,0,0),'z':(0,0,0)}[axis]
def cyl(p,m,loc,r,h,axis='z',b=.15,n=None):
    if n is None:n=64 if r>=7 else 48 if r>=3 else 32 if r>=1 else 20
    s.ops.mesh.primitive_cylinder_add(vertices=n,radius=r,depth=h)
    a=obj(p,m,loc,turn(axis),b)
    for f in a.data.polygons:f.use_smooth=(m!=glass and bool(b)) or len(f.vertices)==4
    return a
def cone(p,m,loc,r1,r2,h,axis='z'):
    s.ops.mesh.primitive_cone_add(vertices=96,radius1=r1,radius2=r2,depth=h)
    a=obj(p,m,loc,turn(axis),.05)
    for f in a.data.polygons:f.use_smooth=len(f.vertices)<=4
    return a
def sphere(p,m,loc,r):
    s.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=32,radius=r)
    a=obj(p,m,loc)
    for f in a.data.polygons:f.use_smooth=True
def socket_head(p,loc,r,depth,axis='y',angle=.13):
    # Turned outer profile and a six-sided broached recess. Axis +Y points
    # away from the observer, so the recess opens towards -Y.
    n=30 if p.name=='IndicatorMount' else 18
    vs=[];fs=[]
    for j,(radius,h) in enumerate([(1,-depth),(1,-r*.122),(.98,-r*.067),(.922,-r*.012),
                                  (.887,0),(.593,0),(.556,-r*.018),(.551,-r*.048),
                                  (.51,-r*.09),(.51,-depth*.58)]):
        for i in range(n):
            a=2*pi*i/n
            rr=r*radius
            if j>=7:rr*=cos(pi/6)/cos(a%(pi/3)-pi/6)
            u,v=rr*cos(a+angle),rr*sin(a+angle)
            vs.append((u,-h,v) if axis=='y' else (u,v,h))
            if j:
                lo=(j-1)*n+i;hi=(j-1)*n+(i+1)%n
                fs.append((lo,hi,hi+n,lo+n))
    fs.append(tuple(range(len(vs)-n,len(vs))))
    mesh=s.data.meshes.new('Socket head');mesh.from_pydata(vs,[],fs)
    for m in (steel,socket,ink):mesh.materials.append(m)
    for f in mesh.polygons:
        j=f.index//n
        f.material_index=2 if j==9 else 1 if j==8 else 0
        f.use_smooth=j<7
    o=s.data.objects.new('Socket head',mesh);sc.collection.objects.link(o);o.parent=p;o.location=loc
def screw(p,x,y,z,r=4):
    cyl(p,socket,(x,y,z),r+.6,.4,'z',.12,32)
    socket_head(p,(x,y,z+.76),r,1.15,'z',x*.07)
def text(p,t,x,y,z,h,m=ink):
    curve=s.data.curves.new('Print','FONT');curve.body=t;curve.align_x='CENTER';curve.align_y='CENTER'
    curve.size=h;curve.resolution_u=5
    a=s.data.objects.new(t,curve);sc.collection.objects.link(a);a.parent=p
    a.location=(x,y,z);a.rotation_euler=(T,0,0);curve.materials.append(m)
    return a
def stripe(p,m,a,r,length,width,y):
    box(p,m,(sin(a)*r,y,cos(a)*r),(width,.025,length),0,(0,a,0))
def blade(parent,m,name,points,depth,y,bevel):
    # Closed sheet in the dial's XZ plane. Draw the front outline CCW.
    n=len(points)
    vs=[(x,y+offset,z) for offset in (-depth/2,depth/2) for x,z in points]
    faces=[tuple(range(n)),tuple(reversed(range(n,2*n)))]
    for i in range(n):
        j=(i+1)%n
        faces.append((i,i+n,j+n,j))
    mesh=s.data.meshes.new(name);mesh.from_pydata(vs,[],faces);mesh.materials.append(m)
    o=s.data.objects.new(name,mesh);sc.collection.objects.link(o);o.parent=parent
    edge=o.modifiers.new('Edge break','BEVEL');edge.width=bevel;edge.segments=2
def knurled_tip(parent):
    # Stagger the roots by half a pitch to make opposed diamond facets.
    teeth=29
    rows=13
    vs=[];fs=[]
    for j in range(rows+1):
        for i in range(teeth*2):
            a=pi*i/teeth
            r=2.219+.171*((i+j)%2)
            vs.append((r*cos(a),r*sin(a),-60.80+3.22*j/rows))
    n=teeth*2
    for j in range(rows):
        for i in range(n):
            l=j*n+i;r=j*n+(i+1)%n
            fs.extend([(l,r,l+n),(l+n,r,r+n)] if (i+j)%2==0 else [(l,r,r+n),(l,r+n,l+n)])
    mesh=s.data.meshes.new('Diamond grip');mesh.from_pydata(vs,[],fs);mesh.materials.append(steel)
    o=s.data.objects.new('Diamond grip',mesh);sc.collection.objects.link(o);o.parent=parent
# Reusable lathe. A ring is (axial distance, radius). The inside of the
# centre bore uses the same contact cone as the corresponding tailstock.
def lathe(parent,material,name,origin,axis,rings,n=192,teeth=0,tooth_depth=0,twist=0):
    vs=[]
    for x,r in rings:
        for i in range(n):
            a=2*pi*i/n
            m=r+tooth_depth*(.5+.5*cos(teeth*a)) if teeth else r
            b=a+twist*x
            vs.append((x,m*cos(b),m*sin(b)) if axis=='x' else
                      (m*cos(b),x,m*sin(b)) if axis=='y' else
                      (m*cos(b),m*sin(b),x))
    fs=[]
    for j in range(len(rings)-1):
        for i in range(n):
            a=j*n+i;b=j*n+(i+1)%n
            face=(a,b,b+n,a+n)
            fs.append(face[::-1] if axis=='y' else face)
    data=s.data.meshes.new(name)
    data.from_pydata(vs,[],fs);data.materials.append(material)
    for poly in data.polygons: poly.use_smooth=not teeth
    o=s.data.objects.new(name,data);sc.collection.objects.link(o);o.parent=parent;o.location=origin
    return o
def ring(parent,material,loc,r,wire):
    s.ops.mesh.primitive_torus_add(major_segments=150 if r>6 else 56,minor_segments=6,major_radius=r,minor_radius=wire)
    a=obj(parent,material,loc,(T,0,0))
    for f in a.data.polygons:f.use_smooth=True
def smooth_bore(holder):
    x=0
    cut=cyl(holder,steel,(x,20,0),3.25,11,'x',0)
    for block in holder.children:
        if block==cut:continue
        m=block.modifiers.new('Lug hole','BOOLEAN')
        m.operation='DIFFERENCE';m.object=cut
    return cut
# Reference envelope and T slots. The rest of the carriage is illustrative.
blade(bed,cast,'Cast base',[(-350,-89.5),(-307,-89.5),(-301,-73),(301,-73),(307,-89.5),(350,-89.5),(340,-7),(-340,-7)],180,0,3.3)
box(bed,slate,(0,0,-8.5),(688,178,4),.8)
for y,w in [(-70,40),(0,76),(70,40)]:
    box(bed,satin,(0,y,-4),(700,w,8),.7)
for y in [-44,44]:box(bed,carbon,(0,y,-8),(698,12,2),.3)
for sign in [-1,1]:
    p=group('Support'+str(sign),(sign*175,-44,0),bed)
    box(p,socket,(0,0,1.8),(124,84,3.6),.6)
    box(p,cast,(0,0,10.4),(126,86,14.5),2.3)
    box(p,satin,(0,0,19.6),(120,82,4.5),.7)
    box(p,paint,(0,0,42.3),(114,79,41.3),3.2)
    # Draft and a wide foot for the cast pedestal, a seating joint below the head.
    blade(p,paint,'Pedestal',[(-54,59),(54,59),(54,69),(46,83),
                              (46,123),(-46,123),(-46,83),(-54,69)],69,0,3.2)
    box(p,socket,(0,0,119.2),(106,74,1.6),.36)
    box(p,paint,(0,0,150),(112,80,57),4.4)
    for x in [-47,47]:
        for y in [-36,36]:screw(p,x,y,63,2.2)
    for x in [-32,32]:
        cyl(p,carbon,(x,-40,138),5.25,.84,'y',.23,32)
        socket_head(p,(x,-42.2,138),4.23,2.1,'y',x*.28)
    cyl(p,carbon,(-sign*56,0,150),15.4,1.6,'x',.32)
    cyl(p,steel,(-sign*57,0,150),14,6,'x')
    cyl(p,socket,(-sign*59.83,0,150),12.25,.72,'x',.11)
    cyl(p,steel,(-sign*60.55,0,150),11.36,1.17,'x',.17)
    cone(p,steel,(-sign*69.5,0,150),10.96965 if sign<0 else 0,10.96965 if sign>0 else 0,19,'x')
    cyl(p,carbon,(sign*64,0,150),14,18,'x',1)
    lathe(p,carbon,'Cap grip',(sign*64,0,150),'x',[(-6,13.8),(-5.6,14.3),(5.6,14.3),(6,13.8)],144,72,.38)
    cyl(p,satin,(sign*73,0,150),10,.6,'x',.15)
    cyl(p,ink,(sign*73.34,0,150),4,.14,'x',.05,6)
    box(p,satin,(0,0,121),(106,75,3),.7)
    cyl(p,socket,(0,-41,48),11.1,4.5,'y',.51)
    cyl(p,steel,(0,-45.5,48),9.7,5.2,'y',.54)
    cyl(p,carbon,(0,-52.3,48),9.2,10,'y',.89)
    socket_head(p,(0,-59,48),5.5,2.25)
    cyl(p,carbon,(sign*29,-52,59.3),4.6,61,'x',.7).rotation_euler.y=T-sign*.37
    cyl(p,carbon,(sign*53,-52,68.55),6.3,24,'x',1).rotation_euler.y=T-sign*.37
    cyl(p,socket,(sign*64,-52,72.85),4.5,1.1,'x',.31).rotation_euler.y=T-sign*.37
    if sign==1:
        cyl(p,steel,(0,-42,106),9,17,'y')
        cyl(p,carbon,(0,-52.5,106),9.6,7.4,'y',.65)
        cyl(p,rod,(42,-52.3,123),3.4,84,'x',.55).rotation_euler.y=T-.385
        cyl(p,steel,(71,-52.3,134.75),4.3,9,'x',.34).rotation_euler.y=T-.385
        socket_head(p,(0,-60.1,106),7,5)
        sphere(p,carbon,(84,-52.3,140),13)
for y in [-44,44]:
    for x in [-312,-273,273,312]:screw(bed,x,y,-6.3,3)
for x in [-242,242]:
    for y in [-69,66]:
        cyl(bed,cast,(x,y,-2),6,4.2,'z',.26)
        screw(bed,x,y,-.18,4.3)
box(bed,carbon,(0,-90,-41),(140,2,37),.85)
for x in [-62,62]:
    cyl(bed,steel,(x,-91.14,-41),2,.5,'y',.1)
    cyl(bed,carbon,(x,-91.41,-41),.86,.1,'y',0,6)
text(bed,'h 150   A 450 mm',0,-91.1,-40,13.5,white)
carrier=group('Carrier',(0,-44,0))
box(carrier,cast,(-55,88,10),(96,55,20),3)
for x in [-92,-18]:screw(carrier,x,88,20)
cyl(carrier,carbon,(-55,88,25),22,13,b=1)
lathe(carrier,carbon,'Post lock',(-55,88,25),'z',[(-3.9,21.6),(-3.1,22.2),(3.1,22.2),(3.9,21.6)],144,72,.56)
cyl(carrier,steel,(-55,88,32.2),15.7,2.1,b=.37)
cyl(carrier,rod,(-55,88,151),13,259,b=.69,n=96)
cyl(carrier,carbon,(-55,88,282),12.8,4,b=.8)
mount=group('IndicatorMount',(0,0,0),carrier)
cyl(mount,carbon,(-55,88,187),22,34,b=1)
for sign in [-1,1]:
    height=187+17*sign
    cyl(mount,rod,(-55,88,height),16.4,5,b=.56)
    cyl(mount,socket,(-55,88,height+sign*2.5),14.6,.57,b=.17)
    cyl(mount,steel,(-55,88,height+sign*2.89),14.15,.52,b=.17)
cyl(mount,carbon,(-55,110,187),11.4,12,'y',1.2)
cyl(mount,rod,(-55,119,187),3.2,46,'x',.58).rotation_euler.y=T-.44
cyl(mount,steel,(-55,117,187),7,9,'y',.52)
cyl(mount,rod,(-55,45,187),7.92,60,'y',.19,n=80)
cyl(mount,carbon,(-55,67,187),11,9,'y',.7)
cyl(mount,satin,(-55,62.3,187),10.13,1.1,'y',.24)
cyl(mount,carbon,(-55,4,187),8.26,27,'y',.54)
cyl(mount,steel,(-55,17.61,187),8.32,1.62,'y',.22)
cyl(mount,socket,(-55,18.52,187),8.13,.23,'y',.06)
cyl(mount,steel,(-55,-10,187),7,5,'y')
box(mount,paint,(-26,1,187),(55,14,11),1.65)
cyl(mount,carbon,(0,0,187),9,13,b=.47,n=80)
cyl(mount,satin,(0,0,193.53),6.32,.55,b=.18)
cyl(mount,satin,(0,0,180.43),6.32,.55,b=.18)
box(mount,ink,(6.5,0,187),(5.1,.46,13.08),.03)
cyl(mount,carbon,(6.58,-5.49,187),2.37,3.1,'y',.16,48)
socket_head(mount,(6.58,-8.39,187),2.15,1.88)
socket_head(mount,(-55,-14.28,187),5.5,2.3,'y',.27)
cyl(mount,steel,(-15,-8,187),4,7.5,'y')
cyl(mount,socket,(-15,-6.26,187),5.7,.68,'y',.17)
cyl(mount,turned,(-15,-6.95,187),4.81,.72,'y',.13)
cyl(mount,carbon,(-15,-12.4,187),6.7,7.8,'y',.9)
lathe(mount,carbon,'Thumb nut',(-15,0,187),'y',[(-15.7,6.5),(-15.4,6.72),(-10,6.72),(-9.6,6.5)],96,48,.18)
cyl(mount,socket,(-15,-16.29,187),5.12,.21,'y',.08)
socket_head(mount,(-15,-17.48,187),4.56,1.35,'y',-.15)
# Overall envelope, dial stem and plunger reach use the 2046A dimension sheet.
body=group('Indicator',(0,0,224.995),carrier)
cyl(body,steel,(0,-.8,0),26,12.2,'y',.48,128)
cyl(body,carbon,(0,5.25,0),25.8,.38,'y',.09,128)
cyl(body,satin,(0,6.46,0),25.28,2.28,'y',.58,128)
for angle in [T*.5,T*1.5,T*2.5,T*3.5]:
    x=21.45*sin(angle);z=21.45*cos(angle)
    cyl(body,steel,(x,7.55,z),1.65,.32,'y',.12,24)
    box(body,carbon,(x,7.73,z),(2.1,.06,.29),.02,(0,angle+.27,0))
lug=group('Lug',(0,0,0),body)
box(lug,steel,(0,13,0),(5,14,16),.6)
cyl(lug,steel,(0,20,0),8,5,'x',.12)
cut=smooth_bore(lug)
cyl(body,carbon,(0,-10.6,0),27.83,8.5,'y',.41,192)
lathe(body,carbon,'Bezel knurl',(0,0,0),'y',[(-16.78,27.67),(-16.47,28.23),(-12.57,28.23),(-12.29,27.67)],336,168,.27)
cyl(body,carbon,(0,-15.39,0),27.85,1.68,'y',.25,192)
# Nested steps under the glass and a rolled, dark lip.
lathe(body,carbon,'Rehaut',(0,0,0),'y',[
    (-16.14,25.1),(-16.73,24.95),(-17.52,25.23),(-17.71,25.31),
    (-17.85,25.55),(-17.88,25.87),(-17.77,26.01),(-17.51,26.13),
    (-17.48,26.42),(-17.62,26.65),(-17.6,26.97),(-17.35,27.41),
    (-17.09,27.6),(-16.73,27.77),(-16.18,27.83)],192)
ring(body,turned,(0,-17.68,0),25.31,.068)
ring(body,socket,(0,-16.87,0),25.035,.074)
ring(body,ink,(0,-17.49,0),26.25,.065)
cyl(body,white,(0,-16.315,0),25.15,.135,'y',.025,192)
lathe(body,white,'Raised chapter ring',(0,0,0),'y',[
    (-16.355,15.84),(-16.55,15.87),(-16.627,15.91),(-16.65,16.02),
    (-16.65,16.11),(-16.65,25.07),(-16.42,25.12)],192)
ring(body,ink,(0,-16.683,0),24.90,.044)
for i in range(100):
    t=2*pi*i/100
    length=3.12 if i%10==0 else 2.83 if i%5==0 else 2.085
    stripe(body,ink,t,24.91-length/2,length,.187 if i%5==0 else .119,-16.675)
    if i%10==0:
        # Leave space at the four horizontal pairs, where the glyphs are widest.
        side_pair=i in (20,30,70,80)
        label=text(body,str(i),(19.60 if side_pair else 19.45)*sin(t),-16.71,19.45*cos(t),3.93)
        label.scale.x=.902 if side_pair else .965
        text(body,str((100-i)%100),(16.29 if side_pair else 16.79)*sin(t),-16.709,16.79*cos(t),1.79)
text(body,'0.01 mm',0,-16.44,7.93,2.85)
text(body,'0 – 10 mm',9.1,-16.44,-1.03,1.99)
text(body,'1 rev = 1 mm',9.1,-16.44,-3.38,1.37)
# Slender opposed arrows for the direction of sensitivity.
for side in [-1,1]:
    box(body,ink,(side*.49,-16.44,10.87),(.14,.025,1.7),0)
    box(body,ink,(side*2.06,-16.44,10.87),(2.1,.025,.15),0)
    blade(body,ink,'Sensitivity',[(side*.56,10.87),(side*1.98,10.87-side*.53),(side*1.98,10.87+side*.53)],.025,-16.44,.003)
counter=group('Counter',(-3.45,-16.42,-9.66),body)
cyl(counter,ink,(0,0,0),5.45,.04,'y',0)
cyl(counter,white,(0,-.03,0),5.31,.035,'y',0)
for i in range(10):
    t=2*pi*i/10
    text(counter,str((10-i)%10),3.91*sin(t),-.075,3.91*cos(t),1.91)
    stripe(counter,ink,t,5.08,.52,.13,-.09)
little=group('SmallHand',(0,-.25,0),counter)
blade(little,ink,'Counter hand',[(-.48,.38),(.48,.38),(.27,1.28),(.055,5.03),(-.055,5.03),(-.27,1.28)],.098,0,.02)
cyl(little,ink,(0,0,0),.92,.15,'y',.035)
cyl(little,turned,(0,-.081,0),.81,.15,'y',.053)
cyl(little,brass,(0,-.15,0),.24,.11,'y',.028)
needle=group('Needle',(0,-17.22,0),body)
blade(needle,ink,'Tapered pointer',[(-1.69,1.19),(1.69,1.19),(1.24,2.14),(.96,2.61),(.77,3.54),
    (.185,21.34),(-.185,21.34),(-.77,3.54),(-.96,2.61),(-1.24,2.14)],.123,0,.031)
blade(needle,rust,'Reading tip',[(-.235,21.14),(.235,21.14),(.158,23.87),(0,24.22),(-.158,23.87)],.107,-.036,.013)
cyl(needle,ink,(0,0,0),2.48,.218,'y',.073)
cyl(needle,satin,(0,-.151,0),2.28,.17,'y',.064)
cyl(needle,turned,(0,-.237,0),2.07,.062,'y',.022,96)
ring(needle,turned,(0,-.268,0),1.99,.014)
ring(needle,turned,(0,-.268,0),.572,.018)
cyl(needle,ink,(0,-.28,0),.49,.07,'y',.028)
cyl(needle,brass,(0,-.325,0),.304,.089,'y',.032)
cyl(needle,carbon,(0,-.367,0),.129,.036,'y',.01)
needle.rotation_euler.y=.205*2*pi
little.rotation_euler.y=-.0205*2*pi
cyl(body,carbon,(0,0,30.55),4.7,10.35,b=.38)
lathe(body,carbon,'Top knurl',(0,0,0),'z',[(27.3,4.8),(27.78,5.12),(35.37,4.5),(35.82,4.26)],96,16,.245)
cone(body,carbon,(0,0,41.07),4.21,3.78,12.26)
cyl(body,carbon,(0,0,27.1),5.45,.78,b=.18)
cyl(body,steel,(0,0,-36.95),4,16.9,b=.17)
cyl(body,steel,(0,0,-27.05),5.3,2.88,b=.2)
cyl(body,ink,(0,0,-45.35),3.02,.22,b=.05)
probe=group('Plunger',(0,0,0),body)
cyl(probe,rod,(0,0,-50.95),2.4,12.41,b=.10,n=80)
cyl(probe,steel,(0,0,-59.21),2.205,4.20,b=.057,n=72)
cyl(probe,socket,(0,0,-57.21),2.247,.148,b=.031)
cyl(probe,turned,(0,0,-57.435),2.382,.343,b=.077,n=72)
knurled_tip(probe)
cyl(probe,turned,(0,0,-60.93),2.375,.32,b=.088,n=72)
lathe(probe,rod,'Ferrule',(0,0,0),'z',[
    (-63.18,1.29),(-63.18,1.49),(-63.155,1.54),(-63.10,1.57),
    (-62.91,1.59),(-62.84,1.67),(-62.79,1.70),(-61.19,2.25),
    (-61.10,2.25),(-61.05,2.22)],96)
cyl(probe,socket,(0,0,-63.16),1.455,.125,b=.017,n=64)
sphere(probe,polished,(0,0,-63.70),1.5)
# The stored rest pose is x=0 and 205 µm (perfect mandrel). The web client moves the plunger
# from the real dimensional reach, in millimetres, without optical gain.
probe.location.z=.205
shaft=group('Shaft',(0,-44,150))
end=[(87,10),(95.48,10),(95.55,10),(95.75,9.79),(96.25,9.79),(96.45,10),
     (96.52,10),(99.55,10),(99.63,10),(100,9.63),(100,9.56),(100,2.3094),(96,0)]
rings=[(-x,r) for x,r in reversed(end)]+[(j,10) for j in range(-80,81,10)]+end
lathe(shaft,shank,'Centre drilled mandrel',(0,0,0),'x',rings,256)
box(shaft,rust,(0,-10,0),(7,.045,.45),.02)
crystal=group('Glass',(0,0,0),body)
cyl(crystal,glass,(0,-17.964,0),25.29,.272,'y',.119,192)

# Join by node  for fast rendering. Preserve semantic origins, including needle pivot.
s.context.view_layer.update()
deps=s.context.evaluated_depsgraph_get()
for node in list(flags.values()):
    meshes=[o for o in node.children if o!=cut and o.type in {'MESH','FONT'}]
    if not meshes:continue
    vs=[];faces=[];ids=[];normals=[]
    for o in meshes:
        ev=o.evaluated_get(deps);mesh=ev.to_mesh()
        trans=node.matrix_world.inverted()@o.matrix_world
        off=len(vs)
        vs.extend([trans@v.co for v in mesh.vertices])
        faces.extend([tuple(off+k for k in f.vertices) for f in mesh.polygons])
        ids.extend(o.data.materials[f.material_index] for f in mesh.polygons)
        # Keep hardened bevels and planar seats when batching into one object.
        normal_matrix=trans.to_3x3().inverted().transposed()
        normals.extend((normal_matrix@corner.vector).normalized() for corner in mesh.corner_normals)
        ev.to_mesh_clear()
    m=s.data.meshes.new(node.name+'_mesh');m.from_pydata(vs,[],faces)
    for matl in dict.fromkeys(ids):m.materials.append(matl)
    for poly,matl in zip(m.polygons,ids):
        poly.material_index=m.materials.find(matl.name);poly.use_smooth=True
    m.normals_split_custom_set(normals)
    ob=s.data.objects.new(node.name+'_parts',m);sc.collection.objects.link(ob);ob.parent=node
    for o in meshes:s.data.objects.remove(o,do_unlink=True)
s.data.objects.remove(cut,do_unlink=True)
s.context.view_layer.update()
sc.world=s.data.worlds.new('Studio');sc.world.use_nodes=True
tree=sc.world.node_tree
env=tree.nodes.new('ShaderNodeTexEnvironment')
env.image=s.data.images.load(str(D/'studio_small_08_1k.hdr'));env.image.pack()
tree.links.new(env.outputs[0],tree.nodes.get('Background').inputs[0])
tree.nodes.get('Background').inputs[1].default_value=.315
s.ops.mesh.primitive_plane_add(size=100000,location=(0,0,-89.5))
cyclorama=mat('Studio floor',(.18,.221,.25),.05,.52)
floor=obj(None,cyclorama,(0,0,-89.5))
s.ops.object.camera_add(location=(360,-1250,500))
cam=sc.camera=s.context.object
cam.data.clip_end=40000
def aim(loc,tar,lens):
    cam.location=loc;cam.rotation_euler=(Vector(tar)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    cam.data.lens=lens
aim((295,-1295,487),(0,0,81),57)
sc.render.engine='CYCLES'
prefs=s.context.preferences.addons['cycles'].preferences
prefs.compute_device_type='OPTIX';prefs.refresh_devices()
for device in prefs.devices:device.use=device.type=='OPTIX'
sc.cycles.device='GPU' if any(d.use for d in prefs.devices) else 'CPU'
sc.cycles.samples=48
sc.cycles.max_bounces=9
sc.cycles.glossy_bounces=5
sc.cycles.transmission_bounces=7
sc.cycles.sample_clamp_indirect=7
sc.view_settings.view_transform='AgX'
sc.view_settings.look='AgX - Medium High Contrast'
sc.view_settings.exposure=.35
sc.cycles.use_denoising=True
sc.render.resolution_percentage=100;sc.render.resolution_x=1600;sc.render.resolution_y=1000
s.ops.object.select_all(action='DESELECT')
for o in sc.objects:
    if o not in [floor,cam]:o.select_set(True)
s.ops.export_scene.gltf(filepath=str(D/'bench.glb'),export_format='GLB',use_selection=True,export_yup=True,export_cameras=False)
def softbox(loc,size,power,tint,target=(0,-44,164),roll=0):
    s.ops.object.light_add(type='AREA',location=loc)
    light=s.context.object
    light.rotation_euler=(Vector(target)-light.location).to_track_quat('-Z','Y').to_euler()
    light.rotation_euler.rotate_axis('Z',roll)
    light.data.shape='RECTANGLE';light.data.energy=power
    light.data.size=size[0];light.data.size_y=size[1]
    light.data.color=tint
    return light
softbox((-335,-235,674),(412,285),1930000,(1,.925,.82))
softbox((200,226,438),(610,71),1480000,(.69,.81,1))
softbox((482,-132,258),(134,441),945000,(.81,.89,1))
softbox((-381,-492,189),(212,399),1290000,(1,.94,.875))
softbox((10,-372,397),(714,25),410000,(1,.98,.964))
softbox((-23,-378,101),(696,17),174000,(.94,.97,1))
softbox((-156,64,342),(135,260),1010000,(.66,.83,1),(-245,590,-30))
# Preserve editable Cycles surfaces in the packed Blender scene.
def texture(material,scale,bumpAmount,stretch=(1,1,1),roughness_span=.08):
    nodes=material.node_tree.nodes;links=material.node_tree.links
    tex=nodes.new('ShaderNodeTexNoise');tex.location=(-520,-300)
    position=nodes.new('ShaderNodeTexCoord');position.location=(-950,-300)
    vec=nodes.new('ShaderNodeVectorMath');vec.operation='MULTIPLY';vec.location=(-735,-300)
    vec.inputs[1].default_value=stretch
    links.new(position.outputs['Object'],vec.inputs[0])
    links.new(vec.outputs['Vector'],tex.inputs['Vector'])
    tex.inputs['Scale'].default_value=scale
    tex.inputs['Detail'].default_value=2
    bump=nodes.new('ShaderNodeBump');bump.location=(-200,-260)
    links.new(tex.outputs['Fac'],bump.inputs['Height'])
    bump.inputs['Distance'].default_value=bumpAmount
    bump.inputs['Strength'].default_value=.35
    links.new(bump.outputs['Normal'],nodes.get('Principled BSDF').inputs['Normal'])
    rough=nodes.get('Principled BSDF').inputs['Roughness']
    remap=nodes.new('ShaderNodeMapRange');remap.location=(-270,120)
    remap.inputs['To Min'].default_value=rough.default_value-roughness_span
    remap.inputs['To Max'].default_value=rough.default_value+roughness_span
    links.new(tex.outputs['Fac'],remap.inputs['Value'])
    links.new(remap.outputs['Result'],rough)
texture(cast,.64,.76,roughness_span=.22)
texture(paint,1.5,.24,roughness_span=.16)
texture(shank,16,.0018,(1,.009,.009),.155)
texture(satin,4,.006,(.008,1,1))
texture(steel,5,.0021)
texture(rod,11,.0013,(.12,.12,1),.13)
texture(turned,13,.0027,roughness_span=.19)
# Circular tool marks on the turned pivot. Its local Y axis is the arbor.
nt=turned.node_tree
tangent=nt.nodes.new('ShaderNodeTangent');tangent.location=(-520,420)
tangent.direction_type='RADIAL';tangent.axis='Y'
nickel=nt.nodes.get('Principled BSDF')
nickel.inputs['Anisotropic'].default_value=.47
nt.links.new(tangent.outputs[0],nickel.inputs['Tangent'])
wave=nt.nodes.new('ShaderNodeTexWave');wave.location=(-520,-675)
wave.wave_type='RINGS';wave.rings_direction='Y'
wave.inputs['Scale'].default_value=4.4
nt.links.new(next(v for v in nt.nodes if v.type=='TEX_COORD').outputs['Object'],wave.inputs['Vector'])
grooves=nt.nodes.new('ShaderNodeBump');grooves.location=(-211,-580)
grooves.inputs['Distance'].default_value=.0018
grooves.inputs['Strength'].default_value=.28
nt.links.new(wave.outputs['Fac'],grooves.inputs['Height'])
nt.links.new(nickel.inputs['Normal'].links[0].from_socket,grooves.inputs['Normal'])
nt.links.new(grooves.outputs['Normal'],nickel.inputs['Normal'])
texture(carbon,2,.035,roughness_span=.12)
texture(white,9,.0013,roughness_span=.10)
# Seamless sweep with a large radius for grazing closeups.
verts=[];faces=[]
rows=[(-3500,-89.5),(410,-89.5)]
rows.extend((410+700*sin(i*.5*pi/60),610.5-700*cos(i*.5*pi/60)) for i in range(1,61))
rows.append((1110,3600))
for y,z in rows: verts.extend([(-4000,y,z),(4000,y,z)])
for i in range(len(rows)-1): faces.append((i*2,i*2+1,i*2+3,i*2+2))
floor.data.clear_geometry();floor.data.from_pydata(verts,[],faces);floor.location=(0,0,0)
for p in floor.data.polygons: p.use_smooth=True
floor.visible_glossy=True
def macro_camera(loc,tar,lens,focus,aperture):
    aim(loc,tar,lens)
    forward=(Vector(tar)-Vector(loc)).normalized()
    cam.data.dof.use_dof=True
    cam.data.dof.focus_distance=(Vector(focus)-Vector(loc)).dot(forward)
    # One modelling unit is 1 mm. Cycles' lens aperture is in metres.
    cam.data.dof.aperture_fstop=aperture*.001
    cam.data.dof.aperture_blades=9
def render(path):
    sc.render.filepath=str(path)
    s.ops.render.render(write_still=True)
sc.render.filepath='//overview.png'
s.ops.wm.save_as_mainfile(filepath=str(D/'bench.blend'))
def bounce_card(n,center,width,height,radiance,tint):
    # A striped diffuser in the reflection family only. No added key light or
    # shadow. The geometry is mirrored about the front of the crystal in mm.
    matl=mat(n,tint)
    nodes=matl.node_tree.nodes;links=matl.node_tree.links
    emit=nodes.new('ShaderNodeEmission')
    emit.inputs['Color'].default_value=(*tint,1)
    emit.inputs['Strength'].default_value=radiance
    links.new(emit.outputs[0],nodes.get('Material Output').inputs['Surface'])
    obj=box(None,matl,center,(width,.05,height),0,(0,-.24,0))
    obj.visible_camera=False;obj.visible_shadow=False;obj.visible_diffuse=False
    obj.visible_transmission=False
    matl.cycles.emission_sampling='NONE'
    return obj
preview='BENCH_DRAFT' in environ
if preview:sc.cycles.samples=8;sc.render.resolution_percentage=60
render((O if preview else D)/'overview.png')
macro_camera((85,-380,259),(-6,-44,211),66,(0,-60,210),28)
rim_a=bounce_card('Long ribbon',(-134,-380,202),10.3,128,7.5,(.8,.94,1))
rim_b=bounce_card('Silk border',(-141,-380,200),1.4,128,22,(.93,.97,1))
rim_c=bounce_card('Cool box',(-154,-380,197),20,128,2.25,(.75,.89,1))
render((O if preview else D)/'detail.png')
macro_camera((56,-186,194),(0,-44,162),116,(0,-44,161),22)
render(O/'contact.png')
sc.cycles.samples=12 if preview else 96
sc.render.resolution_percentage=50 if preview else 100
sc.render.resolution_x=2560;sc.render.resolution_y=1440
macro_camera((118,-347,267),(-9,-57,224),94,(0,-61,224),17)
cyclorama.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(.025,.038,.051,1)
softbox((254,16,166),(137,15),98000,(1,.77,.46),(0,-49,225))
softbox((-330,601,475),(344,130),2900000,(.53,.81,1),(-489,1030,138))
for card in [rim_a,rim_b,rim_c]:
    card.location.x-=44
    card.location.z-=6
render(O/'hero.png')
