"""Fetch the CC0 Poly Haven scans used by scripts/coast-field.py into build/source."""
import json, sys, hashlib, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1] / "build/source"
MODELS = ["grass_medium_01", "grass_medium_02", "searsia_lucida", "searsia_burchellii", "wild_rooibos_bush",
          "namaqualand_rocks_01", "namaqualand_stones_01"]
TEXTURES = ["gravelly_sand", "dry_ground_rocks", "withered_grass", "sparse_grass", "rocks_ground_08"]
def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "asset-fetch/1.0"}), timeout=60).read()
def save(job):
    path, url, md5 = job
    if path.exists() and hashlib.md5(path.read_bytes()).hexdigest() == md5: return 0
    data = get(url)
    assert hashlib.md5(data).hexdigest() == md5, url
    path.parent.mkdir(parents=True, exist_ok=True); path.write_bytes(data)
    return len(data)
def listing(name):
    files = json.loads(get("https://api.polyhaven.com/files/" + name)); base = ROOT / name
    if name in MODELS:
        g = files["gltf"]["1k"]["gltf"]
        jobs = [(base / (name + ".gltf"), g["url"], g["md5"])] + [(base / k, v["url"], v["md5"]) for k, v in g["include"].items()]
        for kind in ("Alpha", "dry_diff"):
            if kind in files: jobs.append((base / f"{kind}.jpg", files[kind]["1k"]["jpg"]["url"], files[kind]["1k"]["jpg"]["md5"]))
        return jobs
    return [(base / f"{k}.jpg", files[k]["1k"]["jpg"]["url"], files[k]["1k"]["jpg"]["md5"]) for k in ("Diffuse", "nor_gl", "Rough", "Displacement")]
with ThreadPoolExecutor(8) as pool:
    jobs = [j for part in pool.map(listing, MODELS + TEXTURES) for j in part]
    print(len(jobs), "files", sum(pool.map(save, jobs)) // 1024, "KiB fetched")

# The packaged glTF omits the leaf mask. Join colour and mask for Blender.
import numpy as np
from PIL import Image
for name in MODELS:
    mask = ROOT / name / "Alpha.jpg"
    if not mask.exists(): continue
    a = np.asarray(Image.open(mask).convert("L"), np.float32) / 255
    def rgb(f): return np.asarray(Image.open(f).convert("RGB"), np.float32) / 255
    c = rgb(next((ROOT / name / "textures").glob("*_diff_1k.jpg")))
    # Summer grass on the Haifa shore: mostly straw with a little green left.
    if name == "grass_medium_02": c = .18 * c + .82 * rgb(ROOT / name / "dry_diff.jpg")
    if name == "grass_medium_01": c = .55 * c + .45 * rgb(ROOT / name / "dry_diff.jpg")
    solid = a > .6; out = np.where(solid[..., None], c, 0); done = solid.copy()
    for _ in range(12):
        shifts = ((1, 0), (-1, 0), (0, 1), (0, -1))
        total = sum(np.roll(out * done[..., None], d, (0, 1)) for d in shifts); count = sum(np.roll(done.astype(np.float32), d, (0, 1)) for d in shifts)
        new = ~done & (count > 0); out[new] = total[new] / count[new][:, None]; done |= new
    out[~done] = c[solid].mean(0)
    Image.fromarray((np.dstack([out, a]) * 255 + .5).astype(np.uint8)).save(ROOT / name / "leaf.png")
