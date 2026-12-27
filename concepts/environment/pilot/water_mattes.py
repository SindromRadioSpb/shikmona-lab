# Called by instrument_plates.py in "water" mode after camera setup.
from bpy_extras.object_utils import world_to_camera_view
import numpy as np
folder=root/'build/tide-cameras';folder.mkdir(parents=True,exist_ok=True)
s.view_settings.view_transform='Standard';s.view_settings.look='None';s.view_settings.exposure=0
s.cycles.samples=2;s.cycles.use_denoising=False
for m in bpy.data.materials:
    if m.library:continue
    m.use_nodes=True
    tree=m.node_tree
    tree.nodes.clear()
    out=tree.nodes.new('ShaderNodeOutputMaterial');em=tree.nodes.new('ShaderNodeEmission')
    col=(1,1,1,1) if m in list(bpy.data.objects['Winter Mediterranean / wind sea'].data.materials) else (0,0,0,1)
    em.inputs[0].default_value=col;tree.links.new(em.outputs[0],out.inputs[0])
for ob in s.objects:
    if ob.name.startswith(('Bead','Rain trails','Sloped overhead pane','Seaward pane')):ob.hide_render=True
s.world.color=(0,0,0);s.world.use_nodes=False
s.render.image_settings.file_format='PNG';s.render.resolution_percentage=100
points=[Vector((x,y,0)) for x,y in [(-4,23),(6,23),(6,39),(-4,39)]]
corners={}
for key,cam in {'source':get('01 ·'),**poses}.items():
    if key=='hall':continue
    s.render.resolution_x=640;s.render.resolution_y=360;s.camera=cam
    for name in ['Needle','SmallHand','Plunger','Shaft']:
        for ob in bpy.data.objects[name].children_recursive:ob.hide_render=(key!='source')
    bpy.context.view_layer.update()
    projected=[world_to_camera_view(s,cam,p) for p in points]
    corners[key]=[[p.x*640,(1.-p.y)*360] for p in projected]
    s.render.filepath=str(folder/(key+'.png'));bpy.ops.render.render(write_still=True)
(folder/'projection.json').write_text(json.dumps(corners),'utf8')
