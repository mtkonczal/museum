#!/usr/bin/env python3
"""Fetch real FRED macroeconomic series for the Sculpture Studio prototypes.

Outputs public/exhibits/studio-data.json with:
  1. phillips: monthly UNRATE, Core CPI YoY (from CPILFESL), and MICH (1-yr inflation expectations, 1978-present)
  2. yieldCurve: semi-annual/quarterly US Treasury yields across maturities (TB3MS, GS6M, GS1, GS3, GS5, GS10, GS30), 1962-present
  3. lexis: annual US labor force participation rates by sex and age bracket (16-19, 20-24, 25-54, 55+), 1948-present
"""

import csv
import io
import json
import urllib.request
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "exhibits" / "studio-data.json"


def fetch_fred(series_id: str) -> dict[str, float]:
    url = f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={series_id}"
    req = urllib.request.Request(url, headers={"User-Agent": "MacroDeskMuseum/1.0"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        text = resp.read().decode("utf-8")
    out: dict[str, float] = {}
    reader = csv.reader(io.StringIO(text))
    next(reader, None)  # header
    for row in reader:
        if len(row) < 2 or not row[1] or row[1] == ".":
            continue
        try:
            out[row[0]] = float(row[1])
        except ValueError:
            continue
    return out


def build_phillips():
    unrate = fetch_fred("UNRATE")
    core_cpi = fetch_fred("CPILFESL")
    mich = fetch_fred("MICH")

    # Compute 12-month YoY % change for Core CPI
    core_yoy: dict[str, float] = {}
    for d, val in core_cpi.items():
        year = int(d[:4])
        prev = f"{year - 1}{d[4:]}"
        if prev in core_cpi and core_cpi[prev] > 0:
            core_yoy[d] = round((val / core_cpi[prev] - 1.0) * 100.0, 2)

    dates = sorted(set(unrate) & set(core_yoy) & set(mich))
    points = [
        {
            "date": d,
            "u": round(unrate[d], 2),
            "pi": core_yoy[d],
            "exp": round(mich[d], 2),
        }
        for d in dates
    ]
    long_dates = sorted(set(unrate) & set(core_yoy))
    long_points = [
        {
            "date": d,
            "u": round(unrate[d], 2),
            "pi": core_yoy[d],
        }
        for d in long_dates
        if d >= "1958-01-01"
    ]
    return {
        "source": "FRED: UNRATE, CPILFESL (12-mo % chg), MICH (Univ. of Michigan 1-yr inflation expectations)",
        "start": points[0]["date"],
        "end": points[-1]["date"],
        "points": points,
        "longStart": long_points[0]["date"],
        "longEnd": long_points[-1]["date"],
        "longPoints": long_points,
    }


def build_yield_curve():
    # Continuous monthly Treasury yields from 1962 onward
    series_map = [
        ("3M", "TB3MS"),
        ("6M", "GS6M"),
        ("1Y", "GS1"),
        ("2Y", "GS2"),
        ("3Y", "GS3"),
        ("5Y", "GS5"),
        ("10Y", "GS10"),
        ("30Y", "GS30"),
    ]
    raw = {label: fetch_fred(sid) for label, sid in series_map}

    # Sample quarterly (Jan, Apr, Jul, Oct) from 1962-01-01 onward for clean 3D sculpture ribs
    all_dates = sorted(
        d
        for d in raw["10Y"]
        if d >= "1962-01-01" and d[5:7] in ("01", "04", "07", "10")
    )
    maturities = ["3M", "6M", "1Y", "2Y", "3Y", "5Y", "10Y", "30Y"]
    mat_years = [0.25, 0.5, 1.0, 2.0, 3.0, 5.0, 10.0, 30.0]

    slices = []
    for d in all_dates:
        vals = [raw[m].get(d) for m in maturities]
        # Require at least 3M and 10Y
        if vals[0] is None or vals[6] is None:
            continue
        # Linearly interpolate 2Y before 1976 from 1Y & 3Y; extend 30Y before 1977 flat from 10Y
        if vals[3] is None and vals[2] is not None and vals[4] is not None:
            vals[3] = round(0.5 * (vals[2] + vals[4]), 2)
        if vals[1] is None and vals[0] is not None and vals[2] is not None:
            vals[1] = round(0.5 * (vals[0] + vals[2]), 2)
        if vals[7] is None:
            vals[7] = vals[6]
        if any(v is None for v in vals):
            continue
        slices.append(
            {
                "date": d,
                "yields": [round(v, 2) for v in vals],
                "inverted": vals[0] > vals[6],
            }
        )

    return {
        "source": "FRED H.15: TB3MS, GS6M, GS1, GS2, GS3, GS5, GS10, GS30 (quarterly samples, 1962–present)",
        "maturities": maturities,
        "matYears": mat_years,
        "start": slices[0]["date"],
        "end": slices[-1]["date"],
        "slices": slices,
    }


def build_lexis():
    # Verified FRED / BLS CPS Labor Force Participation Rate by age bracket (1948-present)
    # Plus Women 20+ (LNS11300026) and Men 20+ (LNS11300025) for the side-by-side sex comparison.
    age_candidates = [
        ("16-19", ["LNS11300012"]),
        ("20-24", ["LNS11300036", "LNU01300036"]),
        ("25-34", ["LNS11300089", "LNU01300089"]),
        ("35-44", ["LNS11300091", "LNU01300091"]),
        ("45-54", ["LNS11300093", "LNU01300093"]),
        ("25-54", ["LNS11300060"]),
        ("55+", ["LNS11324230"]),
    ]
    sex_series = [
        ("women20", "LNS11300026"),
        ("men20", "LNS11300025"),
    ]

    def annualize(sid):
        monthly = fetch_fred(sid)
        buckets = defaultdict(list)
        for d, v in monthly.items():
            buckets[int(d[:4])].append(v)
        return {y: round(sum(vs) / len(vs), 2) for y, vs in buckets.items()}

    by_age = {}
    used_sids = []
    for label, cands in age_candidates:
        for sid in cands:
            try:
                by_age[label] = annualize(sid)
                used_sids.append(f"{label}={sid}")
                break
            except Exception:
                continue
    # If we got the granular 25-34/35-44/45-54, drop redundant 25-54
    if all(k in by_age for k in ("25-34", "35-44", "45-54")):
        by_age.pop("25-54", None)
    by_sex = {label: annualize(sid) for label, sid in sex_series}
    ages = [label for label, _ in age_candidates if label in by_age]
    years = sorted(
        set.intersection(
            *(set(by_age[a]) for a in ages),
            set(by_sex["women20"]),
            set(by_sex["men20"]),
        )
    )
    print(f"  -> Lexis series: {', '.join(used_sids)}")
    return {
        "source": "FRED / BLS CPS: " + ", ".join(used_sids) + ", Women 20+=LNS11300026, Men 20+=LNS11300025",
        "ages": ages,
        "years": years,
        "overall": [[by_age[a][y] for a in ages] for y in years],
        "women20": [by_sex["women20"][y] for y in years],
        "men20": [by_sex["men20"][y] for y in years],
    }


def main():
    print("Fetching Phillips curve (UNRATE, CPILFESL, MICH)...")
    phillips = build_phillips()
    print(f"  -> {len(phillips['points'])} months ({phillips['start']} to {phillips['end']})")

    print("Fetching Treasury Yield Curve (1962-present)...")
    yc = build_yield_curve()
    print(f"  -> {len(yc['slices'])} quarterly slices ({yc['start']} to {yc['end']})")

    print("Fetching Demographic LFPR Lexis surface (1948-present)...")
    lexis = build_lexis()
    print(f"  -> {len(lexis['years'])} years ({lexis['years'][0]} to {lexis['years'][-1]})")

    payload = {
        "phillips": phillips,
        "yieldCurve": yc,
        "lexis": lexis,
    }
    OUT.write_text(json.dumps(payload, separators=(",", ":")))
    print(f"Wrote {OUT} ({OUT.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
