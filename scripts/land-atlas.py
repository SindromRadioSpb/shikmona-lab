"""Join the photographed twigs and grass into one sheet and slim the models.

  python scripts/land-atlas.py
Reads build/land/tiles and build/land/land-plants.glb (written by
scripts/land-plants.py); writes land-plants.webp, land-plants-small.webp and
land-plants.glb. The last twig tile is made here: bark on the left, closed
foliage on the right, both opaque and grey-green so that each species can tint
them."""
import json, struct
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
ROOT = Path(__file__).resolve().parents[1]; SRC = ROOT / "build/land"; OUT = ROOT / "lab/tide/harbor"; rng = np.random.default_rng(3)
twigs = ["lentisk", "buckthorn", "saltbush", "tamarisk", "wattle", "dead", "burnet"]; grass = ["straw", "gold", "green", "herbs"]
def smooth(n, m, sx, sy): a = Image.fromarray((rng.random((n // sy + 2, m // sx + 2)) * 255).astype(np.uint8)).resize((m, n), Image.BICUBIC); return np.asarray(a, np.float32) / 255
bark = .5 * smooth(512, 256, 5, 46) + .3 * smooth(512, 256, 3, 14) + .2 * smooth(512, 256, 40, 90); bark = np.clip((bark - .28) * 1.9, 0, 1)
solid = Image.new("RGB", (512, 512), (46, 52, 34)); solid.paste(Image.fromarray((np.dstack([bark * 118 + 44, bark * 104 + 38, bark * 88 + 32])).astype(np.uint8)), (0, 0))
heap = Image.new("RGB", (256, 512), (26, 30, 19)); leaves = [Image.open(SRC / f"tiles/{k}.png").convert("RGBA") for k in ("lentisk", "buckthorn")]
for i in range(150):
    k = leaves[i % 2].resize((190, 190), Image.LANCZOS).rotate(float(rng.uniform(-60, 60)), Image.BICUBIC, expand=True); shade = .34 + .5 * i / 150; rgb = Image.merge("RGB", [c.point(lambda v: int(v * shade)) for c in k.split()[:3]]); heap.paste(rgb, (int(rng.uniform(-140, 200)), int(rng.uniform(-140, 460))), k.split()[3])
solid.paste(heap, (256, 0))
sheet = np.zeros((2048, 2048, 4), np.float32)
for i, k in enumerate(twigs): sheet[i // 4 * 512:i // 4 * 512 + 512, i % 4 * 512:i % 4 * 512 + 512] = np.asarray(Image.open(SRC / f"tiles/{k}.png").convert("RGBA"), np.float32) / 255
sheet[512:1024, 1536:, :3] = np.asarray(solid, np.float32) / 255; sheet[512:1024, 1536:, 3] = 1
for i, k in enumerate(grass): sheet[1024 + i // 2 * 512:1536 + i // 2 * 512, i % 2 * 1024:i % 2 * 1024 + 1024] = np.asarray(Image.open(SRC / f"tiles/grass-{k}.png").convert("RGBA"), np.float32) / 255
# The thistles of the herb tile came out slate grey; dead ones are straw brown.
tile = sheet[1536:2048, 1024:, :3]; slate = np.clip((tile[..., 2:] / np.maximum(tile[..., :1], .02) - .78) * 6, 0, 1); tile[:] = tile * (1 - slate) + tile.mean(2, keepdims=True) * np.array([1.06, .90, .68], np.float32) * .82 * slate
def bleed(im):
    """Carry the plant colour outwards, so that mipmaps keep no dark fringe."""
    a = im[..., 3:]; out = np.where(a > .35, im[..., :3], 0); done = a[..., 0] > .35
    for _ in range(20):
        steps = ((1, 0), (-1, 0), (0, 1), (0, -1)); s = sum(np.roll(np.where(done[..., None], out, 0), d, (0, 1)) for d in steps); k = sum(np.roll(done.astype(np.float32), d, (0, 1)) for d in steps); new = ~done & (k > 0); out[new] = s[new] / k[new][:, None]; done |= new
    h, w = a.shape[0] // 4, a.shape[1] // 4
    for y in range(4):
        for x in range(4):
            box = np.s_[y * h:(y + 1) * h, x * w:(x + 1) * w]; d = done[box]; solid_ = a[box][..., 0] > .35; c = out[box]
            if solid_.any(): c[~d] = c[solid_].mean(0)
    return np.concatenate([out, a], 2)
for tag, n in (("", 2048), ("-small", 1024)):
    im = sheet if n == 2048 else np.asarray(Image.fromarray((bleed(sheet) * 255 + .5).astype(np.uint8)).resize((n, n), Image.LANCZOS), np.float32) / 255
    f = OUT / f"land-plants{tag}.webp"; Image.fromarray((np.clip(bleed(im), 0, 1) * 255 + .5).astype(np.uint8)).save(f, quality=78, alpha_quality=82, method=6, exact=True); print(f.name, f.stat().st_size // 1024, "KiB")
for k in twigs + ["grass-" + g for g in grass]:
    a = np.asarray(Image.open(SRC / f"tiles/{k}.png"), np.float32) / 255; print(k, "cover %.2f" % (a[..., 3] > .4).mean(), "mean", (a[..., :3][a[..., 3] > .6].mean(0) * 255).round().tolist())

# ---- models: byte normals and colours, short texture coordinates, 2 mm grid
raw = (SRC / "land-plants.glb").read_bytes(); n = struct.unpack("<I", raw[12:16])[0]; doc = json.loads(raw[20:20 + n]); body = raw[28 + n:]
TYPES = {5120: np.int8, 5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; WIDE = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}
def read(i): a = doc["accessors"][i]; v = doc["bufferViews"][a["bufferView"]]; t = TYPES[a["componentType"]]; k = WIDE[a["type"]]; return np.frombuffer(body, t, a["count"] * k, v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, k), a
views, accessors, data = [], [], b""
def put(arr, ctype, kind, target, **extra):
    global data
    views.append(dict(buffer=0, byteOffset=len(data), byteLength=arr.nbytes, target=target)); data += arr.tobytes(); data += b"\0" * (-len(data) % 4); accessors.append(dict(bufferView=len(views) - 1, componentType=ctype, count=len(arr), type=kind, **extra)); return len(accessors) - 1
for mesh in doc["meshes"]:
    p = mesh["primitives"][0]; at = p["attributes"]; loose = not mesh["name"][-2] == "_" or not mesh["name"][-1].isdigit(); new = {}
    pos = np.round(read(at["POSITION"])[0] * 512) / 512; new["POSITION"] = put(pos.astype(np.float32), 5126, "VEC3", 34962, min=pos.min(0).tolist(), max=pos.max(0).tolist())
    col, a = read(at["COLOR_0"]); col = col.astype(np.float32) / {5126: 1, 5123: 65535, 5121: 255}[a["componentType"]]; rgba = np.ones((len(col), 4)); rgba[:, :3] = col[:, :3]
    if loose: rgba[:, :3] = np.sqrt(np.clip(rgba[:, :3], 0, 1))  # square in the shader
    new["COLOR_0"] = put((np.clip(rgba, 0, 1) * 255 + .5).astype(np.uint8), 5121, "VEC4", 34962, normalized=True)
    if not loose:
        nor = read(at["NORMAL"])[0]; b = np.zeros((len(nor), 4), np.int8); b[:, :3] = np.round(nor * 127); k = put(b, 5120, "VEC3", 34962, normalized=True); views[-1]["byteStride"] = 4; new["NORMAL"] = k
        uv = read(at["TEXCOORD_0"])[0]; new["TEXCOORD_0"] = put((np.clip(uv, 0, 1) * 65535 + .5).astype(np.uint16), 5123, "VEC2", 34962, normalized=True)
    idx = read(p["indices"])[0]; idx = idx.astype(np.uint16 if len(pos) < 65536 else np.uint32); p["attributes"] = new; p["indices"] = put(idx, 5123 if idx.dtype == np.uint16 else 5125, "SCALAR", 34963)
doc.update(bufferViews=views, accessors=accessors, buffers=[dict(byteLength=len(data))]); doc["extensionsUsed"] = doc["extensionsRequired"] = ["KHR_mesh_quantization"]
js = json.dumps(doc, separators=(",", ":")).encode(); js += b" " * (-len(js) % 4)
(OUT / "land-plants.glb").write_bytes(struct.pack("<4sIIII", b"glTF", 2, 28 + len(js) + len(data), len(js), 0x4E4F534A) + js + struct.pack("<II", len(data), 0x004E4942) + data); print("land-plants.glb", (OUT / "land-plants.glb").stat().st_size // 1024, "KiB")
