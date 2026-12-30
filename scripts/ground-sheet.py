"""Contact sheet: python scripts/ground-sheet.py OUT.jpg COLS WIDTH image [image ...]"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw
out, cols, width, *files = sys.argv[1:]
cols, width = int(cols), int(width)
tiles = []
for f in files:
    im = Image.open(f).convert("RGB")
    im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    ImageDraw.Draw(im).text((8, 6), "/".join(Path(f).parts[-2:]), fill="yellow", stroke_width=2, stroke_fill="black")
    tiles.append(im)
h = max(t.height for t in tiles)
sheet = Image.new("RGB", (cols * width, -(-len(tiles) // cols) * h))
for i, t in enumerate(tiles):
    sheet.paste(t, (i % cols * width, i // cols * h))
sheet.save(out, quality=88)
