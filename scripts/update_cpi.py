"""Build the installation from a published Working Questions CPI run, offline."""
import argparse
import csv
import hashlib
import json
import math
from pathlib import Path
import re
import tempfile

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / "history/2026-12-12/CPIAUCNS.csv"
SERIES = "CUUR0000SA0"  # CPI-U, U.S. city average, all items, NSA
GAP = "2025-10"


def require(ok, message):
    if not ok:
        raise ValueError(message)


def month(i):
    return f"{i // 12:04d}-{i % 12 + 1:02d}"


def build(edition, source):
    require(re.fullmatch(r"\d{4}-(0[1-9]|1[012])", edition), "Expected YYYY-MM")
    public = source / "content/releases/cpi" / edition
    release = json.loads((public / "edition.json").read_text())
    require(release["collection"] == "cpi" and release["state"] == "published"
            and release["reference_month"] == edition, "Expected published CPI edition")
    run_id = release["run_id"]
    require(re.fullmatch(r"run-[\w-]+", run_id), "Bad run ID")
    run = source / "collections/cpi/data/runs" / run_id
    sums = {path: digest for digest, path in
            (line.split() for line in (run / "SHA256SUMS").read_text().splitlines() if line.strip())}

    def checked(name):
        data = (run / name).read_bytes()
        require(hashlib.sha256(data).hexdigest() == sums[name], "Hash mismatch " + name)
        return data

    meta = json.loads(checked("manifest.json"))
    require(meta["status"] == "complete" and not meta["rehearsal"]
            and meta["run_id"] == run_id and meta["reference_month"] == edition
            and meta["kind"] == "cpi_flat_files", "Incomplete or mismatched run")
    raw_name = "raw/cu.data.0.Current"
    levels = {}
    for row in checked(raw_name).splitlines():
        if not row.startswith(b"CUUR0000SA0 "):
            continue
        series, year, period, value, *_ = row.decode().split()
        if series != SERIES or period == "M13":  # annual averages are not months
            continue
        require(re.fullmatch(r"M(0[1-9]|1[012])", period), "Bad CPI period")
        key = year + "-" + period[1:]
        require(key not in levels, "Duplicate " + key)
        levels[key] = None if value == "-" else float(value)
    require(levels and max(levels) == edition and levels[edition] is not None,
            "Run does not end at the expected release")
    # The current BLS file has a shorter window. Confirm all common levels
    # before using the archived FRED levels for the earlier decades.
    first = min(levels)
    require(first <= "2025-01", "Insufficient overlap with archived levels")
    with BASE.open() as f:
        for row in csv.DictReader(f):
            key = row["observation_date"][:7]
            if key > edition:
                continue
            v = float(row["CPIAUCNS"]) if row["CPIAUCNS"] else None
            if key < first:
                levels[key] = v
            else:
                require(key in levels and levels[key] == v, "Review revised CPI level " + key)
    y, m = map(int, edition.split("-"))
    dates = [month(i) for i in range(1964*12, y*12 + m)]
    for key in dates:
        v = levels[key]
        require((key == GAP and v is None) or (v is not None and math.isfinite(v) and v > 0),
                "Check CPI level " + key)
    # Preserve missing months in BOTH operands. Never substitute an adjacent month.
    rates = [None if a is None or b is None else 100*(b/a-1)
             for a, b in ((levels[d], levels[e]) for d, e in zip(dates, dates[12:]))]
    return dict(series=SERIES, start="1965-01", reference_month=edition,
                run_id=run_id, retrieved_utc=meta["retrieved_utc"], sha256=sums[raw_name],
                archive="CPIAUCNS 2026-12-12", rates=rates)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--edition", required=True)
    parser.add_argument("--source", type=Path, default=ROOT.parent / "working_questions")
    parser.add_argument("--check", action="store_true", help="Validate without writing")
    args = parser.parse_args()
    data = build(args.edition, args.source)
    target = ROOT / "public/exhibits/cpi-wall.json"
    rates = data["rates"]
    if target.exists():
        old = json.loads(target.read_text())
        require(old["start"] == data["start"] and rates[:len(old["rates"])] == old["rates"],
                "Would revise or truncate previously installed months. Review first.")
    missing = [month(1965*12+i) for i, v in enumerate(rates) if v is None]
    print(data["series"], data["run_id"], data["retrieved_utc"], len(rates),
          "months, gaps", missing, args.edition, "12-month % change", rates[-1])
    if not args.check:
        with tempfile.NamedTemporaryFile("w", dir=target.parent, delete=False) as f:
            json.dump(data, f, indent=2, allow_nan=False)
            f.write("\n")
        path = Path(f.name)
        path.chmod(0o644)
        path.replace(target)


if __name__ == "__main__":
    main()
