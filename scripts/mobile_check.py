"""Check mobile viewport, touch HUD, portrait framing, and room switching against dist/."""
import argparse
import functools
import http.server
import pathlib
import shutil
import tempfile
import threading
from playwright.sync_api import sync_playwright


class PreviewServer(http.server.ThreadingHTTPServer):
    request_queue_size = 64


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--screenshot-dir", type=pathlib.Path, default=None)
args = parser.parse_args()

with tempfile.TemporaryDirectory() as tmp, sync_playwright() as p:
    shutil.copytree("dist", pathlib.Path(tmp) / "museum")
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=tmp)
    server = PreviewServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()

    browser = p.chromium.launch(
        channel="chrome", args=["--enable-unsafe-swiftshader"]
    )
    context = browser.new_context(
        viewport={"width": 390, "height": 844},
        device_scale_factor=2,
        is_mobile=True,
        has_touch=True,
    )
    page = context.new_page()
    errors = []
    page.on(
        "console",
        lambda e: errors.append(e.text[:500]) if e.type == "error" else None,
    )
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on(
        "response",
        lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None,
    )

    page.goto(f"http://127.0.0.1:{server.server_port}/museum/")
    page.wait_for_selector("body[data-ready]", timeout=60000)
    assert page.get_attribute("body", "data-quality") == "mobile", (
        page.get_attribute("body", "data-quality")
    )

    assert not page.locator("#lookButton").is_visible()
    assert page.locator("#helpButton").is_visible()
    assert not page.locator("#dusk kbd").is_visible()
    assert not page.locator("#mapButton kbd").is_visible()

    def assert_hud_no_overlap(label):
        rects = page.evaluate(
            """() => {
                const h = document.querySelector('header').getBoundingClientRect();
                const n = document.querySelector('nav').getBoundingClientRect();
                return { hRight: h.right, nLeft: n.left, hBottom: h.bottom, nBottom: n.bottom };
            }"""
        )
        assert rects["hRight"] <= rects["nLeft"], f"{label}: header/nav overlap {rects}"

    assert_hud_no_overlap("entrance")
    if args.screenshot_dir:
        args.screenshot_dir.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=args.screenshot_dir / "mobile-entrance.png")

    page.locator("#mapButton").tap()
    page.wait_for_selector("#map[open]")
    assert not page.locator("#zombiesButton").is_visible()
    page.locator('[data-id="jobs"]').tap()
    page.wait_for_function(
        "document.querySelector('#whereLabel').textContent.startsWith('Employment')",
        timeout=30000,
    )
    page.wait_for_timeout(1800)
    assert_hud_no_overlap("jobs")

    page.locator("#view").tap()
    page.wait_for_selector("#read:visible", timeout=30000)
    page.wait_for_timeout(3500)
    if args.screenshot_dir:
        page.screenshot(path=args.screenshot_dir / "mobile-jobs-view.png")

    page.locator("#read").tap()
    page.wait_for_selector("#reader[open]")
    page.wait_for_function(
        "document.querySelector('#picture img')?.naturalWidth > 500",
        timeout=30000,
    )
    if args.screenshot_dir:
        page.screenshot(path=args.screenshot_dir / "mobile-reader.png")
    page.locator("#reader .close").tap()
    page.wait_for_selector("#reader", state="hidden")
    page.locator("#leave").tap()
    page.wait_for_selector("#view:visible", timeout=15000)

    page.locator("#mapButton").tap()
    page.wait_for_selector("#map[open]")
    page.locator('[data-id="cpi"]').tap()
    page.wait_for_function(
        "document.querySelector('#whereLabel').textContent.startsWith('Consumer Price Index')",
        timeout=30000,
    )
    page.wait_for_timeout(2000)
    assert_hud_no_overlap("cpi")
    if args.screenshot_dir:
        page.screenshot(path=args.screenshot_dir / "mobile-cpi.png")

    assert not errors, errors
    browser.close()
    server.shutdown()
    print("Mobile /museum/ passed.")
