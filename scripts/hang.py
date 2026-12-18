"""Hang the current Working Questions edition in the CPI, JOLTS, PCE and ECI rooms.

Reads the sibling working_questions checkout without changing it. For each room in
curation/rooms.json it verifies the frozen edition, renders the chosen charts with
Working Questions' own renderer, and writes public/exhibits/<room>.json plus a
content-addressed folder of PNGs and CSVs. The museum shows only the current month,
so older folders for that room are removed once the new catalog is in place.

    python3 scripts/hang.py                 # every room in curation/rooms.json
    python3 scripts/hang.py jolts pce       # selected rooms
    python3 scripts/hang.py --accept-renderer   # record a reviewed renderer change

GDP and Employment keep their own importers (import_gdp.py, import_jobs.py).
"""
import argparse
import csv
import json
import re
import shutil
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from import_gdp import ROOT, SITE, FILES, digest, encode, render, require, unique

# Tables are deliberately excluded: they do not read at wall scale.
TYPES = {'line', 'column', 'stacked_column', 'grouped_column', 'category_bar', 'scatter'}
SELECTION = ROOT/'curation/rooms.json'
OUT = ROOT/'public/exhibits'


def renderer_assets():
    site = SITE/'public/site'
    files = FILES + sorted(str(f.relative_to(site)) for f in (site/'fonts').glob('*.ttf'))
    assets = {k: (site/k).read_bytes() for k in files}
    hashes = {k: digest(v) for k, v in assets.items()}
    return assets, hashes, digest(encode(hashes))


def load_edition(cfg):
    """Return the verified frozen edition, its checked build files and story."""
    coll, month = cfg['collection'], cfg['edition']
    require(re.fullmatch(r'[a-z]+', coll) and re.fullmatch(r'\d{4}-\d{2}', month),
            f'Invalid collection or edition {coll} {month}')
    src = SITE/'content/releases'/coll/month
    ed = json.loads((src/'edition.json').read_bytes())
    files = {}
    for line in (src/'build/SHA256SUMS').read_text().splitlines():
        checksum, name = line.split()
        require(not Path(name).is_absolute() and '..' not in Path(name).parts, name)
        files[name] = (src/'build'/name).read_bytes()
        require(digest(files[name]) == checksum, f'Checksum mismatch {coll}/{name}')
    m = json.loads(files['manifest.json'])
    require(ed['state'] == 'published' and ed['collection'] == coll
            and ed['reference_month'] == month == m['reference_month']
            and ed['run_id'] == m['run_id'] and ed['build_id'] == m['build_id'] == cfg['build']
            and m['run_status'] == 'complete' and not m.get('rehearsal'),
            f'Unpublished, stale or mismatched {coll} build')
    titles = src/'png-titles.json'
    titles = json.loads(titles.read_bytes()) if titles.exists() else {}
    return ed, m, files, (src/'story.md').read_text(), titles


def hang_room(room, cfg, layout, browser, assets, hashes):
    coll, month = cfg['collection'], cfg['edition']
    ed, m, files, story, titles = load_edition(cfg)
    room_entry = next((r for r in layout['rooms'] if r['id'] == room), None)
    if room_entry is not None:
        mount_ids = [c['id'] for c in room_entry['charts']]
    elif room == 'pce':
        # PCE shares GDP's right wall (mounts pce-1..pce-6, matching validate_release.py).
        mount_ids = [f'pce-{j}' for j in range(1, 7)]
    else:
        raise ValueError(f'Unknown room in manifest: {room}')
    picks = cfg['mounts']
    require(set(picks) <= set(mount_ids), f'Unknown mount in {room}: {set(picks) - set(mount_ids)}')
    chosen = [k for k in picks.values() if k is not None]
    require(len(chosen) == len(set(chosen)), f'Repeated chart in {room}')
    with tempfile.TemporaryDirectory(dir=OUT) as tmp:
        folder = Path(tmp)/'assets'
        folder.mkdir()
        mounts = {}
        for mount in mount_ids:
            key = picks.get(mount)
            if key is None:
                mounts[mount] = None
                continue
            print(f'  {mount:8} {key}', flush=True)
            require(re.fullmatch(r'[a-z0-9-]+', key)
                    and m['results'].get(key, {}).get('status') == 'built', f'Chart not built: {key}')
            prefix = f'charts/{key}/'
            spec, meta = [json.loads(files[prefix+n+'.json']) for n in ('spec', 'metadata')]
            require(spec['id'] == meta['id'] == key and meta['run_id'] == ed['run_id']
                    and meta['summary']['latest_observation'] == month, f'Stale or mismatched {key}')
            require(spec['schema'] == 1 and spec['type'] in TYPES,
                    f"{key} is a {spec['type']}; museum walls take {sorted(TYPES)}")
            raw = files[prefix+'data.csv'].decode()
            spec['csv'] = raw
            # The paragraph just before the chart in the story becomes the Reader note,
            # and a window= token in the story overrides the chart's default window.
            token = re.search(r'{{chart ' + coll + '/' + re.escape(key) + r'(?: window=([\w-]+))?}}', story)
            note = ''
            if token:
                note = story[:token.start()].strip().split('\n\n')[-1]
                if note.startswith(('#', '{{')):
                    note = ''
                if token[1]:
                    require(token[1] in [w['id'] for w in spec.get('windows', [])], key)
                    spec['default_window'] = token[1]
            title = titles.get(key) or spec['title']
            png, dest = folder/(key+'.png'), folder/(key+'.csv')
            if spec.get('windows'):
                # Take the CSV from the same renderer window as the PNG.
                render(browser, assets, spec, title, png, dest)
                with dest.open() as f:
                    rows = list(csv.reader(f))
                source = list(csv.reader(raw.splitlines()))
                require(len(rows) > 1 and rows[0] == source[0]
                        and rows[1:] == source[1-len(rows):], f'{key} CSV mismatch')
            else:
                render(browser, assets, spec, title, png)
                dest.write_text(raw)
            mounts[mount] = dict(
                chartId=key, title=title, unit=meta.get('units'), window=spec.get('default_window'),
                sourceNote=spec.get('caption', '') + ' Retrieved ' + ed['retrieved_at'][:10] + '.',
                commentary=note,
                briefing=f'https://mtkonczal.github.io/working_questions/releases/{coll}/{month}/')
        sums = {p.name: digest(p.read_bytes()) for p in sorted(folder.iterdir())}
        version = f'{room}-{month}-' + digest(encode(sums))[:16]
        for item in mounts.values():
            if item:
                base = f'./exhibits/{version}/{item["chartId"]}'
                item.update(imageUrl=base+'.png', csvUrl=base+'.csv')
        target = OUT/version
        if target.exists():
            require(all(digest((target/n).read_bytes()) == v for n, v in sums.items()), version)
        else:
            folder.rename(target)
        stage = Path(tmp)/f'{room}.json'
        stage.write_bytes(encode(dict(edition=ed, renderer=hashes, checksums=sums, mounts=mounts)))
        stage.replace(OUT/f'{room}.json')
    # Current month only: drop this room's earlier hangs.
    for old in OUT.glob(f'{room}-*'):
        if old.is_dir() and old.name != version and re.fullmatch(room + r'-\d{4}-\d{2}-[0-9a-f]{16}', old.name):
            shutil.rmtree(old)
    print(f'Installed {version}', flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('rooms', nargs='*')
    parser.add_argument('--accept-renderer', action='store_true',
                        help='Record the current Working Questions renderer after reviewing its changes')
    args = parser.parse_args()
    config = json.loads(SELECTION.read_bytes(), object_pairs_hook=unique)
    rooms = args.rooms or list(config['rooms'])
    require(set(rooms) <= set(config['rooms']), f'Unknown room {set(rooms) - set(config["rooms"])}')
    assets, hashes, pin = renderer_assets()
    if args.accept_renderer:
        config['renderer'] = pin
        SELECTION.write_bytes(encode(config))
        print('Recorded renderer', pin)
    require(config['renderer'] == pin,
            f'Working Questions renderer changed to {pin}. Review, then rerun with --accept-renderer')
    layout = json.loads((ROOT/'public/manifest.json').read_bytes())
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome')
        for room in rooms:
            print(room, flush=True)
            hang_room(room, config['rooms'][room], layout, browser, assets, hashes)
        browser.close()


if __name__ == '__main__':
    main()
