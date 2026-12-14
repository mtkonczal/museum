"""Import verified Labor Share and Beveridge Curve data from ../working_questions.

Reads frozen Working Questions outputs read-only and writes standalone JSON
files under public/exhibits/ for the museum's monumental wall installations:
  - public/exhibits/labor-share-wall.json  (BLS nonfarm business labor share, %)
  - public/exhibits/beveridge-wall.json    (Monthly JOLTS openings rate vs UNRATE)
"""

import argparse
import csv
import hashlib
import json
from pathlib import Path


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def import_labor_share(wq: Path, out: Path) -> None:
    src = wq / "content/lab/labor-share/data/bls-share.json"
    raw = json.loads(src.read_text())
    quarterly = raw["quarterly"]
    if not quarterly or len(quarterly) < 300:
        raise ValueError(f"Unexpected labor-share length: {len(quarterly)}")

    points = []
    for year, quarter, value in quarterly:
        v = float(value)
        if not (35.0 <= v <= 85.0):
            raise ValueError(f"Out-of-range labor share {v} at {year} Q{quarter}")
        points.append([int(year), int(quarter), round(v, 2)])

    vals = [p[2] for p in points]
    payload = {
        "title": "The Labor Share",
        "subtitle": "Labor share of nonfarm business income, percent, seasonally adjusted",
        "source": "Bureau of Labor Statistics / Productivity and Costs",
        "release": raw.get("release", ""),
        "sourceSha256": sha256(src),
        "workbookSha256": raw.get("sha256", ""),
        "unit": "percent",
        "start": f"{points[0][0]} Q{points[0][1]}",
        "end": f"{points[-1][0]} Q{points[-1][1]}",
        "min": min(vals),
        "max": max(vals),
        "latest": points[-1][2],
        "quarterly": points,
    }
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(payload, allow_nan=False, indent=2) + "\n")
    print(
        f"labor-share-wall.json: {len(points)} quarters "
        f"({payload['start']} -> {payload['end']}, "
        f"range {payload['min']}%..{payload['max']}%, latest {payload['latest']}%)"
    )


def import_beveridge(wq: Path, edition: str, out: Path) -> None:
    src = (
        wq
        / "content/releases/jolts"
        / edition
        / "build/charts/jolts-beveridge-curve/data.csv"
    )
    points = []
    with src.open() as f:
        for row in csv.DictReader(f):
            u_raw = row["unemployment_rate"].strip()
            o_raw = row["rate"].strip()
            u = None if u_raw in ("", "NA") else round(float(u_raw), 2)
            o = None if o_raw in ("", "NA") else round(float(o_raw), 2)
            points.append(
                {
                    "date": row["date"].strip(),
                    "era": row["era"].strip(),
                    "u": u,
                    "o": o,
                }
            )

    valid = [p for p in points if p["u"] is not None and p["o"] is not None]
    if len(valid) < 250:
        raise ValueError(f"Unexpected Beveridge Curve count: {len(valid)}")

    payload = {
        "title": "The Beveridge Curve",
        "subtitle": "Job openings rate against the unemployment rate, monthly, seasonally adjusted",
        "source": "Bureau of Labor Statistics / JOLTS (JTS000000000000000JOR) & CPS (LNS14000000)",
        "edition": edition,
        "sourceSha256": sha256(src),
        "unit": "percent",
        "start": valid[0]["date"],
        "end": valid[-1]["date"],
        "uRange": [min(p["u"] for p in valid), max(p["u"] for p in valid)],
        "oRange": [min(p["o"] for p in valid), max(p["o"] for p in valid)],
        "points": points,
    }
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(payload, allow_nan=False, indent=2) + "\n")
    print(
        f"beveridge-wall.json: {len(valid)}/{len(points)} months "
        f"({payload['start']} -> {payload['end']}, "
        f"U {payload['uRange'][0]}%..{payload['uRange'][1]}%, "
        f"O {payload['oRange'][0]}%..{payload['oRange'][1]}%)"
    )


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", type=Path, default=Path("../working_questions"))
    parser.add_argument("--jolts-edition", default="2026-10")
    args = parser.parse_args()

    wq = args.source.resolve()
    import_labor_share(wq, Path("public/exhibits/labor-share-wall.json"))
    import_beveridge(wq, args.jolts_edition, Path("public/exhibits/beveridge-wall.json"))


if __name__ == "__main__":
    main()
