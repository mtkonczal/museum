"""Denoise the Cycles passes and pin each one to the exact shipped mesh."""
import hashlib
import json
from pathlib import Path
from denoise import denoise

root = Path(__file__).resolve().parents[1]
public = root / 'public'
out = public / 'dusk'
out.mkdir(exist_ok=True)
catalog = {}
for room in ['gdp', 'jobs', 'cpi', 'entry']:
    mesh = (public if room == 'gdp' else public / 'shell/20261213-014043') / (room+'.glb')
    img = denoise(root / '.bakes/dusk' / (room+'.png'))
    path = out / (room+'.jpg')
    img.save(path, quality=95, subsampling=0)
    catalog[room] = {str(p.relative_to(public)):hashlib.sha256(p.read_bytes()).hexdigest()
                     for p in (mesh, path)}
    print(room, img.size, path.stat().st_size, flush=True)
(out / 'manifest.json').write_text(json.dumps(catalog, indent=2)+'\n')
