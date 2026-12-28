"""Pack the New York skyline seen from the River Walk into public/skyline.json.

Reads the citywide building set made for the SCF prototype (NYC Open Data
footprints, heights and ground elevations) and keeps only what a visitor can
see: a building stays if its roof clears everything in front of it from at
least one spot on the walk, the terrace or the gallery windows. Most
prominent first, so phones can draw a shorter list.

    python3 scripts/skyline.py --city ../museum/prototypes/scf/data
"""
import argparse
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
parser.add_argument("--city", type=Path, required=True)
parser.add_argument("--reach", type=float, default=7200, help="metres")
args = parser.parse_args()
WATER, SHIFT = -4.5, 31  # river.js draws the city 31 m west of true position


def rgb(v):
    v &= 0xFFFF
    return (v >> 11) * 255 // 31 << 16 | (v >> 5 & 63) * 255 // 63 << 8 | (v & 31) * 255 // 31


# The prototype runs +x east, +z south. The museum runs +x south, +z west.
meta = json.loads((args.city / "nyc_meta.json").read_text())
raw = np.fromfile(args.city / "nyc_boxes.bin", "<i2").reshape(-1, 10)
shapes = []  # ring (n, 2), height, ground, style, wall colour
for cx, cz, h, g, style, wall, _, ring in meta["polys"]:
    p = np.array(ring, float).reshape(-1, 2) * .1 + (cx, cz)
    shapes.append((np.c_[p[:, 1], -p[:, 0]], h, g, style, wall))
for x, z, w, d, h, g, yaw, style, wall, _ in raw.tolist():
    if x * x + z * z > args.reach ** 2:
        continue
    c, s = math.cos(yaw / 1000), math.sin(yaw / 1000)
    p = np.array([(x + a * w * c + b * d * s, z - a * w * s + b * d * c)
                  for a, b in ((-.05, -.05), (.05, -.05), (.05, .05), (-.05, .05))])
    shapes.append((np.c_[p[:, 1], -p[:, 0]], h * .1, g * .1, style, rgb(wall)))

# Both banks of the East River, traced from the Census shoreline mask.
X0, Z0, SPAN = meta["layers"]["mid"]
mask = np.asarray(Image.open(args.city / "nyc_masks.webp").convert("RGB"))[..., 0] > 127
PX = SPAN / len(mask)


def land(x, z):
    r, c = int((x - Z0) / PX), int((-z - X0) / PX)
    return not (0 <= r < len(mask) and 0 <= c < len(mask)) or mask[r, c]


def trace(z0, bank):
    """Follow one bank north and south from its position at x = 0."""
    found = {}
    for step in (-60, 60):
        z, x, slope, misses = z0, 0, 0, 0
        while -2600 < x < 5200:
            row = mask[int((x - Z0) / PX)].astype(int)
            edges = -(np.flatnonzero(np.diff(row) == bank) * PX + X0)
            near = edges[np.abs(edges - z - slope).argmin()]
            if abs(near - z) < 180:  # wider jumps are creek mouths and basins
                slope, z, misses = .5 * (near - z), near, 0
                found[x] = z
            elif (misses := misses + 1) > 12:
                break
            x += step
    xs = sorted(found)
    zs = [float(np.median([found[b] for b in xs[max(0, i - 1):i + 2]])) for i in range(len(xs))]
    return [[x, round(z)] for x, z in zip(xs, zs)][::2]


shores = {"manhattan": trace(419, -1), "queens": trace(-438, 1)}

# Leave out real Roosevelt Island: the museum stands on its own version of it.
tip, far = np.array([0., 0.]), np.array([-2563., -1781.])
axis = far - tip


def island(p):
    t = np.clip((p - tip) @ axis / (axis @ axis), 0, 1)
    return np.hypot(*(p - tip - t * axis)) < 170


shapes = [s for s in shapes
          if not island(s[0].mean(0)) and np.hypot(*s[0].mean(0)) < args.reach and land(*s[0].mean(0))]
# Landmarks are modelled by hand in river.js but still block the view.
heroes = [dict(id=h["id"], x=h["z"], z=-h["x"], w=h["w"], d=h["d"], h=h["h"], g=h["g"]) for h in meta["heroes"]]
blockers = shapes + [(np.array([(h["x"] + a, h["z"] + b) for a, b in ((-20, -20), (20, -20), (20, 20), (-20, 20))]),
                      h["h"] * .8, h["g"], 0, 0) for h in heroes]

# Sweep outward from each viewpoint, keeping the skyline's height by bearing.
BINS = 14400
prominence = np.zeros(len(blockers))
for ex, ez, ey in [(-7, 46, -.1), (5, 46, -.1), (21, 46, -.1), (38, 46, -.1), (46, 40, -.1), (46, 17, -.1),
                   (46, -9, -.1), (46, -17, -.1), (0, 24, 1.7), (30, 30, 1.7), (30, 0, 1.7)]:
    eye = np.array([ex, ez - SHIFT])
    horizon = np.zeros(BINS)
    todo = []
    for i, (ring, h, g, *_) in enumerate(blockers):
        v = ring - eye
        r = np.hypot(v[:, 0], v[:, 1])
        mid = math.atan2(v[:, 1].mean(), v[:, 0].mean())
        off = (np.arctan2(v[:, 1], v[:, 0]) - mid + math.pi) % (2 * math.pi) - math.pi
        near = r.min()
        top = math.degrees(math.atan2(WATER + g + h - near * near / 14_640_000 - ey, near))
        todo.append((near, i, mid + off.min(), mid + off.max(), top))
    for near, i, a, b, top in sorted(todo):
        lo, hi = math.floor(a / (2 * math.pi) * BINS), math.ceil(b / (2 * math.pi) * BINS)
        k = np.arange(lo, hi + 1) % BINS
        prominence[i] = max(prominence[i], np.clip(top - horizon[k], 0, None).sum())
        horizon[k] = np.maximum(horizon[k], top)

# Sky seen by each wall at 8%, 45% and 85% of roof height, so towers darken
# the canyons between them. Same measure as river_buildings.py.
CELL, HALF = 4, 7600
N = 2 * HALF // CELL
field, labels = Image.new("F", (N, N), 0.), Image.new("I", (N, N), 0)
draw, mark = ImageDraw.Draw(field), ImageDraw.Draw(labels)
for i in sorted(range(len(shapes)), key=lambda i: shapes[i][1]):
    ring, h, g, *_ = shapes[i]
    cells = [((x + HALF) / CELL, (z + HALF) / CELL) for x, z in ring]
    draw.polygon(cells, fill=float(g + h))
    mark.polygon(cells, fill=i + 1)
tops, owner = np.asarray(field), np.asarray(labels)
STEPS = np.geomspace(4, 420, 36)


def openness(mx, mz, nx, nz, ys, own):
    angles = math.atan2(nz, nx) + np.radians(np.linspace(-80, 80, 11))
    weight = np.cos(np.radians(np.linspace(-80, 80, 11)))
    ix = ((mx + np.cos(angles)[:, None] * STEPS + HALF) / CELL).astype(int).clip(0, N - 1)
    iz = ((mz + np.sin(angles)[:, None] * STEPS + HALF) / CELL).astype(int).clip(0, N - 1)
    top = np.where(owner[iz, ix] != own, tops[iz, ix], 0.)
    return [1 - float((weight * np.clip((top - y) / np.hypot(top - y, STEPS), 0, 1).max(1)).sum() / weight.sum())
            for y in ys]


rows = []
for i in np.argsort(-prominence[:len(shapes)]):
    if prominence[i] < .04:
        break
    ring, h, g, style, wall = shapes[i]
    x, z = np.round(ring.mean(0)).astype(int).tolist()
    sky = []
    for (x0, z0), (x1, z1) in zip(ring, np.roll(ring, -1, 0)):
        length = math.hypot(x1 - x0, z1 - z0) or 1
        nx, nz = (z1 - z0) / length, -(x1 - x0) / length
        sky += [round(100 * s) for s in openness((x0 + x1) / 2 + 2 * nx, (z0 + z1) / 2 + 2 * nz, nx, nz,
                                                 [g + h * f for f in (.08, .45, .85)], i + 1)]
    rows.append([x, z, round(h, 1), round(g, 1), int(style), int(wall),
                 np.round((ring - (x, z)) * 10).astype(int).ravel().tolist(), sky])
out = Path("public/skyline.json")
out.write_text(json.dumps({
    "source": "NYC Open Data building footprints, https://data.cityofnewyork.us/resource/5zhs-2jue; wall colours are illustrative",
    "fields": "south_m, west_m, roof_height_m, ground_m, style (1 masonry, 2 glass, 3 modern glass), wall colour, "
              "outline_dm[x,z...] from the centre, openness_pct[low,mid,high per wall]; most prominent first; shores as [south_m, west_m]",
    "shores": shores, "heroes": heroes, "buildings": rows}, separators=(",", ":")) + "\n")
print(len(shapes), "within reach,", len(rows), "in view,", out.stat().st_size // 1000, "KB")
