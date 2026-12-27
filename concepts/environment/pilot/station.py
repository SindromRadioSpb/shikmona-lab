"""Blender 5.3, metres. Run from project root: blender -b -P .../station.py -- [preview|final]."""
import bpy, math, random, sys, importlib.util
from pathlib import Path
from mathutils import Vector
D=Path(__file__).resolve().parent
ROOT=D.parents[2]
random.seed(1806)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
S=bpy.context.scene
S.render.engine='CYCLES'
try:
    pref=bpy.context.preferences.addons['cycles'].preferences
    pref.compute_device_type='OPTIX'
    pref.refresh_devices()
    for device in pref.devices: device.use=device.type=='OPTIX'
    if any(d.use for d in pref.devices): S.cycles.device='GPU'
except Exception: pass
mode=sys.argv[-1]
final=mode=='final'
S.cycles.samples=40 if final else 6
S.cycles.use_denoising=True
S.cycles.max_bounces=8
S.cycles.transparent_max_bounces=9
S.cycles.sample_clamp_indirect=4
S.render.resolution_x=3840 if final else 1000
S.render.resolution_y=2160 if final else 562
S.render.resolution_percentage=100
S.view_settings.view_transform='AgX'
S.view_settings.exposure=.45
S.world=bpy.data.worlds.new('Rainlight');S.world.use_nodes=True
S.world.node_tree.nodes['Background'].inputs[0].default_value=(.39,.52,.64,1)
S.world.node_tree.nodes['Background'].inputs[1].default_value=.72
def module(path):
    spec=importlib.util.spec_from_file_location(path.stem,path);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
def root(name,loc=(0,0,0)):
    o=bpy.data.objects.new(name,None);S.collection.objects.link(o);o.location=loc;return o
room=root('Sheltered field station · design study',(25,0,1.32))
room.rotation_euler.z=.32
def mat(name,color,rough=.5,metal=0,grain=0):
    m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True
    nt=m.node_tree;p=nt.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*color,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
    if grain:
        tex=nt.nodes.new('ShaderNodeTexNoise');tex.inputs['Scale'].default_value=grain;tex.inputs['Detail'].default_value=4
        tc=nt.nodes.new('ShaderNodeTexCoord');nt.links.new(tc.outputs['Object'],tex.inputs[0])
        ramp=nt.nodes.new('ShaderNodeValToRGB');ramp.color_ramp.elements[0].position=.24;ramp.color_ramp.elements[0].color=(*[c*.48 for c in color],1)
        ramp.color_ramp.elements[1].position=.77;ramp.color_ramp.elements[1].color=(*[min(1,c*1.5+.008) for c in color],1)
        nt.links.new(tex.outputs['Fac'],ramp.inputs[0]);nt.links.new(ramp.outputs[0],p.inputs['Base Color'])
        bump=nt.nodes.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.17;bump.inputs['Distance'].default_value=.0022
        nt.links.new(tex.outputs['Fac'],bump.inputs['Height']);nt.links.new(bump.outputs[0],p.inputs['Normal'])
    return m
def attach(o,name,xyz,m):
    o.name=name;o.parent=room;o.location=xyz
    if m:o.data.materials.append(m)
    return o
def box(name,xyz,size,m,b=0):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o=bpy.context.object
    for v in o.data.vertices:
        for i in range(3):v.co[i]*=size[i]
    if b:
        mod=o.modifiers.new('Machined edges','BEVEL');mod.width=b;mod.segments=3
        o.modifiers.new('Face normals','WEIGHTED_NORMAL')
    return attach(o,name,xyz,m)
def cylinder(name,xyz,r,h,m):
    bpy.ops.mesh.primitive_cylinder_add(vertices=48,radius=r,depth=h);o=bpy.context.object
    for f in o.data.polygons:f.use_smooth=len(f.vertices)==4
    return attach(o,name,xyz,m)
def pipe(name,a,b,r,m):
    d=Vector(b)-Vector(a);o=cylinder(name,(Vector(a)+Vector(b))*.5,r,d.length,m)
    o.rotation_euler=d.to_track_quat('Z','Y').to_euler();return o
def lettering(name,txt,loc,height,m,angle=(math.pi/2,0,0)):
    c=bpy.data.curves.new(name,'FONT');c.body=txt;c.size=height;c.extrude=.00002;c.align_x='CENTER'
    o=bpy.data.objects.new(name,c);S.collection.objects.link(o);attach(o,name,loc,m);o.rotation_euler=angle;return o
def light(name,loc,aim,size,power,color):
    d=bpy.data.lights.new(name,'AREA');d.shape='DISK';d.size=size;d.energy=power;d.color=color;d.specular_factor=.4
    o=bpy.data.objects.new(name,d);S.collection.objects.link(o);attach(o,name,loc,None)
    o.rotation_euler=(Vector(aim)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
def equipment():
    with bpy.data.libraries.load(str(ROOT/'lab/bench/bench.blend'),link=False) as (src,dst):dst.objects=src.objects
    objs=[o for o in dst.objects if o]
    carrier=root('Working shaft and indicator');carrier.parent=room;carrier.location=(-.22,-.87,1.067);carrier.scale=(.001,)*3
    for o in objs:
        par=o
        while par.parent:par=par.parent
        if par.name.split('.')[0] in {'Bench','Carrier','Shaft'}:
            if not o.users_collection:S.collection.objects.link(o)
    for o in objs:
        if o.parent is None and o.name.split('.')[0] in {'Bench','Carrier','Shaft'}:o.parent=carrier
def camera(name,loc,target,lens):
    d=bpy.data.cameras.new(name);o=bpy.data.objects.new(name,d);S.collection.objects.link(o);attach(o,name,loc,None)
    o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler();d.lens=lens;d.clip_start=.01;d.clip_end=1800
    return o
def render(cam,name):
    S.camera=cam;S.render.filepath=str(D/(name+'.jpg'));S.render.image_settings.file_format='JPEG';S.render.image_settings.quality=94
    bpy.ops.render.render(write_still=True)
module(D/'workshop.py').build(globals())
building=D.parent/'sea/iolr.py'
if building.exists():
    c=module(building).build()
    if c.name in [item.name for item in S.collection.children]:S.collection.children.unlink(c)
    inst=root('National Institute of Oceanography · coast');inst.instance_type='COLLECTION';inst.instance_collection=c;inst.location=(-5,111,0)
elif final:raise FileNotFoundError(building)
water=D.parent/'coast/coast.py'
if water.exists():module(water).build()
elif final:raise FileNotFoundError(water)
main=camera('01 · Station window',(.08,-2.39,1.48),(-.04,.62,1.40),30)
detail=camera('02 · Bench',(.22,-1.96,1.43),(-.08,-1.07,1.32),48)
shore=camera('03 · Shoreline',(.25,-.34,1.45),(-.16,3.5,1.77),49)
# A continuous dolly from the window towards the indicator.
# Cameras 01-03 remain available for the stills; the fourth camera is animated.
def director():
    cam=camera('04 · Rain watch',(.22,-2.55,1.55),(-.08,2,1.64),32)
    for frame,loc,target,lens in [
        (1,(.22,-2.55,1.55),(-.09,3.8,1.77),32),
        (63,(.14,-2.45,1.53),(-.04,3.4,1.68),33),
        (145,(.07,-2.23,1.48),(-.12,.60,1.37),34),
        (216,(.05,-1.87,1.38),(-.20,-.80,1.22),39),
        (288,(.02,-1.66,1.33),(-.21,-.87,1.22),45)]:
        cam.location=loc
        cam.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
        cam.data.lens=lens
        cam.keyframe_insert(data_path='location',frame=frame)
        cam.keyframe_insert(data_path='rotation_euler',frame=frame)
        cam.data.keyframe_insert(data_path='lens',frame=frame)
    S.frame_end=288;S.frame_start=1;S.render.fps=24;S.frame_set(1)
    return cam
moving=director()
wide=main.copy();wide.data=main.data.copy();S.collection.objects.link(wide)
wide.name='05 · West service bay';wide.data.lens=25;wide.data.shift_x=-.105;wide.data.shift_y=-.013


if final:
    S.camera=wide;S.render.resolution_y=1912;bpy.ops.file.pack_all()
    S.render.fps=24
    bpy.ops.wm.save_as_mainfile(filepath=str(D/'Приливная станция.blend'))
S.render.resolution_y=2160 if final else 562
render(main,'Станция' if final else 'preview')
if final:
    S.render.resolution_y=1912;render(wide,'Зал');S.render.resolution_y=2160
    render(shore,'Институт');render(detail,'Измерение')
