"""Check a build using only a static server mounted at /museum/."""
import http.server, threading,tempfile,shutil,pathlib,functools
from playwright.sync_api import sync_playwright
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as p:
 shutil.copytree('dist',pathlib.Path(tmp)/'museum')
 handler=functools.partial(http.server.SimpleHTTPRequestHandler,directory=tmp)
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),handler)
 threading.Thread(target=server.serve_forever,daemon=True).start()
 browser=p.chromium.launch(channel='chrome')
 page=browser.new_page()
 errors=[]
 requests=[]
 page.on('request',lambda r:requests.append(r.url))
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
 page.goto('http://127.0.0.1:%d/museum/'%server.server_port)
 page.wait_for_selector('[data-ready]',timeout=60000)
 # The shipped lighting edition must load for every baked room, from dist only.
 rendered=sorted(page.get_attribute('body','data-rendered').split(','))
 assert rendered==['court','cpi','eci','entry','jobs','jolts','pce','study'],rendered
 assert not [r for r in requests if '/.bakes/' in r],requests
 assert page.inner_text('#where')=='Entrance'
 page.keyboard.press('m')
 page.locator('[data-id="jobs"]').click()
 page.wait_for_function("document.querySelector('#where').textContent.startsWith('Employment')")
 page.keyboard.press('v')
 page.keyboard.press('Enter')
 page.wait_for_selector('#reader[open]')
 assert not errors,errors
 browser.close();server.shutdown()
 print('Static /museum/ passed.')
