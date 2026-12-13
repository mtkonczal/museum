"""Verify the revised entrance, court and View mode against a local Vite edition."""
from playwright.sync_api import sync_playwright
import sys

edition = sys.argv[1] if len(sys.argv) > 1 else "20261213-014043"
with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome")
    page = browser.new_page(viewport={"width": 1120, "height": 700})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.goto("http://localhost:5173/?audit&edition=" + edition)
    page.wait_for_selector("[data-ready]", timeout=120000)
    assert len(page.locator("body").get_attribute("data-rendered").split(",")) == 8
    assert page.evaluate("state().room") == "entry"
    assert page.evaluate("state().p") == [0, 19, 0]
    result = page.evaluate("audit()")
    assert not result["errors"], result
    views = page.evaluate("framing()")
    for v in views:
        assert v["width"] < .81 and v["bottom"] < .84, v
        if v["id"] not in ("pce-5", "jolts-5", "gdp-4"):
            assert abs(v["height"] - .56) < .002, v
    print(len(views), "exhibits passed framing, sightlines and routes", flush=True)
    page.add_style_tag(content="header,nav,footer{display:none!important}")

    def wait():
        page.wait_for_function("!state().moving && !state().aiming", timeout=90000)
        page.wait_for_timeout(150)

    def visit(*args):
        assert page.evaluate("args=>visit(...args)", args), args
        wait()

    def walk(key, condition):
        page.keyboard.down(key)
        try:
            page.wait_for_function(condition, timeout=15000)
        finally:
            page.keyboard.up(key)

    walk("w", "state().p[1]<13")
    walk("s", "state().p[1]>15")
    # Use entrance-local coordinates to approach the south glass from both sides.
    visit("entry", -7, -2.5, 0, -7, -8, -.52)
    walk("w", "state().p[1]<7")
    walk("s", "state().p[1]>10")
    visit("entry", -7, -2.5, 0, -7, -8, -.52)
    page.mouse.click(560, 350)
    wait()
    assert page.evaluate("state().p[1]<7"), page.evaluate("state()")
    visit("entry", -7, -8, -.52, -7, -2.5, 0)
    page.mouse.click(560, 350)
    wait()
    assert page.evaluate("state().p[1]>10"), page.evaluate("state()")
    visit("entry", -7, -2.5, 0, -12, -2.5, 1.72)
    walk("d", "state().p[1]<7")
    walk("a", "state().p[1]>10")
    print("Entrance and bridge crossed in both directions", flush=True)
    for room,x in [('jobs',0),('jolts',4),('cpi',-3)]:
        for start in [-2,2]:
            visit(room,x,start,0,x,-start,0)
            page.mouse.click(560,350)
            wait()
            assert page.evaluate("state().fov") == 64
            print(room,start,page.evaluate('state()'),flush=True)
            assert page.evaluate('id=>state().room===id',room)==(start<0)
        visit(room,x,-1.5,0,x,1,1.72)
        walk('w','state().room!==undefined')
        walk('s','state().room===undefined')
        visit(room,x,-1.5,0,x+2,-1.5,1.72)
        walk('d','state().room!==undefined')
        walk('a','state().room===undefined')
    for name in ("jolts", "jobs", "jolts", "entry", "jobs"):
        page.keyboard.press("m")
        page.locator('[data-id="' + name + '"]').click()
        wait()
        assert page.evaluate("state().room") == name
    for i, key in enumerate(["v"] + ["ArrowRight"] * 4 + ["ArrowLeft"]):
        page.keyboard.press(key)
        wait()
        assert page.evaluate("state().chart") == "jobs-" + str(i+1 if i<5 else 4)
    assert not errors, errors
    print("Map, West Hall and View controls passed")
    browser.close()
