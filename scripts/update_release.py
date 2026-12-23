"""Bring the PCE and GDP data in the museum up to the published Working Questions editions.

Changes data only: curation pins, public/exhibits, public/history.json and history/.
It never edits display code. Run it in a clean checkout beside working_questions, not in
a folder where someone is designing. It commits locally and never pushes.

    python3 scripts/update_release.py --pce 2026-11 --gdp 2026-09 --estimate third
    python3 scripts/update_release.py --no-commit      # leave the result to inspect
    python3 scripts/update_release.py --accept-renderer  # after reviewing a new chart style

If any step fails, the data paths go back to the last commit.
"""
import argparse
import csv
import gzip
import io
import json
import math
import subprocess
import sys
from datetime import date

from import_gdp import ROOT, SITE, digest, encode, require

DATA = ['curation/gdp.json', 'curation/rooms.json', 'public/exhibits', 'public/history.json', 'history']
TABLE = 'pce-contribution-table'
warnings = []


def run(*cmd, cwd=ROOT, **kw):
    return subprocess.run(cmd, cwd=cwd, check=True, text=True, **kw)


def git(*args, cwd=ROOT):
    return run('git', *args, cwd=cwd, capture_output=True).stdout.rstrip()


def warn(message):
    warnings.append(message)
    print('WARNING', message, flush=True)


def published(coll, expected):
    """Newest published edition of a collection, with its verified build files' location."""
    base = SITE/'content/releases'/coll
    month = json.loads((base/'edition.json').read_bytes())['reference_month']
    require(expected in (None, month), f'{coll}: expected {expected}, Working Questions has {month}')
    ed = json.loads((base/month/'edition.json').read_bytes())
    manifest = json.loads((base/month/'build/manifest.json').read_bytes())
    require(ed['state'] == 'published' and ed['build_id'] == manifest['build_id'], f'{coll} {month} is not published')
    path = f'content/releases/{coll}/{month}'
    if git('status', '--porcelain', '--', path, cwd=SITE) or git('diff', '--name-only', 'origin/main', '--', path, cwd=SITE):
        warn(f'{coll} {month} is not fully pushed in working_questions')
    return month, ed, manifest


def pin(path, edit):
    config = json.loads((ROOT/path).read_bytes())
    edit(config)
    (ROOT/path).write_bytes(encode(config))


def table_wall(month, ed):
    """Refill the PCE contribution table under the GDP stairs from the frozen build."""
    if not (ROOT/'architecture/pce-wall.js').exists():
        return warn('The PCE table wall is not in this checkout yet, so its data was not updated')
    folder = SITE/'content/releases/pce'/month/'build'
    raw = (folder/'charts'/TABLE/'spec.json').read_bytes()
    sums = dict(reversed(line.split()) for line in (folder/'SHA256SUMS').read_text().splitlines())
    require(digest(raw) == sums[f'charts/{TABLE}/spec.json'], f'Checksum mismatch {TABLE}')
    spec = json.loads(raw)
    cols, rows = spec['columns'], spec['rows']
    # The wall has a fixed grid, so a changed table shape needs a design decision.
    require(len(cols) == 6 and spec['groups'] == ['Total', 'Components']
            and [len([r for r in rows if r['group'] == g]) for g in spec['groups']] == [1, 4],
            'The PCE table changed shape. Review architecture/pce-wall.js')
    month_name = date.fromisoformat(month+'-01').strftime('%B %Y')
    require(month_name in spec['title'], f"Stale table title: {spec['title']}")

    def cell(row, col):
        value = row[col['key']]
        require(isinstance(value, (int, float)), f"Missing {row['category']} {col['label']}")
        text = f"{value:.{col['decimals']}f}{col['suffix']}"
        return text.replace('-', '−') if float(f"{value:.{col['decimals']}f}") else text.lstrip('-')

    out = dict(edition=month, build=ed['build_id'], title=spec['title'], subtitle=spec['subtitle'],
               columns=[c['label'].replace('-', '–') for c in cols],
               sections=[dict(label=g, rows=[
                   dict(category=r['category'], **({'emphasis': True} if r.get('emphasis') else {}),
                        values=[cell(r, c) for c in cols]) for r in rows if r['group'] == g])
                   for g in spec['groups']],
               source=spec['caption'])
    (ROOT/'public/exhibits/pce-inflation-wall.json').write_bytes(encode(out))
    print('Table', month_name, out['sections'][0]['rows'][0]['values'], flush=True)


def history(manifest):
    """Write the bronze GDP wall's series from the BEA run behind this GDP edition.

    Unemployment and CPI in public/history.json are BLS series and are not touched.
    """
    folder = SITE/'collections/gdp/data/runs'/manifest['run_id']
    sums = dict(reversed(line.split()) for line in (folder/'SHA256SUMS').read_text().splitlines())
    raw = (folder/'gdp_tables.csv.gz').read_bytes()
    require(digest(raw) == sums['gdp_tables.csv.gz'], 'Checksum mismatch gdp_tables.csv.gz')
    run_info = json.loads((folder/'manifest.json').read_bytes())
    require(run_info['reference_month'] == manifest['reference_month'], 'BEA run and GDP edition differ')
    retrieved = date.fromisoformat(run_info['retrieved_date_local']).isoformat()
    # NIPA Table 1.1.6, real GDP in millions of chained dollars, SAAR.
    rows = [r for r in csv.DictReader(io.StringIO(gzip.decompress(raw).decode()))
            if r['TableId'] == 'T10106' and r['SeriesCode'] == 'A191RX']
    year, month = map(int, manifest['reference_month'].split('-'))
    quarters = [f'{y}Q{q}' for y in range(1947, year+1) for q in range(1, 5) if (y, q*3) <= (year, month)]
    require([r['Period'] for r in rows] == quarters,
            f'BEA real GDP is not one row per quarter from 1947Q1 to {quarters[-1]}')
    millions = [float(r['Value']) for r in rows]
    require(all(math.isfinite(v) and v > 0 for v in millions), 'BEA real GDP has a bad value')
    archive = ROOT/'history'/retrieved
    archive.mkdir(parents=True, exist_ok=True)
    (archive/'A191RX.csv').write_text('Period,date,Value\n' +
                                      ''.join(f"{r['Period']},{r['date']},{r['Value']}\n" for r in rows))
    path = ROOT/'public/history.json'
    data = json.loads(path.read_bytes())
    # The wall reads trillions. The key stays GDPC1, which the room manifest names.
    data['GDPC1'] = dict(start=1947, step=3, values=[v/1000/1000 for v in millions], vintage=retrieved)
    path.write_text(json.dumps(data, allow_nan=False, indent=2)+'\n')
    print('Bronze GDP', quarters[-1], data['GDPC1']['values'][-1], 'retrieved', retrieved, flush=True)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('--pce', help='Expected PCE month, YYYY-MM')
    p.add_argument('--gdp', help='Expected GDP quarter-end month, YYYY-MM')
    p.add_argument('--estimate', choices=['advance', 'second', 'third'], help='Expected GDP estimate')
    p.add_argument('--accept-renderer', action='store_true')
    p.add_argument('--no-pull', action='store_true')
    p.add_argument('--no-commit', action='store_true')
    args = p.parse_args()
    require(not git('status', '--porcelain'), 'This checkout has uncommitted changes. Use a clean one')
    if not args.no_pull:
        run('git', 'pull', '--rebase', 'origin', 'main')
        run('npm', 'ci', '--silent')
    pce, pce_ed, _ = published('pce', args.pce)
    gdp, gdp_ed, gdp_manifest = published('gdp', args.gdp)
    require(args.estimate in (None, gdp_manifest['estimate']),
            f"Expected the {args.estimate} estimate, Working Questions has the {gdp_manifest['estimate']}")
    print('PCE', pce, pce_ed['build_id'], '| GDP', gdp, gdp_manifest['estimate'], gdp_ed['build_id'], flush=True)
    try:
        pin('curation/rooms.json', lambda c: c['rooms']['pce'].update(edition=pce, build=pce_ed['build_id']))
        pin('curation/gdp.json', lambda c: c.update(edition=gdp, build=gdp_ed['build_id']))
        extra = ['--accept-renderer'] if args.accept_renderer else []
        jobs = [subprocess.Popen([sys.executable, *cmd, *extra], cwd=ROOT)
                for cmd in (['scripts/hang.py', 'pce'], ['scripts/import_gdp.py'])]
        codes = [job.wait() for job in jobs]
        require(codes == [0, 0], f'Chart import failed (PCE, GDP): {codes}')
        table_wall(pce, pce_ed)
        history(gdp_manifest)
        run(sys.executable, 'scripts/validate_release.py', '--source', str(SITE))
        run('npm', 'run', 'build')  # prebuild runs every data test
        touched = [line[3:] for line in git('status', '--porcelain').splitlines()]
        stray = [f for f in touched if not any(f.strip('"').startswith(d) for d in DATA)]
        require(not stray, f'Unexpected changes outside the data paths: {stray}')
    except BaseException:
        # The tree was clean at the start, so everything here came from this run.
        git('restore', '--staged', '--worktree', '--', *DATA)
        git('clean', '-fdq', '--', *DATA)
        print('Failed. The data paths are back at the last commit.', file=sys.stderr)
        raise
    blank = [m for m, item in json.loads((ROOT/'public/exhibits/gdp.json').read_bytes())['mounts'].items()
             if item and not item['commentary']]
    if blank:
        warn(f'{len(blank)} GDP charts have no Reader note. Rerun after the GDP text is published')
    if not touched:
        print('Already current. Nothing to commit.')
    elif args.no_commit:
        print('Not committed. Undo with: git restore . && git clean -fd', *DATA)
    else:
        git('add', '-A', '--', *DATA)
        git('commit', '-m', f"Data: PCE {pce}, GDP {gdp} {gdp_manifest['estimate']} estimate")
        print('Committed', git('log', '--oneline', '-1'), '\nNot pushed. After looking at the walls: git push origin main')
    for message in warnings:
        print('WARNING', message)


if __name__ == '__main__':
    main()
