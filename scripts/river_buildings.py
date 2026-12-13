"""Pack NYC roof heights and Midtown-grid bounding boxes for the River Terrace."""
import hashlib
import json
from pathlib import Path
import sys
from urllib.request import urlopen

URL = ("https://data.cityofnewyork.us/resource/5zhs-2jue.json?"
       "$where=within_box(the_geom,40.775,-74.012,40.69,-73.93)"
       "%20AND%20height_roof%3E100&$limit=30000&$order=bin")
raw = Path(sys.argv[1]).read_bytes() if len(sys.argv) > 1 else urlopen(URL, timeout=90).read()
rows = json.loads(raw)
assert 1000 < len(rows) < 30000
buildings = []
for b in rows:
    if b["bin"][0] not in "134":
        continue
    # Local tangent plane at Four Freedoms Park. +x south, +z west.
    pts = [((40.74972-lat)*111050, (-73.96139-lon)*84450)
           for lon, lat, *_ in b["the_geom"]["coordinates"][0][0]]
    u, v = zip(*[(.874*x+.486*z, -.486*x+.874*z) for x, z in pts])
    a, c = (min(u)+max(u))/2, (min(v)+max(v))/2
    x, z = .874*a-.486*c, .486*a+.874*c
    w, d = max(u)-min(u), max(v)-min(v)
    h = float(b["height_roof"])*.3048
    y = float(b.get("ground_elevation", 0))*.3048
    # Omit island buildings and small, distant roofs behind the first rows.
    if b["bin"][0] == "1":
        if z < max(235, 430+.48*min(850,x)):
            continue
    elif x < 150 or x > 4700:
        continue
    if x*x+z*z > 4800**2:
        continue
    if min(w,d) < 5 or h < (.042 if b["bin"][0] == "1" else .022)*(x*x+z*z)**.5:
        continue
    buildings.append([int(b["bin"]), *[round(n) for n in (x,z,w,d,h,y)]])
assert {1083875,1036156,1015862}.issubset({r[0] for r in buildings})
data = {"source": URL, "sha256": hashlib.sha256(raw).hexdigest(),
        "fields": "BIN,south_m,west_m,width_m,depth_m,roof_height_m,ground_m",
        "buildings": sorted(buildings)}
Path("public/midtown.json").write_text(json.dumps(data, separators=(",",":"))+"\n")
print(len(buildings), "NYC buildings", data["sha256"])
