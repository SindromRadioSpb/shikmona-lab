"""Interior set in local station coordinates. Retain the approved camera and exterior transform."""
import math, random, bpy
from mathutils import Vector

def build(g):
    box,pipe,cyl,mat,attach,light,text=[g[k] for k in ('box','pipe','cylinder','mat','attach','light','lettering')]
    room=g['room']; R=random.Random(911)
    cast=mat('Cast iron · exposed graphite',(.045,.051,.054),.37,.76,155)
    rail=mat('Frame · rubbed black enamel',(.041,.058,.061),.32,.63,107)
    oxide=mat('Oxidized fasteners',(.113,.067,.041),.61,.51,210)
    plaster=mat('Lime plaster · salt bloom',(.33,.29,.22),.84,0,43)
    stone=mat('Lapped black granite',(.045,.047,.049),.16,.22,1750)
    oak=mat('Seasoned oak',(.165,.081,.033),.35,0,8)
    brass=mat('Oiled brass',(.36,.205,.065),.27,.86,260)
    nickel=mat('Ground steel',(.29,.32,.32),.22,.91,650)
    textile=mat('Linen',(.43,.38,.28),.96,0,630)
    dark=mat('Bakelite',(.014,.017,.016),.3,.1,180)
    milk=mat('Lamp glass',(.8,.60,.34),.23)
    bs=milk.node_tree.nodes['Principled BSDF'];bs.inputs['Emission Color'].default_value=(1,.61,.29,1);bs.inputs['Emission Strength'].default_value=4
    # Slivers of old zinc show through chipped oxide along the columns.
    for metal,zc in [(cast,(.26,.195,.126)),(rail,(.19,.16,.095))]:
        tree=metal.node_tree;shader=tree.nodes.get('Principled BSDF')
        coord=tree.nodes.new('ShaderNodeTexCoord');noise=tree.nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value=225;noise.inputs['Detail'].default_value=4.0
        tree.links.new(coord.outputs['Object'],noise.inputs[0])
        ramp=tree.nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].position=.58;ramp.color_ramp.elements[0].color=(.027,.034,.039,1)
        ramp.color_ramp.elements[1].position=.71;ramp.color_ramp.elements[1].color=(*zc,1)
        tree.links.new(noise.outputs['Fac'],ramp.inputs[0]);tree.links.new(ramp.outputs[0],shader.inputs['Base Color'])
    # Distinct highlight widths on polished granite and the worn shop joinery.
    p=stone.node_tree.nodes['Principled BSDF'];p.inputs['Coat Weight'].default_value=.47;p.inputs['Coat Roughness'].default_value=.095
    for n in stone.node_tree.nodes:
        if n.type=='BUMP':n.inputs['Distance'].default_value=.00009
    def bar(a,b,w,d,m,name):
        v=Vector(b)-Vector(a);o=box(name,(Vector(a)+Vector(b))/2,(w,d,v.length),m,.002)
        o.rotation_euler=v.to_track_quat('Z','Y').to_euler();return o
    def beam(a,b,width,depth):
        v=(Vector(b)-Vector(a)).normalized()
        cross=v.cross(Vector((1,0,0)))
        if cross.length<.1:cross=Vector((0,0,1))
        cross.normalize()
        bar(a,b,.014,depth,cast,'Rolled web')
        for sign in [-1,1]:
            d=cross*(depth/2*sign)
            bar(Vector(a)+d,Vector(b)+d,width,.011,cast,'Rolled flange')
    def lathe(name,loc,profile,m):
        verts=[];faces=[];N=64
        for r,z in profile:
            for i in range(N):
                t=i*math.tau/N;verts.append((r*math.cos(t),r*math.sin(t),z))
        for j in range(len(profile)-1):
            for i in range(N):
                k=j*N+i;l=j*N+(i+1)%N;faces.append((k,l,l+N,k+N))
        mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update()
        o=bpy.data.objects.new(name,mesh);bpy.context.scene.collection.objects.link(o);attach(o,name,loc,m)
        for f in mesh.polygons:f.use_smooth=True
        return o
    def pendant(x,y,z,r):
        pipe('Braided cord',(x,y,z+.11),(x,y,3.40),.004,graphite)
        lathe('Spun enamel reflector',(x,y,z),[(.004,.155*r/.16),(.036,.11),(.055,.09),(r*.78,.04),(r,0),(r,-.006),(r-.006,-.006)],cast)
        cyl('Rolled brass lip',(x,y,z-.003),r+.001,.005,brass)
        cyl('Warm opal diffuser',(x,y,z-.008),r-.005,.006,milk)
        light('Pendant pool',(x,y,z-.025),(x+.12,y+.05,.88),r*1.85,22,(1,.68,.36))
    graphite=dark
    box('Floor',(0,.9,-.07),(9,9,.14),cast)
    box('Left wall',(-2.65,.2,1.6),(.17,8,3.2),plaster,.012)
    # Oblique glazed facade provides real depth between the table and the shoreline.
    def Y(x):return 1.75+.39*x
    def W(x,z,off=0):return (x,Y(x)+off,z)
    ang=math.atan(.39);fac=math.sqrt(1+.39**2)
    def across(name,x0,x1,z,th,h,m,off=0):
        o=box(name,W((x0+x1)/2,z,off),((x1-x0)*fac,th,h),m,.003);o.rotation_euler.z=ang;return o
    across('Spandrel masonry',-2.62,3.0,.32,.20,.64,plaster)
    across('Dark window ledge',-2.62,3.0,.665,.26,.05,oak)
    xs=[-2.60,-1.67,-.66,1.45,2.3,3]
    for x in xs:
        top=2.25+.18*(x+2.6)
        box('Steel glazing post',W(x,(.68+top)/2),(.029,.066,top-.68),rail,.004)
        for z in [.69,1.31,top-.09]:
            cyl('Glazing fastener',W(x,z,-.037),.005,.009,oxide).rotation_euler.x=math.pi/2
    across('Glazing bar',-2.61,3,.70,.064,.034,rail)
    bar(W(-2.60,2.31),W(3,2.67),.025,.039,rail,'Upper transom')
    bar(W(-2.60,2.25),W(3,3.258),.067,.10,cast,'Eaves')
    # Prominent riveted columns at the left edge and receding into the room.
    for x,y in [(-.85,-.04),(-1.65,.95),(-2.40,1.55),(2.12,2.57)]:
        h=2.07+.26*(y+.25)
        box('Column web',(x,y,h/2),(.026,.095,h),cast,.003)
        for f in [-1,1]:box('Column flange',(x,y+f*.05,h/2),(.096,.012,h),cast,.003)
        for z in [.77,1.18,h-.15,h-.10,h-.045]:
            for dx in [-.030,.030]:
                cyl('Hot rivet',(x+dx,y-.061,z),.007,.008,oxide).rotation_euler.x=math.pi/2
        bar((x,y,h-.37),(x+.26,y,h-.025),.046,.050,cast,'Knee brace')
        beam((x-.18,y,h-.035),(x+2.7,y,h+.53),.085,.11)
    glazing=bpy.data.materials.new('Sea-facing laminated glass');glazing.use_nodes=True
    nt=glazing.node_tree;nt.nodes.clear();out=nt.nodes.new('ShaderNodeOutputMaterial');mix=nt.nodes.new('ShaderNodeMixShader');trans=nt.nodes.new('ShaderNodeBsdfTransparent');gloss=nt.nodes.new('ShaderNodeBsdfGlossy')
    gloss.inputs['Roughness'].default_value=.082;mix.inputs[0].default_value=.009
    for a,b in [(trans.outputs[0],mix.inputs[1]),(gloss.outputs[0],mix.inputs[2]),(mix.outputs[0],out.inputs[0])]:nt.links.new(a,b)
    for lo,hi in zip(xs,xs[1:]):
        corners=[W(lo,.69,.04),W(hi,.69,.04),W(hi,2.25+.18*(hi+2.6),.04),W(lo,2.25+.18*(lo+2.6),.04)]
        mesh=bpy.data.meshes.new('Unequal glass lights');mesh.from_pydata(corners,[],[(0,1,2,3)]);o=bpy.data.objects.new('Seaward pane',mesh);bpy.context.scene.collection.objects.link(o);attach(o,o.name,(0,0,0),glazing)
    # Stepped north-light roof, clear panes, gutters and intermediate glazing bars.
    for x0,x1 in zip(xs,xs[1:]):
        def roofpoint(x,y):
            return (x,y,2.35+.17*(x+2.6)+.32*(Y(x)-y))
        ends=[roofpoint(x0,Y(x0)),roofpoint(x1,Y(x1)),roofpoint(x1,-2.6),roofpoint(x0,-2.6)]
        mesh=bpy.data.meshes.new('Roof glass');mesh.from_pydata(ends,[],[(0,1,2,3)])
        o=bpy.data.objects.new('Sloped overhead pane',mesh);bpy.context.scene.collection.objects.link(o);attach(o,o.name,(0,0,0),glazing)
        for u in [0,.5]:
            x=x0+(x1-x0)*u
            bar(roofpoint(x,Y(x)),roofpoint(x,-2.60),.036,.065,rail,'Rafter glazing bar')
    box('Back of workshop',(0,-3.14,1.5),(7,.12,3),plaster)
    # Fine diagonal wired-glass lattice in the two upper left lights.
    wire=bpy.data.curves.new('Reinforcing diamond wire','CURVE')
    wire.dimensions='3D';wire.bevel_depth=.00064;wire.bevel_resolution=0
    wobj=bpy.data.objects.new('Window wire',wire);bpy.context.scene.collection.objects.link(wobj);attach(wobj,wobj.name,(0,0,0),rail)
    for lo,hi in [(xs[0],xs[1]),(xs[1],xs[2]),(xs[-2],xs[-1])]:
        for sl in [-1.3,1.3]:
            for idx in range(-9,52):
                k=idx*.127
                a=max(lo,lo+(1.55-k)/sl) if sl>0 else max(lo,lo+(2.49-k)/sl)
                b=min(hi,lo+(2.49-k)/sl) if sl>0 else min(hi,lo+(1.55-k)/sl)
                if b-a<=.02:continue
                l=wire.splines.new('POLY');l.points.add(1)
                for pt,xx in zip(l.points,[a,b]):pt.co=(*W(xx,k+(xx-lo)*sl,.035),1)
    # Draw thin rain runs on the exposed face in irregular clusters.
    water=mat('Clean rain',(.84,.94,.97),.08)
    b=water.node_tree.nodes['Principled BSDF'];b.inputs['IOR'].default_value=1.333;b.inputs['Transmission Weight'].default_value=1
    bpy.ops.mesh.primitive_uv_sphere_add(segments=10,ring_count=6);seed=bpy.context.object;geo=seed.data;geo.materials.append(water)
    for f in geo.polygons:f.use_smooth=True
    bpy.data.objects.remove(seed,do_unlink=True)
    curves=bpy.data.curves.new('Uneven rivulets','CURVE');curves.dimensions='3D';curves.bevel_depth=.00125;curves.bevel_resolution=1
    ob=bpy.data.objects.new('Rain trails',curves);bpy.context.scene.collection.objects.link(ob);attach(ob,ob.name,(0,0,0),water)
    for j in range(2800):
        x=R.uniform(-2.58,2.95);z=R.uniform(.69,2.24+.18*(x+2.6));r=R.uniform(.0015,.0060)
        o=bpy.data.objects.new('Bead',geo);bpy.context.scene.collection.objects.link(o);o.parent=room;o.location=W(x,z,.042);o.scale=(r,r*.63,r*R.uniform(1.15,3.5))
        if j%17==0:
            line=curves.splines.new('POLY');line.points.add(5);length=R.uniform(.028,.18)
            for k,pt in enumerate(line.points):
                u=k/5;xx=x+.004*u+.0019*math.sin(u*7);pt.co=(*W(xx,z+u*length,.042),1);pt.radius=(1-u)*.92+.08
    # Two distinct workstations in depth, foreground dark stone / rear wood.
    beforeBench=set(room.children)
    box('Cabinet',(-.15,-.95,.48),(1.78,.60,.88),rail,.011)
    box('Granite',(-.13,-.98,.95),(1.95,.78,.085),stone,.005)
    g['equipment']()
    rig=bpy.data.objects['Working shaft and indicator'];rig.location=(-.15,-1.09,1.082)
    foreground=set(room.children)-beforeBench
    box('Rear cabinet',(-1.31,.27,.42),(.86,.61,.84),rail,.008)
    box('Rear oak bench',(-1.31,.27,.86),(.93,.70,.059),oak,.006)
    for i in range(3):
        for j in range(2):
            x=-1.54+j*.42;z=.29+.178*i;box('Drawer front',(x,-.05,z),(.399,.025,.163),rail,.003)
            pipe('Drawer pull',(x-.07,-.084,z+.02),(x+.07,-.084,z+.02),.007,brass)
    # A recessed bench cupboard with tools against the left reveal.
    for z in [1.00,1.37,1.72]:
        box('Oak shelf',(-1.94,-.02,z),(.31,.94,.024),oak,.003)
        for j in range(4):
            o=box('Sample tin',(-1.88,-.32+j*.196,z+.047),(.17,.155,.065),cast,.005)
            box('Tin label',(-1.790,-.32+j*.196,z+.045),(.002,.068,.023),textile)
    # Brass recording drum and a smoked-glass bell cover on the rear table.
    x,y=-1.29,.23
    cyl('Drum base',(x,y,.912),.122,.035,cast)
    cyl('Recorder column',(x,y,.985),.025,.14,brass)
    cyl('Tide recording drum',(x,y,1.074),.073,.17,brass)
    cyl('Chart paper',(x,y,1.076),.074,.145,mat('Oiled chart paper',(.49,.43,.31),.72))
    for j in range(9):
        cyl('Chart rule',(x,y,1.019+.014*j),.0742,.00065,oxide)
    pipe('Stylus arm',(x-.094,y-.023,.95),(x-.07,y-.045,1.06),.005,brass)
    bell=lathe('Glass bell',(x,y,.928),[(.125,0),(.124,.21),(.121,.24),(.11,.27),(.081,.294),(.04,.305),(.001,.307)],glazing)
    cyl('Bell knob',(x,y,1.247),.017,.026,brass)
    for x,y,rad,h in [(-1.56,.23,.047,.148),(-1.51,.31,.033,.18),(-1.07,.36,.052,.11)]:
        lathe('Sample jar',(x,y,.89),[(rad*.86,0),(rad,.008),(rad,h*.8),(rad*.54,h*.9),(rad*.54,h)],water)
        cyl('Jar stopper',(x,y,.89+h),rad*.57,.012,oak)
    # Lapped blocks in a fitted wooden case and a rumpled shop cloth.
    x,y=-1.29,.23
    # Visible guide lines and pen carriage around the clockwork drum.
    for j in range(2):
        pipe('Recorder brass stay',(x+(-1)**j*.081,y-.050,.925),(x+(-1)**j*.081,y-.050,1.176),.0055,brass)
    for z in [.956,1.168]:
        cyl('Recorder flange',(x,y,z),.080,.013,brass)
    # Mechanical winding key at the front of the enclosure.
    pipe('Winding spindle',(x,y-.072,1.01),(x,y-.118,1.01),.006,brass)
    pipe('Winding key',(x-.021,y-.119,1.01),(x+.021,y-.119,1.01),.006,brass)
    beforeTools=set(room.children)
    x,y=.49,-1.04
    box('Gauge case',(x,y,1.011),(.255,.123,.034),oak,.003)
    box('Gauge case lining',(x,y,1.029),(.237,.106,.006),dark,.001)
    for i in range(6):
        box('Gauge block',(x-.096+.038*i,y,1.040),(.022+i*.001,.078,.019),nickel,.0006)
    box('Hinged lid',(x,y+.109,1.018),(.255,.100,.009),oak,.002)
    cyl('Oil can base',(.69,-.79,1.038),.035,.085,brass)
    lathe('Oil can shoulder',(.69,-.79,1.08),[(.035,0),(.029,.024),(.012,.032),(.009,.045)],brass)
    pipe('Oil spout',(.69,-.79,1.12),(.66,-.79,1.19),.003,brass)
    verts=[];faces=[];nx=36;ny=25
    for j in range(ny):
        for i in range(nx):
            u=i/(nx-1);v=j/(ny-1);fold=.008*math.sin(u*18+v*9)+.006*math.sin(v*25-u*4)
            verts.append((.38+.32*u,.0-1.37+.09*v+.008*math.sin(u*9),1.001+fold-.05*max(0,1-v*4)**2))
            if i and j:
                a=j*nx+i;faces.append((a-nx-1,a-nx,a,a-1))
    mesh=bpy.data.meshes.new('Cotton mesh');mesh.from_pydata(verts,[],faces);o=bpy.data.objects.new('Folded wiping cloth',mesh);bpy.context.scene.collection.objects.link(o);attach(o,o.name,(0,0,0),textile)
    foreground.update(set(room.children)-beforeTools)
    for obj in foreground:
        obj.location.z+=.125;obj.location.x+=.09
    enamel=bpy.data.materials.get('Enamel')
    if enamel:
        shader=enamel.node_tree.nodes.get('Principled BSDF')
        if shader:
            sock=shader.inputs['Base Color']
            if sock.is_linked:
                for link in list(sock.links):enamel.node_tree.links.remove(link)
            sock.default_value=(.049,.057,.060,1)
            shader.inputs['Metallic'].default_value=.56
    finish=g['module'](g['D']/'surfaces.py').apply
    finish(stone,'granite',6.8,.16,.15,.00024)
    stone.node_tree.nodes.get('Principled BSDF').inputs['Coat Weight'].default_value=.21
    finish(rail,'enamel',4.0,.31,.19,.00032)
    finish(cast,'enamel',4.6,.36,.19,.00045)
    finish(oak,'oak',2.1,.32,.26,.0007)
    finish(plaster,'plaster',.68,.63,.15,.012)
    if enamel:finish(enamel,'enamel',.020,.29,.17,.25)
    pendant(-.70,.07,1.88,.115);pendant(-1.25,.70,1.85,.091)
    light('Cool window bounce',(.1,.95,2.03),(-.2,-1.09,1.03),2.0,28,(.65,.78,1))
    light('Long soft strip',(-.9,-1.8,1.65),(-.1,-1.02,1.11),.65,13,(1,.81,.58))
