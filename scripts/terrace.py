"""Exercise the real floor plan, seat clicks, keyboard and return route in Chrome."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--edition', default='20261213-014043', help='Use plain to test the base shell')
parser.add_argument('--shots', type=Path)
args = parser.parse_args()
edition = '' if args.edition == 'plain' else '&edition=' + args.edition
with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome')
    page = browser.new_page(viewport={'width':1280, 'height':800})
    errors = []
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.on('console',lambda e: errors.append(e.text[:800]) if e.type=='error' else None)
    page.goto('http://localhost:5173/?audit'+edition)
    def wait(condition):
        try:
            page.wait_for_function(condition,timeout=90000)
        except Exception:
            shot("failure")
            raise
    def shot(name):
        page.wait_for_timeout(500)
        print(name,page.evaluate('state()'),errors,flush=True)
        if args.shots:
            args.shots.mkdir(parents=True,exist_ok=True)
            page.screenshot(path=args.shots/(name+'.png'))
    def travel(room):
        page.keyboard.press('m')
        if room=='terrace' and page.evaluate('state().room')=='entry':
            shot('map')
            page.evaluate('durations.length=0')
        page.locator('[data-id="'+room+'"]').click()
        wait('!state().moving && !state().aiming && !state().seated')
    wait('document.body.dataset.ready')
    assert not page.evaluate('audit().errors'),page.evaluate('audit()')
    page.evaluate("""()=>{
        window.durations=[];
        let last=performance.now();
        requestAnimationFrame(function measure(now){
          if(!window.durations) return;
          durations.push(now-last);
          last=now;
          requestAnimationFrame(measure);
        });
    }""")
    travel('terrace')
    print("First terrace route, frame intervals in ms", page.evaluate("""()=>{
        const a=durations.slice(1).sort((a,b)=>a-b);
        window.durations=null;
        return {frames:a.length, median:a[Math.floor(a.length*.5)],
            p95:a[Math.floor(a.length*.95)],max:a.at(-1)};
    }"""), flush=True)
    assets=page.evaluate("performance.getEntriesByType('resource').map(r=>r.name)")
    assert any(url.endswith('/midtown.json') for url in assets)
    assert not any(url.endswith('/lake-horizon.png') for url in assets)
    shot('terrace')
    assert page.inner_text('#where')=='River Terrace'
    assert page.locator("#sit").is_hidden()
    page.keyboard.press("b")
    page.wait_for_timeout(300)
    assert page.evaluate("!state().moving && !state().seated")
    page.mouse.click(1080,650)
    wait('state().seated')
    shot('right')
    assert page.evaluate('state().p[0]<12 && Math.abs(state().eye-1.22)<.01')
    page.mouse.move(620,380)
    page.mouse.down()
    page.mouse.move(720,380,steps=4)
    page.mouse.up()
    assert page.evaluate('state().seated')
    page.keyboard.press('Escape')
    wait('Math.abs(state().eye-1.72)<.0001')
    travel('terrace')
    page.mouse.click(200,650)
    wait('state().seated')
    shot('left')
    assert page.evaluate('state().p[0]>12')
    page.locator('#sit').click()
    wait('Math.abs(state().eye-1.72)<.0001')
    page.keyboard.press('b')
    wait('state().seated')
    page.keyboard.down('w')
    wait('Math.abs(state().eye-1.72)<.0001 && state().p[1]>41.55')
    page.keyboard.up('w')
    page.keyboard.press('b')
    wait('state().seated')
    travel('study')
    shot('return')
    assert page.evaluate('state().p[1]<33 && Math.abs(state().eye-1.72)<.0001')
    def visit(room, x, z, target_x, target_z):
        assert page.evaluate("args=>visit(...args)", [room, x, z, 0, target_x, target_z, 1.65])
        wait("!state().moving && !state().aiming")

    # Trace the perimeter, including the inside corner and both sides of ECI.
    visit("study", 0, 30, 0, 32)
    shot("water")
    visit("study", 15, 26, 30, 26)
    shot("corner")
    visit("study", 28, 9, 34, 9)
    shot("slot")
    visit("study", 32.8, 9, 34, 8.72)
    shot("downriver")
    # Check the sheltered walk and look down onto the lower esplanade.
    if args.shots:
        assert page.evaluate('visit("study",0,30,0,-5,34,-1.75)')
        wait("!state().moving && !state().aiming")
        shot("esplanade")
        for z in (14,4):
            visit("study", 32.8, z, 34, z - 3)
            shot("side-" + str(z))
    visit("study", 28, -4, 21, -4)
    shot("door")
    page.keyboard.down("w")
    wait('state().room==="eci"')
    page.keyboard.up("w")
    page.keyboard.down("s")
    wait('state().room==="study"')
    page.keyboard.up("s")
    assert page.inner_text("#where") == "River Terrace"
    travel("eci")
    assert page.evaluate('state().room==="eci"')
    travel("return")
    assert page.evaluate('state().p[0] > 38')
    travel("court")
    shot("court")
    assert not errors,errors
    browser.close()
