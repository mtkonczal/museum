"""Regression check for the guide, routes, Library and exports against Vite."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome")
    page = browser.new_page(viewport={"width": 1280, "height": 800},
                            reduced_motion="reduce" if os.getenv("REDUCED_MOTION") else "no-preference")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.goto(os.getenv('MUSEUM_URL', 'http://localhost:5173/') + '?audit')
    page.wait_for_function('document.body.dataset.ready', timeout=90000)

    def settle():
        page.wait_for_function('!state().moving && !state().aiming', timeout=90000)

    def shot(name):
        if os.getenv('SHOTS'):
            page.screenshot(path=Path(os.environ['SHOTS']) / (name + '.jpg'), quality=90)

    audit = page.evaluate('audit()')
    print(audit, errors, flush=True)
    assert not audit['errors'], audit
    assert all(v['width'] < .81 and v['bottom'] < .84 for v in page.evaluate('framing()'))
    shot('welcome')
    assert page.is_hidden('#guide')
    page.keyboard.press('m')
    page.wait_for_selector('#plan #you')
    page.keyboard.press('m')
    assert page.is_hidden('#map')
    page.click('#mapButton')
    page.click('#tour')
    for i, room in enumerate(['jobs','jolts','gdp','cpi','eci','study','terrace']):
        if i:
            page.click('#nextStop')
        settle()
        print(room, page.evaluate('state()'), errors, flush=True)
        assert page.evaluate('state().room') == ('study' if room == 'terrace' else room)
        if room == 'terrace':
            page.wait_for_timeout(3200)
            assert page.inner_text('#where') == 'River Terrace'
            assert page.inner_text('#dusk span') == 'Daylight'
        shot(room)
    page.click('#nextStop')
    assert page.is_hidden('#guide')
    page.keyboard.press('m')
    page.click('[data-id=eci]')
    settle()
    shot('library-dusk')
    assert page.evaluate('visit("eci",2.38,6.9,0,1.38,6.9,.45)')
    settle()
    page.wait_for_selector('#sit:visible')
    page.keyboard.press('b')
    page.wait_for_function('state().seated', timeout=15000)
    shot('chair')
    page.click('#libraryRead')
    assert page.is_visible('#reader[open]')
    page.keyboard.press('Escape')
    page.keyboard.press('b')
    page.wait_for_function('state().eye>1.71')
    page.keyboard.press('n')
    page.keyboard.press('m')
    page.click('#releases')
    assert page.locator('#releaseList button').count() == 7
    page.get_by_text('Personal Consumption Expenditures',exact=False).first.click()
    settle()
    assert page.evaluate('state().chart') == 'pce-1'
    shot('pce')
    page.keyboard.press('Enter')
    page.wait_for_selector('#reader[open]')
    assert 'Personal Consumption Expenditures' in page.text_content('#collection')
    for ext in ('PNG','CSV'):
        with page.expect_download() as event:
            page.get_by_role('button', name=ext, exact=True).click()
        assert event.value.path().stat().st_size > 100
    page.keyboard.press('Escape')
    for n in range(2,7):
        page.keyboard.press('ArrowRight')
        settle()
        assert page.evaluate('state().chart') == f'pce-{n}'
    assert not errors, errors
    print('Museum visit passed.')
    browser.close()
