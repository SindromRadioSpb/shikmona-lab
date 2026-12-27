"""Verify the original CC0 garden maps. Restore from Poly Haven only with --fetch."""
import argparse
from hashlib import sha256
from pathlib import Path
from urllib.request import Request, urlopen

DEST = Path(__file__).resolve().parents[1] / "lab/tide/harbor"
ORIGIN = "https://dl.polyhaven.org/file/ph-assets/"
FILES = {
    "garden-leaf.jpg": (
        "Models/jpg/1k/shrub_04/shrub_04_diff_1k.jpg",
        "0b0fa0a474753d13f3093858cea79d0de05da1e6a0c5d6e181cd351080980b6c"),
    "garden-leaf-cut.png": (
        "Models/png/1k/shrub_04/shrub_04_alpha_1k.png",
        "6ddd60dcdbdcf55d7258ae747866f68f5acc9d88a7735c9eb05b02d6dec527e3"),
    "garden-leaf-normal.jpg": (
        "Models/jpg/1k/shrub_04/shrub_04_nor_gl_1k.jpg",
        "200d791e0474495bfc876ba1c289dade669c6a5b124647c55bc840a875f6b51c"),
    "palm-fibre.jpg": (
        "Textures/jpg/1k/palm_bark/palm_bark_diff_1k.jpg",
        "80cbe5ee11af799db082cdb342601a70b81a5f54b98eb587e87dcb5bf5e1f395")
}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--fetch", action="store_true")
    args = parser.parse_args()
    for name, (path, expected) in FILES.items():
        dest = DEST / name
        if args.fetch:
            request = Request(ORIGIN + path, headers={"User-Agent": "Shikmona Lab educational assets"})
            with urlopen(request, timeout=60) as response:
                data = response.read()
        else:
            data = dest.read_bytes()
        if sha256(data).hexdigest() != expected:
            raise ValueError(f"Unexpected data for {name}")
        if args.fetch:
            dest.write_bytes(data)
        print(name, len(data), "bytes verified")


if __name__ == "__main__":
    main()
