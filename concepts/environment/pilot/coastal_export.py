"""Export the existing Shikmona reef, beach and vegetation, in the same frame as IOLR.glb."""
import bpy
from pathlib import Path
from mathutils import Matrix,Vector
p=Path(__file__).resolve().parents[3]
s=bpy.context.scene
bpy.ops.object.select_all(action='DESELECT')
deps=bpy.context.evaluated_depsgraph_get()
for prefix,color in [('Shingle and low dunes',(.22,.19,.145)),('Kurkar ledges',(.29,.24,.16)),('Low coastal scrub',(.12,.15,.07))]:
    o=next(o for o in s.objects if o.name.startswith(prefix))
    m=bpy.data.meshes.new_from_object(o.evaluated_get(deps))
    m.transform(Matrix.Translation((5,-111,0))@o.matrix_world)
    m.materials.clear()
    mat=bpy.data.materials.new(prefix);mat.diffuse_color=(*color,1);m.materials.append(mat)
    obj=bpy.data.objects.new(prefix+' shore',m);s.collection.objects.link(obj);obj.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(p/'lab/tide/harbor/shore.glb'),export_format='GLB',use_selection=True,export_yup=True)
