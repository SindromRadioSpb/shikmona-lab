"""Pack the five scanned ground layers and the distant shrub cards for the web.

Layers, top to bottom of each strip: 0 gravelly sand, 1 stony loam,
2 withered grass, 3 sparse turf, 4 kurkar rock. Colour is balanced towards
the pale coastal soil of the site photographs. Relief holds the normal slope
in RG and the height in B, the same packing as beach-relief.jpg."""
from pathlib import Path
import numpy as np
from PIL import Image
ROOT = Path(__file__).resolve().parents[1]; SRC = ROOT / "build/source"; OUT = ROOT / "lab/tide/harbor"
# name, target mean colour in sRGB, saturation, contrast
LAYERS = [("gravelly_sand", (186, 166, 137), .62, 1.12), ("dry_ground_rocks", (167, 146, 117), .60, 1.10),
          ("withered_grass", (158, 141, 104), .95, 1.12), ("sparse_grass", (104, 103, 66), .85, 1.10), ("rocks_ground_08", (171, 158, 136), .55, 1.05)]
def load(name, kind, mode, n): return np.asarray(Image.open(SRC / name / f"{kind}.jpg").convert(mode).resize((n, n), Image.LANCZOS), np.float32) / 255
for n, tag in ((1024, ""), (512, "-small")):
    colour, relief = [], []
    for name, mean, sat, contrast in LAYERS:
        c = load(name, "Diffuse", "RGB", n); g = c.mean(2, keepdims=True)
        c = g + (c - g) * sat; c = (c - c.mean((0, 1))) * contrast + np.array(mean) / 255
        # Remove the broad light and dark patches that betray a repeat.
        low = np.asarray(Image.fromarray((np.clip(np.tile(c, (3, 3, 1)), 0, 1) * 255).astype(np.uint8)).resize((48, 48), Image.BOX).resize((3 * n, 3 * n), Image.BICUBIC), np.float32)[n:2 * n, n:2 * n] / 255
        c = c - .72 * (low - low.mean((0, 1)))
        colour.append(np.clip(c, 0, 1))
        nor = load(name, "nor_gl", "RGB", n); h = load(name, "Displacement", "L", n)
        lo, hi = np.percentile(h, (1, 99)); h = np.clip((h - lo) / max(1e-4, hi - lo), 0, 1)
        relief.append(np.dstack([nor[..., 0], nor[..., 1], h]))
        print(name, n, "mean", (c.mean((0, 1)) * 255).round().tolist())
    save = lambda a, f, **k: Image.fromarray((np.concatenate(a) * 255 + .5).astype(np.uint8)).save(OUT / f, **k)
    save(colour, f"coast-ground{tag}.webp", quality=80, method=6); save(relief, f"coast-ground-relief{tag}.webp", quality=84, method=6)
cards = ROOT / "build/ground/coast-cards.png"
if cards.exists():
    im = np.asarray(Image.open(cards).convert("RGBA"), np.float32) / 255; a = im[..., 3:]
    # Bleed leaf colour outwards so mipmaps do not pick up a dark fringe.
    rgb = im[..., :3] * a; w = a.copy(); out = np.where(a > .5, im[..., :3], 0); done = a[..., 0] > .5
    for _ in range(24):
        s = sum(np.roll(np.where(done[..., None], out, 0), d, (0, 1)) for d in ((1, 0), (-1, 0), (0, 1), (0, -1)))
        k = sum(np.roll(done.astype(np.float32), d, (0, 1)) for d in ((1, 0), (-1, 0), (0, 1), (0, -1)))
        new = (~done) & (k > 0); out[new] = s[new] / k[new][:, None]; done |= new
    out[~done] = out[a[..., 0] > .5].mean(0)
    Image.fromarray((np.concatenate([out, a], 2) * 255 + .5).astype(np.uint8)).save(OUT / "coast-cards.webp", quality=84, method=6, alpha_quality=90, exact=True)
for f in sorted(OUT.glob("coast-*.webp")): print(f.name, f.stat().st_size // 1024, "KiB")
