"""Take the four scanned shrubs out of coast-field.glb. scripts/land-plants.py
replaces them, and the rocks, stones and tufts of that file stay in use.

  python scripts/land-trim.py      (again after scripts/coast-field.py)"""
import json, struct
from pathlib import Path
F = Path(__file__).resolve().parents[1] / "lab/tide/harbor/coast-field.glb"; GONE = {"broom_a", "lentisk_a", "lentisk_b", "scrub_a"}
raw = F.read_bytes(); n = struct.unpack("<I", raw[12:16])[0]; d = json.loads(raw[20:20 + n]); body = raw[28 + n:]
def keep(items, used): order = [i for i in range(len(items)) if i in used]; return [items[i] for i in order], {old: new for new, old in enumerate(order)}
nodes, m = keep(d["nodes"], {i for i, x in enumerate(d["nodes"]) if d["meshes"][x["mesh"]]["name"] not in GONE} if all("mesh" in x for x in d["nodes"]) else set(range(len(d["nodes"]))))
d["nodes"] = nodes; d["scenes"][0]["nodes"] = [m[i] for i in d["scenes"][0]["nodes"] if i in m]
d["meshes"], m = keep(d["meshes"], {x["mesh"] for x in nodes})
for x in nodes: x["mesh"] = m[x["mesh"]]
prims = [p for x in d["meshes"] for p in x["primitives"]]; d["materials"], m = keep(d["materials"], {p["material"] for p in prims if "material" in p})
for p in prims:
    if "material" in p: p["material"] = m[p["material"]]
def refs(o):
    if isinstance(o, dict):
        for k, v in o.items():
            if k.endswith("Texture") and isinstance(v, dict) and "index" in v: yield v
            yield from refs(v)
    elif isinstance(o, list):
        for v in o: yield from refs(v)
tex = [r for x in d["materials"] for r in refs(x)]; d["textures"], m = keep(d["textures"], {r["index"] for r in tex})
for r in tex: r["index"] = m[r["index"]]
src = lambda t: t["extensions"]["EXT_texture_webp"] if "extensions" in t else t
d["images"], m = keep(d["images"], {src(t)["source"] for t in d["textures"]})
for t in d["textures"]: src(t)["source"] = m[src(t)["source"]]
d["accessors"], m = keep(d["accessors"], {a for p in prims for a in [*p["attributes"].values(), p["indices"]]})
for p in prims: p["indices"] = m[p["indices"]]; p["attributes"] = {k: m[v] for k, v in p["attributes"].items()}
old = d["bufferViews"]; d["bufferViews"], m = keep(old, {a["bufferView"] for a in d["accessors"]} | {i["bufferView"] for i in d["images"]})
for a in d["accessors"] + d["images"]: a["bufferView"] = m[a["bufferView"]]
out = b""
for v in d["bufferViews"]: part = body[v.get("byteOffset", 0):v.get("byteOffset", 0) + v["byteLength"]]; v["byteOffset"] = len(out); out += part + b"\0" * (-len(part) % 4)
d["buffers"] = [dict(byteLength=len(out))]; js = json.dumps(d, separators=(",", ":")).encode(); js += b" " * (-len(js) % 4)
F.write_bytes(struct.pack("<4sIIII", b"glTF", 2, 28 + len(js) + len(out), len(js), 0x4E4F534A) + js + struct.pack("<II", len(out), 0x004E4942) + out); print(F.name, F.stat().st_size // 1024, "KiB", [x["name"] for x in d["meshes"]])
