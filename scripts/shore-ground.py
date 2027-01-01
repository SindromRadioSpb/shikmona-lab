"""Model four square metres of the Shikmona strand and photograph them from above.

  node scripts/gpu-run.mjs blender-launcher.exe --background --factory-startup \
       --python-exit-code 1 --python scripts/shore-ground.py -- hash|drift|grit|mixed

No photograph is used: every pebble, chip and valve is a mesh, sizes and hues
are estimated by eye from views 162, 010, 120 and 196. Each tile wraps in both
directions. Cycles on OptiX writes colour, normal and height to build/shore;
scripts/shore-ground-pack.py turns them into the atlas of the beach shader."""
import sys, math
from pathlib import Path
import bpy
import numpy as np
from mathutils import Vector, noise
ROOT = Path(__file__).resolve().parents[1]; OUT = ROOT / "build/shore"; OUT.mkdir(parents=True, exist_ok=True)
name = sys.argv[sys.argv.index("--") + 1]
LOG = open(OUT / f"{name}.log", "w"); say = lambda *a: (print(*a, file=LOG), LOG.flush())
# metres, seed, [count, smallest and largest half length, share of (pebble, chip, valve, flake), lift, palette]
TILES = {
    "hash": (1.2, 162, [(150000, .0016, .0034, (.3, .7, 0, 0), 0, "grit"), (17000, .0035, .0065, (.18, .30, .17, .35), .25, "shell"),
                        (6200, .0065, .0115, (.26, .22, .25, .27), .40, "shell"), (420, .0115, .020, (.44, .26, .24, .06), .45, "shell")]),
    "drift": (1.5, 1620, [(190000, .0017, .0036, (.3, .7, 0, 0), 0, "grit"), (21000, .004, .0075, (.40, .36, .08, .16), .20, "pebble"),
                          (6800, .0075, .0145, (.62, .24, .07, .07), .38, "pebble"), (1150, .0145, .027, (.76, .22, .02, 0), .45, "pebble"), (70, .027, .042, (.7, .3, 0, 0), .4, "pebble")]),
    "grit": (.8, 120, [(330000, .0009, .0021, (.35, .65, 0, 0), 0, "grit"), (2100, .0022, .0042, (.2, .4, .05, .35), .25, "shell"), (110, .005, .010, (.2, .2, .35, .25), .40, "shell")]),
    "mixed": (1.5, 196, [(480000, .0013, .0029, (.35, .65, 0, 0), 0, "grit"), (9800, .003, .006, (.28, .34, .08, .30), .25, "shell"),
                         (1500, .006, .0125, (.4, .2, .22, .18), .40, "shell"), (110, .0125, .024, (.6, .36, .04, 0), .42, "pebble")]),
}
SIZE, SEED, CLASSES = TILES[name]
rng = np.random.default_rng(SEED)
# sRGB swatches and their weights
PALETTES = {
    "grit": [((196, 178, 150), 4), ((170, 148, 117), 4), ((141, 121, 94), 3), ((216, 205, 184), 3), ((118, 108, 92), 2), ((158, 124, 86), 2), ((92, 84, 72), 1)],
    "shell": [((230, 218, 198), 6), ((214, 196, 168), 5), ((240, 233, 220), 4), ((212, 181, 158), 3), ((188, 166, 136), 3), ((171, 160, 145), 2), ((150, 128, 100), 1), ((122, 114, 104), 1)],
    "pebble": [((214, 199, 172), 5), ((190, 170, 138), 5), ((170, 143, 104), 4), ((230, 220, 203), 4), ((148, 140, 122), 3), ((128, 112, 86), 2), ((108, 104, 97), 2), ((176, 128, 92), 1), ((84, 78, 70), 1)],
}
linear = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)

def mesh(title, verts, faces):
    me = bpy.data.meshes.new(title); me.from_pydata(verts, [], faces); me.update()
    for p in me.polygons: p.use_smooth = True
    return me
def sphere(level):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=level, radius=1); ob = bpy.context.object; me = ob.data
    v = [x.co.copy() for x in me.vertices]; f = [tuple(p.vertices) for p in me.polygons]; bpy.data.objects.remove(ob); return v, f
protos = bpy.data.collections.new("protos"); bpy.context.scene.collection.children.link(protos)
ranges = {}
def proto(kind, k, me):
    ob = bpy.data.objects.new(f"{'abcd'[['pebble', 'chip', 'valve', 'flake'].index(kind)]}{k}", me); protos.objects.link(ob); return ob
def build(kind, k, level=3):
    off = Vector((k * 7.3, k * 3.1, {'pebble': 0, 'chip': 40, 'valve': 80, 'flake': 120}[kind]))
    r = np.random.default_rng(9000 + k + 100 * ord(kind[0]))
    if kind in ("pebble", "chip"):
        v, f = sphere(level); flat, wide = (.52 + .16 * r.random(), .66 + .24 * r.random()); cuts = []
        if kind == "chip":
            for _ in range(9):
                n = Vector(r.normal(size=3)).normalized(); cuts.append((n, .50 + .34 * r.random()))
        out = []
        for p in v:
            q = p.copy()
            for n, d in cuts:
                e = q.dot(n) - d
                if e > 0: q -= n * e * .94
            q *= 1 + .13 * noise.noise(p * 1.3 + off) + (.05 if kind == "pebble" else .08) * noise.noise(p * 4 + off)
            out.append((q.x, q.y * wide, q.z * flat))
        return mesh(kind, out, f)
    # Bivalve: a ribbed fan rising to the umbo, closed underneath by a second skin.
    N, M = 26, 12; out = []; faces = []; broken = kind == "flake"
    span = (.55 + .5 * r.random()) if broken else 1.3; shift = (r.random() - .5) * 1.1 if broken else 0
    for side in (0, 1):
        for j in range(M + 1):
            t = j / M
            if broken: t = .38 + .62 * t
            for i in range(N + 1):
                a = shift + span * (2 * i / N - 1); edge = 1 - .11 * a * a
                rag = (.16 * noise.noise(Vector((a * 3, 0, 5)) + off)) if broken and j == M else 0
                rr = 1.75 * t * edge * (1 + rag); rib = .020 * math.sin(a * 30) * t
                ring = .012 * math.sin(t * 34)
                z = .62 * math.sin(math.pi * min(1, t * .93 + .07)) ** .72 * (1 - .32 * a * a) + rib + ring - side * .09
                out.append((rr * math.cos(a) - .85, rr * math.sin(a) * .92, z * .72))
        base = side * (N + 1) * (M + 1)
        for j in range(M):
            for i in range(N):
                q = base + j * (N + 1) + i; face = (q, q + 1, q + N + 2, q + N + 1); faces.append(face if side else face[::-1])
    return mesh(kind, out, faces)
index = 0
for kind, n in (("pebble", 5), ("chip", 6), ("valve", 3), ("flake", 4)):
    for k in range(n): proto(kind, k, build(kind, k))
    ranges[kind] = (index, n); index += n
# Grains are seen at four pixels across, so a coarse pair is enough for them.
fine = bpy.data.collections.new("fine"); bpy.context.scene.collection.children.link(fine)
for k in range(5):
    ob = bpy.data.objects.new(f"g{k}", build("chip" if k > 1 else "pebble", 20 + k, 2)); fine.objects.link(ob)
for c in (protos, fine):
    for o in c.objects: o.hide_render = True
    bpy.context.view_layer.layer_collection.children[c.name].exclude = True

mat = bpy.data.materials.new("strand"); mat.use_nodes = True; N = mat.node_tree.nodes; L = mat.node_tree.links; N.clear()
def node(t, **k):
    n = N.new(t)
    for a, b in k.items(): setattr(n, a, b)
    return n
tint = node("ShaderNodeAttribute", attribute_type="INSTANCER", attribute_name="tint"); info = node("ShaderNodeObjectInfo")
geo = node("ShaderNodeNewGeometry"); tex = node("ShaderNodeTexCoord"); grain = node("ShaderNodeTexNoise"); grain.inputs["Scale"].default_value = 2.3; grain.inputs["Detail"].default_value = 5
L.new(tex.outputs["Object"], grain.inputs["Vector"])
ramp = node("ShaderNodeMapRange"); ramp.inputs["To Min"].default_value = .68; ramp.inputs["To Max"].default_value = 1.28; ramp.inputs["From Min"].default_value = .28; ramp.inputs["From Max"].default_value = .72; L.new(grain.outputs[0], ramp.inputs["Value"])
ao = node("ShaderNodeAmbientOcclusion", samples=8); ao.inputs["Distance"].default_value = {"grit": .004, "mixed": .006, "hash": .010, "drift": .016}[name]
shade = node("ShaderNodeMapRange"); shade.inputs["To Min"].default_value = .36; shade.inputs["To Max"].default_value = 1.04; L.new(ao.outputs["AO"], shade.inputs["Value"])
mul = node("ShaderNodeMath", operation="MULTIPLY"); L.new(ramp.outputs[0], mul.inputs[0]); L.new(shade.outputs[0], mul.inputs[1])
colour = node("ShaderNodeVectorMath", operation="SCALE"); L.new(tint.outputs["Vector"], colour.inputs[0]); L.new(mul.outputs[0], colour.inputs["Scale"])
normal = node("ShaderNodeVectorMath", operation="MULTIPLY_ADD"); L.new(geo.outputs["Normal"], normal.inputs[0]); normal.inputs[1].default_value = (.5,) * 3; normal.inputs[2].default_value = (.5,) * 3
sep = node("ShaderNodeSeparateXYZ"); L.new(geo.outputs["Position"], sep.inputs[0]); rise = node("ShaderNodeMapRange"); L.new(sep.outputs["Z"], rise.inputs["Value"])
emit = node("ShaderNodeEmission"); outn = node("ShaderNodeOutputMaterial"); L.new(emit.outputs[0], outn.inputs[0])

count = sum(c[0] for c in CLASSES); rows = {k: [] for k in ("p", "rot", "scl", "idx", "fine", "tint")}
top = 0
for n, lo, hi, share, lift, palette in CLASSES:
    r = lo * (hi / lo) ** (rng.random(n) ** 1.35); xy = rng.random((n, 2)) * SIZE
    if lift:
        # Darts for the larger pieces: drop those that would sit inside one another.
        order = np.argsort(-r); cell = 2 * hi; grid = {}; m = int(SIZE / cell); keep = []
        for i in order:
            x, y = xy[i]; a, b = int(x / cell), int(y / cell); ok = True
            for da in (-1, 0, 1):
                for db in (-1, 0, 1):
                    for j in grid.get(((a + da) % m, (b + db) % m), ()):
                        d = np.abs(xy[j] - xy[i]); d = np.minimum(d, SIZE - d)
                        if d[0] ** 2 + d[1] ** 2 < (.62 * (r[i] + r[j])) ** 2: ok = False; break
                    if not ok: break
                if not ok: break
            if ok: grid.setdefault((a % m, b % m), []).append(i); keep.append(i)
        xy, r = xy[keep], r[keep]
    n = len(r); kinds = rng.choice(4, n, p=share); idx = np.array([0, 5, 11, 14])[kinds] + (rng.random(n) * np.array([5, 6, 3, 4])[kinds]).astype(int)
    small = lift == 0; tilt = .9 if small else .42
    rot = np.stack([(rng.random(n) - .5) * 2 * tilt, (rng.random(n) - .5) * 2 * tilt, rng.random(n) * 6.2832], 1)
    rot[:, 0] += np.where((kinds >= 2) & (rng.random(n) < .42), math.pi, 0)  # valves lying on their back
    z = (rng.random(n) - .5) * 2.4 * r if small else lift * r * (.5 + .9 * rng.random(n)) + .0015
    z += .0028 * np.sin(xy[:, 0] * 2 * np.pi / SIZE * 3 + np.sin(xy[:, 1] * 2 * np.pi / SIZE * 2)) * SIZE
    scl = r[:, None] * (.82 + .36 * rng.random((n, 3)))
    sw = PALETTES[palette]; w = np.array([s[1] for s in sw], float); pick = rng.choice(len(sw), n, p=w / w.sum())
    col = linear(np.array([s[0] for s in sw])[pick] / 255.) * (.80 + .40 * rng.random((n, 1))) * (1 + .07 * (rng.random((n, 3)) - .5))
    copies = [(0, 0)]; pts = []
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            q = xy + np.array([dx, dy]) * SIZE; near = np.all((q > -2 * hi) & (q < SIZE + 2 * hi), 1)
            rows["p"].append(np.column_stack([q[near], z[near]])); rows["rot"].append(rot[near]); rows["scl"].append(scl[near]); rows["idx"].append((rng.random(n) * 5).astype(int)[near] if small else idx[near]); rows["fine"].append(np.full(near.sum(), small)); rows["tint"].append(col[near])
    say(palette, n, "pieces", round(lo * 2000, 1), "to", round(hi * 2000, 1), "mm")
data = {k: np.concatenate(v) for k, v in rows.items()}

def scatter(title, sel, source):
    me = bpy.data.meshes.new(title); me.vertices.add(int(sel.sum())); me.vertices.foreach_set("co", data["p"][sel].astype(np.float32).ravel())
    for key, kind, field in (("rot", "FLOAT_VECTOR", "vector"), ("scl", "FLOAT_VECTOR", "vector"), ("tint", "FLOAT_VECTOR", "vector"), ("idx", "INT", "value")):
        me.attributes.new(key, kind, "POINT").data.foreach_set(field, data[key][sel].astype(np.int32 if kind == "INT" else np.float32).ravel())
    ob = bpy.data.objects.new(title, me); bpy.context.scene.collection.objects.link(ob)
    g = bpy.data.node_groups.new(title, "GeometryNodeTree"); g.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry"); g.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    G = g.nodes; K = g.links; i = G.new("NodeGroupInput"); o = G.new("NodeGroupOutput"); pts = G.new("GeometryNodeMeshToPoints"); inst = G.new("GeometryNodeInstanceOnPoints"); coll = G.new("GeometryNodeCollectionInfo"); coll.inputs["Collection"].default_value = source; coll.inputs["Separate Children"].default_value = True; coll.inputs["Reset Children"].default_value = True
    def attr(key, kind): a = G.new("GeometryNodeInputNamedAttribute"); a.data_type = kind; a.inputs["Name"].default_value = key; return a.outputs["Attribute"]
    e = G.new("FunctionNodeEulerToRotation"); K.new(attr("rot", "FLOAT_VECTOR"), e.inputs[0]); m = G.new("GeometryNodeSetMaterial"); m.inputs["Material"].default_value = mat
    K.new(i.outputs[0], pts.inputs[0]); K.new(pts.outputs[0], inst.inputs["Points"]); K.new(coll.outputs[0], inst.inputs["Instance"]); inst.inputs["Pick Instance"].default_value = True
    K.new(attr("idx", "INT"), inst.inputs["Instance Index"]); K.new(e.outputs[0], inst.inputs["Rotation"]); K.new(attr("scl", "FLOAT_VECTOR"), inst.inputs["Scale"]); K.new(inst.outputs[0], m.inputs[0]); K.new(m.outputs[0], o.inputs[0])
    ob.modifiers.new("scatter", "NODES").node_group = g
scatter("grains", data["fine"], fine); scatter("clasts", ~data["fine"], protos)
# A grit floor closes the last gaps.
bpy.ops.mesh.primitive_plane_add(size=SIZE * 2, location=(SIZE / 2, SIZE / 2, -.004)); floor = bpy.context.object; fm = bpy.data.materials.new("floor"); fm.use_nodes = True
floor.data.materials.append(fm); base = next(n for n in fm.node_tree.nodes if n.type == "BSDF_PRINCIPLED"); glow = fm.node_tree.nodes.new("ShaderNodeEmission"); fm.node_tree.links.new(glow.outputs[0], next(n for n in fm.node_tree.nodes if n.type == "OUTPUT_MATERIAL").inputs[0])

cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); bpy.context.scene.collection.objects.link(cam); cam.data.type = "ORTHO"; cam.data.ortho_scale = SIZE; cam.location = (SIZE / 2, SIZE / 2, 1)
s = bpy.context.scene; s.camera = cam; s.render.engine = "CYCLES"; s.render.resolution_x = s.render.resolution_y = 1920; s.render.resolution_percentage = 100
prefs = bpy.context.preferences.addons["cycles"].preferences; prefs.compute_device_type = "OPTIX"; prefs.get_devices()
for d in prefs.devices: d.use = d.type == "OPTIX"
say([d.name for d in prefs.devices if d.use]); s.cycles.device = "GPU"; s.cycles.samples = 48; s.cycles.seed = SEED; s.cycles.use_adaptive_sampling = False; s.cycles.use_denoising = False; s.cycles.max_bounces = 0
s.view_settings.view_transform = "Raw"; s.render.image_settings.file_format = "PNG"; s.render.image_settings.color_depth = "16"; s.render.image_settings.color_mode = "RGB"; s.render.dither_intensity = 0
reach = max(c[2] for c in CLASSES); rise.inputs["From Min"].default_value = -.0045 - .003 * SIZE; rise.inputs["From Max"].default_value = reach * 1.15 + .003 * SIZE
for job, socket in (("colour", colour.outputs[0]), ("normal", normal.outputs[0]), ("height", rise.outputs[0])):
    glow.inputs["Color"].default_value = {"colour": (.105, .084, .060, 1), "normal": (.5, .5, 1, 1), "height": (0, 0, 0, 1)}[job]; L.new(socket, emit.inputs["Color"]); s.render.filepath = str(OUT / f"{name}-{job}.png"); bpy.ops.render.render(write_still=True); say(job, "done")
say("ok")
