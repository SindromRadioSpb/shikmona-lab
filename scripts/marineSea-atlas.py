"""Periodic foam and refracted light atlas, generated entirely from noise."""
from pathlib import Path

import numpy as np
from PIL import Image


def smooth(a, b, value):
    u = np.clip((value - a) / (b - a), 0, 1)
    return u * u * (3 - 2 * u)


def noise(rng, n, cutoff):
    # Periodic low-pass filtered fields share no edge discontinuities.
    k = np.fft.fftfreq(n) * n / cutoff
    band = np.exp(-.5 * (k[None, :]**2 + k[:, None]**2))
    a = np.fft.ifft2(np.fft.fft2(rng.standard_normal((n, n))) * band).real
    return (a - a.mean()) / a.std()


def lace(rng, u, v, cells):
    # Difference in distance to the two nearest bubble centres, evaluated
    # in a deformed periodic domain. Smaller arms break up the main film.
    points = rng.uniform(.08, .92, size=(cells, cells, 2))
    x, y = u * cells, v * cells
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    first = np.full_like(x, 9.)
    second = first.copy()
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            P = points[(i+a) % cells, (j+b) % cells]
            d = (i+a+P[..., 0]-x)**2 + (j+b+P[..., 1]-y)**2
            second = np.minimum(second, np.maximum(first, d))
            first = np.minimum(first, d)
    return np.sqrt(second) - np.sqrt(first)


def focus(rng, n):
    # Trace 4 rays per output texel through a 4.3 m patch of ripples into
    # 55 cm of clear water. Scatter each hit between four bed samples.
    m = n * 2
    waves = noise(rng, m, 7.1) + .16 * noise(rng, m, 15.4)
    sx = np.roll(waves, 1, axis=1) - np.roll(waves, -1, axis=1)
    sz = np.roll(waves, 1, axis=0) - np.roll(waves, -1, axis=0)
    sx *= .106 / sx.std()
    sz *= .092 / sz.std()
    unit = 1 / np.sqrt(sx*sx + sz*sz + 1)
    sx *= unit
    sz *= unit
    sun = np.array([35., 78., -53.])
    sun /= np.linalg.norm(sun)
    eta = 1 / 1.333
    cosine = sun[0]*sx + sun[1]*unit + sun[2]*sz
    b = eta*cosine - np.sqrt(1 - eta*eta*(1 - cosine*cosine))
    y, x = np.mgrid[:m, :m] * .5
    reach = .55 * n / (4.3 * (eta*sun[1] - b*unit))
    x += reach * (-eta*sun[0] + b*sx)
    y += reach * (-eta*sun[2] + b*sz)
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    density = np.zeros(n*n)
    for a in (0, 1):
        for c in (0, 1):
            weight = (1 - abs(x-i-a)) * (1 - abs(y-j-c))
            index = ((i+a) % n) + n*((j+c) % n)
            density += np.bincount(index.ravel(), weights=weight.ravel(), minlength=n*n)
    density = density.reshape(n, n)/4
    k = np.fft.fftfreq(n) * np.pi * 2
    blur = np.exp(-.54 * (k[None, :]**2 + k[:, None]**2))
    flux = np.fft.ifft2(np.fft.fft2(density) * blur).real
    return .075 + .925 * (1 - np.exp(-.36*flux))


def build(n=512):
    rng = np.random.default_rng(101527)
    v, u = np.mgrid[:n, :n] / n
    for scale, strength in [(2.8, .030), (7.5, .008), (22., .0017)]:
        u += noise(rng, n, scale) * strength
        v += noise(rng, n, scale) * strength
    gaps = lace(rng, u, v, 13)
    tiny = lace(rng, u, v, 32)
    swell = noise(rng, n, 3.9)
    wear = noise(rng, n, 15.3)
    streak = .5 + .16*swell + .066*wear
    wall = (1 - smooth(.012, .12 + .075*streak, gaps))
    fine = (1 - smooth(.012, .13, tiny)) * smooth(-.95, .64, wear)
    filaments = (.83*wall + .49*fine) * smooth(-.4, .73, streak)
    curl = .5 + .21*noise(rng, n, 5.8) + .047*noise(rng, n, 29.)
    data = np.stack([filaments, streak, curl, focus(rng, n)], axis=-1)
    # Restrict secondary fields to 6 bits. No transfer curve is applied
    # at runtime, these channels store data rather than display colours.
    return np.rint(np.clip(data, 0, 1)*63).astype(np.uint8) * 4


if __name__ == '__main__':
    target = Path(__file__).resolve().parents[1] / 'lab/tide/harbor/marineSea-foam.webp'
    pixels = build()
    Image.fromarray(pixels).save(target, lossless=True, exact=True, method=6)
    assert np.array_equal(pixels, np.asarray(Image.open(target)))
    print(target, target.stat().st_size)
    print('Channel means', pixels.mean(axis=(0, 1))/255)
