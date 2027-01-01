"""Reduce one scanned boulder to a beach stone with three levels of detail.

  python scripts/shore-stones-fetch.py
  node scripts/gpu-run.mjs blender-launcher.exe --background --factory-startup \
       --python-exit-code 1 --python scripts/shore-stones.py -- 0        (0 to 7)
  python scripts/shore-stones-pack.py

The CC0 scans supply broken faces. Honeycomb weathering of the local kurkar
(photographs 010, 120, 154) is sculpted with seeded cellular noise before the
normal, occlusion and colour are baked on OptiX to the reduced mesh."""
import sys
from pathlib import Path
import bpy
import numpy as np
from mathutils import Vector, noise
ROOT = Path(__file__).resolve().parents[1]; SRC = ROOT / "build/stones"; OUT = SRC / "out"; OUT.mkdir(exist_ok=True)
k = int(sys.argv[sys.argv.index("--") + 1]); LOG = open(OUT / f"{k}.log", "w"); say = lambda *a: (print(*a, file=LOG), LOG.flush())
# model, which of its meshes, pit depth, pit frequency, height against the longest side
STONES = [("namaqualand_boulder_03", 0, .016, 9), ("namaqualand_boulder_04", 0, .024, 8), ("namaqualand_boulder_05", 0, .020, 11), ("namaqualand_boulders_01", 0, .034, 7),
          ("namaqualand_boulders_01", 1, .014, 12), ("rock_09", 0, .030, 8), ("boulder_01", 0, .008, 14), ("moon_rock_01", 0, .030, 8)]
import traceback; sys.excepthook = lambda *e: say("".join(traceback.format_exception(*e)))
name, which, depth, freq = STONES[k]
bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=str(SRC / name / f"{name}.gltf"))
meshes = sorted((o for o in scene.objects if o.type == "MESH"), key=lambda o: o.name); say([(o.name, len(o.data.polygons)) for o in meshes])
high = meshes[which if len(meshes) > 1 else 0]
high.data.transform(high.matrix_world); high.parent = None; high.matrix_world.identity()
for o in list(scene.objects):
    if o != high: bpy.data.objects.remove(o)
def arrays(me):
    p = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", p); return p.reshape(-1, 3)
p = arrays(high.data); lo, hi = p.min(0), p.max(0); scale = 2 / (hi - lo).max(); say("size", hi - lo)
high.data.vertices.foreach_set("co", ((p - (lo + hi) / 2) * scale).ravel()); high.data.update()
if name == "boulder_01":  # exported with every face separate
    import bmesh; bm = bmesh.new(); bm.from_mesh(high.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0008); bm.to_mesh(high.data); bm.free()
def select(*obs):
    for o in scene.objects: o.select_set(o in obs)
    bpy.context.view_layer.objects.active = obs[-1]
select(high)
while len(high.data.polygons) < 90000:
    m = high.modifiers.new("s", "SUBSURF"); m.levels = 1; m.subdivision_type = "SIMPLE" if len(high.data.polygons) > 40000 else "CATMULL_CLARK"; bpy.ops.object.modifier_apply(modifier="s")
p = arrays(high.data); n = np.empty_like(p).ravel(); high.data.vertex_normals.foreach_get("vector", n); n = n.reshape(-1, 3)
off = Vector((3.1 * k, 7.7, -2.3 * k)); step = lambda x, a, b: max(0., min(1., (x - a) / (b - a))) ** 2 * (3 - 2 * max(0., min(1., (x - a) / (b - a))))
cut = np.zeros(len(p), np.float32)
for i, co in enumerate(p):
    v = Vector(co); warp = v + .09 * noise.noise_vector(v * 3 + off)
    field = step(noise.noise(v * 1.5 + off) + .35 * noise.noise(v * 4 + off), -.12, .34)
    a = noise.voronoi(warp * freq + off)[0][0]; b = noise.voronoi(warp * freq * 2.6 - off)[0][0]
    cut[i] = -depth * (field * (1 - step(a, .10, .46)) + .42 * (.35 + .65 * field) * (1 - step(b, .10, .48))) + .10 * depth * noise.noise(v * 31)
high.data.vertices.foreach_set("co", (p + n * cut[:, None]).ravel()); high.data.update(); high.data.polygons.foreach_set("use_smooth", np.ones(len(high.data.polygons), bool)); say("high", len(high.data.polygons))

def reduce(src, tris, title):
    o = src.copy(); o.data = src.data.copy(); o.name = title; scene.collection.objects.link(o); select(o)
    d = o.modifiers.new("d", "DECIMATE"); d.ratio = tris / sum(len(f.vertices) - 2 for f in o.data.polygons); d.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier="d"); return o
low = reduce(high, 2200, "low"); low.data.materials.clear()
while len(low.data.uv_layers): low.data.uv_layers.remove(low.data.uv_layers[0])
# Unwrap a relaxed copy of the shape: broad charts instead of one per chip.
rest = arrays(low.data); select(low); m = low.modifiers.new("r", "SMOOTH"); m.factor = .5; m.iterations = 30; bpy.ops.object.modifier_apply(modifier="r")
low.data.uv_layers.new(name="uv"); bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.smart_project(angle_limit=1.22, island_margin=.012, correct_aspect=True, scale_to_bounds=True); bpy.ops.object.mode_set(mode="OBJECT"); low.data.vertices.foreach_set("co", rest.ravel()); low.data.update()
mid = reduce(low, 420, "mid"); far = reduce(mid, 110, "far")
for title, o in (("low", low), ("mid", mid), ("far", far)):
    me = o.data; me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool)); me.update(); me.calc_loop_triangles(); uv = me.uv_layers[0].data
    seen = {}; pos, nor, tex, idx = [], [], [], []
    for t in me.loop_triangles:
        for l in t.loops:
            v = me.loops[l].vertex_index; q = (v, round(uv[l].uv.x * 8191), round(uv[l].uv.y * 8191))
            if q not in seen: seen[q] = len(pos); pos.append(me.vertices[v].co[:]); nor.append(me.vertices[v].normal[:]); tex.append(uv[l].uv[:])
            idx.append(seen[q])
    np.savez(OUT / f"{k}-{title}.npz", p=np.array(pos, np.float32), n=np.array(nor, np.float32), uv=np.array(tex, np.float32), i=np.array(idx, np.uint16)); say(title, len(idx) // 3, "triangles", len(pos), "vertices")

prefs = bpy.context.preferences.addons["cycles"].preferences if "cycles" in bpy.context.preferences.addons else None
if not prefs: bpy.ops.preferences.addon_enable(module="cycles"); prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "OPTIX"; prefs.get_devices()
for d in prefs.devices: d.use = d.type == "OPTIX"
scene.render.engine = "CYCLES"; scene.cycles.device = "GPU"; scene.cycles.seed = 1 + k; scene.cycles.use_adaptive_sampling = False
world = bpy.data.worlds.new("w"); scene.world = world
mat = bpy.data.materials.new("bake"); mat.use_nodes = True; low.data.materials.append(mat)
mid.hide_render = far.hide_render = True
select(high, low); b = scene.render.bake; b.use_selected_to_active = True; b.cage_extrusion = .05; b.max_ray_distance = .11; b.margin = 24
for kind, job, samples in (("normal", "NORMAL", 24), ("colour", "DIFFUSE", 24), ("ao", "AO", 160)):
    im = bpy.data.images.new(kind, 1536, 1536, float_buffer=True, is_data=True); t = mat.node_tree.nodes.new("ShaderNodeTexImage"); t.image = im; mat.node_tree.nodes.active = t
    scene.cycles.samples = samples
    if kind == "ao": world.light_settings.distance = .55
    bpy.ops.object.bake(type=job, pass_filter={"COLOR"} if job == "DIFFUSE" else set())
    a = np.empty(1536 * 1536 * 4, np.float32); im.pixels.foreach_get(a); np.save(OUT / f"{k}-{kind}.npy", a.reshape(1536, 1536, 4)[..., :3].astype(np.float16)); say(kind, a.reshape(-1, 4).mean(0))
say("ok")
