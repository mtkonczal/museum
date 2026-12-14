"""Measure all cold-entry bytes in a fresh Chrome context, including the document."""
import argparse
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("url", nargs="?", default="https://www.mikekonczal.com/museum/")
parser.add_argument("--budget", type=int, default=8_000_000)
args = parser.parse_args()
with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome")
    page = browser.new_page(viewport={"width":1200,"height":760}, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.add_init_script("""performance.setResourceTimingBufferSize(2000);
        new MutationObserver(() => {
          if (!window.entrance && document.querySelector('canvas') && !document.querySelector('#loading'))
            window.entrance = performance.now();
        }).observe(document,{childList:true,subtree:true});""")
    page.goto(args.url, wait_until="domcontentloaded")
    page.wait_for_selector("body[data-ready]", timeout=120000)
    page.wait_for_load_state("networkidle", timeout=60000)
    page.wait_for_timeout(1600)
    rows = page.evaluate("""[...performance.getEntriesByType('navigation'),
      ...performance.getEntriesByType('resource')].map(r=>[r.name,r.transferSize,r.responseEnd])""")
    first = page.evaluate("window.entrance")
    total = sum(size for _,size,_ in rows)
    visible = sum(size for _,size,end in rows if end <= first)
    print(f"Entrance visible after {first:.0f} ms with {visible:,} bytes")
    print(f"Idle entrance including background loads {total:,} bytes in {len(rows)} requests")
    assert not errors, errors
    assert 0 < total < args.budget, total
    assert not [url for url,_,_ in rows if url.endswith(".png") or "/cpi-objects/" in url]
    browser.close()
