"""Run independent Blender workers sequentially. Never write the live museum."""
import datetime, fcntl, hashlib, json, os, shutil, struct, subprocess, sys, traceback
from pathlib import Path
from PIL import Image, ImageStat
from denoise import denoise

folder=Path(sys.argv[1]).resolve()
lock=(folder/'queue.lock').open('a')
fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
def log(*words):
    print(datetime.datetime.now().isoformat(timespec='seconds'),*words,flush=True)
def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
def run(name):
    src=folder/(name+'.json')
    marker=folder/(name+'.ready')
    glb=src.with_suffix('.glb')
    jpg=src.with_suffix('.jpg')
    if marker.exists():
        rec=json.loads(marker.read_text())
        if all(rec[p.suffix]==digest(p) for p in (src,glb,jpg)):
            return
        raise RuntimeError('Changed files in completed pair')
    if shutil.disk_usage(folder).free < 3*1024**3:
        raise RuntimeError('Less than 3 GiB free')
    with (folder/(name+'.log')).open('a') as output:
        subprocess.run(['blender','-b','-t','6','--factory-startup','--python-exit-code','1',
                        '-P',str(folder/'edition_bake.py'),'--',str(src)],
                       stdout=output,stderr=subprocess.STDOUT,check=True,timeout=10800)
    with glb.open('rb') as f:
        magic,ver,length,n,kind=struct.unpack('<4sIII4s',f.read(20))
        assert magic==b'glTF' and ver==2 and length==glb.stat().st_size
        model=json.loads(f.read(n))
        assert len(model['meshes'])==1
        assert all('TEXCOORD_1' in p['attributes'] for p in model['meshes'][0]['primitives'])
    log(name,'denoising')
    image=denoise(src.with_suffix('.png'))
    assert image.width==image.height and image.width>=3072
    assert max(ImageStat.Stat(image).stddev)>3
    image.save(jpg,quality=96,subsampling=0)
    with Image.open(jpg) as check:
        check.verify()
    tmp=marker.with_suffix('.tmp')
    tmp.write_text(json.dumps({p.suffix:digest(p) for p in (src,glb,jpg)}))
    tmp.replace(marker)
failed=[]
log('PID',os.getpid())
for name in sys.argv[2:]:
    log(name,'starting')
    try:
        run(name)
        log(name,'ready')
    except Exception:
        traceback.print_exc()
        failed.append(name)
        log(name,'failed')
log('Queue complete. Failures',failed)
sys.exit(bool(failed))
