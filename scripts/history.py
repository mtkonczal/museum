"""Archive dated FRED extracts and rebuild the unemployment and CPI walls.

The GDP wall comes from BEA data and is written by scripts/update_release.py.
This script keeps that series as it is.
"""
import argparse
import csv
from datetime import date
import json
import math
from pathlib import Path
import subprocess

parser = argparse.ArgumentParser()
parser.add_argument('--vintage', type=date.fromisoformat, default=date.today())
parser.add_argument('--download', action='store_true')
args = parser.parse_args()
root = Path('history') / args.vintage.isoformat()
if args.download:
    if args.vintage != date.today():
        parser.error('Downloads must use the actual retrieval date')
    root.mkdir(parents=True, exist_ok=True)

def read(series, start, step):
    path = root / (series + '.csv')
    if args.download and not path.exists():
        raw = subprocess.check_output(['curl', '-fsSL', '--retry', '3',
            'https://fred.stlouisfed.org/graph/fredgraph.csv?id=' + series])
        if not raw.startswith(('observation_date,' + series).encode()):
            raise ValueError(f'Unexpected response for {series}')
        path.write_bytes(raw)
    values = []
    with path.open() as f:
        rows = csv.reader(f)
        if next(rows) != ['observation_date', series]:
            raise ValueError(path)
        for i, (stamp, value) in enumerate(rows):
            year, month = divmod(i * step, 12)
            if stamp != date(start + year, month + 1, 1).isoformat():
                raise ValueError(f'Unexpected calendar interval at {stamp}')
            if value in ('', '.'):
                if stamp != '2025-10-01':
                    raise ValueError(f'Check missing observation for {series} at {stamp}')
                values.append(None)
                continue
            x = float(value)
            if not math.isfinite(x) or x <= 0 or (series == 'UNRATE' and x > 100):
                raise ValueError((series, stamp, x))
            values.append(x)
    if len(values) < (2026-start)*12//step:
        raise ValueError(f'Truncated history for {series}')
    return values

# FRED supplies CPI-U NSA levels. Retain missing calendar slots in both
# numerator and denominator so the 12-month comparison never slips a month.
cpi = read('CPIAUCNS', 1913, 1)
inflation = [None if a is None or b is None else 100*(b/a-1)
             for a,b in zip(cpi,cpi[12:])]
out = Path('public/history.json')
data = {'GDPC1': json.loads(out.read_text())['GDPC1']}
for series, start, step, values in [
    ('UNRATE',1948,1,read('UNRATE',1948,1)),
    ('CPIAUCNS',1914,1,inflation)]:
    valid = [v for v in values if v is not None]
    print(series, len(valid), 'range', min(valid), max(valid), 'latest', values[-1])
    data[series] = dict(start=start, step=step, values=values)
data['vintage'] = args.vintage.isoformat()
out.write_text(json.dumps(data, allow_nan=False, indent=2)+'\n')
