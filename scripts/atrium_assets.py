"""Download CC0 material sets for GDP only."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import subprocess,zipfile,json
cache=Path('.bakes/pbr')
cache.mkdir(parents=True,exist_ok=True)
def download(url,path):
    if not path.exists():
        subprocess.run(['curl','--fail','--retry','2','-sSL',url,'-o',str(path)],check=True)
    return path

def fetch(name):
    if name=='Travertine009':
        z=download('https://ambientcg.com/get?file=Travertine009_2K-JPG.zip',cache/'stone.zip')
        with zipfile.ZipFile(z) as archive:
            for kind in ['Color','NormalGL','Roughness']:
                (cache/f'floor-{kind}.jpg').write_bytes(archive.read(f'{name}_2K-JPG_{kind}.jpg'))
    else:
        data=json.load(open(download('https://api.polyhaven.com/files/'+name,cache/(name+'.json'))))
        key='oak' if name.startswith('oak') else 'cement'
        for kind,label in [('Diffuse','Color'),('nor_gl','NormalGL'),('Rough','Roughness')]:
            download(data[kind]['2k']['jpg']['url'],cache/f'{key}-{label}.jpg')
with ThreadPoolExecutor(3) as pool:
    list(pool.map(fetch,['wood_textured_concrete','oak_veneer_01','Travertine009']))
