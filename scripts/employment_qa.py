"""Walk the proof without overwriting earlier gallery references."""
from playwright.sync_api import sync_playwright
import json,sys
from pathlib import Path
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome')
    page=browser.new_page(viewport={'width':1440,'height':900})
    errors=[]
    def error(x):
        print(str(x)[:400],flush=True)
        errors.append(str(x))
    page.on('pageerror',error)
    page.on('console',lambda m:error(m.text) if m.type=='error' else None)
    page.on('response',lambda r:error(r.url) if r.status>=400 else None)
    edition=sys.argv[1] if len(sys.argv)>1 else None
    base='http://localhost:5173/?audit'+('&edition='+edition if edition else '')
    page.goto(base+'#jobs')
    page.wait_for_selector('[data-ready]',timeout=120000)
    def wait():
        page.wait_for_function('!state().moving',timeout=90000)
        page.wait_for_timeout(950)
    def shot(name):
        wait()
        print(name,page.evaluate('state()'),flush=True)
        page.screenshot(path='qa/'+('edition-'+edition+'-' if edition else 'relief-')+name+'.jpg',quality=95)
    shot('arrival')
    audit=page.evaluate('audit()')
    print(audit,flush=True)
    assert not audit['errors'],audit
    if edition:
        ids=page.locator('body').get_attribute('data-rendered')
        print(ids,flush=True)
        assert len(ids.split(','))==8
        assert not errors
        browser.close()
        sys.exit()
    def visit(name,*args):
        assert page.evaluate('a=>visit("jobs",...a)',args),name
        shot(name)
        assert abs(page.evaluate('state().p[2]')-args[2])<.03
    visit('hall',0,19,-2.1,0,32,4.85)
    visit('walking',0,26.8,-2.1,0,31,-1.1)
    before=page.evaluate('state().p')
    page.mouse.click(720,450)
    page.wait_for_selector('#tableTools:not([hidden])',timeout=10000)
    shot('table')
    page.mouse.move(720,255)
    page.mouse.wheel(0,-510)
    page.mouse.down()
    page.mouse.move(795,285)
    page.mouse.up()
    shot('detail')
    page.locator('#resetTable').click()
    page.keyboard.press('f')
    page.wait_for_selector('#flows[open]',timeout=5000)
    assert page.locator('#flows td').count()==12
    shot('flows')
    page.keyboard.press('Escape')
    page.wait_for_selector('#flows[open]',state='detached')
    page.keyboard.press('Escape')
    page.wait_for_selector('#tableTools[hidden]',state='attached')
    assert page.evaluate('state().p')==before
    visit('household',12.5,30,1.5,-8,33,3.8)
    visit('payroll',-12.5,32,1.5,10,29,4.2)
    visit('wall',-4.7,32,-2.1,0,44,5.8)
    visit('door',0,1.5,0,0,28,3)
    page.keyboard.press('m')
    shot('map')
    page.locator('[data-id="gdp"]').click()
    wait()
    assert page.evaluate('state().room')=='gdp'
    page.keyboard.press('m')
    page.locator('[data-id="jobs"]').click()
    wait()
    assert page.evaluate('state().room')=='jobs'
    page.keyboard.press('v')
    shot('first')
    assert page.evaluate('state().chart')=='jobs-1'
    page.keyboard.press('Enter')
    page.wait_for_selector('#reader[open]')
    shot('reader')
    item=json.loads(Path('public/exhibits/jobs.json').read_text())['mounts']['jobs-1']
    for kind in ['PNG','CSV']:
        with page.expect_download() as download:
            page.get_by_text(kind,exact=True).click()
        assert download.value.path().read_bytes()==(Path('public')/item['imageUrl' if kind=='PNG' else 'csvUrl']).read_bytes()
    page.goto(base+'&windows=full#jobs')
    page.wait_for_selector('[data-ready]',timeout=120000)
    shot('full-windows')
    assert not errors and not audit['errors'],(errors,audit)
    browser.close()
