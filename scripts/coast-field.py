"""Build the vegetation, stones and ground layers of the inland coast.

  python scripts/coast-field-fetch.py
  blender --background --factory-startup --python scripts/coast-field.py
  python scripts/coast-ground.py

Reads the CC0 scans in build/source and writes
  lab/tide/harbor/coast-field.glb   shrubs, tufts and stones, metres, Y up
  lab/tide/harbor/coast-cards.png   colour + alpha of the distant shrub cards
  authoring/coast-field.blend       editable result of the reduction
Dense shrub crowns are thinned leaf by leaf: a random share of the separate
leaves is kept and enlarged about its own centre, so the silhouette survives.
"""
import bpy, bmesh, math, random, sys
from pathlib import Path
from mathutils import Vector, Matrix
ROOT = Path(__file__).resolve().parents[1]
SRC, OUT = ROOT / "build/source", ROOT / "lab/tide/harbor"
random.seed(11)
LOG = open(ROOT / "build/coast-field.log", "w", encoding="utf8", buffering=1)
def print(*a): LOG.write(" ".join(map(str, a)) + "\n")
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

def bring(name):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(SRC / name / f"{name}.gltf"))
    found = {o.name: o for o in bpy.data.objects if o not in before and o.type == "MESH"}
    for o in found.values():
        o.data.transform(o.matrix_world); o.parent = None; o.matrix_world = Matrix()
        lo = [min(v.co[i] for v in o.data.vertices) for i in range(3)]; hi = [max(v.co[i] for v in o.data.vertices) for i in range(3)]
        o.data.transform(Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, 0)))
    leaf = SRC / name / "leaf.png"
    if leaf.exists():  # one masked material per plant
        im = bpy.data.images.load(str(leaf)); im.name = name + "_leaf"
        m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree; b = n.nodes["Principled BSDF"]; b.inputs["Roughness"].default_value = .8
        t = n.nodes.new("ShaderNodeTexImage"); t.image = im; n.links.new(t.outputs[0], b.inputs["Base Color"]); n.links.new(t.outputs[1], b.inputs["Alpha"])
        for o in found.values():
            o.data.materials.clear(); o.data.materials.append(m)
            for p in o.data.polygons: p.material_index = 0
    return found

def thin(o, target, name):
    """Keep about `target` triangles by dropping whole leaves, never by collapsing them."""
    o.data = o.data.copy()
    bm = bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table()
    seen, islands = set(), []
    for f in bm.faces:
        if f.index in seen: continue
        stack, part = [f], []
        seen.add(f.index)
        while stack:
            g = stack.pop(); part.append(g)
            for e in g.edges:
                for n in e.link_faces:
                    if n.index not in seen: seen.add(n.index); stack.append(n)
        islands.append(part)
    total = sum(len(f.verts) - 2 for f in bm.faces)
    # Large connected parts are the trunk and branches.
    leaves = [p for p in islands if len(p) < 60]; wood = [p for p in islands if len(p) >= 60]
    leaf_tris = sum(len(f.verts) - 2 for p in leaves for f in p)
    budget = max(200, target * .86); share = min(1, budget / max(1, leaf_tris)); grow = min(2.6, share ** -.5 * .93)
    dead = []
    for p in leaves:
        if random.random() > share: dead += p; continue
        vs = {v for f in p for v in f.verts}; c = sum((v.co for v in vs), Vector()) / len(vs)
        k = grow * random.uniform(.86, 1.14)
        for v in vs: v.co = c + (v.co - c) * k
    bmesh.ops.delete(bm, geom=dead, context="FACES")
    bm.to_mesh(o.data); bm.free()
    wood_tris = total - leaf_tris
    print(name, "source", total, "islands", len(islands), "leaf share", round(share, 3), "wood", wood_tris)
    if wood_tris > target * .35:
        g = o.vertex_groups.new(name="wood"); o.data.update()
        bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); idx = set(); seen = set()
        for v in bm.verts:
            if v.index in seen: continue
            stack, part = [v], []; seen.add(v.index)
            while stack:
                a = stack.pop(); part.append(a.index)
                for e in a.link_edges:
                    b = e.other_vert(a)
                    if b.index not in seen: seen.add(b.index); stack.append(b)
            if len(part) >= 40: idx.update(part)
        bm.free(); g.add(list(idx), 1, "REPLACE")
        m = o.modifiers.new("wood", "DECIMATE"); m.vertex_group = "wood"; m.ratio = max(.05, (leaf_tris * share + target * .2) / (leaf_tris * share + wood_tris))
        bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier=m.name); o.vertex_groups.clear()
    o.name = o.data.name = name
    print("  ->", sum(len(p.vertices) - 2 for p in o.data.polygons))
    return o

def reduce(o, target, name, scale=1.0):
    o.data = o.data.copy(); o.data.transform(Matrix.Scale(scale, 4))
    n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    m = o.modifiers.new("lod", "DECIMATE"); m.ratio = min(1, target / n)
    bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier=m.name)
    for p in o.data.polygons: p.use_smooth = True
    o.name = o.data.name = name
    print(name, n, "->", sum(len(p.vertices) - 2 for p in o.data.polygons)); return o

lucida, burch, rooibos = bring("searsia_lucida"), bring("searsia_burchellii"), bring("wild_rooibos_bush")
def pick(d, part): return next(o for n, o in d.items() if part in n)
# Full-resolution masters are photographed for the distant cards first.
g1, g2 = bring("grass_medium_01"), bring("grass_medium_02")
masters = [pick(lucida, "lucida_a"), pick(lucida, "lucida_c"), pick(burch, "medium"), pick(rooibos, "bush_a"),
           pick(g1, "_mid_c"), pick(g1, "_tall_c"), pick(g2, "_02_c"), pick(g2, "_02_a")]
everything = [o for o in bpy.data.objects if o.type == "MESH"]
CARD = 384
def photograph():
    scene.render.engine = "BLENDER_EEVEE" if "BLENDER_EEVEE" in {e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items} else "BLENDER_EEVEE_NEXT"
    scene.render.film_transparent = True; scene.render.image_settings.file_format = "PNG"; scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = "Standard"; scene.render.resolution_x = scene.render.resolution_y = CARD
    world = scene.world or bpy.data.worlds.new("w"); scene.world = world; world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1); world.node_tree.nodes["Background"].inputs[1].default_value = .62
    sun = bpy.data.objects.new("top", bpy.data.lights.new("top", "SUN")); sun.data.energy = 1.5; sun.data.angle = .9; sun.rotation_euler = (.25, .1, 0); scene.collection.objects.link(sun)
    cam = bpy.data.objects.new("card", bpy.data.cameras.new("card")); cam.data.type = "ORTHO"; scene.collection.objects.link(cam); scene.camera = cam
    sheet = bpy.data.images.new("cards", CARD * 4, CARD * 4, alpha=True); px = [0.0] * (CARD * CARD * 16 * 4)
    for o in everything: o.hide_render = True
    boxes = []
    for i, o in enumerate(masters):
        o.hide_render = False
        r = max(math.hypot(v.co.x, v.co.y) for v in o.data.vertices); h = max(v.co.z for v in o.data.vertices); size = max(2 * r, h) * 1.02
        boxes.append((size, h)); cam.data.ortho_scale = size
        for side in range(2):
            a = side * math.pi / 2; cam.location = (math.sin(a) * 20, -math.cos(a) * 20, size / 2); cam.rotation_euler = (math.pi / 2, 0, a)
            path = ROOT / f"build/ground/card-{i}-{side}.png"; scene.render.filepath = str(path); bpy.ops.render.render(write_still=True)
            im = bpy.data.images.load(str(path)); p = list(im.pixels)
            for y in range(CARD):
                k = ((y + (side + i // 4 * 2) * CARD) * CARD * 4 + i % 4 * CARD) * 4; px[k:k + CARD * 4] = p[y * CARD * 4:(y + 1) * CARD * 4]
        o.hide_render = True
    sheet.pixels = px; sheet.filepath_raw = str(ROOT / "build/ground/coast-cards.png"); sheet.file_format = "PNG"; sheet.save()
    print("CARD SIZES", boxes)
(ROOT / "build/ground").mkdir(parents=True, exist_ok=True)
if "--keep-cards" not in sys.argv: photograph()

keep = [thin(pick(lucida, "lucida_a"), 17000, "lentisk_a"), thin(pick(lucida, "lucida_c"), 14000, "lentisk_b"),
        thin(pick(burch, "medium"), 16000, "scrub_a"), thin(pick(rooibos, "bush_a"), 4600, "broom_a")]
keep += [reduce(pick(g1, "_mid_c"), 520, "tuft_a"), reduce(pick(g1, "_tall_c"), 330, "tuft_b"), reduce(pick(g2, "_02_c"), 620, "tuft_c"), reduce(pick(g2, "_02_a"), 420, "tuft_d")]
rocks, stones = bring("namaqualand_rocks_01"), bring("namaqualand_stones_01")
for part, name, n in (("_a", "rock_a", 1300), ("_b", "rock_b", 1300), ("_c", "rock_c", 1200), ("_d", "rock_d", 1200)): keep.append(reduce(pick(rocks, "02" + part), n, name))
# Low hulls carry the walking and climbing contact of the boulders.
for part in "abcd":
    source = next(o for o in keep if o.name == "rock_" + part); hull = source.copy(); scene.collection.objects.link(hull); keep.append(reduce(hull, 110, "hull_" + part)); hull.data.materials.clear()
for part, name, n in (("_a", "stone_a", 160), ("_d", "stone_b", 140), ("_e", "stone_c", 150)): keep.append(reduce(pick(stones, "01" + part), n, name))
for o in list(bpy.data.objects):
    if o not in keep: bpy.data.objects.remove(o, do_unlink=True)
for i, o in enumerate(keep):
    print("SIZE", o.name, [round(d, 3) for d in o.dimensions], [m.name for m in o.data.materials]); o.hide_render = False
# Textures are shipped once per scan at the size the closest view can resolve.
limit = {"searsia": 1024, "wild": 512, "grass": 1024, "nama": 512}
for im in bpy.data.images:
    if not im.has_data and not im.filepath: continue
    s = next((v for k, v in limit.items() if im.name.startswith(k)), 512)
    if "nor" in im.name or "arm" in im.name: s //= 2
    if im.size[0] > s: im.scale(s, s)
for m in bpy.data.materials:  # roughness is set in the web material
    if not m.node_tree: continue
    for l in list(m.node_tree.links):
        if l.to_socket.name in ("Roughness", "Metallic"): m.node_tree.links.remove(l)
for o in keep: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(OUT / "coast-field.glb"), use_selection=True, export_image_format="WEBP", export_image_quality=82, export_tangents=False, export_apply=True, export_yup=True)
for i, o in enumerate(keep): o.location.x = i * 3.2
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "authoring/coast-field.blend"), compress=True)
print("DONE", (OUT / "coast-field.glb").stat().st_size)

