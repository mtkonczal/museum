"""Convert the Cycles irradiance maps to browser assets."""
from PIL import Image, ImageFilter
from pathlib import Path
import sys, os, fcntl

for path in Path('.bakes').glob('*.png'):
    if len(sys.argv)>1 and path.stem not in sys.argv[1:]:
        continue
    if path.stem == 'gdp':
        # The detached watcher and an interactive run can both see the same export.
        lock = Path('.bakes/gdp.lock').open('a')
        fcntl.flock(lock, fcntl.LOCK_EX)
        dest = Path('public/gdp.jpg')
        if dest.exists() and dest.stat().st_mtime > max(p.stat().st_mtime for p in
                [path, Path(__file__), Path('scripts/denoise.py')]):
            continue
        from denoise import denoise
        image = denoise(path)
        quality = 96
    else:
        image = Image.open(path).convert('RGB').filter(ImageFilter.GaussianBlur(1.65))
        quality = 91
    staged = path.with_suffix('.tmp.jpg')
    image.save(staged, quality=quality, subsampling=0 if quality==96 else 2)
    os.replace(staged, Path('public') / (path.stem+'.jpg'))
