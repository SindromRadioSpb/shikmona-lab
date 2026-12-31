"""Biaxial membrane for the Shikmona field shelter.

Rebuild from the repository root with python scripts/world-shade.py.
Requires numpy and scipy. Units are metres, axes match the Three.js scene.
This is a visual fabric approximation, not a structural calculation.
"""
from pathlib import Path
import json
import struct

import numpy as np
from scipy.optimize import minimize
from scipy.sparse import coo_matrix

N = 48
SIZE = N + 1
LENGTH = 2.55
PITCH = LENGTH / N
grid = np.arange(SIZE**2).reshape(SIZE, SIZE)
u, v = np.meshgrid(np.linspace(0, 1, SIZE), np.linspace(0, 1, SIZE), indexing="ij")
uv = np.stack((u, v), axis=2).reshape(-1, 2)
x = (u - .50)*3.18
z = (v - .50)*3.52
y = .72 + .92*u + .29*np.sin(np.pi*u)
pts = np.stack((x, y, z), axis=2).reshape(-1, 3)
# The leeward tips are low. Two rounded pole caps sit one hand inboard
# from the windward edge, leaving a scalloped opening facing the sea.
anchors = {
    (0, 0): (-1.67, .535, -1.81), (0, N): (-1.62, .53, 1.84),
    (N, 0): (1.62, 1.365, -1.85), (N, N): (1.69, 1.305, 1.79),
    (40, 5): (1.035, 2.045, -1.385), (40, N-5): (1.064, 2.072, 1.388)
}
free = np.ones(SIZE**2, bool)
for place, location in anchors.items():
    pts[grid[place]] = location
    free[grid[place]] = False

pairs = []
def links(a, b, rigidity, length):
    edge = np.stack((a.ravel(), b.ravel()), axis=1)
    pairs.extend((i, j, rigidity, length) for i, j in edge)

links(grid[:-1], grid[1:], 325, PITCH)
links(grid[:, :-1], grid[:, 1:], 325, PITCH)
links(grid[:-1, :-1], grid[1:, 1:], 93, np.sqrt(2)*PITCH)
links(grid[:-1, 1:], grid[1:, :-1], 93, np.sqrt(2)*PITCH)
# The bound hem resists elongation more strongly than the knitted centre.
for rim in [grid[0], grid[-1], grid[:, 0], grid[:, -1]]:
    links(rim[:-1], rim[1:], 720, PITCH)

a, b, k, rest = np.asarray(pairs).T
a, b = a.astype(int), b.astype(int)
ii = np.arange(len(a))
incidence = coo_matrix((np.r_[np.ones(len(a)), -np.ones(len(a))],
                        (np.r_[ii, ii], np.r_[a, b])), (len(a), len(pts))).tocsr()
accum = incidence.T.tocsr()
second = np.hstack([axis[0:-2].ravel() for axis in [grid, grid.T]])
middle = np.hstack([axis[1:-1].ravel() for axis in [grid, grid.T]])
last = np.hstack([axis[2:].ravel() for axis in [grid, grid.T]])
rows = np.arange(len(middle))
bending = coo_matrix((np.r_[np.ones(len(rows)), -2*np.ones(len(rows)), np.ones(len(rows))],
                      (np.tile(rows, 3), np.r_[second, middle, last])), (len(rows), len(pts))).tocsr()
curvature = (bending.T @ bending).tocsr()

def equilibrium(pressure):
    # Solve tensile structural and shear springs with weak compression.
    # Increasing tangent stiffness protects the highly loaded corners.
    force = np.zeros_like(pts)
    force[:, 1] = (pressure-2.42)*PITCH**2
    force[:, 0] = -.39*pressure*PITCH**2
    force[:, 2] = .12*pressure*PITCH**2
    def energy(q):
        pts[free] = q.reshape(-1, 3)
        vectors = incidence @ pts
        lengths = np.linalg.norm(vectors, axis=1)
        stretch = lengths - rest
        ext = np.maximum(0., stretch - .44*rest)
        stiffness = np.where(stretch > 0., k, .026*k)
        stress = stiffness*stretch + k*ext**3*24/(rest**2)
        grad = accum @ (vectors*(stress/np.maximum(1.e-9, lengths))[:, None])
        curve = 1.41*(curvature @ pts)
        value = (.5*(stiffness*stretch**2).sum() + (k*ext**4*6/rest**2).sum()
                 - (pts*force).sum() + .5*(pts*curve).sum())
        return value, (grad + curve - force)[free].ravel()
    result = minimize(energy, pts[free].ravel(), method="L-BFGS-B", jac=True,
                      options={"maxiter": 5200, "ftol": 1.e-10, "gtol": 1.e-5})
    if not result.success:
        raise RuntimeError(result.message)
    pts[free] = result.x.reshape(-1, 3)
    print("Pressure", pressure, "iterations", result.nit, "centre", pts[grid[24, 24]].round(3))
    assert np.all(np.isfinite(pts)) and pts[:, 1].min() > .35
    return pts.copy()

faces = np.stack((grid[:-1, :-1], grid[:-1, 1:], grid[1:, :-1],
                  grid[1:, :-1], grid[:-1, 1:], grid[1:, 1:]), axis=-1).reshape(-1, 3)
def normals(p):
    n = np.zeros_like(p)
    a, b, c = p[faces[:, 0]], p[faces[:, 1]], p[faces[:, 2]]
    normal = np.cross(b-a, c-a)
    for j in range(3):
        np.add.at(n, faces[:, j], normal)
    return n/np.maximum(1.e-9, np.linalg.norm(n, axis=1))[:, None]

def export(p, gust):
    vectors, views, raw = [], [], bytearray()
    def attribute(values, kind, index=False):
        data = values.astype("<u2" if index else "<f4")
        views.append({"buffer": 0, "byteOffset": len(raw), "byteLength": data.nbytes,
                      "target": 34963 if index else 34962})
        vectors.append({"bufferView": len(views)-1, "componentType": 5123 if index else 5126,
                        "count": len(data), "type": kind,
                        "min": data.min(axis=0).reshape(-1).tolist(), "max": data.max(axis=0).reshape(-1).tolist()})
        raw.extend(data.tobytes())
        raw.extend(bytes(-len(raw) % 4))
        return len(vectors)-1
    n = normals(p)
    mesh = {"name": "Tensioned canopy", "weights": [0],
            "primitives": [{"attributes": {"POSITION": attribute(p, "VEC3"),
                                           "NORMAL": attribute(n, "VEC3"),
                                           "TEXCOORD_0": attribute(uv, "VEC2")},
                            "indices": attribute(faces.ravel(), "SCALAR", True),
                            "targets": [{"POSITION": attribute(gust-p, "VEC3"),
                                         "NORMAL": attribute(normals(gust)-n, "VEC3")}]}]}
    doc = {"asset": {"version": "2.0", "generator": "Shikmona / world-shade.py"},
           "scene": 0, "scenes": [{"nodes": [0]}], "nodes": [{"mesh": 0, "name": "Canopy"}],
           "meshes": [mesh], "buffers": [{"byteLength": len(raw)}],
           "bufferViews": views, "accessors": vectors}
    binary = json.dumps(doc, separators=(",", ":")).encode("utf8")
    binary += b" "*(-len(binary) % 4)
    header = struct.pack("<4s4I", b"glTF", 2, len(binary)+len(raw)+28, len(binary), 0x4E4F534A)
    path = Path(__file__).resolve().parents[1] / "lab/tide/harbor/field-shade.glb"
    path.write_bytes(header+binary+struct.pack("<I4s", len(raw), b"BIN\0")+raw)
    print(path.name, path.stat().st_size)

if __name__ == "__main__":
    slack = equilibrium(.52)
    tight = equilibrium(8.71)
    movement = np.linalg.norm(tight-slack, axis=1)
    assert not np.any(movement[~free])
    print("Peak displacement", float(movement.max()))
    export(slack, tight)
