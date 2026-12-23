"""Freeze room-local surfaces and opaque shadow casters from the walkable museum."""
from pathlib import Path
import json,sys
from playwright.sync_api import sync_playwright
out=Path(sys.argv[1])
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome')
    page=browser.new_page(viewport={'width':800,'height':500})
    page.on('pageerror',lambda e: print(e,flush=True))
    page.on('console',lambda m:print(m.text[:300],flush=True) if m.type=='error' else None)
    page.goto('http://localhost:5173/?captureShell&audit#jobs')
    page.wait_for_selector('[data-ready]',timeout=150000)
    audit_errors = page.evaluate('audit().errors')
    if audit_errors:
        print('WARNING audit().errors:', audit_errors, flush=True)
    for name in sys.argv[2:]:
        raw=page.evaluate('id=>captureShell(id)',name)
        data=json.loads(raw)
        names=set(k for k,_,_ in data['mesh'] if k)
        print(name,names,len(data['mesh']),len(data['lights']),flush=True)
        assert names and data['id']==name
        (out/(name+'.json')).write_text(raw)
    browser.close()
