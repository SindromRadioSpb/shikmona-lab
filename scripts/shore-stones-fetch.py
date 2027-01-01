"""Fetch the CC0 Poly Haven boulder scans used by scripts/shore-stones.py into build/stones."""
import hashlib, json, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1] / "build/stones"
MODELS = ["namaqualand_boulder_03", "namaqualand_boulder_04", "namaqualand_boulder_05", "namaqualand_boulder_06", "namaqualand_boulders_01", "rock_09", "boulder_01", "moon_rock_01"]
def get(url): return urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "asset-fetch/1.0"}), timeout=90).read()
def save(job):
    path, url, md5 = job
    if path.exists() and hashlib.md5(path.read_bytes()).hexdigest() == md5: return 0
    data = get(url); assert hashlib.md5(data).hexdigest() == md5, url
    path.parent.mkdir(parents=True, exist_ok=True); path.write_bytes(data); return len(data)
def listing(name):
    g = json.loads(get("https://api.polyhaven.com/files/" + name))["gltf"]["2k"]["gltf"]; base = ROOT / name
    return [(base / (name + ".gltf"), g["url"], g["md5"])] + [(base / k, v["url"], v["md5"]) for k, v in g["include"].items() if "_arm_" not in k]
with ThreadPoolExecutor(8) as pool:
    jobs = [j for part in pool.map(listing, MODELS) for j in part]; print(len(jobs), "files", sum(pool.map(save, jobs)) // 1024, "KiB fetched")
