from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 browser=p.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
 page=browser.new_page(viewport={'width':900,'height':570},permissions=['clipboard-read','clipboard-write'])
 page.on("pageerror",lambda e:print(e,flush=True))
 page.on("console",lambda e:print(e.type,e.text[:300],flush=True))
 page.goto('http://localhost:5173/?audit')
 page.wait_for_selector('[data-ready]',timeout=60000)
 print(page.evaluate('audit()'),flush=True)
 def wait():
  page.wait_for_function("!state().moving",timeout=120000)
  print(page.evaluate('state()'),flush=True)
 start=page.evaluate("state().p")
 page.keyboard.down("w");page.wait_for_timeout(350);page.keyboard.up("w")
 assert page.evaluate("state().p")!=start
 before=page.evaluate("state().p")
 page.mouse.click(680,498)
 page.wait_for_timeout(250);wait()
 assert page.evaluate('state().p')!=before
 page.keyboard.press('v');wait()
 first=page.evaluate("state().chart")
 assert first
 page.keyboard.press('ArrowRight');wait()
 assert page.evaluate('state().chart')!=first
 page.wait_for_timeout(1200)
 page.screenshot(path='qa/view.jpg')
 page.keyboard.press('Enter')
 page.wait_for_selector('#reader[open]')
 page.screenshot(path='qa/reader.jpg')
 page.get_by_text('COPY',exact=True).click()
 page.wait_for_function("document.querySelector('output').textContent.length>0")
 print(page.locator('output').inner_text(),flush=True)
 for a in ['PNG','CSV']:
  with page.expect_download() as d:page.get_by_text(a,exact=True).click()
  print(d.value.suggested_filename,d.value.path().stat().st_size,flush=True)
 page.keyboard.press('Escape');page.keyboard.press('Escape')
 page.keyboard.press('m')
 page.screenshot(path='qa/map.jpg')
 page.locator('[data-id="cpi"]').click()
 wait()
 page.wait_for_timeout(1500)
 assert page.evaluate('state().room')=='cpi'
 page.screenshot(path='qa/arrival.jpg')
 page.keyboard.press('m')
 page.locator('[data-id="court"]').click()
 wait()
 page.wait_for_timeout(1200)
 page.screenshot(path='qa/court.jpg')
 browser.close()
