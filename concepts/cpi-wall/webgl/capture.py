from playwright.sync_api import sync_playwright
from pathlib import Path
from urllib.parse import urlparse
import hashlib, json, subprocess
root = Path(__file__).resolve().parent
cache = root.parents[2] / '.bakes' / 'cpi-object-test'
files = json.loads((root / 'sources.json').read_text())
for key, spec in files.items():
    dest = cache / key
    if not dest.exists():
        dest.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(['curl', '--max-time', '60', '-fsSL', '-A', 'MacroDeskMuseum-CPI-prototype',
                        spec['url'], '-o', str(dest)], check=True)
    if hashlib.md5(dest.read_bytes()).hexdigest() != spec['md5']:
        raise ValueError(f'Asset mismatch {key}')

def sample(route):
    key = urlparse(route.request.url).path.split('/samples/')[1]
    if key in files:
        route.fulfill(path=cache/key)
    else:
        route.abort()

with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome')
 t=b.new_page(viewport={'width':1440,'height':900})
 def patch(route):
  res=route.fetch()
  s=res.text()
  if 'main.js' in route.request.url:
   s=s.replace('document.body.dataset.ready = "true";',(root/'objects.js').read_text()+'\n document.body.dataset.ready = "true";')
  else:s=s.replace('art(4 + j, 4.7 - 6.8 * j, D - 0.15, pi, 3.64);','void 0;')
  route.fulfill(response=res,body=s)
 t.route('**/main.js*',patch)
 t.route('**/architecture/halls.js*',patch)
 t.route('**/samples/**',sample)
 t.on('console',lambda m: print(m.text[:300],flush=True) if m.type in ['error','log'] else None)
 t.on('pageerror',lambda e: print(e,flush=True))
 t.goto('http://localhost:5173/?edition=20261213-014043&audit#cpi')
 t.wait_for_selector('[data-ready]',timeout=70000)
 t.add_style_tag(content='header,footer,nav{display:none!important}')
 for name,x,z,h,X,Z,Y in [('bench',1.9,11.7,0,1.9,21,3.34),('near',5.4,18.7,0,5.4,21,2.22),('side',3,18.8,0,5.8,21,2.2),('balcony',-5.7,11.8,4.4,2.3,21,3.0)]:
  assert t.evaluate('a=>visit("cpi",...a)',[x,z,h,X,Z,Y])
  t.wait_for_function('!state().moving',timeout=75000)
  t.wait_for_timeout(1500)
  t.screenshot(path=str(root/('goods-'+name+'.jpg')),quality=97)
  print(name,t.evaluate('state()'),flush=True)
