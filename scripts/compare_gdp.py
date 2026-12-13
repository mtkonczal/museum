"""Capture a repeatable GDP view at a fixed eye height, including optional motion tests."""
from playwright.sync_api import sync_playwright
import argparse
import json
from pathlib import Path

args=argparse.ArgumentParser()
args.add_argument('variant')
args.add_argument('--proof',action='store_true')
args.add_argument('--walk',action='store_true')
args.add_argument('--scale',type=float,default=1)
options=args.parse_args()
prefix=Path('qa/gdp-'+options.variant)
with sync_playwright() as p:
    browser=p.chromium.launch(channel="chrome")
    page=browser.new_page(viewport={'width':1320,'height':810},device_scale_factor=options.scale)
    errors=[]
    def error(msg):
        errors.append(str(msg))
        print(str(msg)[:900], flush=True)
    page.on('pageerror',error)
    page.on('console',lambda e:error(e.text) if e.type=='error' else None)
    page.on('response',lambda r:error(r.url) if r.status>=400 else None)
    if options.proof:
        page.route('**/gdp.glb',lambda r:r.fulfill(path='.bakes/proof/gdp.glb'))
        page.route('**/gdp.jpg',lambda r:r.fulfill(path='.bakes/proof/gdp.jpg'))
    page.goto('http://localhost:5173/?audit#gdp')
    page.wait_for_selector('[data-ready]',timeout=90000)
    def capture(suffix=''):
        page.wait_for_timeout(1400)
        page.mouse.move(71,110)
        page.screenshot(path=str(prefix)+suffix+'.jpg',quality=96)
        print(page.evaluate('state()'),flush=True)
    capture()
    if options.walk:
        audit = page.evaluate("audit()")
        print(audit,flush=True)
        assert not audit["errors"], audit
        def visit(name,x,z,h,X,Z,H):
            assert page.evaluate('args=>visit("gdp",...args)',[x,z,h,X,Z,H])
            page.wait_for_function('!state().moving',timeout=90000)
            assert abs(page.evaluate('state().p[2]')-h)<.02
            capture('-'+name)
        def sample():
            return page.evaluate('''async()=>{
              let t=performance.now(),durations=[];
              for(let i=0;i<120;i++){
                await new Promise(requestAnimationFrame);
                const now=performance.now();
                durations.push(now-t);t=now
              }
              const c=document.querySelector('canvas');
              return {buffer:[c.width,c.height],fps:120000/durations.reduce((x,y)=>x+y),p95_ms:durations.sort((a,b)=>a-b)[113]}
            }''')
        results={'still':sample()}
        page.keyboard.down('e')
        results['turning']=sample()
        page.keyboard.up('e')
        print(results,flush=True)
        visit('wall',1,17,0,-5,14,2.9)
        visit('middle',2,3,4.2,-1,13,4.3)
        visit('gallery',-7.8,22,4.2,-6.2,10,6.4)
        visit('upper',-5.8,17,8.4,4,10,3.1)
        visit('return',3.95,23.9,0,-2.1,7,6.65)
        Path(str(prefix)+'.json').write_text(json.dumps(results,indent=2)+'\n')
    assert not errors,errors
    browser.close()
