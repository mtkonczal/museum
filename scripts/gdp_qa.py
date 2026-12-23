"""Inspect the installed hang without overwriting the architectural comparison shots."""
from pathlib import Path
import json
from playwright.sync_api import sync_playwright

catalog = json.loads(Path('public/exhibits/gdp.json').read_text())
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome')
    page=browser.new_page(viewport={'width':1600,'height':1000})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    page.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
    page.add_init_script('Object.defineProperty(navigator,"clipboard",{value:{write:async ([item])=>window.pngBytes=(await item.getType("image/png")).size}})')
    page.goto('http://localhost:5173/?audit#gdp')
    page.wait_for_selector('[data-ready]',timeout=90000)
    counts = page.evaluate('''async () => {
        const {segments} = await import('./architecture/history.js');
        const h = await (await fetch('./history.json')).json();
        return ['GDPC1','CPIAUCNS','UNRATE'].map(key=>{
            const values=h[key].values, edges=segments(values);
            if(edges.some(([a,b])=>b!==a+1 || values[a]==null || values[b]==null))
                throw Error('Bridged null: '+key);
            return edges.length;
        });
    }''')
    history=json.loads(Path('public/history.json').read_text())
    assert counts[0]==len(history['GDPC1']['values'])-1,counts
    if history['vintage']=='2026-12-12':
        assert counts[1:]==[1350,944],counts
    audit=page.evaluate('audit()')
    print(audit,flush=True)
    assert not audit['errors'],audit
    def shot(name):
        page.wait_for_function('!state().moving',timeout=80000)
        page.wait_for_timeout(1200)
        page.screenshot(path='qa/gdp-trends-'+name+'.jpg',quality=96)
        print(name,page.evaluate('state()'),flush=True)
    def visit(name,*args):
        assert page.evaluate('args=>visit("gdp",...args)',args)
        shot(name)
    shot('arrival')
    page.keyboard.press('v')
    shot('first')
    assert page.evaluate('state().chart')=='gdp-3'
    page.keyboard.press('Escape')
    visit('bronze',2.2,13.4,0,2.25,25,6.5)
    visit('second',-.7,3,4.2,2.25,25,7)
    visit('third',-.7,3,8.4,2.25,25,7)
    visit('floor',-2,8.9,0,-4.74,8.9,1.75)
    page.keyboard.press('v')
    shot('view')
    item=catalog['mounts'][page.evaluate('state().chart')]
    page.keyboard.press('Enter')
    page.wait_for_selector('#reader[open]')
    shot('reader')
    page.locator('#picture').click()
    assert page.eval_on_selector('#picture img','i=>i.clientWidth===i.naturalWidth')
    page.get_by_text('COPY',exact=True).click()
    page.wait_for_function('window.pngBytes>0')
    for kind in ['PNG','CSV']:
        with page.expect_download() as d:
            page.get_by_text(kind,exact=True).click()
        raw=(Path('public')/item['imageUrl' if kind=='PNG' else 'csvUrl']).read_bytes()
        assert raw==d.value.path().read_bytes()
        if kind=='PNG': assert page.evaluate('window.pngBytes')==len(raw)
    page.keyboard.press('Escape')
    for mount in ['gdp-2','gdp-1','gdp-4']:
        page.keyboard.press('ArrowRight')
        assert page.evaluate('state().chart')==mount
    shot('tablet')
    assert page.evaluate('state().chart')=='gdp-4'
    page.keyboard.press('Enter')
    page.wait_for_selector('#reader[open]')
    assert not page.get_by_text('CSV',exact=True).is_visible()
    shot('identity')
    assert not errors,errors
    browser.close()
