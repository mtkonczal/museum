"""Approach each indoor and court bench, click it, then exercise B and Escape."""
from playwright.sync_api import sync_playwright

# Local approach and seat positions. The court is viewed from entrance coordinates.
benches = [
    ("entry", 1.3, 3.6, 2.91, 3.6),
    ("jolts", 0, 6, 0, 7.4),
    ("jobs", 12.2, 26.3, 13.7, 26.3),
    ("jobs", -12.2, 26.3, -13.7, 26.3),
    ("cpi", -3, 9.8, -1, 9.8),
    ("gdp", 2.15, 18.8, 2.15, 16.8),
    ("study", 1.9, 9.5, .4, 9.5),
    ("eci", 2.38, 6.9, 1.385, 6.9),
    ("entry", 16, -6.4, 17.5, -6.4),
]
with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome")
    page = browser.new_page(viewport={"width": 960, "height": 600})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.goto("http://localhost:5173/?audit&edition=20261213-014043")
    page.wait_for_function("document.body.dataset.ready", timeout=90000)
    def check_out_of_range():
        assert page.locator("#sit").is_hidden()
        start = page.evaluate("state().p")
        page.keyboard.press("b")
        page.wait_for_timeout(250)
        assert page.evaluate("!state().moving && !state().seated && !state().aiming")
        assert page.evaluate("state().p") == start

    check_out_of_range()
    # 1.05 m from the front edge of the entrance bench.
    assert page.evaluate('visit("entry",1.58,3.6,0,2.91,3.6,.43)')
    page.wait_for_function("!state().moving && !state().aiming")
    check_out_of_range()
    assert page.evaluate('visit("entry",1.68,3.6,0,2.91,3.6,.43)')
    page.wait_for_function("!state().moving && !state().aiming")
    assert page.locator("#sit").is_visible()
    for room, x, z, u, v in benches:
        floor = -2.1 if room == "jobs" else 0
        assert page.evaluate("args=>visit(...args)", [room, x, z, floor, u, v, floor + .43]), room
        page.wait_for_function("!state().moving && !state().aiming", timeout=90000)
        page.mouse.click(480, 300)
        for key in ["Escape", "b"]:
            try:
                page.wait_for_function("state().seated", timeout=8000)
            except Exception:
                page.screenshot(path="/tmp/bench-failure.png")
                print(room, page.evaluate("state()"), errors)
                raise
            assert abs(page.evaluate("state().eye") - floor - 1.22) < .01
            page.keyboard.press(key)
            page.wait_for_function("h=>Math.abs(state().eye-h)<.0001", arg=floor + 1.72)
            if key == "Escape":
                assert page.locator("#sit").is_visible()
                page.keyboard.press("b")
        print(room, u, "passed", flush=True)
    assert not errors, errors
    browser.close()
