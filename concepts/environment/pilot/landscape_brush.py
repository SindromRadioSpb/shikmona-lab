"""Make an overcast atlas of two low scrub specimens. Run using Blender in background.
Uses the CC0 Poly Haven Wild Rooibos Bush as a visual proxy for woody scrub."""
import bpy,math,json,urllib.request as web,concurrent.futures
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parents[3]
name='wild_rooibos_bush';dest=root/'build/harbor-geodata/foliage'/name
dest.mkdir(exist_ok=True,parents=True)
def request(url):return web.urlopen(web.Request(url,headers={'User-Agent':'MetrologyLab educational visualization'}),timeout=30).read()
info=json.loads(request('https://api.polyhaven.com/files/'+name));entry=info['gltf']['1k']['gltf']
def fetch(item):
 path,record=item;target=dest/path
 if not target.is_file():target.parent.mkdir(exist_ok=True,parents=True);target.write_bytes(request(record['url']))
with concurrent.futures.ThreadPoolExecutor(4) as pool:list(pool.map(fetch,[('object.gltf',entry),('textures/leaf-alpha.png',info['Alpha']['1k']['png']),*entry['include'].items()]))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(dest/'object.gltf'))
scene=bpy.context.scene
specimens=[o for o in scene.objects if o.type=='MESH']
alpha=bpy.data.images.load(str(dest/'textures/leaf-alpha.png'));alpha.colorspace_settings.name='Non-Color'
for m in bpy.data.materials:
 if 'twigs' in m.name or 'leaves' in m.name:
  node=m.node_tree.nodes.new('ShaderNodeTexImage');node.image=alpha
  bsdf=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
  m.node_tree.links.new(node.outputs['Color'],bsdf.inputs['Alpha'])
scene.render.engine='CYCLES';scene.cycles.samples=10;scene.cycles.use_denoising=True
scene.render.resolution_x=384;scene.render.resolution_y=384;scene.render.resolution_percentage=100
scene.render.film_transparent=True;scene.render.image_settings.color_mode='RGBA'
world=bpy.data.worlds.new('Sky');world.use_nodes=True;scene.world=world
bg=world.node_tree.nodes.get('Background');bg.inputs[1].default_value=1.15
hdr=world.node_tree.nodes.new('ShaderNodeTexEnvironment');hdr.image=bpy.data.images.load(str(root/'lab/tide/harbor/overcast.hdr'))
world.node_tree.links.new(hdr.outputs[0],bg.inputs[0])
bpy.ops.object.camera_add();cam=bpy.context.object;scene.camera=cam;cam.data.type='ORTHO'
for i,obj in enumerate([next(o for o in specimens if o.name.endswith('_a')),next(o for o in specimens if o.name.endswith('_c'))]):
 for o in specimens:o.hide_render=o!=obj
 verts=[obj.matrix_world@Vector(p) for p in obj.bound_box]
 lo=Vector([min(v[k] for v in verts) for k in range(3)]);hi=Vector([max(v[k] for v in verts) for k in range(3)])
 d=Vector((.81,.57,.075)).normalized();cam.location=(lo+hi)*.5+d*max(hi-lo)*2.4
 cam.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler()
 cam.data.ortho_scale=max(hi-lo)*1.12
 scene.render.filepath=str(dest/f'brush-{i}.png');bpy.ops.render.render(write_still=True)