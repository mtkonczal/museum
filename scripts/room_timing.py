"""Measure map travel plus a first turn per room in a fresh Chrome context."""
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome")
    page = browser.new_page(viewport={"width": 1280, "height": 800})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.goto("http://localhost:5173/?audit&edition=20261213-014043")
    page.wait_for_function("document.body.dataset.ready", timeout=90000)
    print("Ready at", page.evaluate("Math.round(performance.now())"), "ms", flush=True)
    page.evaluate("""()=>{
        window.framesMs=[];
        let last=performance.now();
        requestAnimationFrame(function frame(t){
            framesMs.push(t-last);
            last=t;
            requestAnimationFrame(frame);
        });
    }""")
    print("room frames median_ms p95_ms p99_ms max_ms frames_over_100ms")
    for room in ["eci", "study", "jobs", "gdp", "cpi"]:
        page.keyboard.press("m")
        page.locator(f'[data-id="{room}"]').click()
        page.wait_for_function("!state().moving && !state().aiming", timeout=90000)
        assert page.evaluate("state().room") == room
        page.keyboard.down("q")
        page.wait_for_timeout(4000)
        page.keyboard.up("q")
        stats = page.evaluate("""()=>{
            const a=framesMs.splice(0).sort((a,b)=>a-b);
            const pct=p=>Math.round(a[Math.floor(p*a.length)]);
            return [a.length,pct(.5),pct(.95),pct(.99),Math.round(a.at(-1)),a.filter(t=>t>100).length];
        }""")
        print(room, *stats, flush=True)
    assert not errors, errors
    browser.close()
