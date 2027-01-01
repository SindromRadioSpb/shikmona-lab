"""Pack the baked stones: one quantised GLB and two strips of eight square layers.

shore-stones-colour: albedo relative to the mean of its stone, 0.35 linear.
shore-stones-relief: tangent normal in RG, ambient occlusion in B."""
import json, struct, sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image
ROOT = Path(__file__).resolve().parents[1]; SRC = ROOT / "build/stones/out"; OUT = ROOT / "lab/tide/harbor"; COUNT = 8
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 1e-6, 1) ** (1 / 2.4) - .055)
load = lambda k, kind: np.load(SRC / f"{k}-{kind}.npy").astype(np.float32)
def strip(size):
    colour, relief = [], []
    for k in range(COUNT):
        c, n, a = (cv2.resize(load(k, j), (size, size), interpolation=cv2.INTER_AREA) for j in ("colour", "normal", "ao")); used = a[..., 0] > .01
        mean = c[used].mean(0); rel = c / mean; grey = (rel @ np.array([.3, .59, .11], np.float32))[..., None]
        # Keep a third of the granite hues. Kurkar varies mostly in lightness.
        colour.append(np.clip(.35 * (grey + .34 * (rel - grey)) ** .82, 0, 1)); relief.append(np.dstack([n[..., :2], np.clip(a[..., :1] * 1.06, 0, 1)]))
        colour[-1][~used] = .35; relief[-1][~used] = (.5, .5, .9)
    # glTF puts the first texel row at v = 0, Blender stores its image bottom up.
    return [np.concatenate([x[::-1] for x in s]) for s in (colour, relief)]
def save(a, f, **k): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(OUT / f, **k); print(f, (OUT / f).stat().st_size // 1024, "KiB")
c, r = strip(768); save(srgb(c), "shore-stones-colour.webp", quality=74, method=6); save(r, "shore-stones-relief.webp", quality=80, method=6)
c, r = strip(384); save(srgb(c), "shore-stones-colour-small.webp", quality=74, method=6); save(r, "shore-stones-relief-small.webp", quality=78, method=6)

blob = bytearray(); views, accessors, meshes, nodes = [], [], [], []
def add(a, target, kind, comp, norm=False, **k):
    while len(blob) % 4: blob.append(0)
    at = len(blob); raw = a.tobytes(); blob.extend(raw); v = {"buffer": 0, "byteOffset": at, "byteLength": len(raw), "target": target}
    if target == 34962: v["byteStride"] = a.strides[0]
    views.append(v); accessors.append({"bufferView": len(views) - 1, "componentType": comp, "count": len(a), "type": kind, **({"normalized": True} if norm else {}), **k}); return len(accessors) - 1
for k in range(COUNT):
    for level in ("low", "mid", "far"):
        m = np.load(SRC / f"{k}-{level}.npz"); p = np.zeros((len(m["p"]), 4), np.int16); p[:, :3] = np.round(m["p"][:, [0, 2, 1]] * (1, 1, -1) / 1.2 * 32767)
        n = np.zeros((len(p), 4), np.int8); n[:, :3] = np.round(m["n"][:, [0, 2, 1]] * (1, 1, -1) * 127); uv = m["uv"].copy(); uv[:, 1] = 1 - uv[:, 1]
        a = {"POSITION": add(p, 34962, "VEC3", 5122, True, min=(p[:, :3].min(0) / 32767).tolist(), max=(p[:, :3].max(0) / 32767).tolist()), "NORMAL": add(n, 34962, "VEC3", 5120, True), "TEXCOORD_0": add(np.round(np.clip(uv, 0, 1) * 65535).astype(np.uint16), 34962, "VEC2", 5123, True)}
        meshes.append({"primitives": [{"attributes": a, "indices": add(m["i"], 34963, "SCALAR", 5123)}]}); nodes.append({"name": f"{level}{k}", "mesh": len(meshes) - 1, "scale": [1.2] * 3})
while len(blob) % 4: blob.append(0)
doc = json.dumps({"asset": {"version": "2.0", "generator": "scripts/shore-stones-pack.py"}, "extensionsUsed": ["KHR_mesh_quantization"], "extensionsRequired": ["KHR_mesh_quantization"], "scene": 0, "scenes": [{"nodes": list(range(len(nodes)))}], "nodes": nodes, "meshes": meshes, "accessors": accessors, "bufferViews": views, "buffers": [{"byteLength": len(blob)}]}).encode()
doc += b" " * (-len(doc) % 4); body = struct.pack("<II", len(doc), 0x4E4F534A) + doc + struct.pack("<II", len(blob), 0x004E4942) + blob
(OUT / "shore-stones.glb").write_bytes(struct.pack("<III", 0x46546C67, 2, 12 + len(body)) + body); print("shore-stones.glb", (12 + len(body)) // 1024, "KiB")
