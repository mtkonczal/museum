"""Compile a frozen Working Questions edition into an immutable museum hang."""
import argparse
import csv
import hashlib
import json
import re
import shutil
import tempfile
from io import StringIO
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT.parent / 'working_questions'
FILES = ['theme.css', 'style.css', 'renderer.js', 'png-export.js',
         'vendor/d3-7.9.0.min.js', 'vendor/plot-0.6.16.umd.min.js']
ORIGIN = 'https://museum.invalid/'
HTML = """<!doctype html><meta charset=utf-8>
<link rel=stylesheet href=theme.css><link rel=stylesheet href=style.css>
<script src=vendor/d3-7.9.0.min.js></script><script src=vendor/plot-0.6.16.umd.min.js></script>
<script src=png-export.js></script><script src=renderer.js></script>
<article class=briefing><figure class=briefing-figure><figcaption><h3></h3></figcaption>
<div class=mount></div></figure></article>"""


def digest(data):
    return hashlib.sha256(data).hexdigest()


def encode(data):
    return (json.dumps(data, ensure_ascii=False, indent=2) + '\n').encode()


def require(ok, message):
    if not ok:
        raise ValueError(message)


def unique(pairs):
    obj = dict(pairs)
    require(len(obj) == len(pairs), 'Duplicate JSON key in selection')
    return obj


def render(browser, assets, spec, title, dest, csv_dest=None):
    # Fulfill only local assets, including fetches from the PNG font embedder.
    page = browser.new_page(viewport={'width': 1440, 'height': 960})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))

    def serve(route):
        url = route.request.url
        if url == ORIGIN:
            return route.fulfill(body=HTML, content_type='text/html')
        key = url.removeprefix(ORIGIN)
        if key not in assets:
            errors.append(url)
            return route.abort()
        mime = {'.css': 'text/css', '.js': 'text/javascript', '.ttf': 'font/ttf'}
        route.fulfill(body=assets[key], content_type=mime[Path(key).suffix])

    page.route('**/*', serve)
    page.goto(ORIGIN)
    page.evaluate("""async ([spec,title])=>{
        document.querySelector('h3').textContent=title;
        if(spec.facets?.length>2) document.querySelector('figure').classList.add('wide');
        await Promise.all([...document.fonts].map(f=>f.load()));
        // Nested SVGs clip long category labels at the panel edge in PNGs.
        if(spec.type==='category_bar'){
            const ctx=document.createElement('canvas').getContext('2d');
            ctx.font=(spec.font_size||'12.5px')+' Jost';
            spec.margin_left=Math.max(spec.margin_left||112,
                ...spec.data.map(d=>Math.ceil(ctx.measureText(d.name).width)+22));
        }
        JobsChart.render(document.querySelector('.mount'),spec);
        await document.fonts.ready;
    }""", [spec, title])
    button = page.locator('[data-fig-action="png"]')
    button.click(timeout=5000)
    with page.expect_download(timeout=15000) as download:
        button.click(timeout=5000)
    download.value.save_as(dest)
    require(not errors, f"{spec['id']} renderer errors {errors}")
    with Image.open(dest) as png:
        require(png.format == 'PNG' and png.width >= 1080 and png.height >= 400, dest)
        png.load()
        require(png.convert('L').getextrema()[0] < 128, f'Blank image {dest}')
    if csv_dest:
        # Use the same renderer window for the download as for the PNG.
        with page.expect_download(timeout=8000) as csv_download:
            page.locator(".fig-drawer-dl, .fig-quiet-btn").filter(
                has_text=re.compile("^(Download CSV|CSV)$")).evaluate("el=>el.click()")
        csv_download.value.save_as(csv_dest)
    page.close()


def compile_hang(selection, output, accept_renderer=False):
    config = json.loads(selection.read_bytes(), object_pairs_hook=unique)
    month, mounts = config['edition'], config['mounts']
    require(config['collection'] == 'gdp' and re.fullmatch(r'\d{4}-(03|06|09|12)', month),
            'Expected GDP quarter-end month')
    layout = json.loads((ROOT/'public/manifest.json').read_bytes())
    room = next(r for r in layout['rooms'] if r['id'] == 'gdp')
    require(set(mounts) == {c['id'] for c in room['charts']}, 'List every GDP mount once, using null for vacancies')
    require(all(k == 'gdp-4' or v != 'identity' for k,v in mounts.items()), 'Identity belongs on the plinth')
    chosen = [c for c in mounts.values() if c not in (None, 'identity')]
    require(len(chosen) == len(set(chosen)), 'Repeated chart ID')
    site = SITE/'public/site'
    files = FILES + sorted(str(f.relative_to(site)) for f in (site/'fonts').glob('*.ttf'))
    assets = {k: (site/k).read_bytes() for k in files}
    hashes = {k: digest(v) for k, v in assets.items()}
    pin = digest(encode(hashes))
    require(accept_renderer or config['renderer'] == pin,
            f'Renderer changed to {pin}. Review before using --accept-renderer')
    frozen = SITE/'content/releases/gdp'/month
    build = frozen/'build'
    edition = json.loads((frozen/'edition.json').read_bytes())
    checks = {}
    for line in (build/'SHA256SUMS').read_text().splitlines():
        checksum, name = line.split()
        require(not Path(name).is_absolute() and '..' not in Path(name).parts, name)
        data = (build/name).read_bytes()
        require(digest(data) == checksum, f'Checksum mismatch {name}')
        checks[name] = data
    manifest = json.loads(checks['manifest.json'])
    require(edition['state'] == 'published' and edition['collection'] == 'gdp'
            and month == edition['reference_month'] == manifest['reference_month']
            and edition['run_id'] == manifest['run_id']
            and config['build'] == manifest['build_id'] == edition['build_id']
            and manifest['run_status'] == 'complete' and not manifest['rehearsal'],
            'Unpublished, stale or mismatched GDP build')
    story = (frozen/'story.md').read_text()
    titles = json.loads((frozen/'png-titles.json').read_bytes())
    packages = {}
    for key in chosen:
        require(re.fullmatch('gdp-[a-z0-9-]+', key) and
                manifest['results'].get(key, {}).get('status') == 'built', f'Missing chart {key}')
        prefix = f'charts/{key}/'
        spec, meta = [json.loads(checks[prefix+n+'.json']) for n in ('spec','metadata')]
        require(key == spec['id'] == meta['id'] and meta['run_id'] == edition['run_id'], f'ID mismatch {key}')
        require(meta['summary']['latest_observation'] == month and
                meta['summary']['estimate'] == manifest['estimate'], f'Stale vintage {key}')
        require(spec['schema'] == 1 and spec['type'] in ('line','column','grouped_column','category_bar'),
                f'Unsupported type {key}')
        if spec.get('windows') and spec.get('default_window'):
            require(spec['default_window'] in [w['id'] for w in spec['windows']], f'Unsupported window {key}')
        raw = checks[prefix+'data.csv']
        rows = list(csv.DictReader(StringIO(raw.decode())))
        require(rows and len(rows) == len(spec['data']), f'CSV row mismatch {key}')
        if 'date' in rows[0]:
            require(rows[-1]['date'][:7] == month and [r['date'] for r in rows] ==
                    [r['date'] for r in spec['data']], f'Stale dates {key}')
        spec['csv'] = raw.decode()
        token = '{{chart gdp/' + key + '}}'
        before = story.partition(token)[0].strip().split('\n\n')[-1]
        note = before if token in story and not before.startswith(('#','{{')) else ''
        packages[key] = spec, meta, raw, note
    output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output) as temp, sync_playwright() as pw:
        stage = Path(temp)
        folder = stage/'assets'
        folder.mkdir()
        browser = pw.chromium.launch(channel='chrome')
        records = {'identity': dict(kind='identity', title='What goes into GDP?',
            commentary='If you buy an imported car, its price enters consumption. Subtracting the value of the import leaves the domestic activity, including the dealer’s margin, in U.S. GDP.',
            sourceNote='BEA, NIPA Table 1.1.5. The identity holds in current dollars. The chained-dollar components of real GDP generally do not add up to the total.')}
        for key,(spec, meta, raw, note) in packages.items():
            print('Exporting', key, flush=True)
            title = titles.get(key) or spec['title']
            png, dest = folder/(key+'.png'), folder/(key+'.csv')
            if spec.get('windows'):
                render(browser, assets, spec, title, png, dest)
                with dest.open() as f:
                    rows = list(csv.reader(f))
                source = list(csv.reader(raw.decode().splitlines()))
                require(len(rows) > 1 and rows[0] == source[0]
                        and rows[1:] == source[1-len(rows):], f'{key} CSV mismatch')
                if rows[0][0] == 'date':
                    require(rows[-1][0][:7] == month, f'{key} stale CSV')
            else:
                render(browser, assets, spec, title, png)
                dest.write_bytes(raw)
            records[key] = dict(chartId=key, title=title, unit=meta['units'],
                window=spec.get('default_window'), commentary=note,
                sourceNote=spec['caption']+' Retrieved '+manifest['retrieved_utc'][:10]+'.',
                briefing=f'https://mtkonczal.github.io/working_questions/releases/gdp/{month}/')
        browser.close()
        sums = {p.name: digest(p.read_bytes()) for p in sorted(folder.iterdir())}
        version = month+'-'+digest(encode(sums))[:16]
        for key, item in records.items():
            if key == "identity":
                continue
            base = f'./exhibits/{version}/{key}'
            item.update(imageUrl=base+'.png', csvUrl=base+'.csv')
        catalog = dict(edition=edition, renderer=hashes, checksums=sums,
                       mounts={m:records.get(k) for m,k in mounts.items()})
        target = output/version
        if target.exists():
            require(all(digest((target/k).read_bytes()) == v for k,v in sums.items()), 'Damaged cached edition')
        else:
            folder.rename(target)
        (stage/'gdp.json').write_bytes(encode(catalog))
        if accept_renderer:
            config['renderer'] = pin
            selection.write_bytes(encode(config))
        (stage/'gdp.json').replace(output/'gdp.json')
        for old in output.iterdir():
            if old.is_dir() and old.name != version and re.fullmatch(r'\d{4}-(03|06|09|12)-[0-9a-f]{16}', old.name):
                shutil.rmtree(old)
        print('Installed', version)


def rehang(selection, output):
    """Only permute installed exhibits. Keep their original renderer and assets."""
    config = json.loads(selection.read_bytes(), object_pairs_hook=unique)
    path = output/'gdp.json'
    catalog = json.loads(path.read_bytes())
    edition = catalog['edition']
    require(config['collection'] == edition['collection'] == 'gdp'
            and config['edition'] == edition['reference_month']
            and config['build'] == edition['build_id']
            and config['renderer'] == digest(encode(catalog['renderer'])), 'Edition or renderer changed')
    mounts = config['mounts']
    current = catalog['mounts']
    records = {v.get('chartId') or v.get('kind'):v for v in current.values() if v}
    chosen = [key for key in mounts.values() if key is not None]
    require(set(mounts) == set(current) and sorted(chosen) == sorted(records)
            and ('identity' not in chosen or mounts['gdp-4'] == 'identity'),
            'Rehang only moves installed exhibits. Use a full import for a new selection.')
    for record in records.values():
        if record.get('chartId'):
            for key in ('imageUrl','csvUrl'):
                file = output.parent/record[key]
                require(digest(file.read_bytes()) == catalog['checksums'][file.name], file)
    catalog['mounts'] = {m: records.get(key) for m,key in mounts.items()}
    with tempfile.TemporaryDirectory(dir=output) as temp:
        staged = Path(temp)/path.name
        staged.write_bytes(encode(catalog))
        staged.replace(path)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--accept-renderer', action='store_true')
    mode.add_argument('--rehang', action='store_true')
    args = parser.parse_args()
    paths = ROOT/'curation/gdp.json', ROOT/'public/exhibits'
    if args.rehang:
        rehang(*paths)
    else:
        compile_hang(*paths, args.accept_renderer)
