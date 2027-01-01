"""Generate the tileable foam field of the breaker and its wake, seed 143.

Each channel is rank-equalised: a threshold of 1 - a covers exactly the share a
of the surface, so the shader dissolves foam by coverage instead of fading it.
R  lace: thick walls between large drained cells, as in photographs 143 and 010
G  fine bubbles
B  lace drawn out along V, for the backwash and wind streaks"""
from pathlib import Path
import cv2
import numpy as np
from PIL import Image
N = 1024; rng = np.random.default_rng(143); OUT = Path(__file__).resolve().parents[1] / "lab/tide/harbor/shore-lace.webp"
v, u = np.meshgrid(*(2 * [(np.arange(N) + .5) / N]), indexing="ij")
def noise(sigma):
    m = int(3 * sigma) + 1; a = np.pad(rng.standard_normal((N, N)), m, "wrap"); a = cv2.GaussianBlur(a, (0, 0), sigma)[m:-m, m:-m]; return a / a.std()
def rank(a):
    r = np.empty(a.size); r[np.argsort(a, axis=None, kind="stable")] = np.linspace(0, 1, a.size); return r.reshape(a.shape)
def walls(columns, rows, warp, sigma):
    # Gap between the two nearest cell centres: zero on a wall, large in a hole. One jittered centre per grid cell.
    jx, jy = rng.random((rows, columns)), rng.random((rows, columns)); x, y = (u + warp * noise(sigma)) * columns, (v + warp * noise(sigma)) * rows
    i, j = np.floor(x).astype(int), np.floor(y).astype(int); a, b = np.full((N, N), 9.), np.full((N, N), 9.)
    for di in range(-2, 3):
        for dj in range(-2, 3):
            r, c = (j + dj) % rows, (i + di) % columns; d = np.hypot(i + di + jx[r, c] - x, j + dj + jy[r, c] - y)
            b = np.minimum(b, np.maximum(a, d)); a = np.minimum(a, d)
    return b - a
big, mid, tiny = walls(12, 12, .016, 34), walls(30, 30, .007, 12), walls(95, 95, .002, 4)
lace = -np.minimum(big, .32 + .9 * mid) + .11 * noise(60) + .09 * noise(20) + .10 * np.exp(-3 * tiny) + .03 * noise(1.6)
fine = -tiny + .55 * np.exp(-2 * mid) + .25 * noise(26) + .12 * noise(1.2)
drawn = -np.minimum(walls(22, 7, .013, 30), .36 + .9 * walls(48, 20, .006, 11)) + .12 * noise(50) + .05 * noise(2)
rgb = np.stack([rank(a) for a in (lace, fine, drawn)], -1)
Image.fromarray((rgb * 255 + .5).astype(np.uint8)).save(OUT, quality=82, method=6); print(OUT.stat().st_size // 1024, "KiB")
