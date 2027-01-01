"""Shrubs, small trees and dry grass of the Shikmona shore, made from scratch.

  node scripts/gpu-run.mjs blender-launcher.exe --background --factory-startup --python-exit-code 1 --python scripts/land-plants.py -- atlas
  blender-launcher.exe --background --factory-startup --python-exit-code 1 --python scripts/land-plants.py -- models
  python scripts/land-atlas.py

atlas   Cycles (OptiX, fixed seed and sample count) photographs modelled twigs
        and stands of dry grass into build/land/tiles/*.png
models  writes build/land/land-plants.glb: every plant in three levels of
        detail cut from one and the same list of twigs, plus loose grass clumps

Nothing here is traced or sampled from a photograph. Species habits follow the
site photographs by eye: lentisk, buckthorn, saltbush, tamarisk, wattle, dead
wood and thorny burnet. Metres, Z up; the glTF export turns Y up.
"""
import bpy, math, random, sys
import numpy as np
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]; OUT = ROOT / "lab/tide/harbor"; TILES = ROOT / "build/land/tiles"; TILES.mkdir(parents=True, exist_ok=True)
LOG = open(ROOT / "build/land/plants.log", "a", encoding="utf8", buffering=1)
def say(*a): LOG.write(" ".join(map(str, a)) + "\n")
mode = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "atlas"
only = sys.argv[sys.argv.index("--") + 2].split(",") if "--" in sys.argv and len(sys.argv) > sys.argv.index("--") + 2 else None
bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene
V = np.array; UP = V([0., 0., 1.])
def unit(v): n = np.linalg.norm(v); return v / n if n > 1e-9 else V([0., 0., 1.])
def lin(h): c = V([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]); return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)

class Mesh:
    """Loose polygons with one colour per vertex."""
    def __init__(s): s.v, s.f, s.c = [], [], []
    def poly(s, pts, cols, faces):
        k = len(s.v); s.v += [tuple(p) for p in pts]; s.c += [tuple(c) for c in cols]; s.f += [tuple(k + i for i in f) for f in faces]
    def leaf(s, base, along, face, length, width, colour, fold=.25, droop=.2):
        """A blade folded on its midrib: tip colour a little lighter, rib paler."""
        a = unit(along); side = unit(np.cross(a, face)); n = np.cross(side, a); pts, cols = [base], [colour * .8]
        for t, w in ((.28, .82), (.62, 1.), (.86, .62)):
            m = base + a * length * t - UP * droop * length * t * t
            pts += [m - side * width * w * .5 + n * fold * width * w * .5, m, m + side * width * w * .5 + n * fold * width * w * .5]; cols += [colour * .96, colour * 1.22, colour * 1.04]
        pts.append(base + a * length - UP * droop * length); cols.append(colour * 1.1)
        s.poly(pts, cols, [(0, 2, 1), (0, 3, 2), (1, 2, 5, 4), (2, 3, 6, 5), (4, 5, 8, 7), (5, 6, 9, 8), (7, 8, 10), (8, 9, 10)])
    def stem(s, pts, r0, r1, colour, sides=4):
        pts = [V(p) for p in pts]; k = len(s.v); n = len(pts)
        for i, p in enumerate(pts):
            d = unit(pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]); a = unit(np.cross(d, V([.31, .87, .2]))); b = np.cross(d, a); r = r0 + (r1 - r0) * i / (n - 1)
            for j in range(sides): q = 2 * math.pi * j / sides; s.v.append(tuple(p + r * (a * math.cos(q) + b * math.sin(q)))); s.c.append(tuple(colour * (.8 + .3 * (j % 2))))
        for i in range(n - 1):
            for j in range(sides): s.f.append((k + i * sides + j, k + i * sides + (j + 1) % sides, k + (i + 1) * sides + (j + 1) % sides, k + (i + 1) * sides + j))
    def ribbon(s, pts, w0, w1, colour, side=None):
        pts = [V(p) for p in pts]; k = len(s.v); n = len(pts)
        for i, p in enumerate(pts):
            d = unit(pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]); a = side if side is not None else unit(np.cross(d, V([0., 1., .15]))); w = (w0 + (w1 - w0) * i / (n - 1)) / 2
            s.v += [tuple(p - a * w), tuple(p + a * w)]; s.c += [tuple(colour * .92), tuple(colour * 1.08)]
        for i in range(n - 1): s.f.append((k + 2 * i, k + 2 * i + 1, k + 2 * i + 3, k + 2 * i + 2))
    def build(s, name):
        m = bpy.data.meshes.new(name); m.from_pydata(s.v, [], s.f); m.update()
        a = m.color_attributes.new("Col", "FLOAT_COLOR", "POINT"); c = np.ones((len(s.v), 4), np.float32); c[:, :3] = np.clip(V(s.c), 0, 1); a.data.foreach_set("color", c.ravel())
        o = bpy.data.objects.new(name, m); scene.collection.objects.link(o); return o

def grow(rng, start, d, length, n, wander, lift=0.):
    """A wandering shoot: points from start along d."""
    pts = [V(start, float)]; d = unit(d)
    for _ in range(n): d = unit(d + rng.normal(0, wander, 3) + UP * lift); pts.append(pts[-1] + d * length / n)
    return pts
def along(pts, t):
    u = t * (len(pts) - 1); i = min(int(u), len(pts) - 2); return pts[i] + (pts[i + 1] - pts[i]) * (u - i), unit(pts[i + 1] - pts[i])

# ---------------------------------------------------------------- twig tiles
# A tile covers 1 x 1 unit, the cut end of the twig in the middle of the
# bottom edge. Y points at the viewer's back, so leaves face -Y and upwards.
def spray(rng, shoots, spread, length, each, lift=.05, wander=.10, wood=lin("6b5a47"), r=.0034):
    """Side shoots off one main twig; `each(mesh, rng, pts, vigour)` dresses a shoot."""
    m = Mesh(); main = grow(rng, [0, 0, -.02], [rng.normal(0, .06), 0, 1], .80, 7, .11, .06); m.stem(main, r * 1.5, r * .5, wood); each(m, rng, main, 1.)
    for i in range(shoots):
        t = .05 + .80 * (i + rng.random() * 1.6 - .4) / shoots; t = max(.04, t); p, d = along(main, t); a = (1 if i % 2 else -1) * (spread * (.75 + .5 * rng.random())) * (1.05 - .45 * t)
        q = V([math.sin(a), rng.normal(0, .42), math.cos(a)]); L = length * (1.08 - .50 * t) * (.72 + .5 * rng.random())
        s = grow(rng, p, q, L, 5, wander, lift)
        over = max(abs(s[-1][0]) / .42, s[-1][2] / .90, 1.)  # stay inside the tile
        s = [p + (k - p) / over for k in s]; m.stem(s, r, r * .3, wood); each(m, rng, s, L / over / length)
    return m
def outward(rng, d, angle):
    """Direction leaving a shoot sideways, mostly within the tile plane."""
    side = unit(np.cross(d, V([0., -1., 0.]))); k = rng.uniform(-.55, .55); return unit(d * math.cos(angle) + (side * math.cos(k) + V([0., -1., 0.]) * math.sin(k)) * math.sin(angle))
FACE = V([0., -1., .55])
def pick(rng, pal, jitter=.16): a = pal[rng.integers(len(pal))]; b = pal[rng.integers(len(pal))]; return (a + (b - a) * rng.random()) * (1 + rng.normal(0, jitter))
def lentisk(m, rng, pts, v):
    pal = [lin("4c5636"), lin("5a663f"), lin("414c30"), lin("6c744a")]
    for i in range(int(11 * v) + 3):
        t = .12 + .88 * i / (11 * v + 2); p, d = along(pts, min(t, .999)); a = outward(rng, d, (1 if i % 2 else -1) * rng.uniform(.55, 1.05)); L = rng.uniform(.085, .125); tint = pick(rng, pal)
        if t > .82: tint = tint * .55 + lin("878d55") * .55
        rib = grow(rng, p, a, L, 3, .07, -.03); m.ribbon(rib, .003, .002, lin("7b6a45"))
        for j in range(5):
            q, e = along(rib, .18 + .78 * j / 4)
            for s in (-1, 1): m.leaf(q, unit(e * .55 + unit(np.cross(e, FACE)) * s), FACE + rng.normal(0, .35, 3), rng.uniform(.036, .050), .0165, tint * rng.uniform(.82, 1.18), .2, .12)
def buckthorn(m, rng, pts, v):
    pal = [lin("5a663a"), lin("6a7545"), lin("80874f"), lin("495534")]
    n = int(20 * v) + 4
    for i in range(n):
        p, d = along(pts, .05 + .949 * i / n); a = outward(rng, d, (1 if i % 2 else -1) * rng.uniform(.45, 1.15)); tint = pick(rng, pal)
        m.leaf(p, a, FACE + rng.normal(0, .45, 3), rng.uniform(.055, .092), rng.uniform(.019, .029), tint * (.9 + .35 * i / n), .28, .22)
def saltbush(m, rng, pts, v):
    pal = [lin("7d8362"), lin("8f9473"), lin("6b7253"), lin("9c9a78")]; n = int(24 * v) + 5
    for i in range(n):
        p, d = along(pts, .04 + .955 * i / n); a = outward(rng, d, (1 if i % 2 else -1) * rng.uniform(.5, 1.3)); L = rng.uniform(.030, .052)
        m.leaf(p, a, FACE + rng.normal(0, .55, 3), L, L * .62, pick(rng, pal), .3, .05)
    if rng.random() < .62:  # fruiting panicle, straw to rust
        p, d = along(pts, .99); s = grow(rng, p, d, .13 * v + .05, 4, .10, .05); m.stem(s, .003, .0015, lin("8c7453"))
        for i in range(34): q, _ = along(s, rng.random() * .99); m.leaf(q + rng.normal(0, .007, 3), rng.normal(0, 1, 3), FACE, .012, .010, pick(rng, [lin("b29668"), lin("a07b55"), lin("c4ab7d")]), .2, 0)
def tamarisk(m, rng, pts, v):
    pal = [lin("7f8060"), lin("6d7154"), lin("918a65"), lin("5f6449")]
    for i in range(int(20 * v) + 5):
        p, d = along(pts, .05 + .94 * rng.random()); a = outward(rng, d, rng.choice([-1, 1]) * rng.uniform(.3, .9)); s = grow(rng, p, a, rng.uniform(.08, .19), 5, .13, .03); tint = pick(rng, pal); m.ribbon(s, .0045, .0018, tint)
        for j in range(9): q, e = along(s, j / 9.01); m.ribbon(grow(rng, q, unit(e + rng.normal(0, .55, 3)), rng.uniform(.018, .042), 2, .15), .0036, .0013, tint * rng.uniform(.8, 1.25))
def wattle(m, rng, pts, v):
    pal = [lin("646c44"), lin("747a4f"), lin("545d3a"), lin("878754")]
    for i in range(int(15 * v) + 3):
        p, d = along(pts, .04 + .95 * i / (15 * v + 3)); a = unit(outward(rng, d, (1 if i % 2 else -1) * rng.uniform(.4, 1.1)) - UP * rng.uniform(.1, .7)); m.leaf(p, a, FACE + rng.normal(0, .4, 3), rng.uniform(.10, .19), rng.uniform(.010, .017), pick(rng, pal), .12, .35)
def dead(m, rng, pts, v):
    for i in range(int(13 * v) + 3):
        p, d = along(pts, .08 + .9 * rng.random()); s = grow(rng, p, outward(rng, d, rng.choice([-1, 1]) * rng.uniform(.4, 1.0)), rng.uniform(.09, .26) * (.5 + .5 * v), 5, .2, .04); tint = pick(rng, [lin("9a9084"), lin("857a6c"), lin("aca395"), lin("72675a")]); m.ribbon(s, .0042, .0012, tint)
        for _ in range(5): q, e = along(s, rng.random() * .98); m.ribbon(grow(rng, q, unit(e + rng.normal(0, .7, 3)), rng.uniform(.03, .10), 4, .22), .0026, .0010, tint * rng.uniform(.8, 1.2))
def burnet(m, rng, pts, v):
    dead(m, rng, pts, v); pal = [lin("8a6f4e"), lin("6f5a40"), lin("a58a62"), lin("77704a")]
    for i in range(int(26 * v) + 4): p, d = along(pts, .05 + .94 * rng.random()); m.leaf(p + rng.normal(0, .012, 3), rng.normal(0, 1, 3) + UP * .4, FACE, rng.uniform(.010, .024), .009, pick(rng, pal), .2, 0)

# ------------------------------------------------------------------ dry grass
STRAW = [lin("b39b74"), lin("a08660"), lin("c7b28b"), lin("8d755a"), lin("9a8878"), lin("bba88a")]; GOLD = [lin("c39d5c"), lin("b0874b"), lin("d3b377")]; GREEN = [lin("6f7a3c"), lin("828a49"), lin("5d6b35")]
LITE = False  # stems drawn as geometry every frame get fewer segments than the photographed ones
def culm(m, rng, x, y, h, pal, lean, head, width=.0042, segments=4, tint=1.):
    """One stem: rises, bends over with the seaward wind, may be snapped."""
    if LITE: segments = min(segments, 3)
    a = rng.uniform(0, 2 * math.pi); d = unit(V([math.cos(a) * lean + rng.normal(.16, .1), math.sin(a) * lean, 1.])); c = pick(rng, pal, .12) * tint; p = V([x, y, -.02]); pts = [p]; broken = rng.integers(1, segments + 1) if rng.random() < .30 else 99
    for i in range(segments):
        d = unit(d + V([rng.normal(.10, .10), rng.normal(0, .10), -.07 * i * lean * 4]))
        if i == broken: d = unit(V([rng.normal(0, 1), rng.normal(0, 1), rng.uniform(-.5, .2)]))
        p = p + d * h / segments; p[2] = max(p[2], .012); pts.append(p)
    b = rng.uniform(0, math.pi); side = V([math.cos(b), math.sin(b), 0.])
    m.ribbon(pts, width, width * .34, c, side)
    if head == "oat":
        for j in range(0, 5, 2 if LITE else 1):
            q, e = along(pts, .74 + .25 * j / 5); s = unit(e + rng.normal(0, .6, 3)); tip = q + s * .030 - UP * .012; m.ribbon([q, tip], .0016, .0012, c * .9); m.leaf(tip, s - UP * 1.1, V([rng.normal(), rng.normal(), .2]), .024, .0075, c * 1.25, .2, .1)
    if head == "ear":
        q, e = along(pts, .93)
        for j in range(0, 7, 3 if LITE else 1): m.leaf(q + e * .0085 * j, unit(e + rng.normal(0, .55, 3)), V([rng.normal(), rng.normal(), .2]), .020, .0065, c * rng.uniform(.95, 1.25), .2, 0)
    return pts, c
def umbel(m, rng, x, y, h, rays=14, seeds=3):
    c = pick(rng, [lin("7d6a50"), lin("9a8768"), lin("6b5844")]); pts = grow(rng, [x, y, -.02], [rng.normal(.05, .08), rng.normal(0, .08), 1], h, 5, .05, .05); m.stem(pts, .0042, .0022, c, 3)
    for t in [1.] + list(rng.uniform(.5, .85, 3)):
        q, d = along(pts, min(t, .999))
        if t < 1: s = grow(rng, q, unit(d + rng.normal(0, .55, 3)), h * .28, 3, .08, .12); m.stem(s, .0026, .0015, c, 3); q, d = along(s, .999)
        r = rng.uniform(.030, .052); n = rays
        for j in range(n):
            a = 2.39996 * j; k = math.sqrt((j + .5) / n); e = q + (V([math.cos(a), math.sin(a), 0]) * k * r) + d * (.030 + .018 * k * k); m.ribbon([q, e], .0014, .0012, c * .9)
            for _ in range(seeds): m.leaf(e, unit(d + rng.normal(0, .8, 3)), V([rng.normal(), rng.normal(), .3]), .010, .006, c * rng.uniform(.9, 1.5), .2, 0)
def thistle(m, rng, x, y, h):
    c = lin("a39a8c"); pts = grow(rng, [x, y, -.02], [rng.normal(0, .08), rng.normal(0, .08), 1], h, 6, .06, .05); m.stem(pts, .0060, .0030, c, 4); ends = [pts[-1]]
    for t in rng.uniform(.35, .9, 5): q, d = along(pts, t); s = grow(rng, q, unit(d + rng.normal(0, .8, 3)), h * .30, 4, .10, .16); m.stem(s, .0034, .0024, c, 3); ends.append(s[-1])
    for e in ends:
        for _ in range(26): d = unit(rng.normal(0, 1, 3)); m.ribbon([e, e + d * rng.uniform(.020, .038)], .0060, .0006, c * rng.uniform(.75, 1.25))
def stand(rng, kind, w, depth, density):
    """A strip of meadow w metres long, used for the cards and, small, as clumps."""
    m = Mesh(); n = int(w * depth * density)
    for _ in range(n):
        x, y = rng.uniform(-w / 2 + .04, w / 2 - .24) if w > 1 else rng.uniform(-w / 2, w / 2), rng.uniform(-depth / 2, depth / 2); back = .74 + .36 * (.5 - y / depth) ; r = rng.random()
        # The stand thins out towards both ends, so that crossed cards do not read as walls.
        edge = min(1., (w / 2 - abs(x + (.10 if w > 1 else 0))) / (w * .26)); edge = max(edge, .02) * 1.; edge *= .55 + .45 * math.sin(x * 9.1 + 1.3) ** 2 if w > 1 else 1
        if rng.random() > edge ** .7: continue
        if kind == "gold": culm(m, rng, x, y, rng.uniform(.42, .74) * (.6 + .4 * edge), GOLD if r < .6 else STRAW, .13, "oat" if r < .5 else None, tint=back)
        elif kind == "green":
            if r < .45: culm(m, rng, x, y, rng.uniform(.18, .44), GREEN, .45, None, .0075, 4, back)
            else: culm(m, rng, x, y, rng.uniform(.30, .66) * (.6 + .4 * edge), STRAW, .28, "ear" if r < .6 else None, tint=back)
        elif kind == "low": culm(m, rng, x, y, rng.uniform(.10, .34), STRAW if r < .8 else GREEN, .7, None, .0048, 3, back)
        else: culm(m, rng, x, y, rng.uniform(.28, .78) * (.55 + .45 * edge) * (1 if r > .35 else .6), STRAW, .30 if r > .35 else .9, "ear" if r > .82 else "oat" if r > .74 else None, tint=back)
    if kind == "herbs":
        for _ in range(4): umbel(m, rng, rng.uniform(-w * .38, w * .38), rng.uniform(-.1, .1), rng.uniform(.58, .76))
        thistle(m, rng, rng.uniform(-w * .3, w * .3), 0, .62)
    return m

def photograph(jobs):
    prefs = bpy.context.preferences.addons["cycles"].preferences; prefs.compute_device_type = "OPTIX"; prefs.get_devices()
    for d in prefs.devices: d.use = d.type == "OPTIX"
    scene.render.engine = "CYCLES"; c = scene.cycles; c.device = "GPU"; c.samples = 96; c.seed = 7; c.use_adaptive_sampling = False; c.use_denoising = False; c.max_bounces = 3; c.film_exposure = 1.
    scene.render.film_transparent = True; scene.render.image_settings.file_format = "PNG"; scene.render.image_settings.color_mode = "RGBA"; scene.view_settings.view_transform = "Standard"
    w = bpy.data.worlds.new("dome"); scene.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .78
    sun = bpy.data.objects.new("top", bpy.data.lights.new("top", "SUN")); sun.data.energy = 1.5; sun.data.angle = .9; sun.rotation_euler = (.55, .16, 0); scene.collection.objects.link(sun)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); cam.data.type = "ORTHO"; scene.collection.objects.link(cam); scene.camera = cam; cam.location = (0, -12, 0); cam.rotation_euler = (math.pi / 2, 0, 0)
    mat = bpy.data.materials.new("leaf"); mat.use_nodes = True; n = mat.node_tree; n.nodes.clear(); col = n.nodes.new("ShaderNodeVertexColor"); col.layer_name = "Col"; d = n.nodes.new("ShaderNodeBsdfDiffuse"); t = n.nodes.new("ShaderNodeBsdfTranslucent"); mix = n.nodes.new("ShaderNodeMixShader"); mix.inputs[0].default_value = .25; out = n.nodes.new("ShaderNodeOutputMaterial")
    n.links.new(col.outputs[0], d.inputs[0]); n.links.new(col.outputs[0], t.inputs[0]); n.links.new(d.outputs[0], mix.inputs[1]); n.links.new(t.outputs[0], mix.inputs[2]); n.links.new(mix.outputs[0], out.inputs[0])
    for name, mesh, w, h, scale, cz in jobs:
        o = mesh.build(name); o.data.materials.append(mat); cam.data.ortho_scale = scale; cam.location.z = cz; scene.render.resolution_x, scene.render.resolution_y = w, h
        scene.render.filepath = str(TILES / (name + ".png")); bpy.ops.render.render(write_still=True); say("tile", name, len(mesh.f), "faces"); bpy.data.objects.remove(o)

if mode == "atlas":
    R = np.random.default_rng
    jobs = [("lentisk", spray(R(11), 19, 1.05, .46, lentisk), 1), ("buckthorn", spray(R(12), 23, 1.05, .46, buckthorn), 1), ("saltbush", spray(R(13), 23, .95, .44, saltbush), 1), ("tamarisk", spray(R(14), 20, .8, .46, tamarisk, .03, .15), 1),
            ("wattle", spray(R(15), 21, 1., .44, wattle), 1), ("dead", spray(R(16), 17, .9, .5, dead, .04, .2, lin("857a6c")), 1), ("burnet", spray(R(17), 17, 1., .42, burnet, .04, .18), 1)]
    jobs = [(n, m, 512, 512, 1.0, .485) for n, m, _ in jobs]
    jobs += [("grass-" + k, stand(R(30 + i), k, 1.56, .55, d), 1024, 512, 1.6, .385) for i, (k, d) in enumerate([("straw", 1500), ("gold", 1300), ("green", 1700), ("herbs", 1150)])]
    photograph([j for j in jobs if not only or j[0] in only])

# ------------------------------------------------------------------- plants
# A plant is a list of billows (rounded masses of foliage), twigs set on their
# surface, an opaque dark heart in each billow and, for trees, real limbs.
TILE = {k: (i % 4, i // 4) for i, k in enumerate(["lentisk", "buckthorn", "saltbush", "tamarisk", "wattle", "dead", "burnet", "solid"])}
def tile_uv(name, u, v):  # atlas is 4 tiles wide and 4 high, glTF puts v = 0 at the top
    x, y = TILE[name]; return (x + .004 + .992 * u) / 4, (y + 1 - (.004 + .992 * v)) / 4
class Plant:
    def __init__(s): s.p, s.n, s.uv, s.c, s.t = [], [], [], [], []
    def add(s, p, n, uv, c, t): k = len(s.p); s.p += p; s.n += n; s.uv += uv; s.c += c; s.t += [tuple(k + i for i in f) for f in t]
def billows(rng, w, d, h, count, size, base=0., crown=1.):
    """Overlapping spheres on a mound of w x d x h; older crowns lie lower."""
    out = []
    for i in range(count):
        a = 2.39996 * i + rng.normal(0, .25); r = math.sqrt((i + .35) / count); k = size * (1.12 - .42 * r) * rng.uniform(.64, 1.30)
        z = base + (h - base - k) * (1 - r ** 2.2 * crown) * rng.uniform(.78, 1.10); out.append((V([math.cos(a) * r * (w / 2 - k * .8), math.sin(a) * r * (d / 2 - k * .8), max(z, base + k * .35)]), k))
    return out
def openness(points, normals, balls, rng):
    """Share of the sky a twig can see past the neighbouring billows."""
    c = V([b[0] for b in balls]); r = V([b[1] for b in balls]) * .86; d = rng.normal(0, 1, (72, 3)); d /= np.linalg.norm(d, axis=1)[:, None]; d[:, 2] = np.abs(d[:, 2]); out = np.zeros(len(points))
    for i, p in enumerate(points):
        o = p - c; b = o @ d.T; q = (o * o).sum(1)[:, None] - r[:, None] ** 2; disc = b * b - q; hit = (disc > 0) & (-b + np.sqrt(np.maximum(disc, 0)) > .04); out[i] = 1 - hit.any(0).mean()
    return out
def mass(rng, balls, sprig, size, cover, mix=None, lift=.55, floor=0.):
    """Twigs over the visible surface. Returns records ordered by priority, so
    that any prefix is an evenly thinned plant."""
    recs = []
    for b, (c, r) in enumerate(balls):
        n = int(cover * 4 * math.pi * r * r / (size * size))
        for i in range(n):
            z = 1 - 2 * (i + .5) / n; a = 2.39996 * i + rng.normal(0, .2); o = V([math.cos(a) * math.sqrt(1 - z * z), math.sin(a) * math.sqrt(1 - z * z), z]); k = rng.uniform(.70, 1.04); p = c + o * r * k
            if p[2] < floor + .02 or o[2] < -.62: continue
            if min([np.linalg.norm(p - q) - s * .74 for j, (q, s) in enumerate(balls) if j != b] + [9]) < 0: continue
            recs.append((p, o, b))
    # Browsed and wind-killed gaps let the dark inside show through the skin.
    holes = [recs[j][0] for j in rng.integers(0, len(recs), max(2, len(balls) // 2))]; recs = [r for r in recs if min(np.linalg.norm(r[0] - q) for q in holes) > size * rng.uniform(.45, .95)]
    # This year's shoots stand out of the mound singly and break its outline.
    top = [r for r in recs if r[1][2] > .05 and r[2] >= 0]; shoots = []
    for j in rng.choice(len(top), max(3, int(len(top) * .085)), replace=False):
        p, o, b = top[j]; way = unit(o * .55 + UP * rng.uniform(.35, .95) + rng.normal(0, .22, 3)); far = rng.uniform(.55, 1.0)
        for k in range(1, 2 + int(rng.random() < .55)): shoots.append((p + way * size * far * (.55 + .62 * (k - 1)), way, -1 - k))
    recs += shoots
    sky = openness([r[0] for r in recs], None, balls, np.random.default_rng(5)); order = rng.permutation(len(recs)); out = []
    for i in order:
        p, o, b = recs[i]; kind = sprig if mix is None or rng.random() > mix[1] else mix[0]
        axis = unit(o * .62 + UP * lift + rng.normal(0, .42, 3)) if b >= 0 else unit(o + rng.normal(0, .14, 3)); side = unit(np.cross(axis, o + rng.normal(0, .35, 3))); out.append(dict(p=p, o=o, axis=axis, side=side, kind=kind, size=size * (rng.uniform(.78, 1.28) if b >= 0 else rng.uniform(.62, .86)), sky=sky[i], tone=rng.uniform(0, 1), b=b))
    return out
def dress(plant, recs, share, grow, height):
    for r in recs[:max(8, int(len(recs) * share))]:
        s = r["size"] * grow; root = r["p"] - r["axis"] * s * .46; flip = -1 if r["tone"] > .5 else 1; p, n, uv, c = [], [], [], []
        for u, v in ((0, 0), (1, 0), (1, 1), (0, 1)):
            q = root + r["side"] * (u - .5) * s * flip + r["axis"] * v * s; q[2] = max(q[2], -.06); p.append(tuple(q)); m = unit(r["o"] * .9 + UP * .42 + r["side"] * flip * (u - .5) * .9 + r["axis"] * (v - .4) * .5); n.append(tuple(m)); uv.append(tile_uv(r["kind"], u, v))
            deep = .42 + .58 * v; c.append((min(1., (.16 + .84 * r["sky"] ** .8) * deep * (.72 + .28 * min(1, q[2] / (height * .6)))), r["tone"], min(1., max(0., q[2]) / 6)))
        plant.add(p, n, uv, c, [(0, 1, 2), (0, 2, 3)])
def hearts(plant, balls, rng, shrink, level):
    """Opaque dark inside of a billow: a cheap low ball that stops see-through."""
    lat, lon = ((4, 7), (3, 5), (2, 4))[level]
    for c, r in balls:
        k = len(plant.p); p, n, uv, col = [], [], [], []
        for j in range(lat + 1):
            th = math.pi * j / lat
            for i in range(lon + 1):
                a = 2 * math.pi * i / lon; o = V([math.sin(th) * math.cos(a), math.sin(th) * math.sin(a), math.cos(th)]); q = c + o * r * shrink; q[2] = max(q[2], -.05); p.append(tuple(q)); n.append(tuple(unit(o + UP * .3))); uv.append(tile_uv("solid", .53 + .44 * (i / lon), .04 + .92 * (1 - j / lat))); col.append((.16 + .20 * max(0, o[2]), .5, min(1, max(0, q[2]) / 6)))
        t = [(j * (lon + 1) + i, (j + 1) * (lon + 1) + i, (j + 1) * (lon + 1) + i + 1) for j in range(lat) for i in range(lon)] + [(j * (lon + 1) + i, (j + 1) * (lon + 1) + i + 1, j * (lon + 1) + i + 1) for j in range(lat) for i in range(lon)]
        plant.add(p, n, uv, col, t)
def limb(plant, pts, r0, r1, sides, tone=.55):
    n = len(pts); p, nn, uv, c = [], [], [], []
    for i, q in enumerate(pts):
        d = unit(pts[min(i + 1, n - 1)] - pts[max(0, i - 1)]); a = unit(np.cross(d, V([.3, .9, .1]))); b = np.cross(d, a); r = r0 + (r1 - r0) * (i / (n - 1)) ** .8
        for j in range(sides + 1): t = 2 * math.pi * j / sides; o = a * math.cos(t) + b * math.sin(t); p.append(tuple(q + o * r * (1 + .12 * math.sin(3 * t + i)))); nn.append(tuple(o)); uv.append(tile_uv("solid", .03 + .44 * j / sides, .03 + .94 * (i / (n - 1)))); c.append((tone * (.55 + .45 * i / (n - 1)), .5, min(1, max(0, q[2]) / 6)))
    plant.add(p, nn, uv, c, [f for i in range(n - 1) for j in range(sides) for k in [i * (sides + 1) + j] for f in ((k, k + 1, k + sides + 2), (k, k + sides + 2, k + sides + 1))])
def tree(rng, balls, trunks, reach, r0):
    """Several leaning trunks forking towards the billows they carry."""
    limbs = []; feet = [V([rng.normal(0, .22), rng.normal(0, .22), -.25]) for _ in range(trunks)]
    for i, (c, r) in enumerate(balls):
        foot = feet[i % trunks]; mid = foot + (c - foot) * .45 + V([0, 0, .14 * c[2]]) + rng.normal(0, .12, 3) - V([c[0], c[1], 0]) * .18
        pts = [(1 - t) ** 2 * foot + 2 * t * (1 - t) * mid + t * t * c + rng.normal(0, .035, 3) * (0 < t < 1) for t in np.linspace(0, 1, 7)]; limbs.append((pts, r0 * (1 if i < trunks else .55), .018, 6))
    return limbs
def save(plant, name):
    m = bpy.data.meshes.new(name); m.from_pydata(plant.p, [], plant.t); m.update(); uv = m.uv_layers.new(name="UVMap"); loops = np.empty(len(m.loops), np.int32); m.loops.foreach_get("vertex_index", loops); uv.data.foreach_set("uv", V([(u, 1 - v) for u, v in plant.uv])[loops].astype(np.float32).ravel())
    a = m.color_attributes.new("Color", "FLOAT_COLOR", "POINT"); c = np.ones((len(plant.p), 4), np.float32); c[:, :3] = V(plant.c); a.data.foreach_set("color", c.ravel()); m.color_attributes.active_color = a; m.color_attributes.render_color_index = 0
    for f in m.polygons: f.use_smooth = True
    m.normals_split_custom_set_from_vertices(plant.n); o = bpy.data.objects.new(name, m); scene.collection.objects.link(o); m.materials.append(MAT); say("mesh", name, len(plant.p), "vertices", len(plant.t), "triangles", "height %.2f" % max(p[2] for p in plant.p)); return o

def plant(name, seed, w, d, h, count, size, sprig, twig, cover, mix=None, base=0., heart=.66, trunks=0, r0=.09, lift=.55):
    rng = np.random.default_rng(seed); balls = billows(rng, w, d, h, count, size, base, .78 if trunks else 1.); recs = mass(rng, balls, sprig, twig, cover, mix, lift, base * .6); limbs = tree(rng, balls, trunks, h, r0) if trunks else []
    for level, (share, grow_) in enumerate(((1, 1), (.52, 1.27), (.20, 1.85))):
        p = Plant()
        if heart: hearts(p, balls, rng, heart, level)
        for pts, a, b, sides in limbs if level < 2 else limbs[:trunks]: limb(p, pts[::1 if level == 0 else 2], a, b, sides if level == 0 else 3)
        dress(p, recs, share, grow_, h); save(p, f"{name}_{level}")
def clump(name, seed, build):
    """Loose stems around the visitor's feet; colours are baked, no texture."""
    m = build(np.random.default_rng(seed)); m.v = [tuple(p) for p in m.v]; o = m.build(name); o.data.materials.append(MAT2); say("clump", name, sum(len(f) - 2 for f in m.f), "triangles", "height %.2f" % max(p[2] for p in m.v))

if mode == "models":
    MAT = bpy.data.materials.new("plants"); MAT2 = bpy.data.materials.new("grass")
    plant("lentisk", 101, 5.0, 4.4, 2.7, 17, 1.02, "lentisk", .50, 5.2)
    plant("lentisk_low", 102, 3.4, 3.0, 1.55, 11, .70, "lentisk", .42, 4.6, ("buckthorn", .12))
    plant("buckthorn", 103, 4.4, 4.0, 3.6, 19, .98, "buckthorn", .52, 5.2, ("lentisk", .15))
    plant("saltbush", 104, 3.4, 3.0, 1.75, 14, .66, "saltbush", .44, 4.6, ("burnet", .10), heart=.52)
    plant("deadwood", 105, 3.2, 2.8, 2.1, 12, .74, "dead", .66, 9., ("burnet", .25), heart=0)
    plant("burnet", 106, 1.7, 1.5, .78, 9, .36, "burnet", .34, 4.6, ("dead", .25), heart=.30)
    plant("tamarisk", 107, 5.6, 5.0, 5.6, 17, 1.0, "tamarisk", .66, 5., ("dead", .07), base=1.5, heart=.42, trunks=4, r0=.13, lift=.25)
    plant("wattle", 108, 6.2, 5.8, 5.8, 21, 1.18, "wattle", .66, 4.8, ("buckthorn", .25), base=1.9, heart=.56, trunks=3, r0=.17, lift=.05)
    LITE = True
    clump("grass_a", 201, lambda r: stand(r, "straw", .62, .62, 250))
    clump("grass_b", 202, lambda r: stand(r, "gold", .55, .55, 210))
    clump("grass_c", 203, lambda r: stand(r, "green", .55, .55, 300))
    clump("grass_d", 204, lambda r: stand(r, "low", .80, .80, 190))
    def herbs(r):
        m = stand(r, "straw", .40, .40, 120); umbel(m, r, .04, .02, .84, 9, 1); umbel(m, r, -.14, .10, .70, 8, 1); return m
    clump("herb_a", 205, herbs)
    def spiny(r):
        m = stand(r, "low", .40, .40, 140); thistle(m, r, 0, 0, .78); return m
    clump("herb_b", 206, spiny)
    for o in scene.objects: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(ROOT / "build/land/land-plants.glb"), use_selection=True, export_image_format="NONE", export_tangents=False, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_yup=True, export_materials="EXPORT"); say("DONE", (ROOT / "build/land/land-plants.glb").stat().st_size)
