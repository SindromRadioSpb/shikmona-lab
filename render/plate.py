"""Run from project root with blender-launcher.exe -b --factory-startup -P render/plate.py"""
import bpy, json, time, math
from pathlib import Path
from mathutils import Vector
root=Path.cwd()
data=json.loads((root/'lesson/plate.json').read_text(encoding='utf8'))
g=data['drawing']
side=data['assumed']['side']
h=data['assumed']['depth']
far=g['far']
low=far-g['pitch']
dx,dy=[n/1000 for n in data['examplesUm'][1]]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.unit_settings.length_unit='MILLIMETERS'
scene.render.engine='CYCLES'
prefs=bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type='OPTIX'
prefs.refresh_devices()
for device in prefs.devices:
    device.use=device.type=='OPTIX'
gpu=[d.name for d in prefs.devices if d.use]
assert gpu, 'OptiX not available'
scene.cycles.device='GPU'
scene.cycles.samples=12
scene.cycles.use_denoising=True
scene.render.resolution_percentage=100
scene.render.resolution_x=1920
scene.render.resolution_y=1080
def mm(xyz):
    return Vector(xyz)*.001
def material(name,color,metal,rough):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    n=m.node_tree.nodes.get('Principled BSDF')
    n.inputs['Base Color'].default_value=(*color,1)
    n.inputs['Metallic'].default_value=metal
    n.inputs['Roughness'].default_value=rough
    return m
alu=material('Satin aluminium',(.47,.54,.61),.84,.29)
granite=material('Granite',(.025,.042,.064),.08,.38)
steel=material('Polished steel',(.5,.55,.62),.87,.16)
red=material('Ruby',(.58,.003,.035),.16,.13)
def finish(obj,name,m):
    obj.name=name
    obj.data.materials.append(m)
    return obj
def box(name,xyz,dims,m):
    bpy.ops.mesh.primitive_cube_add(size=1,location=mm(xyz))
    obj=bpy.context.object
    obj.dimensions=mm(dims)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    return finish(obj,name,m)
def cyl(name,xyz,r,length,m):
    bpy.ops.mesh.primitive_cylinder_add(vertices=128,radius=r*.001,depth=length*.001,location=mm(xyz))
    obj=bpy.context.object
    for face in obj.data.polygons:
        face.use_smooth=len(face.vertices)==4
    return finish(obj,name,m)
plate=box('Plate',(0,0,-h/2),(side,side,h),alu)
for i,(x,y) in enumerate([(low,low),(far,low),(low,far),(far+dx,far+dy)]):
    cut=cyl('H'+str(i+1),(x-side/2,y-side/2,-h/2),g['diameter']/2,h+4,alu)
    cut.hide_render=True
    cut.display_type='WIRE'
    cut.hide_set(True)
    op=plate.modifiers.new(cut.name,'BOOLEAN')
    op.operation='DIFFERENCE'
    op.object=cut
bev=plate.modifiers.new('Edge break','BEVEL')
bev.width=.00022
bev.segments=4
plate.modifiers.new('Face normals','WEIGHTED_NORMAL')
box('Table',(0,0,-h-5),(600,600,10),granite)
X,Y=far-side/2+dx,far-side/2+dy
bpy.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=32,radius=.00072,location=mm((X,Y,2)))
finish(bpy.context.object,'Ruby tip',red)
bpy.ops.object.shade_smooth()
cyl('Stylus',(X,Y,9),.31,13,steel)
cyl('Head',(X,Y,19),2,8,steel)
cyl('Holder',(X,Y,32),3.5,18,steel)
scene.world=bpy.data.worlds.new('Studio')
scene.world.color=(.35,.39,.45)
def orient(obj,xyz):
    obj.rotation_euler=(mm(xyz)-obj.location).to_track_quat('-Z','Y').to_euler()
for xyz,power,size,color in [((-38,-25,65),.21,60,(1,.94,.86)),((12,65,46),.32,48,(.7,.85,1)),((65,-22,18),.12,28,(.82,.9,1))]:
    bpy.ops.object.light_add(type='AREA',location=mm(xyz))
    light=bpy.context.object
    light.data.energy=power
    light.data.size=size*.001
    light.data.color=color
    orient(light,(0,0,0))
bpy.ops.object.camera_add(location=mm((57,-92,85)))
cam=scene.camera=bpy.context.object
cam.data.clip_start=.0001
cam.data.lens=46
orient(cam,(0,0,-2))
scene.render.filepath='//../checks/plate.png'
bpy.ops.wm.save_as_mainfile(filepath=str(root/'render/plate.blend'))
start=time.perf_counter()
bpy.ops.render.render(write_still=True)
(root/'checks/optix.json').write_text(json.dumps(dict(version=bpy.app.version_string,device=gpu,backend='OPTIX',samples=scene.cycles.samples,seconds=time.perf_counter()-start),indent=2))
