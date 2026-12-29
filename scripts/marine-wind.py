"""Periodic, wind-aligned spectrum for short Mediterranean waves. No image inputs."""
from pathlib import Path

import numpy as np
from PIL import Image


def spectrum(n=512, metres=32):
    # A real Gaussian field guarantees Hermitian symmetry. Weighting its
    # Fourier coefficients by sqrt(P) sets the height power spectrum.
    rng = np.random.default_rng(48851)
    freq = np.fft.fftfreq(n, d=metres / n) * 2 * np.pi
    kx, kz = np.meshgrid(freq, freq)
    k = np.maximum(1e-6, np.hypot(kx, kz))
    directional = .09 + .91 * (kx / k) ** 4
    power = directional * np.exp(-(2.4 / k)**2 - (.057 * k)**2) / k**4
    h = np.fft.fft2(rng.standard_normal((n, n))) * np.sqrt(power)

    def field(f):
        return np.fft.ifft2(h * f).real

    h *= .164 / field(1j * kx).std()
    # Horizontal orbital displacement contracts ridges and opens troughs.
    # Store slopes in displaced coordinates, plus compression in B to
    # distinguish an aerated crest from a short dark ripple.
    chop = 1.35
    ux, uz = field(chop * 1j * kx / k), field(chop * 1j * kz / k)
    xx = 1 + field(-chop * kx**2 / k)
    xz = field(-chop * kx * kz / k)
    zz = 1 + field(-chop * kz**2 / k)
    det = xx * zz - xz**2
    dyx, dyz = field(1j * kx), field(1j * kz)
    sx = (xz * dyz - zz * dyx) / np.maximum(.30, det)
    sz = (xz * dyx - xx * dyz) / np.maximum(.30, det)
    packed = np.stack([.5 + .68 * sx, .5 + .68 * sz, .51 - .84 * (det - 1)], axis=-1)

    def sample(a, x, z):
        dx, dz = (x % 1)[..., None], (z % 1)[..., None]
        i, j = np.floor(x).astype(int) % n, np.floor(z).astype(int) % n
        u, v = (i + 1) % n, (j + 1) % n
        return ((a[j, i] * (1 - dx) + a[j, u] * dx) * (1 - dz)
                + (a[v, i] * (1 - dx) + a[v, u] * dx) * dz)

    z, x = np.mgrid[:n, :n]
    drift = np.stack([ux, uz], axis=-1) * n / metres
    offset = drift
    for _ in range(4):
        offset = sample(drift, x - offset[..., 0], z - offset[..., 1])
    tile = sample(packed, x - offset[..., 0], z - offset[..., 1])
    return np.rint(np.clip(tile[::-1], 0, 1) * 255).astype('uint8')


if __name__ == '__main__':
    out = Path(__file__).resolve().parents[1] / 'lab/tide/harbor/marine-wind.png'
    Image.fromarray(spectrum()).save(out, optimize=True)
    print(out, out.stat().st_size)
