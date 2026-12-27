"""Pack five CC0 Poly Haven scans for the interactive beach surface.
Run from the repository root with Python, NumPy and Pillow. No local photography
is read. Source catalogues and original maps live in the ignored build cache.
"""
from pathlib import Path
import argparse
from urllib.request import Request, urlopen
import hashlib
import json
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "build/beach"
OUT = ROOT / "lab/tide/harbor"
CACHE.mkdir(parents=True, exist_ok=True)
# Upper row first. Target means are sRGB values before runtime wetting.
# The first two maps correspond to the wrack and the gravel crest. The last
# two are the compact beach and the light, dusty strip below the yard.
TILES = [
    ("shell_floor_01", (165, 150, 132)),
    ("coast_sand_03", (174, 160, 141)),
    ("coast_sand_04", (152, 135, 112)),
    ("stadium_limestone_gravel_floor", (168, 151, 129)),
]


def download(url):
    request = Request(url, headers={"User-Agent": "Shikmona Lab (offline geology art development)"})
    with urlopen(request, timeout=90) as response:
        return response.read()


def source(name, kind):
    meta = CACHE / f"{name}.json"
    if not meta.exists():
        meta.write_bytes(download("https://api.polyhaven.com/files/" + name))
    entry = json.loads(meta.read_bytes())[kind]["1k"]["jpg"]
    url = entry["url"]
    if not url.startswith("https://dl.polyhaven.org/"):
        raise ValueError(url)
    path = CACHE / url.split("/")[-1]
    if not path.exists():
        path.write_bytes(download(url))
    if hashlib.md5(path.read_bytes()).hexdigest() != entry["md5"]:
        raise ValueError("Poly Haven checksum mismatch at " + str(path))
    mode = "RGB" if kind in ("Diffuse", "nor_gl") else "L"
    with Image.open(path) as original:
        return np.asarray(original.convert(mode), dtype=np.float32)


def pack(atlas, index, rgb):
    # Cyclic gutters prevent bleed from neighbouring materials through
    # anisotropic sampling. Keep the same gutter ratio at either resolution.
    size = atlas.width // 2
    gutter = size // 32
    w = size - 2 * gutter
    tile = Image.fromarray(np.uint8(np.clip(np.rint(rgb), 0, 255)))
    if tile.size != (w, w):
        tile = tile.resize((w, w), Image.Resampling.LANCZOS)
    padded = np.pad(np.asarray(tile), ((gutter, gutter), (gutter, gutter), (0, 0)), "wrap")
    atlas.paste(Image.fromarray(padded), ((index % 2) * size, (index // 2) * size))


def pebble_layer(kind):
    # The river scan is at twice the grain size of the marine deposit.
    tile = source("dry_river_pebbles", kind)
    reduced = np.asarray(Image.fromarray(np.uint8(tile)).resize((512, 512), Image.Resampling.LANCZOS),
                         dtype=np.float32)
    return np.tile(reduced, (2, 2, 1) if reduced.ndim == 3 else (2, 2))


def mixed_clasts(shells, slope, level):
    # Compare scan heights, keeping protruding pale chips between the dark
    # pebbles. The same selection must be applied to colour and shape.
    raw = pebble_layer("Diffuse")
    occlusion = pebble_layer("AO")
    normal = pebble_layer("nor_gl")[:, :, :2]
    normal -= normal.mean(axis=(0, 1)) - 127.5
    relief = pebble_layer("Displacement")
    crest = 128 + 46 * (relief - relief.mean()) / relief.std()
    cover = np.clip(.48 + (crest - level) / 63, 0, 1)
    cover *= cover * (3 - 2 * cover)
    rock = np.array([134, 114, 94]) + (raw - raw.mean(axis=(0, 1))) * 1.31
    rock *= (.42 + .58 * (occlusion / occlusion.mean()).clip(.19, 1.14))[:, :, None]
    chalk = np.array([194, 177, 153]) + (shells - shells.mean(axis=(0, 1))) * 1.28
    colour = chalk + (rock - chalk) * cover[:, :, None]
    slope += (normal - slope) * cover[:, :, None]
    level = level + (crest - level) * cover
    return colour, slope, level


def compact():
    # Preserve tile boundaries and the 1:32 gutter. Phones request only
    # these files, without allocating desktop-sized images or canvases.
    with Image.open(OUT / "beach-colour.webp") as source_map:
        source_map.resize((1280, 1280), Image.Resampling.LANCZOS).save(
            OUT / "beach-colour-small.webp", quality=86, method=6)
    with Image.open(OUT / "beach-relief.jpg") as source_map:
        source_map.resize((896, 896), Image.Resampling.LANCZOS).save(
            OUT / "beach-relief-small.jpg", quality=83, subsampling=0, optimize=True)


def build():
    colour = Image.new("RGB", (2048, 2048))
    shape = Image.new("RGB", (1280, 1280))
    for index, (name, target) in enumerate(TILES):
        albedo = source(name, "Diffuse")
        ao = source(name, "AO")
        rgb = albedo * (np.array(target) / albedo.mean(axis=(0, 1)))
        # Soften occlusion already present on dark scans while retaining the
        # microscopic cavities which a metre-scale contact map cannot resolve.
        occlusion = np.clip(ao / ao.mean(), .27, 1.12)
        rgb *= (.56 + .44 * occlusion[:, :, None])
        n = source(name, "nor_gl")[:, :, :2].copy()
        n -= n.mean(axis=(0, 1)) - 127.5
        h = source(name, "Displacement")
        rough = source(name, "Rough")
        height = 127.5 + 39 * (h - h.mean()) / max(10., h.std()) + .29 * (rough - rough.mean())
        if name == "coast_sand_03":
            rgb, n, height = mixed_clasts(rgb, n, height)
        pack(colour, index, rgb)
        pack(shape, index, np.dstack((n, height)))
    colour.save(OUT / "beach-colour.webp", quality=88, method=6)
    # No chroma subsampling for the two independent vector components.
    shape.save(OUT / "beach-relief.jpg", quality=84, subsampling=0, optimize=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--small-only", action="store_true",
                        help="Rebuild only the phone maps offline from the desktop files")
    if not parser.parse_args().small_only:
        build()
    compact()
