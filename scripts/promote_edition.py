"""Promote a finished lighting bake from .bakes/<edition>/ into public/shell/<edition>/.

Copies each room's .glb, .jpg and .ready record after checking the SHA-256 values the
bake wrote in .ready. Vite then ships public/shell/ with the static build. After
promoting a new edition, set SHIPPED in architecture/edition.js to its id.

    python3 scripts/promote_edition.py 20261213-014043
"""
import hashlib
import json
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ROOMS = ['court', 'cpi', 'eci', 'entry', 'jobs', 'jolts', 'pce', 'study']


def main(edition):
    if not re.fullmatch(r'\d{8}-\d{6}', edition):
        sys.exit('Edition must look like 20261213-014043')
    src, dest = ROOT/'.bakes'/edition, ROOT/'public/shell'/edition
    dest.mkdir(parents=True, exist_ok=True)
    for room in ROOMS:
        record = json.loads((src/f'{room}.ready').read_text())
        for ext in ('.glb', '.jpg'):
            data = (src/(room+ext)).read_bytes()
            if hashlib.sha256(data).hexdigest() != record[ext]:
                sys.exit(f'Checksum mismatch {room}{ext}: rebake or investigate before shipping')
        for ext in ('.glb', '.jpg', '.ready'):
            shutil.copy2(src/(room+ext), dest/(room+ext))
        print('Promoted', room)
    print('Set SHIPPED in architecture/edition.js to', edition)


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else '')
