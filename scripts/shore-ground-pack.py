"""Pack the four modelled strand tiles of scripts/shore-ground.py for the web.

Atlas rows, top first: shell hash | pebble drift / damp grit | mixed grit.
beach-colour holds the albedo, beach-relief the normal slope in RG and the
height in B. Every tile keeps a cyclic gutter of 1/32 against mip bleeding."""
from pathlib import Path
import cv2
import numpy as np
from PIL import Image
ROOT = Path(__file__).resolve().parents[1]; SRC = ROOT / "build/shore"; OUT = ROOT / "lab/tide/harbor"
# name, mean linear albedo, saturation against the render, mix towards the mean
TILES = [("hash", (.455, .398, .322), .86), ("drift", (.335, .285, .215), .92), ("grit", (.262, .222, .168), .80), ("mixed", (.345, .298, .232), .82)]
def load(name, kind):
    im = cv2.imread(str(SRC / f"{name}-{kind}.png"), -1).astype(np.float32) / 65535
    return im[..., ::-1] if im.ndim == 3 else im[..., None]
def small(im, n):
    # Wrap before filtering so the seam gets the same kernel as the middle.
    p = 32; w = np.pad(im, ((p, p), (p, p), (0, 0)), "wrap"); k = im.shape[0] / n; m = round(w.shape[0] / k)
    out = cv2.resize(w, (m, m), interpolation=cv2.INTER_AREA); out = out.reshape(m, m, -1); c = round(p / k); return out[c:c + n, c:c + n]
def atlas(tiles, size):
    g = size // 64; n = size // 2 - 2 * g; sheet = np.zeros((size, size, 3), np.float32)
    for i, t in enumerate(tiles):
        cell = np.pad(small(t, n), ((g, g), (g, g), (0, 0)), "wrap"); y, x = divmod(i, 2); h = size // 2; sheet[y * h:(y + 1) * h, x * h:(x + 1) * h] = cell
    return sheet
colour, relief = [], []
for name, mean, sat in TILES:
    c = load(name, "colour"); grey = c @ np.array([.2126, .7152, .0722], np.float32); c = grey[..., None] + (c - grey[..., None]) * sat
    c *= np.array(mean, np.float32) / c.mean((0, 1)); n = load(name, "normal"); h = load(name, "height")[..., :1]; lo, hi = np.percentile(h, (1, 99.6))
    # Sub-pixel grains average to a flat normal. Restore some of their contrast.
    slope = (n[..., :2] * 2 - 1) / np.maximum(.35, n[..., 2:] * 2 - 1); colour.append(np.clip(c, 0, 1)); relief.append(np.dstack([slope, np.clip((h - lo) / (hi - lo), 0, 1)]))
    print(name, "linear mean", c.mean((0, 1)).round(3), "height", h.mean().round(3))
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 1e-6, 1) ** (1 / 2.4) - .055)
def save(a, f, **k): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(OUT / f, **k); print(f, (OUT / f).stat().st_size // 1024, "KiB")
def pack(size): r = atlas(relief, size); r[..., :2] = r[..., :2] / np.sqrt(1 + (r[..., :2] ** 2).sum(-1, keepdims=True)) * .5 + .5; return r
save(srgb(atlas(colour, 2048)), "beach-colour.webp", quality=76, method=6); save(pack(1536), "beach-relief.webp", quality=80, method=6)
save(srgb(atlas(colour, 1024)), "beach-colour-small.webp", quality=74, method=6); save(pack(768), "beach-relief-small.webp", quality=76, method=6)
