"""Pack NYC roofs, footprints and facade openness for the River Terrace.

Each building keeps its Midtown-grid bounding box (used by the hand-built
landmarks), and adds its real outline and a precomputed sky openness for each
wall at three heights, so neighbouring towers darken the canyons between them.
"""
import hashlib
import json
import math
from pathlib import Path
import sys
from urllib.request import urlopen

import numpy as np
from PIL import Image, ImageDraw

URL = ("https://data.cityofnewyork.us/resource/5zhs-2jue.json?"
       "$where=within_box(the_geom,40.775,-74.012,40.69,-73.93)"
       "%20AND%20height_roof%3E100&$limit=30000&$order=bin")
raw = Path(sys.argv[1]).read_bytes() if len(sys.argv) > 1 else urlopen(URL, timeout=90).read()
rows = json.loads(raw)
assert 1000 < len(rows) < 30000
FT = .3048


def local(lon, lat):
    # Local tangent plane at Four Freedoms Park. +x south, +z west.
    return (40.74972-lat)*111050, (-73.96139-lon)*84450


def simplify(pts, tol):
    """Douglas-Peucker on an open polyline."""
    if len(pts) < 3:
        return pts
    (ax, az), (bx, bz) = pts[0], pts[-1]
    dx, dz = bx-ax, bz-az
    span = math.hypot(dx, dz) or 1e-9
    far, worst = 0, -1
    for i, (px, pz) in enumerate(pts[1:-1], 1):
        d = abs(dx*(az-pz)-dz*(ax-px))/span
        if d > worst:
            far, worst = i, d
    if worst <= tol:
        return [pts[0], pts[-1]]
    return simplify(pts[:far+1], tol)[:-1] + simplify(pts[far:], tol)


def outline(b):
    """Outer ring only (courtyards are invisible from the river), counter-
    clockwise in (x, z), simplified to 0.75 m."""
    ring = [local(lon, lat) for lon, lat, *_ in b["the_geom"]["coordinates"][0][0]]
    if ring[0] == ring[-1]:
        ring = ring[:-1]
    # Split at the farthest vertex so the simplifier keeps the shape closed.
    far = max(range(len(ring)), key=lambda i: (ring[i][0]-ring[0][0])**2+(ring[i][1]-ring[0][1])**2)
    ring = simplify(ring[:far+1], .75)[:-1] + simplify(ring[far:]+[ring[0]], .75)[:-1]
    area = sum(x0*z1-x1*z0 for (x0, z0), (x1, z1) in zip(ring, ring[1:]+ring[:1]))
    return ring if area > 0 else ring[::-1]


# A 2.5 m height field of every roof over 100 ft, as an occluder for openness.
CELL, X0, Z0, X1, Z1 = 2.5, -2900, -2750, 6700, 4350
NX, NZ = int((X1-X0)/CELL), int((Z1-Z0)/CELL)
field = Image.new("F", (NX, NZ), 0.)
labels = Image.new("I", (NX, NZ), 0)
draw, mark = ImageDraw.Draw(field), ImageDraw.Draw(labels)
shapes, index = {}, {}
for b in sorted(rows, key=lambda b: float(b["height_roof"])):
    ring = outline(b)
    shapes[b["bin"]] = ring
    top = (float(b.get("ground_elevation", 0))+float(b["height_roof"]))*FT
    cells = [((x-X0)/CELL, (z-Z0)/CELL) for x, z in ring]
    index[b["bin"]] = len(index)+1
    draw.polygon(cells, fill=top)
    mark.polygon(cells, fill=index[b["bin"]])
heights, owner = np.asarray(field), np.asarray(labels)
STEPS = np.geomspace(3, 420, 44)


def openness(px, pz, nx, nz, ys, own):
    """Sky openness of a wall at heights ys: one minus the cosine-weighted
    mean sine of the horizon angle over the half space the wall faces."""
    base = math.atan2(nz, nx)
    angles = base+np.radians(np.linspace(-80, 80, 11))
    weights = np.cos(angles-base)
    ix = ((px+np.cos(angles)[:, None]*STEPS-X0)/CELL).astype(int)
    iz = ((pz+np.sin(angles)[:, None]*STEPS-Z0)/CELL).astype(int)
    inside = (ix >= 0) & (ix < NX) & (iz >= 0) & (iz < NZ)
    iz, ix = iz.clip(0, NZ-1), ix.clip(0, NX-1)
    # A wall never shades itself: skip cells of its own building.
    tops = np.where(inside & (owner[iz, ix] != own), heights[iz, ix], 0.)
    out = []
    for y in ys:
        sine = np.clip((tops-y)/np.hypot(tops-y, STEPS), 0, 1).max(axis=1)
        out.append(1-float((weights*sine).sum()/weights.sum()))
    return out


buildings = []
for b in rows:
    if b["bin"][0] not in "134":
        continue
    pts = shapes[b["bin"]]
    u, v = zip(*[(.874*x+.486*z, -.486*x+.874*z) for x, z in pts])
    a, c = (min(u)+max(u))/2, (min(v)+max(v))/2
    x, z = .874*a-.486*c, .486*a+.874*c
    w, d = max(u)-min(u), max(v)-min(v)
    h = float(b["height_roof"])*FT
    y = float(b.get("ground_elevation", 0))*FT
    # Omit island buildings and small, distant roofs behind the first rows.
    if b["bin"][0] == "1":
        if z < max(235, 430+.48*min(850, x)):
            continue
    elif x < 150 or x > 4700:
        continue
    if x*x+z*z > 4800**2:
        continue
    if min(w, d) < 5 or h < (.042 if b["bin"][0] == "1" else .022)*(x*x+z*z)**.5:
        continue
    # Outline in decimetres from the box centre; openness per wall at 8%,
    # 45% and 85% of roof height, in hundredths.
    x, z = round(x), round(z)
    ring, sky = [], []
    for (x0, z0), (x1, z1) in zip(pts, pts[1:]+pts[:1]):
        ring += [round((x0-x)*10), round((z0-z)*10)]
        length = math.hypot(x1-x0, z1-z0) or 1
        nx, nz = (z1-z0)/length, -(x1-x0)/length
        mx, mz = (x0+x1)/2+1.5*nx, (z0+z1)/2+1.5*nz
        sky += [round(100*s) for s in openness(mx, mz, nx, nz, [y+h*f for f in (.08, .45, .85)], index[b["bin"]])]
    # Classify building era for realistic material/facade assignment offline.
    # 0 = pre-war masonry (<1940), 1 = post-war brick/limestone (1940-1964),
    # 2 = mid-century modern glass/steel (1965-1999), 3 = contemporary glass/supertall (2000+).
    yr = int(b.get("construction_year") or 0)
    if yr >= 2000:
        era = 3
    elif yr >= 1965:
        era = 2
    elif yr >= 1940:
        era = 1
    elif yr > 1800:
        era = 0
    elif h >= 210:
        era = 3
    elif h >= 120 and min(w, d) >= 28:
        era = 2
    else:
        era = 0
    buildings.append([int(b["bin"]), *[round(n) for n in (x, z, w, d, h, y)], ring, sky, era])
assert {1083875, 1036156, 1015862, 1090825, 1036474, 1088817, 1038909}.issubset({r[0] for r in buildings})
data = {"source": URL, "sha256": hashlib.sha256(raw).hexdigest(),
        "fields": "BIN,south_m,west_m,width_m,depth_m,roof_height_m,ground_m,"
                  "outline_dm[x,z...] counter-clockwise from the box centre,"
                  "openness_pct[low,mid,high per wall],era(0=prewar,1=postwar,2=midcentury,3=modern)",
        "buildings": sorted(buildings)}
Path("public/midtown.json").write_text(json.dumps(data, separators=(",", ":"))+"\n")
print(len(buildings), "NYC buildings", data["sha256"])
