"""Verify the pinned collections before bundling any public release."""
import argparse
import csv
import hashlib
import json
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--source', type=Path, help='Also compare the data with a local Working Questions checkout')
parser.add_argument('--only', help='With --source, compare just this room. The others may be a release behind')
args = parser.parse_args()
public = Path(__file__).resolve().parents[1] / 'public'
exhibits = public / 'exhibits'
curation = public.parent / 'curation'


def read_json(path):
    return json.loads(path.read_text())


def require(ok, message):
    if not ok:
        raise ValueError(message)


rooms = read_json(curation / 'rooms.json')['rooms']
for key in ['jobs', 'gdp']:
    rooms[key] = read_json(curation / f'{key}.json')

guide = read_json(curation / "guide.json")
charts = {}
manifest = read_json(public / 'manifest.json')
mounts = {c['id'] for r in manifest['rooms'] for c in r['charts']}
for key, spec in rooms.items():
    catalog = read_json(exhibits / f'{key}.json')
    edition = catalog['edition']
    require(edition['state'] == 'published' and edition['collection'] == spec.get('collection', key)
            and edition['build_id'] == spec['build'] and edition['reference_month'] == spec['edition'],
            f'{key}: unexpected release or build')
    actual = {k: v.get('chartId') or v.get('kind') for k, v in catalog['mounts'].items() if v}
    require(actual == {k: v for k, v in spec['mounts'].items() if v}, f'{key}: curation mismatch')
    require(guide[key]["lead"] in actual.values(), f"{key}: missing featured exhibit")
    for mount, item in catalog['mounts'].items():
        if not item or item.get('kind') == 'identity':
            continue
        require(mount in mounts or (key == 'pce' and mount in {f'pce-{j}' for j in range(1,7)}) or
                (key == 'jobs' and mount in {f'jobs-{j}' for j in range(1,21)}), f'Unknown mount {mount}')
        cid = item['chartId']
        require(cid not in charts and item['sourceNote'] and item['title'], f'{mount}: duplicate or missing attribution')
        for field, ext in [('imageUrl', '.png'), ('csvUrl', '.csv')]:
            asset = public / item[field]
            require(asset.name == cid + ext and asset.is_relative_to(exhibits)
                    and hashlib.sha256(asset.read_bytes()).hexdigest() == catalog['checksums'][asset.name],
                    f'{mount}: invalid asset {asset}')
        if args.source and args.only in (None, key):
            # The renderer may export a shorter window. Compare parsed rows,
            # preserving blanks, dates and exact numeric strings.
            source_file = (args.source / 'content/releases' / edition['collection'] /
                           spec['edition'] / 'build/charts' / cid / 'data.csv')
            with source_file.open() as f:
                full = list(csv.reader(f))
            with asset.open() as f:
                exported = list(csv.reader(f))
            require(len(exported)>1 and exported[0]==full[0] and exported[1:]==full[1-len(exported):],
                    f'{cid}: exported rows differ from the source window')
        charts[cid] = asset
    print(key, spec['edition'], spec['build'])

curve = read_json(exhibits / 'beveridge-wall.json')
source = charts['jolts-beveridge-curve']
require(curve['edition'] == rooms['jolts']['edition'] and
        curve['sourceSha256'] == hashlib.sha256(source.read_bytes()).hexdigest(), 'Beveridge source mismatch')
with source.open() as f:
    rows = list(csv.DictReader(f))
require(len(rows) == len(curve['points']), 'Beveridge length')
previous = ''
for row, point in zip(rows, curve['points']):
    require(previous < point['date'] == row['date'] and point['era'] == row['era'], 'Beveridge chronology')
    previous = point['date']
    for field, column, lo, hi in [('u', 'unemployment_rate', 2.8, 15.6), ('o', 'rate', 1.2, 8)]:
        value = None if row[column] in ('', 'NA') else round(float(row[column]), 2)
        require(value == point[field] and (value is None or lo <= value <= hi), f'Check Beveridge {field} axis at {previous}')
share = read_json(exhibits / 'labor-share-wall.json')
if args.source and args.only in (None, 'study'):
    raw = args.source / 'content/lab/labor-share/data/bls-share.json'
    require(hashlib.sha256(raw.read_bytes()).hexdigest() == share['sourceSha256']
            and share['quarterly'] == [[y,q,round(v,2)] for y,q,v in read_json(raw)['quarterly']],
            'Labor share source mismatch')
first = share['quarterly'][0]
for i, (year, q, value) in enumerate(share['quarterly']):
    require(1 <= q <= 4 and 4*year+q == 4*first[0]+first[1]+i and 48 <= value <= 70,
            f'Check labor share date or axis at {year} Q{q}')
require(share['latest'] == value and share['end'] == f'{year} Q{q}', 'Labor share endpoint')
print(f'Validated {len(charts)} PNG/CSV pairs, {len(rows)} monthly records and {i+1} quarterly records.')

# A changed UV layout makes a previously valid lightmap unsafe to display.
lighting = read_json(public / 'dusk/manifest.json')
require(set(lighting) == {'jobs', 'gdp', 'entry', 'cpi'}, 'Incomplete dusk passes')
for room, pair in lighting.items():
    require(len(pair) == 2 and f'dusk/{room}.jpg' in pair and
            any(Path(p).name == room+'.glb' for p in pair), f'Incorrect dusk pair for {room}')
    for path, expected in pair.items():
        require(hashlib.sha256((public / path).read_bytes()).hexdigest() == expected,
                f'Dusk bake mismatch for {path}')
print('Verified all four evening maps against their original geometry.')
