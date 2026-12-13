"""Build small glTF texture maps from the verified Poly Haven source cache."""
import argparse
import hashlib
import json
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("cache", type=Path, help="Original files laid out as in sources.json")
args = parser.parse_args()
sources = json.loads((root / "concepts/cpi-wall/webgl/sources.json").read_text())
dest = root / "public/cpi-objects"
if args.cache.resolve() == dest.resolve():
    raise ValueError("Keep original assets separate from the WebGL build")
for key, spec in sources.items():
    if key.startswith("boombox/"):
        continue
    source = args.cache / key
    if hashlib.md5(source.read_bytes()).hexdigest() != spec["md5"]:
        raise ValueError(f"Source mismatch {key}")
    out = dest / key
    out.parent.mkdir(parents=True, exist_ok=True)
    if source.suffix == ".jpg":
        # Preserve more detail on printed labels than on roughness and normals.
        size = 512 if "_diff_" in key else 256
        with Image.open(source) as texture:
            texture.resize((size, size), Image.Resampling.LANCZOS).save(
                out, quality=94, subsampling=0, optimize=True)
    else:
        out.write_bytes(source.read_bytes())
