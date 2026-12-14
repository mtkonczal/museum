"""Check a build using only a static server mounted at /museum/."""
import http.server, threading,tempfile,shutil,pathlib,functools
from playwright.sync_api import sync_playwright
# Chrome opens a burst of concurrent requests for the room textures.
class PreviewServer(http.server.ThreadingHTTPServer):
    request_queue_size = 64

with tempfile.TemporaryDirectory() as tmp,sync_playwright() as p:
 shutil.copytree('dist',pathlib.Path(tmp)/'museum')
 handler=functools.partial(http.server.SimpleHTTPRequestHandler,directory=tmp)
 server=PreviewServer(('127.0.0.1',0),handler)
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
 assert rendered==['cpi','entry','jobs'],rendered
 assert not [r for r in requests if '/.bakes/' in r],requests
 assert page.inner_text('#where')=='Entrance'
 assert not [url for url in requests if url.endswith('.png') or '/cpi-objects/' in url]
 assert any(url.endswith('/nearby/prints.json') for url in requests)
 page.keyboard.press('m')
 page.locator('[data-id="jobs"]').click()
 page.wait_for_function("document.querySelector('#where').textContent.startsWith('Employment')")
 page.wait_for_timeout(3500)
 page.keyboard.press('v')
 page.keyboard.press('Enter')
 page.wait_for_selector('#reader[open]')
 page.wait_for_function("document.querySelector('#picture img')?.naturalWidth > 500")
 assert not any('/dusk/' in url for url in requests)
 page.keyboard.press('Escape')
 page.wait_for_selector('#reader',state='hidden')
 page.emulate_media(reduced_motion='reduce')
 page.keyboard.press('n')
 page.wait_for_selector('body[data-dusk-ready]')
 assert sorted(url.split('/')[-1] for url in requests if '/dusk/' in url)==['cpi.jpg','entry.jpg','gdp.jpg','jobs.jpg']
 assert page.locator('#reliefs').count()==0
 assert '(fast travel)' in page.text_content('#mapButton')
 page.wait_for_selector('#across:visible')
 assert page.inner_text('#read').startswith('1 /')
 page.click('#next')
 page.wait_for_function("document.querySelector('#read').textContent.startsWith('2 /')")
 page.click('#across')
 page.wait_for_function("document.querySelector('#read').textContent.startsWith('3 /')")
 page.click('#across')
 page.wait_for_function("document.querySelector('#read').textContent.startsWith('2 /')")
 page.click('#back')
 page.wait_for_function("document.querySelector('#read').textContent.startsWith('1 /')")
 page.click('#across')
 page.wait_for_function("document.querySelector('#read').textContent.startsWith('4 /')")
 page.click('#read')
 page.wait_for_selector('#reader[open]')
 page.wait_for_function("document.querySelector('#picture img')?.naturalWidth > 500")
 page.keyboard.press('Escape')
 page.wait_for_selector('#reader',state='hidden')
 page.keyboard.press('n')
 assert page.text_content('#dusk span')=='Dusk', page.text_content('#dusk span')
 page.goto('http://127.0.0.1:%d/museum/?dusk&relief=people#jobs'%server.server_port)
 page.wait_for_selector('body[data-dusk-ready] #across:visible',timeout=60000)
 assert page.inner_text('#read').startswith('4 /')
 assert not errors,errors
 browser.close();server.shutdown()
 print('Static /museum/ passed.')
