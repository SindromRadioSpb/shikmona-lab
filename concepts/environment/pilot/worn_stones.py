"""Preserve the surveyed model's apron placements and erode their exposed edges for close viewing."""
from pathlib import Path
import bpy,bmesh,math
from mathutils import Vector,noise
root=Path(__file__).resolve().parents[3]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root/'lab/tide/harbor/campus.glb'))
rock=next(o for o in bpy.context.scene.objects if o.type=='MESH' and 'littoral' in o.name.lower())
bm=bmesh.new();bm.from_mesh(rock.data)
bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.00008)
bm.normal_update()
edges=[e for e in bm.edges if len(e.link_faces)==2 and e.calc_face_angle(0)>.28]
bmesh.ops.bevel(bm,geom=edges,offset=.145,segments=4,profile=.56,affect='EDGES',clamp_overlap=True)
bm.normal_update()
for v in bm.verts:
    pos=v.co.copy()
    broad=noise.noise(pos*.92)
    pores=noise.noise(pos*3.95+Vector((9.,2.,-4.)))
    v.co+=v.normal*(.082*broad+.024*pores)
    v.co.z-=.105+.10*max(0.,broad)
for face in bm.faces:face.smooth=True
bm.normal_update();bm.to_mesh(rock.data);bm.free()
rock.name='Wave-worn kurkar apron'
rock.data.materials.clear()
mat=bpy.data.materials.new('rockWet shore stone');mat.diffuse_color=(.36,.31,.22,1)
rock.data.materials.append(mat)
for face in rock.data.polygons:face.material_index=0
bpy.ops.object.select_all(action='DESELECT');rock.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(root/'lab/tide/harbor/worn-stones.glb'),export_format='GLB',use_selection=True,export_yup=True,export_texcoords=False,export_vertex_color='NONE')
