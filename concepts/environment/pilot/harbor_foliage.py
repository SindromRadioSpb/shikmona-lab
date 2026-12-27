"""Render overcast cutouts from CC0 Poly Haven vegetation for the distant hillside.
Run with blender-launcher -b --factory-startup -P concepts/environment/pilot/harbor_foliage.py
"""
from pathlib import Path
import bpy, json, urllib.request as web, concurrent.futures, math
from mathutils import Vector
root=Path(__file__).resolve().parents[3]
cache=root/'build/harbor-geodata/foliage'
out=root/'lab/tide/harbor'
def request(url):
 return web.urlopen(web.Request(url,headers={'User-Agent':'MetrologyLab educational visualization'}),timeout=45).read()
def source(name):
 dest=cache/name
 dest.mkdir(parents=True,exist_ok=True)
 listing=json.loads(request(f'https://api.polyhaven.com/files/{name}'))['gltf']['1k']['gltf']
 def fetch(item):
  path,entry=item
  target=dest/path
  if not target.is_file():
   target.parent.mkdir(parents=True,exist_ok=True)
   target.write_bytes(request(entry['url']))
 with concurrent.futures.ThreadPoolExecutor(5) as pool:
  list(pool.map(fetch,[('object.gltf',listing),*listing['include'].items()]))
 return dest/'object.gltf'
for name in ('tree_small_02','shrub_02'):
 filepath=source(name)
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.import_scene.gltf(filepath=str(filepath))
 scene=bpy.context.scene
 verts=[o.matrix_world@Vector(p) for o in scene.objects if o.type=='MESH' for p in o.bound_box]
 low=Vector([min(p[i] for p in verts) for i in range(3)]);high=Vector([max(p[i] for p in verts) for i in range(3)])
 center=(low+high)*.5
 scene.render.engine='CYCLES';scene.cycles.samples=10;scene.cycles.use_denoising=True
 scene.render.resolution_x=384;scene.render.resolution_y=384;scene.render.resolution_percentage=100
 scene.render.film_transparent=True;scene.render.image_settings.color_mode='RGBA'
 world=bpy.data.worlds.new('Overcast');world.use_nodes=True;scene.world=world
 w=world.node_tree.nodes.get('Background');w.inputs[1].default_value=.85
 tex=world.node_tree.nodes.new('ShaderNodeTexEnvironment');tex.image=bpy.data.images.load(str(out/'overcast.hdr'))
 world.node_tree.links.new(tex.outputs['Color'],w.inputs[0])
 bpy.ops.object.camera_add();cam=bpy.context.object;scene.camera=cam;cam.data.type='ORTHO'
 for i,az in enumerate([.42,1.93]):
  toward=Vector((math.cos(az),math.sin(az),.055)).normalized()
  cam.location=center+toward*max(high-low)*1.9;cam.rotation_euler=(-toward).to_track_quat('-Z','Y').to_euler()
  cam.data.ortho_scale=max(high.z-low.z,high.x-low.x,high.y-low.y)*1.1
  scene.render.filepath=str(cache/f'{name}-{i}.png');bpy.ops.render.render(write_still=True)
