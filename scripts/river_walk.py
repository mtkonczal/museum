"""Walk both stairs and check the lower promenade in local Chrome."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--edition', default='20261213-014043')
parser.add_argument('--shots', type=Path)
args = parser.parse_args()
edition = '&edition=' + args.edition
with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome')
    page = browser.new_page(viewport={'width':1280, 'height':800})
    errors = []
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.on('console',lambda e: errors.append(e.text[:500]) if e.type=='error' else None)
    page.goto('http://localhost:5173/?audit'+edition+'#study')
    def wait(condition='!state().moving && !state().aiming'):
        page.wait_for_function(condition,timeout=60000)

    def shot(name):
        print(name,page.evaluate('state()'),errors,flush=True)
        if args.shots:
            args.shots.mkdir(parents=True,exist_ok=True)
            page.screenshot(path=args.shots/(name+'.png'))

    def visit(x,z,u,v,y=-1.8,h=0):
        assert page.evaluate("args=>visit('study',...args)",[x,z,y,u,v,h]),(x,z)
        wait()
        assert abs(page.evaluate('state().eye')-y-1.72)<.01

    wait('document.body.dataset.ready')
    visit(-5.9,29,-5.9,36,0,-1.4)
    shot('stairs')
    page.keyboard.down('w')
    wait('state().p[1]>49.4')
    page.keyboard.up('w')
    assert page.inner_text('#where')=='River Walk'
    visit(-4,37,-16,31)
    shot('north')
    visit(-5.9,37,20,35)
    shot('promenade')
    visit(5,37,5,50)
    shot('un')
    page.keyboard.down('w')
    page.wait_for_timeout(900)
    page.keyboard.up('w')
    assert 52.15 < page.evaluate('state().p[1]') <= 52.35
    visit(38,36,49,40)
    shot('south')
    visit(40,32,49,26)
    shot('brooklyn')
    visit(40,4,38,28)
    shot('trees')
    visit(40,-2,35,-14)
    shot('east')
    visit(39,-15.5,33,-15.5,-1.8,1.65)
    shot('return')
    page.keyboard.down('w')
    wait('state().p[0]<45')
    page.keyboard.up('w')
    assert page.inner_text('#where')=='River Terrace'
    visit(28,-14,22,-14,0,1.65)
    assert page.evaluate('visit("eci",0,16,0,0,12,1.6)')
    wait()
    assert page.evaluate('state().room=="eci"')
    page.keyboard.press('m')
    shot('map')
    page.locator('[data-id="walk"] text:not(.caption)').click()
    wait()
    shot('overlook')
    assert page.inner_text('#where')=='River Walk'
    assert page.locator('#sit').is_hidden()
    page.keyboard.press('b')
    assert page.evaluate('!state().moving && !state().seated')
    for x,z in [(7,32.25),(17,32.25),(26,32.25),(35.25,21),(35.25,12.5),(35.25,3.5),(35.25,-5.5)]:
        visit(x+(x>34)*1.2,z+(x<34)*1.2,x,z,-1.8,-1.37)
        assert page.locator('#sit').is_visible()
        page.mouse.click(640,400)
        wait('state().seated')
        assert abs(page.evaluate('state().eye')+.58)<.01
        if z==21:
            shot('seat')
        page.keyboard.press('Escape')
        wait('Math.abs(state().eye+.08)<.001')
        page.keyboard.press('b')
        wait('state().seated')
        page.keyboard.press('b')
        wait('Math.abs(state().eye+.08)<.001')
    assert not errors,errors
    print('Walk and seats passed')
    browser.close()
