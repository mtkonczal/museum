"""Bring one museum room up to the release just published in Working Questions.

Changes data only: curation pins, public/exhibits, public/history.json and history/.
It never edits display code. Run it in a clean checkout beside working_questions, not in
a folder where someone is designing. scripts/release.sh museum <release> calls it.

    python3 scripts/update_release.py jobs --period 2026-12
    python3 scripts/update_release.py gdp --period 2026-12 --estimate advance
    python3 scripts/update_release.py jobs --approve      # Mike has seen the room and said yes
    python3 scripts/update_release.py jobs --no-commit    # leave the result to inspect
    python3 scripts/update_release.py jobs --accept-renderer  # after reviewing a new chart style

It commits the new data. It pushes, which deploys museum.workingmacro.org, only for rooms
marked true in curation/auto-push.json. --approve marks the room and pushes. A room that has
never been approved waits in a local commit, and blocks other rooms' pushes until it is.
If any step fails, the data paths go back to the last commit.

Exit codes: 0 done, 1 failed, 7 committed here and waiting for approval.
"""
import argparse
import csv
import gzip
import io
import json
import math
import subprocess
import sys
import time
from datetime import date

from import_gdp import ROOT, SITE, digest, encode, require

DATA = ['curation/auto-push.json', 'curation/gdp.json', 'curation/jobs.json', 'curation/rooms.json', 'public/exhibits', 'public/history.json', 'history']
TABLE = 'pce-contribution-table'
# Release name in Working Questions: room here.
ROOMS = dict(jobs='jobs', cpi='cpi', jolts='jolts', pce='pce', gdp='gdp', eci='eci', productivity='study')
APPROVED = ROOT/'curation/auto-push.json'
LIVE = 'https://museum.workingmacro.org/'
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
    month = max(f.parent.name for f in base.glob('[0-9]*-[0-9]*/edition.json'))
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


def bronze(series, values, vintage):
    """Install one bronze wall's series. The other walls are not touched."""
    path = ROOT/'public/history.json'
    data = json.loads(path.read_bytes())
    old = data[series]
    require(len(values) >= len(old['values']), f'{series} would lose months')
    data[series] = dict(start=old['start'], step=old['step'], values=values, vintage=vintage)
    path.write_text(json.dumps(data, allow_nan=False, indent=2)+'\n')
    print('Bronze', series, len(values), 'values, latest', values[-1], flush=True)


def gdp_wall(manifest):
    """Write the bronze GDP wall's series from the BEA run behind this GDP edition."""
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
    # The wall reads trillions. The key stays GDPC1, which the room manifest names.
    bronze('GDPC1', [v/1000/1000 for v in millions], retrieved)


def unemployment_wall(month, ed):
    """Write the bronze unemployment wall from the BLS run behind this jobs edition (LNS14000000)."""
    folder = SITE/'collections/jobs/data/runs'/ed['run_id']
    raw = (folder/'series_long.csv').read_bytes()
    sums = dict(reversed(line.split()) for line in (folder/'SHA256SUMS').read_text().splitlines())
    require(digest(raw) == sums['series_long.csv'], 'Checksum mismatch series_long.csv')
    rows = {r['date'][:7]: r['value'] for r in csv.DictReader(io.StringIO(raw.decode()))
            if r['series_id'] == 'LNS14000000'}
    year, last = map(int, month.split('-'))
    months = [f'{y}-{m:02d}' for y in range(1948, year+1) for m in range(1, 13) if (y, m) <= (year, last)]
    require(max(rows) == month and set(rows) <= set(months), f'Unemployment does not end in {month}')
    values = []
    for m in months:
        raw_value = rows.get(m, 'NA')
        # The household survey was not collected in October 2025.
        require(raw_value not in ('', 'NA') or m == '2025-10', f'Missing unemployment rate for {m}')
        values.append(None if raw_value in ('', 'NA') else float(raw_value))
    require(all(v is None or 0 < v < 100 for v in values), 'Unemployment has a bad value')
    bronze('UNRATE', values, ed['retrieved_at'][:10])


def cpi_wall(month, ed):
    """Update the rear wall, then carry its 12-month rates into the bronze CPI series.

    Both are the 12-month change in CUUR0000SA0. The rear wall starts in 1965; the bronze
    series keeps its archived 1914-1964 values.
    """
    run(sys.executable, 'scripts/update_cpi.py', '--edition', month, '--source', str(SITE))
    rates = json.loads((ROOT/'public/exhibits/cpi-wall.json').read_bytes())['rates']
    old = json.loads((ROOT/'public/history.json').read_bytes())['CPIAUCNS']['values']
    early = old[:(1965-1914)*12]
    same = [(a is None) == (b is None) and (a is None or abs(a-b) < 1e-9) for a, b in zip(old[len(early):], rates)]
    require(all(same), 'CPI history changed. Review before replacing the bronze wall')
    bronze('CPIAUCNS', early+rates, ed['retrieved_at'][:10])


def beveridge_wall(month):
    from import_installations import import_beveridge
    import_beveridge(SITE, month, ROOT/'public/exhibits/beveridge-wall.json')


def labor_share_wall():
    from import_installations import import_labor_share
    import_labor_share(SITE, ROOT/'public/exhibits/labor-share-wall.json')


def gdp_mounts(config, manifest):
    """The room's chosen charts, with an empty frame for each that this estimate cannot have.

    An advance estimate has nothing earlier to be compared with, so its revision charts do
    not exist. 'frames' keeps the full choice, and the second estimate fills the frames again.
    """
    frames = config.setdefault('frames', dict(config['mounts']))
    built = {k for k, r in manifest['results'].items() if r['status'] == 'built'} | {'identity', None}
    missing = [k for k in frames.values() if k not in built]
    first = [k for k in missing if 'first of its quarter' in (manifest['results'].get(k, {}).get('reason') or '')]
    require(missing == first, f'GDP charts not built: {sorted(set(missing)-set(first))}')
    if missing:
        warn(f'{len(missing)} GDP frames are empty until the second estimate: {", ".join(missing)}')
    config['mounts'] = {m: None if k in missing else k for m, k in frames.items()}


def renderer_flag(path, accept):
    """A chart style Mike has already accepted for one room needs no second review for another."""
    from hang import renderer_assets
    pin = renderer_assets()[2]
    known = {json.loads((ROOT/f'curation/{n}.json').read_bytes())['renderer'] for n in ('rooms', 'gdp', 'jobs')}
    require(accept or pin in known, f'The chart style changed ({pin}). Look at it, then rerun with --accept-renderer')
    return [] if json.loads((ROOT/path).read_bytes())['renderer'] == pin else ['--accept-renderer']


def update(release, month, ed, manifest, accept):
    room = ROOMS[release]
    path = f'curation/{room}.json' if room in ('jobs', 'gdp') else 'curation/rooms.json'
    flag = renderer_flag(path, accept)

    def edit(config):
        (config if room in ('jobs', 'gdp') else config['rooms'][room]).update(edition=month, build=ed['build_id'])
        if room == 'gdp':
            gdp_mounts(config, manifest)
    pin(path, edit)
    script = {'jobs': ['import_jobs.py'], 'gdp': ['import_gdp.py']}.get(room, ['hang.py', room])
    run(sys.executable, f'scripts/{script[0]}', *script[1:], *flag)
    if release == 'jobs':
        unemployment_wall(month, ed)
    elif release == 'cpi':
        cpi_wall(month, ed)
    elif release == 'jolts':
        beveridge_wall(month)
    elif release == 'pce':
        table_wall(month, ed)
    elif release == 'gdp':
        gdp_wall(manifest)
    elif release == 'productivity':
        labor_share_wall()
    return room


def ahead():
    return git('log', '--format=%h %s', 'origin/main..HEAD').splitlines()


def push_live(room):
    """Push, then wait until the public site serves this room's new data."""
    run('git', 'push', 'origin', 'HEAD:main')
    want = (ROOT/f'public/exhibits/{room}.json').read_bytes()
    for _ in range(40):
        got = subprocess.run(['curl', '-fsS', '-m', '20', f'{LIVE}exhibits/{room}.json?at={time.time():.0f}'], capture_output=True).stdout
        if got == want:
            print('Live at', LIVE+'#'+('gdp' if room == 'pce' else room))
            return 0
        time.sleep(8)
    print('Pushed, but the public site did not show the new data within about 5 minutes. Check the deploy.')
    return 1


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('release', choices=list(ROOMS))
    p.add_argument('--period', help='Expected month, or quarter-end month, YYYY-MM')
    p.add_argument('--estimate', choices=['advance', 'second', 'third', 'preliminary', 'revised'])
    p.add_argument('--approve', action='store_true', help='Mike approved this room: push, now and from here on')
    p.add_argument('--accept-renderer', action='store_true')
    p.add_argument('--no-pull', action='store_true')
    p.add_argument('--no-commit', action='store_true')
    args = p.parse_args()
    require(not git('status', '--porcelain'), 'This checkout has uncommitted changes. Use a clean one')
    if not args.no_pull:
        lock = digest((ROOT/'package-lock.json').read_bytes())
        run('git', 'pull', '--rebase', 'origin', 'main')
        if lock != digest((ROOT/'package-lock.json').read_bytes()) or not (ROOT/'node_modules').is_dir():
            run('npm', 'ci', '--silent')
    waiting = ahead()
    month, ed, manifest = published(args.release, args.period)
    if args.estimate:
        require(manifest.get('estimate') == args.estimate,
                f"Expected the {args.estimate} estimate, Working Questions has the {manifest.get('estimate')}")
    label = ' '.join(filter(None, [args.release, month, manifest.get('estimate')]))
    print(label, ed['build_id'], flush=True)
    try:
        room = update(args.release, month, ed, manifest, args.accept_renderer)
        run(sys.executable, 'scripts/validate_release.py', '--source', str(SITE), '--only', room)
        run('npm', 'run', 'build')  # prebuild runs every data test
        approved = json.loads(APPROVED.read_bytes())
        if args.approve and not approved.get(room):
            APPROVED.write_bytes(encode({**approved, room: True}))
        touched = [line[3:] for line in git('status', '--porcelain').splitlines()]
        stray = [f for f in touched if not any(f.strip('"').startswith(d) for d in DATA)]
        require(not stray, f'Unexpected changes outside the data paths: {stray}')
    except BaseException:
        # The tree was clean at the start, so everything here came from this run.
        git('restore', '--staged', '--worktree', '--', *DATA)
        git('clean', '-fdq', '--', *DATA)
        print('Failed. The data paths are back at the last commit.', file=sys.stderr)
        raise
    blank = [m for m, item in json.loads((ROOT/f'public/exhibits/{room}.json').read_bytes())['mounts'].items()
             if item and not item['commentary']]
    if blank:
        print(f'{len(blank)} of the charts here have no Reader note, because no paragraph comes right before them in the text.')
    if args.no_commit:
        print('Not committed. Undo with: git restore . && git clean -fd', *DATA)
        return 0
    if touched:
        git('add', '-A', '--', *DATA)
        git('commit', '-m', f'Data: {label}')
        print('Committed', git('log', '--oneline', '-1'))
    else:
        print('Already current.')
    for message in warnings:
        print('WARNING', message)
    if not ahead():
        return 0
    others = [c for c in waiting if not c.split(' ', 1)[1].startswith(f'Data: {args.release} ')]
    if others or (waiting and not args.approve):
        print('Not pushed. Earlier commits here are waiting for approval:', '; '.join(others or waiting))
        return 7
    if not json.loads(APPROVED.read_bytes()).get(room):
        print(f'Not pushed. This is the first automatic {args.release} update. After Mike says yes: '
              f'scripts/release.sh museum {args.release} --approve')
        return 7
    return push_live(room)


if __name__ == '__main__':
    sys.exit(main())
