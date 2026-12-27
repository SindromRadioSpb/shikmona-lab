"""Export the station interior once in metres, with its table surface at the origin."""
import bpy,math
from mathutils import Vector,Matrix
from pathlib import Path
p=Path(__file__).resolve().parents[3]
out=p/'lab/tide/world';out.mkdir(exist_ok=True)
s=bpy.context.scene
try:
    room=next(o for o in s.objects if o.name.startswith('Sheltered field station'))
    rig=next(o for o in s.objects if o.name.startswith('Working shaft and indicator'))
    top=next(o for o in room.children if o.name=='Granite')
    anchor=Vector((rig.location.x,rig.location.y,top.location.z+top.dimensions.z/2))
    basis=Matrix.Translation(-anchor)@room.matrix_world.inverted()
    deps=bpy.context.evaluated_depsgraph_get()
    mats={}
    def material(src):
        name=src.name if src else 'iron'
        if name in mats:return mats[name]
        m=bpy.data.materials.new('Workshop / '+name);m.use_nodes=True;bs=next((n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'),None)
        if bs is None:
            bs=m.node_tree.nodes.new('ShaderNodeBsdfPrincipled');outNode=m.node_tree.nodes.new('ShaderNodeOutputMaterial');m.node_tree.links.new(bs.outputs[0],outNode.inputs[0])
        old=src.node_tree.nodes.get('Principled BSDF') if src and src.use_nodes else None
        if old:
            for k in ['Base Color','Metallic','Roughness','Emission Color','Emission Strength']:
                bs.inputs[k].default_value=old.inputs[k].default_value
        tex=next((n.image for n in src.node_tree.nodes if n.type=='TEX_IMAGE' and n.image),None) if src and src.use_nodes else None
        if tex:
            n=m.node_tree.nodes.new('ShaderNodeTexImage');n.image=tex;m.node_tree.links.new(n.outputs[0],bs.inputs['Base Color'])
        mats[name]=m;return m
    copies=[]
    for o in list(room.children):
        if o.type not in ('MESH','CURVE','FONT') or o.name.startswith(('Bead','Rain trails','Seaward pane','Sloped overhead pane','Glass bell','Window wire')):continue
        obj=o.evaluated_get(deps)
        mesh=bpy.data.meshes.new_from_object(obj)
        mesh.transform(basis@o.matrix_world)
        if o.name=='Floor':
            for v in mesh.vertices:
                x=max(-2.66,min(3.03,v.co.x+anchor.x))
                v.co.x=x-anchor.x
                v.co.y=min(v.co.y,1.75+.39*x-anchor.y)
        for i,src in enumerate(list(mesh.materials)):mesh.materials[i]=material(src)
        uv=mesh.uv_layers.active or mesh.uv_layers.new()
        for f in mesh.polygons:
            name=mesh.materials[f.material_index].name if mesh.materials else ''
            factor=6.8 if 'granite' in name.lower() else 2.1 if 'oak' in name.lower() else .68 if 'plaster' in name.lower() else 4.
            a=max(range(3),key=lambda i:abs(f.normal[i]))
            for j in f.loop_indices:
                v=mesh.vertices[mesh.loops[j].vertex_index].co
                uv.data[j].uv=(v[1 if a==0 else 0]*factor,v[1 if a==2 else 2]*factor)
        n=bpy.data.objects.new('Room '+o.name,mesh);s.collection.objects.link(n);copies.append(n)
    bpy.ops.object.select_all(action='DESELECT')
    for o in copies:o.select_set(True)
    bpy.context.view_layer.objects.active=copies[0]
    bpy.ops.object.join()
    bpy.context.object.name='Marine workshop and granite table'
    bpy.ops.export_scene.gltf(filepath=str(out/'room.glb'),export_format='GLB',use_selection=True,export_yup=True,export_cameras=False)
    for o in list(s.objects):
        owner=o
        while owner.parent:owner=owner.parent
        if owner==room or o.name.startswith('Marine workshop and granite table'):o.hide_render=True
    cam=bpy.data.cameras.new('Sea surround');o=bpy.data.objects.new('Sea surround',cam);s.collection.objects.link(o)
    o.matrix_world=room.matrix_world@Matrix.Translation(anchor+Vector((0,0,.37)))@Matrix.Rotation(math.pi/2,4,'X')
    cam.type='PANO';cam.panorama_type='EQUIRECTANGULAR';cam.clip_end=3000;s.camera=o
    s.render.engine='CYCLES';s.cycles.samples=6;s.cycles.use_denoising=True
    s.render.resolution_x=3072;s.render.resolution_y=1536;s.render.resolution_percentage=100
    s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=91;s.render.filepath=str(out/'shikmona.jpg')
    bpy.ops.render.render(write_still=True)
except Exception:
    import traceback
    (p/'build/world-export.log').write_text(traceback.format_exc(),'utf8')
    raise
