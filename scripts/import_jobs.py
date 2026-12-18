"""Offline Employment proof. Keep the two source runs distinct."""
import argparse
import csv
import json
import math
import re
import shutil
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from import_gdp import ROOT, SITE, FILES, digest, encode, render, require, unique


def load_lab(month):
    raw = (SITE/'content/lab/labor-market/data/flows.json').read_bytes()
    lab = json.loads(raw)
    require(lab['meta']['reference_month'] == month, 'Labor lab and briefing months differ')
    index = lab['months'].index(month)
    keys = 'E U N EU UE EN NE UN NU'.split()
    values = {k:lab['series'][k][index] for k in keys}
    require(all(v is not None and math.isfinite(v) and v > 0 for v in values.values()),
            'Incomplete CPS stocks or flows')
    return dict(month=month, run=lab['meta']['run_id'], fetched=lab['meta']['fetched_at'],
                sha256=digest(raw), thousands=values)


def compile_jobs(accept_renderer=False):
    selection = ROOT/'curation/jobs.json'
    cfg = json.loads(selection.read_bytes(), object_pairs_hook=unique)
    month = cfg['edition']
    require(re.fullmatch(r'\d{4}-\d{2}', month), 'Invalid edition')
    lab = load_lab(month)
    src = SITE/'content/releases/jobs'/month
    ed = json.loads((src/'edition.json').read_bytes())
    story = (src/'story.md').read_text()
    files = {}
    for line in (src/'build/SHA256SUMS').read_text().splitlines():
        checksum, name = line.split()
        require(not Path(name).is_absolute() and '..' not in Path(name).parts, name)
        files[name] = (src/'build'/name).read_bytes()
        require(digest(files[name]) == checksum, name)
    m = json.loads(files['manifest.json'])
    require(ed['state']=='published' and ed['collection']=='jobs' and ed['reference_month']==month
            and ed['run_id']==m['run_id'] and ed['build_id']==m['build_id']==cfg['build']
            and m['run_status']=='complete', 'Check published build')
    site = SITE/'public/site'
    assets = {key:(site/key).read_bytes() for key in FILES+sorted(str(f.relative_to(site)) for f in (site/'fonts').glob('*.ttf'))}
    hashes = {k:digest(v) for k,v in assets.items()}
    pin = digest(encode(hashes))
    require(accept_renderer or pin==cfg['renderer'],
            f'Review changed Working Questions renderer ({pin}), then rerun with --accept-renderer')
    picks = cfg['mounts']
    require(set(picks)=={f'jobs-{i}' for i in range(1,21)}, 'Expected 20 mounts')
    ids = [key for key in picks.values() if key is not None]
    require(len(ids)==len(set(ids)), 'Repeated exhibit')
    out = ROOT/'public/exhibits'
    with tempfile.TemporaryDirectory(dir=out) as tmp, sync_playwright() as pw:
        folder = Path(tmp)/'assets'
        folder.mkdir()
        browser = pw.chromium.launch(channel='chrome')
        mounts = {}
        for mount,key in picks.items():
            if key is None:
                mounts[mount] = None
                continue
            print(key, flush=True)
            require(re.fullmatch('jobs-[a-z0-9-]+',key) and m['results'][key]['status']=='built', key)
            prefix = f'charts/{key}/'
            spec,meta = [json.loads(files[prefix+n+'.json']) for n in ('spec','metadata')]
            require(spec['id']==meta['id']==key and meta['run_id']==ed['run_id']
                    and meta['summary']['latest_observation']==month, key)
            require(spec['schema']==1 and spec['type'] in ('line','stacked_column','column','grouped_column','category_bar'), key)
            spec['csv'] = files[prefix+'data.csv'].decode()
            token = re.search(r'{{chart jobs/'+key+r'(?: window=([\w-]+))?}}', story)
            note = ''
            if token:
                note = story[:token.start()].strip().split('\n\n')[-1]
                if note.startswith(('#','{{')):
                    note = ''
                if token[1]:
                    require(token[1] in [w['id'] for w in spec['windows']], key)
                    spec['default_window'] = token[1]
            png, dest = folder/(key+'.png'), folder/(key+'.csv')
            if spec.get('windows'):
                render(browser,assets,spec,spec['title'],png,dest)
                with dest.open() as f:
                    rows = list(csv.reader(f))
                source = list(csv.reader(spec['csv'].splitlines()))
                require(len(rows)>1 and rows[0]==source[0] and rows[1:]==source[1-len(rows):],key+' CSV mismatch')
                if rows[0][0]=='date':
                    require(rows[-1][0][:7]==month,key+' stale CSV')
            else:
                render(browser,assets,spec,spec['title'],png)
                dest.write_text(spec['csv'])
            mounts[mount]=dict(chartId=key,title=spec['title'],unit=meta['units'],window=spec.get('default_window'),
                sourceNote=spec['caption']+' Retrieved '+ed['retrieved_at'][:10]+'.',commentary=note,
                briefing=f'https://mtkonczal.github.io/working_questions/releases/jobs/{month}/')
        browser.close()
        sums = {p.name:digest(p.read_bytes()) for p in sorted(folder.iterdir())}
        version='jobs-'+month+'-'+digest(encode(sums))[:16]
        for item in mounts.values():
            if item:
                base='./exhibits/'+version+'/'+item['chartId']
                item.update(imageUrl=base+'.png',csvUrl=base+'.csv')
        if (out/version).exists():
            require(all(digest((out/version/n).read_bytes())==v for n,v in sums.items()),version)
        else:
            folder.rename(out/version)
        stage=Path(tmp)/'jobs.json'
        stage.write_bytes(encode(dict(edition=ed,lab=lab,renderer=hashes,checksums=sums,mounts=mounts)))
        if accept_renderer:
            cfg['renderer'] = pin
            selection.write_bytes(encode(cfg))
        stage.replace(out/'jobs.json')
        for old in out.glob('jobs-*'):
            if old.is_dir() and old.name != version and re.fullmatch(r'jobs-\d{4}-\d{2}-[0-9a-f]{16}', old.name):
                shutil.rmtree(old)
        print('Installed',version)


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--accept-renderer', action='store_true')
    args = parser.parse_args()
    compile_jobs(args.accept_renderer)
