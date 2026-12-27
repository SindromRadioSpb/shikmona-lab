"""Coverage of the stationary interior, for combining animated exterior and the finished interior plate."""
import bpy
from pathlib import Path
try:
    s=bpy.context.scene
    folder=Path(__file__).resolve().parents[3]/'build'
    s.camera=next(o for o in s.objects if o.name.startswith('01 ·'))
    s.frame_set(1)
    # The direct environment must remain white through every sea-facing opening.
    black=bpy.data.materials.new('Interior holdback');black.use_nodes=True
    tree=black.node_tree;tree.nodes.clear()
    out=tree.nodes.new('ShaderNodeOutputMaterial');node=tree.nodes.new('ShaderNodeEmission');node.inputs[0].default_value=(0,0,0,1);tree.links.new(node.outputs[0],out.inputs[0])
    for o in s.objects:
        owner=o
        while owner.parent:owner=owner.parent
        keep=owner.name.startswith('Sheltered field station')
        if o.type=='CAMERA':continue
        if not keep or o.name.startswith(('Bead','Rain trails','Sloped overhead pane','Seaward pane')):
            o.hide_render=True
    s.view_layers[0].material_override=black
    s.world=bpy.data.worlds.new('White beyond window');s.world.use_nodes=True
    tree=s.world.node_tree;tree.nodes.clear();bg=tree.nodes.new('ShaderNodeBackground');bg.inputs[0].default_value=(1,1,1,1);bg.inputs[1].default_value=1
    wo=tree.nodes.new('ShaderNodeOutputWorld');tree.links.new(bg.outputs[0],wo.inputs['Surface'])
    s.view_settings.view_transform='Standard';s.view_settings.look='None';s.view_settings.exposure=0
    s.render.engine='CYCLES';s.cycles.samples=2;s.cycles.use_denoising=False
    s.render.resolution_x=1280;s.render.resolution_y=720;s.render.resolution_percentage=100
    s.render.image_settings.file_format='PNG';s.render.filepath=str(folder/'tide-window-mask.png')
    bpy.ops.render.render(write_still=True)
except Exception:
    import traceback
    (Path(__file__).resolve().parents[3]/'build/tide-mask-error.txt').write_text(traceback.format_exc(),encoding='utf8')
    raise
